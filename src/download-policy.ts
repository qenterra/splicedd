export function isActiveDownload(status: string) {
  return status == "queued" || status == "downloading" || status == "paused";
}

/** History operations only remove terminal entries; active work stays intact. */
export function removeHistory<T extends { id: string, status: string }>(jobs: T[], id?: string): T[] {
  return jobs.filter(job => isActiveDownload(job.status) || (id != null && job.id != id));
}

/** A pack owns its output folder while it runs; individual sounds can run together. */
export function downloadJobsConflict(a: { key: string, sampleId?: string }, b: { key: string, sampleId?: string }) {
  return a.key == b.key && (!a.sampleId || !b.sampleId || a.sampleId == b.sampleId);
}
