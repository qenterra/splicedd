import { t } from "../../i18n";
import { ChordType, MusicKey, relativeKey } from "../../splice/entities";

const KEYS: MusicKey[] = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export default function KeyScaleSelection({ selectedKey, selectedChord, onKeySet, onChordSet }: {
  selectedKey: MusicKey | null, selectedChord: ChordType | null,
  onKeySet: (key: MusicKey | null) => void, onChordSet: (chord: ChordType | null) => void
}) {
  const selectedStyle = (selected: boolean) => selected
    ? "bg-foreground text-background font-semibold" : "bg-surface-secondary text-foreground hover:bg-surface-tertiary";
  return <div className="w-72 max-w-[calc(100vw-4rem)] space-y-4">
    <div><p className="mb-2 text-xs font-medium text-muted">{t("Key")}</p>
      <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={t("Key")}>
        {KEYS.map(key => <button key={key} type="button" aria-pressed={selectedKey == key}
          className={`h-9 rounded-lg text-sm transition-colors cursor-pointer ${selectedStyle(selectedKey == key)}`}
          onClick={() => onKeySet(selectedKey == key ? null : key)}>{key.replace("#", "♯")}</button>)}
      </div>
    </div>
    <div><p className="mb-2 text-xs font-medium text-muted">{t("Scale")}</p>
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={t("Scale")}>
        {(["major", "minor"] as const).map(chord => <button key={chord} type="button" aria-pressed={selectedChord == chord}
          className={`h-9 rounded-lg text-sm transition-colors cursor-pointer ${selectedStyle(selectedChord == chord)}`}
          onClick={() => onChordSet(selectedChord == chord ? null : chord)}>{t(chord == "major" ? "Major" : "Minor")}</button>)}
      </div>
    </div>
    {(selectedKey || selectedChord) && <div className="flex items-center justify-between gap-2 border-t border-separator pt-3">
      {selectedKey && selectedChord ? <button type="button" className="text-sm text-muted hover:text-foreground cursor-pointer" onClick={() => {
        const rel = relativeKey(selectedKey, selectedChord); onKeySet(rel.key); onChordSet(rel.chord);
      }}>{t("Make relative")}</button> : <span />}
      <button type="button" className="text-sm text-muted hover:text-foreground cursor-pointer" onClick={() => { onChordSet(null); onKeySet(null); }}>{t("Clear")}</button>
    </div>}
  </div>;
}
