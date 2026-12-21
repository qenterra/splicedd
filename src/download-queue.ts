import { exists, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { BaseDirectory, join } from "@tauri-apps/api/path";
import { useSyncExternalStore } from "react";

import { cfg } from "./config";
import type { AudioFormat, CompressionPreset, ProcessingMode } from "./config";
import { createLogger } from "./log";
import { checkDirExists, checkDownloadFiles, IN_TAURI } from "./native";
import { legacyPackFolderName, legacyPackSamplePath, processPackSamples } from "./pack-batch";
import type { PackDownloadProgress, PackDownloadSelection } from "./pack-batch";
import { downloadPack, downloadSingleSample } from "./pack-download";
import { downloadLimit, downloadLimiter } from "./download-concurrency";
import { packFolderName } from "./pack-batch";
import { downloadJobsConflict, removeHistory } from "./download-policy";
import { createSearchRequest } from "./splice/api";
import type { SpliceSample, SpliceSamplePack } from "./splice/api";
import { searchAssets } from "./splice/request";

export type DownloadStatus = "queued" | "downloading" | "paused" | "cancelled" | "downloaded" | "incomplete" | "failed";

export interface DownloadJob {
  id: string;
  pack: SpliceSamplePack;
  sample?: SpliceSample;
  selection: PackDownloadSelection;
  destination: string;
  processing: ProcessingMode;
  format?: AudioFormat;
  compression?: CompressionPreset;
  status: DownloadStatus;
  progress: PackDownloadProgress | null;
  files?: string[];
  manual?: boolean;
  error?: string;
}

const FILE = "downloads.json";
const log = createLogger("download-queue");
let jobs: DownloadJob[] = [];
let completedDownloads: DownloadJob[] = [];
let ready = false;
let loading: Promise<void> | null = null;
let queuePaused = false;
const active = new Map<string, { controller: AbortController, job: DownloadJob }>();
const resumeWhenStopped = new Set<string>();
let writes: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();
const legacyChecks = new Set<string>();

function publish(next: DownloadJob[]) {
  jobs = next;
  for (const listener of listeners) listener();
}

function update(id: string, change: Partial<DownloadJob>) {
  publish(jobs.map(job => job.id == id ? { ...job, ...change } : job));
}

function persist() {
  if (!IN_TAURI) return Promise.resolve();
  const data = JSON.stringify({ jobs, completed: completedDownloads, paused: queuePaused }, null, 2);
  writes = writes.catch(() => {}).then(() => writeTextFile(FILE, data, { baseDir: BaseDirectory.AppConfig }));
  return writes.catch(err => log.error("couldn't save download history", { err }));
}

/** Restore pending work after a restart. Already saved files will be skipped. */
export function initializeDownloadQueue() {
  if (loading) return loading;
  loading = (async () => {
    if (IN_TAURI) {
      try {
        if (await exists(FILE, { baseDir: BaseDirectory.AppConfig })) {
          const saved: unknown = JSON.parse(await readTextFile(FILE, { baseDir: BaseDirectory.AppConfig }));
          const entries = Array.isArray(saved) ? saved : (saved as { jobs?: unknown })?.jobs;
          if (!Array.isArray(entries)) throw new Error("Invalid download history");
          queuePaused = !Array.isArray(saved) && (saved as { paused?: boolean }).paused === true;
          publish(entries.filter((value): value is DownloadJob => {
            if (value == null || typeof value != "object") return false;
            const job = value as Partial<DownloadJob>;
            return !job.manual && typeof job.id == "string" && typeof job.destination == "string" &&
              typeof job.pack?.uuid == "string" && ["all", "loop", "oneshot"].includes(job.selection ?? "") &&
              ["queued", "downloading", "paused", "cancelled", "downloaded", "incomplete", "failed"].includes(job.status ?? "");
          }).map(job => job.status == "downloading" ? { ...job, status: "queued", progress: null } : job));
          const completed = !Array.isArray(saved) && Array.isArray((saved as { completed?: unknown }).completed)
            ? (saved as { completed: DownloadJob[] }).completed : jobs.filter(job => job.status == "downloaded");
          completedDownloads = completed.filter(job => !job.manual && job.status == "downloaded" && job.files?.length);
        }
      }
      catch (err) {
        log.error("couldn't load download history", { err });
      }
    }
    ready = true;
    publish([...jobs]);
    void drain();
  })();
  return loading;
}

function jobKey(job: DownloadJob) {
  return `${job.destination}\0${packFolderName(job.pack).toLowerCase()}\0${job.format ?? "wav"}`;
}

function jobsConflict(a: DownloadJob, b: DownloadJob) {
  return downloadJobsConflict({ key: jobKey(a), sampleId: a.sample?.uuid }, { key: jobKey(b), sampleId: b.sample?.uuid });
}

function drain() {
  if (!ready || !IN_TAURI || queuePaused) return;
  while (active.size < downloadLimit()) {
    const job = jobs.find(x => x.status == "queued" && ![...active.values()].some(entry => jobsConflict(entry.job, x)));
    if (!job) break;
    const controller = new AbortController();
    active.set(job.id, { controller, job });
    update(job.id, { status: "downloading", progress: null, error: undefined });
    void runJob(job, controller);
  }
}

async function runJob(job: DownloadJob, controller: AbortController) {
  try {
      await persist();
      try {
        const report = (current: PackDownloadProgress) => {
          if (jobs.find(x => x.id == job.id)?.status == "downloading") update(job.id, { progress: current });
        };
        const { progress, files } = job.sample
          ? await downloadSingleSample(job.sample, job.pack, job.destination, job.processing, report, controller.signal,
              job.format ?? "wav", job.compression ?? "balanced")
          : await downloadPack(job.pack, job.destination, job.selection, job.processing, report,
              controller.signal, job.format ?? "wav", job.compression ?? "balanced");
        if (jobs.find(x => x.id == job.id)?.status == "downloading")
          update(job.id, { progress, status: progress.processed == 0 ? "failed" : progress.failed ? "incomplete" : "downloaded",
            files, error: progress.processed == 0 ? "No samples found in this pack." : undefined });
        const finished = jobs.find(x => x.id == job.id && x.status == "downloaded");
        if (finished && !finished.sample) {
          completedDownloads = [...completedDownloads.filter(x => x.id != finished.id), finished];
          publish([...jobs]);
        }
      }
      catch (err) {
        if (!["paused", "cancelled"].includes(jobs.find(x => x.id == job.id)?.status ?? "")) {
          log.error("download failed", { pack: job.pack.name, err });
          update(job.id, { status: jobs.find(x => x.id == job.id)?.progress?.processed ? "incomplete" : "failed",
            error: err instanceof Error ? err.message : String(err) });
        }
      }
  } finally {
      active.delete(job.id);
      if (resumeWhenStopped.delete(job.id) && jobs.find(x => x.id == job.id)?.status == "paused")
        update(job.id, { status: "queued", progress: null });
      await persist();
      drain();
  }
}

/** Apply a changed limit to queued work without interrupting running downloads. */
export function refreshDownloadConcurrency() {
  downloadLimiter.refresh();
  drain();
}

export async function enqueuePack(pack: SpliceSamplePack, selection: PackDownloadSelection) {
  await initializeDownloadQueue();
  const destination = cfg().sampleDir.trim();
  if (!destination) throw new Error("Choose a sample folder in Settings first.");
  if (!await checkDirExists(destination)) throw new Error("The sample folder no longer exists. Choose a folder in Settings.");
  if (jobs.some(x => !x.sample && x.pack.uuid == pack.uuid && x.selection == selection && x.destination == destination && (x.format ?? "wav") == cfg().audioFormat &&
    (x.status == "queued" || x.status == "downloading" || x.status == "paused"))) return false;

  publish([...jobs, {
    id: crypto.randomUUID(), pack, selection, destination, processing: cfg().processing, format: cfg().audioFormat,
    compression: cfg().audioFormat == "wv" ? cfg().wavpackCompression : cfg().flacCompression,
    status: "queued", progress: null
  }]);
  await persist();
  void drain();
  return true;
}

export async function enqueueSample(sample: SpliceSample) {
  await initializeDownloadQueue();
  const destination = cfg().sampleDir.trim();
  if (!destination || !await checkDirExists(destination)) throw new Error("Choose an existing sample folder in Settings first.");
  const format = cfg().audioFormat;
  if (jobs.some(x => x.sample?.uuid == sample.uuid && x.destination == destination && (x.format ?? "wav") == format &&
    ["queued", "downloading", "paused"].includes(x.status))) return false;
  const pack = sample.parents.items[0] ?? { uuid: "unassigned", name: "Unassigned", files: [], permalink_base_url: "" };
  publish([...jobs, { id: crypto.randomUUID(), pack, sample, selection: "all", destination,
    processing: cfg().processing, format, compression: format == "wv" ? cfg().wavpackCompression : cfg().flacCompression,
    status: "queued", progress: null }]);
  await persist();
  drain();
  return true;
}

export async function retryDownload(id: string) {
  await initializeDownloadQueue();
  const job = jobs.find(x => x.id == id);
  if (!job || !["incomplete", "failed", "cancelled"].includes(job.status)) return;
  update(id, { status: "queued", progress: null, error: undefined });
  await persist();
  void drain();
}

export async function removeQueued(id: string) {
  await initializeDownloadQueue();
  publish(jobs.filter(job => job.id != id || job.status != "queued"));
  await persist();
}

/** Pauses or resumes all active and queued jobs. Saved files remain on disk. */
export async function setQueuePaused(paused: boolean) {
  await initializeDownloadQueue();
  queuePaused = paused;
  if (paused) {
    resumeWhenStopped.clear();
    publish(jobs.map(job => ["queued", "downloading"].includes(job.status) ? { ...job, status: "paused" } : job));
    for (const entry of active.values()) entry.controller.abort();
  } else {
    publish(jobs.map(job => {
      if (job.status != "paused") return job;
      if (active.has(job.id)) { resumeWhenStopped.add(job.id); return job; }
      return { ...job, status: "queued", progress: null };
    }));
  }
  await persist();
  if (!paused) void drain();
}

export async function pauseDownload(id: string) {
  await initializeDownloadQueue();
  const job = jobs.find(x => x.id == id);
  if (!job || !["queued", "downloading"].includes(job.status)) return;
  update(id, { status: "paused" });
  active.get(id)?.controller.abort();
  await persist();
}

export async function resumeDownload(id: string) {
  await initializeDownloadQueue();
  if (jobs.find(x => x.id == id)?.status != "paused") return;
  if (active.has(id)) resumeWhenStopped.add(id);
  else update(id, { status: "queued", progress: null });
  await persist();
  if (!queuePaused) void drain();
}

/** Cancelling stops the request and keeps any already saved files on disk. */
export async function cancelDownload(id: string) {
  await initializeDownloadQueue();
  const job = jobs.find(x => x.id == id);
  if (!job || !["queued", "downloading", "paused"].includes(job.status)) return;
  resumeWhenStopped.delete(id);
  update(id, { status: "cancelled" });
  active.get(id)?.controller.abort();
  await persist();
}

export async function moveQueued(id: string, direction: -1 | 1) {
  await initializeDownloadQueue();
  const next = [...jobs];
  const current = next.findIndex(job => job.id == id && job.status == "queued");
  if (current < 0) return;
  let target = -1;
  if (direction < 0) {
    for (let i = current - 1; i >= 0; i--) {
      if (next[i].status == "queued") { target = i; break; }
    }
  }
  else target = next.findIndex((job, i) => i > current && job.status == "queued");
  if (target < 0) return;
  [next[current], next[target]] = [next[target], next[current]];
  publish(next);
  await persist();
}

/** Remove history without deleting the actual audio. */
export async function removeHistoryDownload(id: string) {
  await initializeDownloadQueue();
  publish(removeHistory(jobs, id));
  await persist();
}

export async function clearDownloadHistory() {
  await initializeDownloadQueue();
  publish(removeHistory(jobs));
  await persist();
}

/** A completed record is only valid while all its WAV files still exist. */
export async function verifyPackDownloads(pack: SpliceSamplePack, destination: string) {
  await initializeDownloadQueue();
  for (const job of completedDownloads.filter(x => x.pack.uuid == pack.uuid && x.destination == destination)) {
    try {
      if (job.files?.length && await checkDownloadFiles(destination, job.files)) continue;
      completedDownloads = completedDownloads.filter(x => x.id != job.id);
      update(job.id, { status: "incomplete", error: "Some downloaded files are missing. Retry to restore them." });
      publish([...jobs]);
      await persist();
    }
    catch (err) { log.error("couldn't verify downloaded pack", { pack: pack.name, err }); }
  }
}

/** Recognize packs downloaded by v2.3.0, which had no download history file. */
export async function importLegacyPack(pack: SpliceSamplePack, destination: string) {
  if (!IN_TAURI || !destination) return;
  await initializeDownloadQueue();
  if (completedDownloads.some(job => job.pack.uuid == pack.uuid && job.destination == destination)) return;
  const key = `${destination}\0${pack.uuid}`;
  if (legacyChecks.has(key)) return;
  legacyChecks.add(key);

  try {
    if (!await checkDirExists(await join(destination, legacyPackFolderName(pack.name)))) return;
    const files: string[] = [];
    const usedPaths = new Set<string>();
    const progress = await processPackSamples(async page => {
      const request = createSearchRequest("");
      request.variables.parent_asset_uuid = pack.uuid;
      request.variables.parent_asset_type = "pack";
      request.variables.page = page;
      return searchAssets<SpliceSample>(request, log.span("check legacy pack", { pack: pack.name, page }));
    }, async sample => {
      files.push(legacyPackSamplePath(pack.name, sample.name, sample.uuid, usedPaths));
      return "skipped";
    }, () => {});

    if (!files.length || !await checkDownloadFiles(destination, files)) return;
    if (completedDownloads.some(job => job.pack.uuid == pack.uuid && job.destination == destination)) return;
    completedDownloads = [...completedDownloads, {
      id: crypto.randomUUID(), pack, selection: "all", destination, processing: cfg().processing,
      status: "downloaded", progress, files
    }];
    publish([...jobs]);
    await persist();
  }
  catch (err) {
    legacyChecks.delete(key); // an offline check can be retried later
    log.warn("couldn't check older pack download", { pack: pack.name, err });
  }
}

export function useDownloadQueue() {
  return useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, () => jobs);
}

export function useCompletedDownloads() {
  return useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, () => completedDownloads);
}

export function useQueuePaused() {
  return useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, () => queuePaused);
}
