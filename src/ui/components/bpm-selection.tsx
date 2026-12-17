import { t } from "../../i18n";
import { useState } from "react";
import { Button } from "@heroui/react";

export type BpmFilterType = "exact" | "range";
export interface BpmFilter { minBpm?: number; maxBpm?: number; bpm?: string; }
const MIN_BPM = 1;
const MAX_BPM = 300;
function parseBpmInput(value: string): number | null {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : Math.min(Math.max(parsed, MIN_BPM), MAX_BPM);
}

export default function BpmSelection({ bpmType, bpm, onSave, onClear }: {
  bpmType: BpmFilterType, bpm: BpmFilter | undefined,
  onSave: (type: BpmFilterType, bpm: BpmFilter) => void, onClear: () => void
}) {
  const [tab, setTab] = useState<BpmFilterType>(bpmType);
  const [minBpm, setMinBpm] = useState<number | null>(bpm?.minBpm ?? null);
  const [maxBpm, setMaxBpm] = useState<number | null>(bpm?.maxBpm ?? null);
  const [exactBpm, setExactBpm] = useState<number | null>(bpm?.bpm ? parseBpmInput(bpm.bpm) : null);
  const canSave = tab == "exact" ? exactBpm != null : minBpm != null || maxBpm != null;
  function save() {
    if (tab == "exact" && exactBpm != null) onSave("exact", { bpm: String(exactBpm) });
    if (tab == "range") {
      const [min, max] = [minBpm ?? MIN_BPM, maxBpm ?? MAX_BPM].sort((a, b) => a - b);
      onSave("range", { minBpm: min, maxBpm: max });
    }
  }
  function input(label: string, value: number | null, set: (value: number | null) => void) {
    return <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-xs font-medium text-muted">{label}
      <input type="number" min={MIN_BPM} max={MAX_BPM} value={value ?? ""} onChange={event => set(parseBpmInput(event.target.value))}
        placeholder="—" className="tempo-input h-10 w-full rounded-lg px-3 text-sm outline-none" />
    </label>;
  }
  return <div className="w-72 max-w-[calc(100vw-4rem)]">
    <p className="mb-3 text-sm font-semibold">{t("Tempo")}</p>
    <div role="group" aria-label={t("BPM filter type")} className="grid grid-cols-2 gap-1 rounded-xl bg-surface-secondary p-1">
      {(["range", "exact"] as const).map(value => <button type="button" key={value} aria-pressed={tab == value}
        onClick={() => setTab(value)} className={`h-8 rounded-lg text-sm cursor-pointer transition-colors ${tab == value ? "bg-surface-tertiary font-medium text-foreground" : "text-muted hover:text-foreground"}`}>
        {t(value == "range" ? "Range" : "Exact")}</button>)}
    </div>
    <div className="mt-4 flex gap-3">{tab == "range" ? <>{input(t("Minimum BPM"), minBpm, setMinBpm)}{input(t("Maximum BPM"), maxBpm, setMaxBpm)}</> : input(t("Exact BPM"), exactBpm, setExactBpm)}</div>
    <div className="mt-5 px-1">
      {tab == "range" ? <div className="space-y-3">
        <input type="range" className="tempo-slider" aria-label={t("Minimum BPM")} min={MIN_BPM} max={MAX_BPM} value={minBpm ?? MIN_BPM} onChange={event => setMinBpm(Number(event.target.value))} />
        <input type="range" className="tempo-slider" aria-label={t("Maximum BPM")} min={MIN_BPM} max={MAX_BPM} value={maxBpm ?? MAX_BPM} onChange={event => setMaxBpm(Number(event.target.value))} />
      </div> : <input type="range" className="tempo-slider" aria-label={t("Exact BPM")} min={MIN_BPM} max={MAX_BPM} value={exactBpm ?? MIN_BPM} onChange={event => setExactBpm(Number(event.target.value))} />}
      <div className="mt-2 flex justify-between text-xs text-muted"><span>{MIN_BPM}</span><span>{MAX_BPM}</span></div>
    </div>
    <div className="mt-4 flex items-center justify-between border-t border-separator pt-3">
      <Button size="sm" variant="ghost" onClick={onClear}>{t("Clear")}</Button>
      <Button size="sm" variant="secondary" isDisabled={!canSave} onClick={save}>{t("Save")}</Button>
    </div>
  </div>;
}
