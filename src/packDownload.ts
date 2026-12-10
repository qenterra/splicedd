import { fetch } from "@tauri-apps/plugin-http";

import type { ProcessingMode } from "./config";
import { concatBytes, readBody } from "./download";
import { createLogger, shortUrl } from "./log";
import { checkFileExists, writeSampleFile } from "./native";
import { packSamplePath, processPackSamples } from "./packBatch";
import type { PackDownloadProgress, PackDownloadSelection } from "./packBatch";
import { encodeSample } from "./sampleExport";
import { SpliceSample, SpliceSamplePack, createSearchRequest } from "./splice/api";
import { SpliceAudioDecoder } from "./splice/decoder";
import { searchAssets } from "./splice/request";

const log = createLogger("pack-download");

/** Saves every sample from the pack into a named subfolder of the chosen directory. */
export async function downloadPack(
  pack: SpliceSamplePack, destination: string, selection: PackDownloadSelection, processing: ProcessingMode,
  onProgress: (progress: PackDownloadProgress) => void, signal?: AbortSignal
) {
  const usedPaths = new Set<string>();
  const files: string[] = [];

  async function loadPage(page: number) {
    signal?.throwIfAborted();
    const payload = createSearchRequest("");
    payload.variables.parent_asset_uuid = pack.uuid;
    payload.variables.parent_asset_type = "pack";
    payload.variables.page = page;
    if (selection != "all")
      payload.variables.asset_category_slug = selection;
    return await searchAssets<SpliceSample>(payload, log.span("search", { pack: pack.name, page }));
  }

  async function saveSample(sample: SpliceSample): Promise<"saved" | "skipped"> {
    signal?.throwIfAborted();
    const relativePath = packSamplePath(pack, sample, usedPaths);
    const span = log.span("save", { sample: sample.name, uuid: sample.uuid, relativePath });

    try {
      if (await checkFileExists(destination, relativePath)) {
        files.push(relativePath);
        span.end("already exists");
        return "skipped";
      }

      const preview = sample.files.find(file => file.asset_file_type_slug == "preview_mp3");
      if (preview == null)
        throw new Error("The sample has no preview");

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
      const wav = await encodeSample(mp3, sample, processing, span);
      signal?.throwIfAborted();
      await writeSampleFile(destination, relativePath, wav);
      files.push(relativePath);
      span.end("saved", { bytes: wav.byteLength });
      return "saved";
    }
    catch (err) {
      span.fail(err);
      throw err;
    }
  }

  const progress = await processPackSamples(loadPage, saveSample, onProgress, signal);
  return { progress, files };
}
