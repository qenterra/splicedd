import { Button } from "@heroui/react";
import { Check, ChevronDown, ChevronUp, CircleAlert, Clock3, Download, Pause, Play, RotateCw, X } from "lucide-react";

import { DownloadJob, cancelDownload, moveQueued, pauseDownload, removeFailedDownload, removeManualMark,
  removeQueued, resumeDownload, retryDownload, setQueuePaused, useDownloadQueue, useQueuePaused } from "../../downloadQueue";
import { packFolderName } from "../../packBatch";

const SELECTION = { all: "Entire pack", loop: "Loops", oneshot: "One-shots" };

function DownloadRow({ job, first = false, last = false }: { job: DownloadJob, first?: boolean, last?: boolean }) {
  const progress = job.progress;
  const details = progress
    ? `${progress.processed}/${progress.total} processed · ${progress.saved} saved · ${progress.skipped} already present · ${progress.failed} failed`
    : job.status == "queued" ? "Waiting in queue" : job.status == "downloading" ? "Loading pack…" : "";
  const icon = job.status == "downloaded" ? <Check className="size-5 text-success" />
    : job.status == "failed" || job.status == "incomplete" ? <CircleAlert className="size-5 text-danger" />
    : job.status == "queued" ? <Clock3 className="size-5 text-muted" />
    : job.status == "paused" ? <Pause className="size-5 text-muted" /> : <Download className="size-5 text-muted" />;

  return <div className="flex gap-4 items-center border-b border-separator py-4 last:border-b-0">
    <div className="shrink-0">{icon}</div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2">
        <span className="truncate font-medium" title={packFolderName(job.pack)}>{packFolderName(job.pack)}</span>
        <span className="shrink-0 text-xs text-muted">{SELECTION[job.selection]}</span>
      </div>
      <p className="text-sm text-muted">{job.manual ? "Marked as downloaded" : job.status == "downloaded" ? "Downloaded" :
        job.status == "incomplete" ? "Incomplete" : job.status == "failed" ? "Failed" :
        job.status == "paused" ? "Paused" : job.status == "cancelled" ? "Cancelled" : details}</p>
      {job.status == "downloading" && progress && progress.total > 0 &&
        <div className="mt-2 h-1.5 rounded-full bg-surface-tertiary overflow-hidden" role="progressbar"
          aria-label={`Downloading ${job.pack.name}`} aria-valuenow={progress.processed} aria-valuemax={progress.total} aria-valuemin={0}>
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.min(100, 100 * progress.processed / progress.total)}%` }} />
        </div>}
      {progress && job.status != "downloading" && <p className="text-xs text-muted mt-1">{details}</p>}
      {job.error && <p className="text-xs text-danger mt-1">{job.error}</p>}
      <p className="text-xs text-muted truncate mt-1" title={job.destination}>{job.destination}</p>
    </div>
    {job.status == "queued" && <div className="flex items-center gap-1">
      <Button isIconOnly size="sm" variant="ghost" isDisabled={first} aria-label={`Move ${job.pack.name} up`}
        onClick={() => void moveQueued(job.id, -1)}><ChevronUp className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" isDisabled={last} aria-label={`Move ${job.pack.name} down`}
        onClick={() => void moveQueued(job.id, 1)}><ChevronDown className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" aria-label={`Pause ${job.pack.name}`}
        onClick={() => void pauseDownload(job.id)}><Pause className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" aria-label={`Remove ${job.pack.name} from queue`}
        onClick={() => void removeQueued(job.id)}><X className="size-4" /></Button>
    </div>}
    {job.status == "downloading" && <div className="flex items-center gap-1">
      <Button isIconOnly size="sm" variant="ghost" aria-label={`Pause ${job.pack.name}`}
        onClick={() => void pauseDownload(job.id)}><Pause className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" aria-label={`Cancel ${job.pack.name}`}
        onClick={() => void cancelDownload(job.id)}><X className="size-4" /></Button>
    </div>}
    {job.status == "paused" && <div className="flex items-center gap-1">
      <Button isIconOnly size="sm" variant="ghost" aria-label={`Resume ${job.pack.name}`}
        onClick={() => void resumeDownload(job.id)}><Play className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" aria-label={`Cancel ${job.pack.name}`}
        onClick={() => void cancelDownload(job.id)}><X className="size-4" /></Button>
    </div>}
    {(job.status == "failed" || job.status == "incomplete" || job.status == "cancelled") &&
      <div className="flex gap-1 items-center">
        <Button size="sm" variant="secondary" onClick={() => void retryDownload(job.id)}><RotateCw className="size-4" />Retry</Button>
        <Button isIconOnly size="sm" variant="ghost" aria-label={`Remove failed download ${job.pack.name} from history`}
          onClick={() => void removeFailedDownload(job.id)}><X className="size-4" /></Button>
      </div>}
    {job.manual && <Button isIconOnly size="sm" variant="ghost" aria-label={`Remove manual mark for ${job.pack.name}`}
      onClick={() => void removeManualMark(job.id)}><X className="size-4" /></Button>}
  </div>;
}

export default function DownloadsPage() {
  const jobs = useDownloadQueue();
  const paused = useQueuePaused();
  const active = jobs.filter(job => ["downloading", "queued", "paused"].includes(job.status));
  const queued = active.filter(job => job.status == "queued");
  const history = jobs.filter(job => !["downloading", "queued", "paused"].includes(job.status)).reverse();

  return <div className="flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6 rounded-3xl">
    <div className="flex justify-between items-center gap-3">
      <h1 className="text-lg font-semibold">Downloads</h1>
      {active.length > 0 && <Button size="sm" variant="secondary" onClick={() => void setQueuePaused(!paused)}>
        {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        {paused ? "Resume queue" : "Pause after current"}
      </Button>}
    </div>
    {jobs.length == 0 ? <p className="text-sm text-muted mt-4">Your downloads will appear here. Choose a pack to add it to the queue.</p> : <>
      {active.length > 0 && <section className="mt-5"><h2 className="text-sm font-medium text-muted">Queue · {active.length}{paused ? " · Paused" : ""}</h2>
        {active.map(job => <DownloadRow key={job.id} job={job}
          first={queued[0]?.id == job.id} last={queued[queued.length - 1]?.id == job.id} />)}</section>}
      {history.length > 0 && <section className="mt-5"><h2 className="text-sm font-medium text-muted">History</h2>
        {history.map(job => <DownloadRow key={job.id} job={job} />)}</section>}
    </>}
  </div>;
}
