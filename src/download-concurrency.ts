import { cfg } from "./config";
import { DownloadLimiter } from "./download-limiter";

export function downloadLimit() {
  return Math.max(1, Math.min(8, Math.floor(Number(cfg().concurrentDownloads) || 3)));
}

export const downloadLimiter = new DownloadLimiter(downloadLimit);
