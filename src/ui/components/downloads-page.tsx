import { friendlyDownloadError, t } from "../../i18n";
import { Button } from "@heroui/react";
import { useState } from "react";
import { Check, ChevronDown, ChevronUp, CircleAlert, Clock3, Download, Pause, Play, RotateCw, Trash2, X } from "lucide-react";

import { DownloadJob, cancelDownload, clearDownloadHistory, moveQueued, pauseDownload, removeHistoryDownload,
  removeQueued, resumeDownload, retryDownload, setQueuePaused, useDownloadQueue, useQueuePaused } from "../../download-queue";
import { EmptyState } from "./status-message";
import { packFolderName } from "../../pack-batch";

const SELECTION = { all: "Entire pack", loop: "Loops", oneshot: "One-shots" };

function DownloadRow({ job, first = false, last = false }: { job: DownloadJob, first?: boolean, last?: boolean }) {
  const progress = job.progress;
  const name = job.sample?.name.split(/[\\/]/).pop() ?? packFolderName(job.pack);
  const details = progress
    ? `${progress.processed}/${progress.total} ${t("processed")} · ${progress.saved} ${t("saved")} · ${progress.skipped} ${t("already present")} · ${progress.failed} ${t("failed")}`
    : job.status == "queued" ? t("Waiting in queue") : job.status == "downloading" ? t("Loading pack…") : "";
  const icon = job.status == "downloaded" ? <Check className="size-5 text-success" />
    : job.status == "failed" || job.status == "incomplete" ? <CircleAlert className="size-5 text-danger" />
    : job.status == "queued" ? <Clock3 className="size-5 text-muted" />
    : job.status == "paused" ? <Pause className="size-5 text-muted" /> : <Download className="size-5 text-muted" />;

  return <div className="flex gap-4 items-center border-b border-separator py-4 last:border-b-0">
    <div className="shrink-0">{icon}</div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2">
        <span className="truncate font-medium" title={name}>{name}</span>
        <span className="shrink-0 text-xs text-muted">{t(job.sample ? "Sound" : SELECTION[job.selection])} · {(job.format ?? "wav").toUpperCase()}</span>
      </div>
      <p className="text-sm text-muted">{t(job.status == "downloaded" ? "Downloaded" :
        job.status == "incomplete" ? "Incomplete" : job.status == "failed" ? "Failed" :
        job.status == "paused" ? "Paused" : job.status == "cancelled" ? "Cancelled" : details)}</p>
      {job.status == "downloading" && progress && progress.total > 0 &&
        <div className="mt-2 h-1.5 rounded-full bg-surface-tertiary overflow-hidden" role="progressbar"
          aria-label={`${t("Downloading")}: ${name}`} aria-valuenow={progress.processed} aria-valuemax={progress.total} aria-valuemin={0}>
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.min(100, 100 * progress.processed / progress.total)}%` }} />
        </div>}
      {progress && job.status != "downloading" && <p className="text-xs text-muted mt-1">{details}</p>}
      {job.error && <p className="text-xs text-danger mt-1">{friendlyDownloadError(job.error)}</p>}
      <p className="text-xs text-muted truncate mt-1" title={job.destination}>{job.destination}</p>
    </div>
    {job.status == "queued" && <div className="flex items-center gap-1">
      <Button isIconOnly size="sm" variant="ghost" isDisabled={first} aria-label={`${t("Move up")}: ${name}`}
        onClick={() => void moveQueued(job.id, -1)}><ChevronUp className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" isDisabled={last} aria-label={`${t("Move down")}: ${name}`}
        onClick={() => void moveQueued(job.id, 1)}><ChevronDown className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" aria-label={`${t("Pause")}: ${name}`}
        onClick={() => void pauseDownload(job.id)}><Pause className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" aria-label={`${t("Remove from queue")}: ${name}`}
        onClick={() => void removeQueued(job.id)}><X className="size-4" /></Button>
    </div>}
    {job.status == "downloading" && <div className="flex items-center gap-1">
      <Button isIconOnly size="sm" variant="ghost" aria-label={`${t("Pause")}: ${name}`}
        onClick={() => void pauseDownload(job.id)}><Pause className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" aria-label={`${t("Cancel")}: ${name}`}
        onClick={() => void cancelDownload(job.id)}><X className="size-4" /></Button>
    </div>}
    {job.status == "paused" && <div className="flex items-center gap-1">
      <Button isIconOnly size="sm" variant="ghost" aria-label={`${t("Resume")}: ${name}`}
        onClick={() => void resumeDownload(job.id)}><Play className="size-4" /></Button>
      <Button isIconOnly size="sm" variant="ghost" aria-label={`${t("Cancel")}: ${name}`}
        onClick={() => void cancelDownload(job.id)}><X className="size-4" /></Button>
    </div>}
    {(job.status == "failed" || job.status == "incomplete" || job.status == "cancelled") &&
      <div className="flex gap-1 items-center">
        <Button size="sm" variant="secondary" onClick={() => void retryDownload(job.id)}><RotateCw className="size-4" />{t("Retry")}</Button>
      </div>}
    {!['queued', 'downloading', 'paused'].includes(job.status) &&
      <Button isIconOnly size="sm" variant="ghost" aria-label={`${t("Remove from history")}: ${name}`}
        onClick={() => void removeHistoryDownload(job.id)}><Trash2 className="size-4" /></Button>}
  </div>;
}

export default function DownloadsPage() {
  const [tab, setTab] = useState<"active" | "completed">("active");
  const jobs = useDownloadQueue();
  const paused = useQueuePaused();
  const active = jobs.filter(job => ["downloading", "queued", "paused"].includes(job.status));
  const queued = active.filter(job => job.status == "queued");
  const history = jobs.filter(job => !["downloading", "queued", "paused"].includes(job.status)).reverse();

  return <div className="library-panel flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6">
    <div className="flex justify-between items-start gap-3 flex-wrap">
      <h1 className="text-lg font-semibold">{t("Downloads")}</h1>
      <div className="flex gap-1" role="group" aria-label={t("Download status")}>
        {(["active", "completed"] as const).map(value => <button key={value} type="button" aria-pressed={tab == value} onClick={() => setTab(value)}
          className={`px-3 py-2 rounded-lg text-sm cursor-pointer ${tab == value ? "bg-surface-tertiary font-medium" : "text-muted hover:bg-surface-secondary"}`}>
          {value == "active" ? `${t("Active")} · ${active.length}` : `${t("Completed")} · ${history.length}`}
        </button>)}
      </div>
    </div>
    {tab == "active" ? <section className="mt-5">
      {active.length ? <><div className="flex items-center justify-between gap-3"><h2 className="text-sm font-medium text-muted">{t("Queue")} · {active.length}{paused ? ` · ${t("Paused")}` : ""}</h2>
        <Button size="sm" variant="secondary" onClick={() => void setQueuePaused(!paused)}>{paused ? <Play className="size-4" /> : <Pause className="size-4" />}{t(paused ? "Resume" : "Pause")}</Button></div>
        {active.map(job => <DownloadRow key={job.id} job={job} first={queued[0]?.id == job.id} last={queued[queued.length - 1]?.id == job.id} />)}</>
        : <EmptyState icon={Download} detail={t("Downloads you start will appear here.")}>{t("No active downloads.")}</EmptyState>}
    </section> : <section className="mt-5">
      {history.length ? <><div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-medium text-muted">{t("History")} · {history.length}</h2>
        <p className="text-xs text-muted mt-1">{t("Removing history keeps downloaded files.")}</p></div>
        <Button size="sm" variant="ghost" onClick={() => void clearDownloadHistory()}><Trash2 className="size-4" />{t("Clear history")}</Button></div>
        {history.map(job => <DownloadRow key={job.id} job={job} />)}</> : <EmptyState icon={Check}>{t("No completed downloads yet.")}</EmptyState>}
    </section>}
  </div>;
}
