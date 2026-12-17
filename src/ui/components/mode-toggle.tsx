import { t } from "../../i18n";
import { AudioLines, Download, Heart, Package, Settings } from "lucide-react";

export type BrowsingMode = "samples" | "packs" | "favorites" | "downloads" | "settings";

const ITEMS = [
  { id: "samples", label: "Sounds", icon: AudioLines },
  { id: "packs", label: "Packs", icon: Package },
  { id: "favorites", label: "Favorites", icon: Heart },
  { id: "downloads", label: "Downloads", icon: Download },
  { id: "settings", label: "Settings", icon: Settings }
] as const;

export default function ModeToggle({ mode, onChange }: { mode: BrowsingMode, onChange: (mode: BrowsingMode) => void }) {
  return <nav aria-label={t("Library")} className="flex flex-1 flex-col gap-1">
    {ITEMS.map(({ id, label, icon: Icon }) => <button key={id} type="button" title={t(label)} aria-label={t(label)}
      aria-current={mode == id ? "page" : undefined} onClick={() => onChange(id)}
      className={`nav-action flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left cursor-pointer ${id == "settings" ? "mt-auto" : ""}
        ${mode == id ? "bg-surface-secondary font-medium text-foreground" : "text-muted hover:bg-surface-secondary hover:text-foreground"}`}>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="hidden md:inline">{t(label)}</span>
    </button>)}
  </nav>;
}
