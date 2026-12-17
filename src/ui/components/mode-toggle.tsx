import { t } from "../../i18n";
import { useDownloadQueue } from "../../download-queue";
import { AudioLines, Download, FolderHeart, Heart, Package, Settings } from "lucide-react";

export type BrowsingMode = "samples" | "packs" | "favorites" | "collections" | "provider" | "pack" | "downloads" | "settings";

const ITEMS = [
  { id: "samples", label: "Sounds", icon: AudioLines },
  { id: "packs", label: "Packs", icon: Package },
  { id: "favorites", label: "Favorites", icon: Heart },
  { id: "collections", label: "Collections", icon: FolderHeart },
  { id: "downloads", label: "Downloads", icon: Download },
  { id: "settings", label: "Settings", icon: Settings }
] as const;

export default function ModeToggle({ mode, onChange }: { mode: BrowsingMode, onChange: (mode: BrowsingMode) => void }) {
  const jobs = useDownloadQueue().filter(job => ["queued", "downloading", "paused"].includes(job.status));
  const allKnown = jobs.length > 0 && jobs.every(job => (job.progress?.total ?? 0) > 0);
  const total = jobs.reduce((sum, job) => sum + (job.progress?.total ?? 0), 0);
  const processed = jobs.reduce((sum, job) => sum + (job.progress?.processed ?? 0), 0);
  const percent = total ? Math.min(100, Math.round(processed / total * 100)) : 0;
  const paused = jobs.length > 0 && jobs.every(job => job.status == "paused");
  return <nav aria-label={t("Library")} className="flex flex-1 flex-col gap-1">
    {ITEMS.map(({ id, label, icon: Icon }) => <button key={id} type="button" title={t(label)} aria-label={t(label)}
      aria-current={mode == id ? "page" : undefined} onClick={() => onChange(id)}
      className={`nav-action flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left cursor-pointer ${id == "settings" ? "mt-auto" : ""}
        ${mode == id ? "bg-surface-secondary font-medium text-foreground" : "text-muted hover:bg-surface-secondary hover:text-foreground"}`}>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="hidden md:inline">{t(label)}</span>
      {id == "downloads" && jobs.length > 0 && <span className="ml-auto flex items-center gap-1.5" role="progressbar"
        aria-label={t(paused ? "Paused" : "Downloads in progress")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={allKnown ? percent : undefined}>
        <svg viewBox="0 0 20 20" className={`size-4 ${!allKnown && !paused ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true">
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            strokeDasharray={`${allKnown ? percent * 0.50265 : 13} 50.265`} transform="rotate(-90 10 10)" />
        </svg><span className="hidden md:inline text-xs tabular-nums">{allKnown ? `${percent}%` : jobs.length}</span>
      </span>}
    </button>)}
  </nav>;
}
