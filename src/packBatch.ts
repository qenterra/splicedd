import type { SpliceSample, SpliceSearchResponse } from "./splice/api";

type SamplePage = SpliceSearchResponse["data"]["assetsSearch"];

export interface PackDownloadProgress {
  processed: number;
  total: number;
  saved: number;
  skipped: number;
  failed: number;
}

export type PackDownloadSelection = "all" | "loop" | "oneshot";

/** A full pack covers both selections; separate completed selections cover the full pack too. */
export function isPackDownloaded(
  pack: { uuid: string }, selection: PackDownloadSelection, destination: string,
  jobs: { pack: { uuid: string }, selection: PackDownloadSelection, destination: string, status: string }[]
) {
  const completed = jobs.filter(job => job.pack.uuid == pack.uuid && job.destination == destination && job.status == "downloaded");
  return completed.some(job => job.selection == "all" || job.selection == selection) ||
    (selection == "all" && completed.some(job => job.selection == "loop") && completed.some(job => job.selection == "oneshot"));
}

/** Processes every page of a pack, including packs larger than a single search result. */
export async function processPackSamples(
  loadPage: (page: number) => Promise<SamplePage>,
  processSample: (sample: SpliceSample) => Promise<"saved" | "skipped">,
  onProgress: (progress: PackDownloadProgress) => void,
  signal?: AbortSignal
): Promise<PackDownloadProgress> {
  const progress: PackDownloadProgress = { processed: 0, total: 0, saved: 0, skipped: 0, failed: 0 };
  const seen = new Set<string>();
  let totalPages = 1;

  for (let page = 1; page <= totalPages; page++) {
    signal?.throwIfAborted();
    const data = await loadPage(page);
    signal?.throwIfAborted();
    if (page == 1) {
      totalPages = data.pagination_metadata.totalPages;
      progress.total = data.response_metadata.records;
      onProgress({ ...progress });
    }

    if (data.pagination_metadata.currentPage != page)
      throw new Error(`Splice returned page ${data.pagination_metadata.currentPage} instead of ${page}`);

    for (const sample of data.items) {
      signal?.throwIfAborted();
      if (seen.has(sample.uuid))
        continue;

      seen.add(sample.uuid);
      try {
        const result = await processSample(sample);
        progress[result]++;
      }
      catch {
        signal?.throwIfAborted();
        progress.failed++;
      }
      signal?.throwIfAborted();
      progress.processed++;
      onProgress({ ...progress });
    }
  }

  signal?.throwIfAborted();

  if (progress.processed < progress.total)
    throw new Error(`Splice returned only ${progress.processed} of ${progress.total} samples`);

  return progress;
}

function safeSegment(value: string) {
  let segment = value.replace(/[<>:"|?*\\/\x00-\x1f]/g, "_").trim().replace(/[. ]+$/g, "");
  if (segment == "" || segment == "." || segment == "..")
    segment = "_";
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(segment))
    segment = `_${segment}`;
  return segment;
}

/** Keeps the pack's folder structure while preventing names from escaping the chosen folder. */
export function packFolderName(pack: { name: string, provider?: { name: string } | null }) {
  return `${safeSegment(pack.provider?.name?.trim() || "Unknown artist")} - ${safeSegment(pack.name)}`;
}

export function packSamplePath(pack: { name: string, provider?: { name: string } | null }, sample: Pick<SpliceSample, "name" | "uuid" | "asset_category_slug">, usedPaths: Set<string>) {
  return samplePath([packFolderName(pack), sample.asset_category_slug == "loop" ? "loops" : "one-shots"], sample.name, sample.uuid, usedPaths);
}

/** Old versions saved directly under the pack name. Used to recognize existing downloads. */
export function legacyPackSamplePath(packName: string, sampleName: string, uuid: string, usedPaths: Set<string>) {
  return samplePath([safeSegment(packName)], sampleName, uuid, usedPaths);
}

export function legacyPackFolderName(packName: string) {
  return safeSegment(packName);
}

function samplePath(folders: string[], sampleName: string, uuid: string, usedPaths: Set<string>) {
  const parts = sampleName.split(/[\\/]/).filter(Boolean).map(safeSegment);
  if (parts.length == 0)
    parts.push("_");
  let filename = parts.pop()!;
  if (!/\.wav$/i.test(filename))
    filename += ".wav";

  const parent = [...folders, ...parts].join("/");
  let relativePath = `${parent}/${filename}`;
  for (let collision = 0; usedPaths.has(relativePath.toLowerCase()); collision++) {
    const suffix = safeSegment(uuid);
    relativePath = `${parent}/${filename.slice(0, -4)}-${suffix}${collision || ""}.wav`;
  }
  usedPaths.add(relativePath.toLowerCase());
  return relativePath;
}
