import { fetch } from "@tauri-apps/plugin-http";

import type { AudioFormat, CompressionPreset, ProcessingMode } from "./config";
import { concatBytes, readBody } from "./download";
import { downloadLimiter } from "./download-concurrency";
import { createLogger, shortUrl } from "./log";
import { checkFileExists, writeSampleFile } from "./native";
import { packSamplePath, processPackSamples } from "./pack-batch";
import type { PackDownloadProgress, PackDownloadSelection } from "./pack-batch";
import { encodeSample } from "./sample-export";
import { SpliceSample, SpliceSamplePack, createSearchRequest } from "./splice/api";
import { SpliceAudioDecoder } from "./splice/decoder";
import { searchAssets } from "./splice/request";

const log = createLogger("pack-download");

async function saveSample(sample: SpliceSample, pack: SpliceSamplePack, destination: string,
  processing: ProcessingMode, format: AudioFormat, preset: CompressionPreset, usedPaths: Set<string>,
  files: string[], signal?: AbortSignal): Promise<"saved" | "skipped"> {
  signal?.throwIfAborted();
  const relativePath = packSamplePath(pack, sample, usedPaths, format);
  const span = log.span("save", { sample: sample.name, uuid: sample.uuid, relativePath });
  try {
    if (await checkFileExists(destination, relativePath)) {
      files.push(relativePath);
      span.end("already exists");
      return "skipped";
    }
    const preview = sample.files.find(file => file.asset_file_type_slug == "preview_mp3");
    if (preview == null) throw new Error("The sample has no preview");
    const response = await fetch(preview.url, { signal });
    signal?.throwIfAborted();
    span.step("got headers", { status: response.status, url: shortUrl(preview.url) });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Splice returned HTTP ${response.status}`);
    }
    const decoder = new SpliceAudioDecoder();
    const parts: Uint8Array[] = [];
    await readBody(response, chunk => parts.push(decoder.push(chunk)), () => {}, signal);
    const mp3 = concatBytes(parts);
    signal?.throwIfAborted();
    const audio = await encodeSample(mp3, sample, processing, span, format, preset);
    signal?.throwIfAborted();
    await writeSampleFile(destination, relativePath, audio);
    files.push(relativePath);
    span.end("saved", { bytes: audio.byteLength });
    return "saved";
  } catch (err) {
    span.fail(err);
    throw err;
  }
}

/** Saves every sample from the pack into a named subfolder of the chosen directory. */
export async function downloadPack(
  pack: SpliceSamplePack, destination: string, selection: PackDownloadSelection, processing: ProcessingMode,
  onProgress: (progress: PackDownloadProgress) => void, signal?: AbortSignal, format: AudioFormat = "wav", preset: CompressionPreset = "balanced"
) {
  const usedPaths = new Set<string>();
  const files: string[] = [];
  async function loadPage(page: number) {
    signal?.throwIfAborted();
    const payload = createSearchRequest("");
    payload.variables.parent_asset_uuid = pack.uuid;
    payload.variables.parent_asset_type = "pack";
    payload.variables.page = page;
    if (selection != "all") payload.variables.asset_category_slug = selection;
    return await searchAssets<SpliceSample>(payload, log.span("search", { pack: pack.name, page }));
  }
  const progress = await processPackSamples(loadPage,
    sample => downloadLimiter.run(() => saveSample(sample, pack, destination, processing, format, preset, usedPaths, files, signal), signal),
    onProgress, signal, 8);
  return { progress, files };
}

/** Uses the same path, processing and global concurrency limit for an individual sample. */
export async function downloadSingleSample(sample: SpliceSample, pack: SpliceSamplePack, destination: string,
  processing: ProcessingMode, onProgress: (progress: PackDownloadProgress) => void, signal?: AbortSignal,
  format: AudioFormat = "wav", preset: CompressionPreset = "balanced") {
  const files: string[] = [];
  const progress: PackDownloadProgress = { processed: 0, total: 1, saved: 0, skipped: 0, failed: 0 };
  onProgress({ ...progress });
  // Individual jobs have no shared pack index; the UUID keeps equal filenames distinct.
  const usedPaths = new Set([packSamplePath(pack, sample, new Set(), format).toLowerCase()]);
  const result = await downloadLimiter.run(() => saveSample(sample, pack, destination, processing, format, preset,
    usedPaths, files, signal), signal);
  progress[result]++;
  progress.processed++;
  onProgress({ ...progress });
  return { progress, files };
}
