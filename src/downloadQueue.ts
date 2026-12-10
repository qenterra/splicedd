import { exists, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { BaseDirectory, join } from "@tauri-apps/api/path";
import { useSyncExternalStore } from "react";

import { cfg } from "./config";
import type { ProcessingMode } from "./config";
import { createLogger } from "./log";
import { checkDirExists, checkDownloadFiles, IN_TAURI } from "./native";
import { legacyPackFolderName, legacyPackSamplePath, processPackSamples } from "./packBatch";
import type { PackDownloadProgress, PackDownloadSelection } from "./packBatch";
import { downloadPack } from "./packDownload";
import { createSearchRequest } from "./splice/api";
import type { SpliceSample, SpliceSamplePack } from "./splice/api";
import { searchAssets } from "./splice/request";

export type DownloadStatus = "queued" | "downloading" | "paused" | "cancelled" | "downloaded" | "incomplete" | "failed";

export interface DownloadJob {
  id: string;
  pack: SpliceSamplePack;
  selection: PackDownloadSelection;
  destination: string;
  processing: ProcessingMode;
  status: DownloadStatus;
  progress: PackDownloadProgress | null;
  files?: string[];
  manual?: boolean;
  error?: string;
}

const FILE = "downloads.json";
const log = createLogger("download-queue");
let jobs: DownloadJob[] = [];
let ready = false;
let loading: Promise<void> | null = null;
let working = false;
let queuePaused = false;
let active: { id: string, controller: AbortController } | null = null;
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
  const data = JSON.stringify({ jobs, paused: queuePaused }, null, 2);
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
            return typeof job.id == "string" && typeof job.destination == "string" &&
              typeof job.pack?.uuid == "string" && ["all", "loop", "oneshot"].includes(job.selection ?? "") &&
              ["queued", "downloading", "paused", "cancelled", "downloaded", "incomplete", "failed"].includes(job.status ?? "");
          }).map(job => job.status == "downloading" ? { ...job, status: "queued", progress: null } : job));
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

async function drain() {
  if (working || !ready || !IN_TAURI) return;
  working = true;
  try {
    while (!queuePaused) {
      const job = jobs.find(x => x.status == "queued");
      if (!job) break;
      const controller = new AbortController();
      active = { id: job.id, controller };
      update(job.id, { status: "downloading", progress: null, error: undefined });
      await persist();
      try {
        const { progress, files } = await downloadPack(job.pack, job.destination, job.selection, job.processing,
          current => {
            if (jobs.find(x => x.id == job.id)?.status == "downloading") update(job.id, { progress: current });
          }, controller.signal);
        if (jobs.find(x => x.id == job.id)?.status == "downloading")
          update(job.id, { progress, status: progress.processed == 0 ? "failed" : progress.failed ? "incomplete" : "downloaded",
            files, error: progress.processed == 0 ? "No samples found in this pack." : undefined });
      }
      catch (err) {
        if (!["paused", "cancelled"].includes(jobs.find(x => x.id == job.id)?.status ?? "")) {
          log.error("download failed", { pack: job.pack.name, err });
          update(job.id, { status: jobs.find(x => x.id == job.id)?.progress?.processed ? "incomplete" : "failed",
            error: err instanceof Error ? err.message : String(err) });
        }
      }
      active = null;
      if (resumeWhenStopped.delete(job.id) && jobs.find(x => x.id == job.id)?.status == "paused")
        update(job.id, { status: "queued", progress: null });
      await persist();
    }
  }
  finally { working = false; }
}

export async function enqueuePack(pack: SpliceSamplePack, selection: PackDownloadSelection) {
  await initializeDownloadQueue();
  const destination = cfg().sampleDir.trim();
  if (!destination) throw new Error("Choose a sample folder in Settings first.");
  if (!await checkDirExists(destination)) throw new Error("The sample folder no longer exists. Choose a folder in Settings.");
  if (jobs.some(x => x.pack.uuid == pack.uuid && x.selection == selection && x.destination == destination &&
    (x.status == "queued" || x.status == "downloading" || x.status == "paused"))) return false;

  publish([...jobs, {
    id: crypto.randomUUID(), pack, selection, destination, processing: cfg().processing,
    status: "queued", progress: null
  }]);
  await persist();
  void drain();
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

/** Pauses upcoming jobs; the currently active file may finish first. */
export async function setQueuePaused(paused: boolean) {
  await initializeDownloadQueue();
  queuePaused = paused;
  publish([...jobs]);
  await persist();
  if (!paused) void drain();
}

export async function pauseDownload(id: string) {
  await initializeDownloadQueue();
  const job = jobs.find(x => x.id == id);
  if (!job || !["queued", "downloading"].includes(job.status)) return;
  update(id, { status: "paused" });
  active?.id == id && active.controller.abort();
  await persist();
}

export async function resumeDownload(id: string) {
  await initializeDownloadQueue();
  if (jobs.find(x => x.id == id)?.status != "paused") return;
  if (active?.id == id) resumeWhenStopped.add(id);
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
  active?.id == id && active.controller.abort();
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

/** Remove a failed or incomplete entry from history without deleting its files. */
export async function removeFailedDownload(id: string) {
  await initializeDownloadQueue();
  publish(jobs.filter(job => job.id != id || !["failed", "incomplete", "cancelled"].includes(job.status)));
  await persist();
}

/** A user supplied marker is separate from verified downloads and can be undone. */
export async function toggleManualDownloaded(pack: SpliceSamplePack) {
  await initializeDownloadQueue();
  const destination = cfg().sampleDir.trim();
  if (!destination) throw new Error("Choose a sample folder in Settings first.");
  const marked = jobs.some(job => job.pack.uuid == pack.uuid && job.destination == destination && job.manual);
  if (marked) publish(jobs.filter(job => !(job.pack.uuid == pack.uuid && job.destination == destination && job.manual)));
  else publish([...jobs, {
    id: crypto.randomUUID(), pack, selection: "all", destination, processing: cfg().processing,
    status: "downloaded", progress: null, manual: true
  }]);
  await persist();
}

export async function removeManualMark(id: string) {
  await initializeDownloadQueue();
  publish(jobs.filter(job => job.id != id || !job.manual));
  await persist();
}

/** A completed record is only valid while all its WAV files still exist. */
export async function verifyPackDownloads(pack: SpliceSamplePack, destination: string) {
  await initializeDownloadQueue();
  for (const job of jobs.filter(x => x.pack.uuid == pack.uuid && x.destination == destination && x.status == "downloaded")) {
    try {
      if (job.manual || (job.files?.length && await checkDownloadFiles(destination, job.files))) continue;
      update(job.id, { status: "incomplete", error: "Some downloaded files are missing. Retry to restore them." });
      await persist();
    }
    catch (err) { log.error("couldn't verify downloaded pack", { pack: pack.name, err }); }
  }
}

/** Recognize packs downloaded by v2.3.0, which had no download history file. */
export async function importLegacyPack(pack: SpliceSamplePack, destination: string) {
  if (!IN_TAURI || !destination) return;
  await initializeDownloadQueue();
  if (jobs.some(job => job.pack.uuid == pack.uuid && job.destination == destination && job.status == "downloaded")) return;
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
    if (jobs.some(job => job.pack.uuid == pack.uuid && job.destination == destination && job.status == "downloaded")) return;
    publish([...jobs, {
      id: crypto.randomUUID(), pack, selection: "all", destination, processing: cfg().processing,
      status: "downloaded", progress, files
    }]);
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

export function useQueuePaused() {
  return useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, () => queuePaused);
}
