import { t } from "../../i18n";
import { useState } from "react";
import { Heart } from "lucide-react";
import { useFavorites } from "../../favorites";
import type { SpliceSamplePack } from "../../splice/api";
import type { SpliceTag } from "../../splice/entities";
import type { PlaybackController } from "../playback";
import { PackCard } from "./pack-list";
import SampleListEntry from "./sample-list-entry";

export default function FavoritesPage({ playback, onPackOpen, onTagClick }: {
  playback: PlaybackController, onPackOpen: (pack: SpliceSamplePack) => void, onTagClick: (tag: SpliceTag) => void
}) {
  const { packs, samples } = useFavorites();
  const [tab, setTab] = useState<"samples" | "packs">("samples");
  return <section className="library-panel flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6">
    <div className="flex items-start justify-between gap-4 flex-wrap">
      <div><h1 className="text-lg font-semibold">{t("Favorites")}</h1>
        <p className="text-sm text-muted mt-1">{t("Sounds and packs saved on this device.")}</p></div>
      <div className="flex gap-1" role="group" aria-label={t("Favorite type")}>
        {(["samples", "packs"] as const).map(value => <button key={value} type="button"
          aria-pressed={tab == value} onClick={() => { playback.stop(); setTab(value); }}
          className={`px-3 py-2 rounded-lg text-sm cursor-pointer ${tab == value ? "bg-surface-tertiary font-medium" : "text-muted hover:bg-surface-secondary"}`}>
          {value == "samples" ? `${t("Sounds")} · ${samples.length}` : `${t("Packs")} · ${packs.length}`}
        </button>)}
      </div>
    </div>
    {tab == "samples" ? samples.length ? <div className="mt-5">
      {samples.map(sample => <SampleListEntry key={sample.uuid} sample={sample} playback={playback} onPackClick={onPackOpen} onTagClick={onTagClick} />)}
    </div> : <Empty kind="sounds" /> : packs.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3 mt-5">
      {packs.map(pack => <PackCard key={pack.uuid} pack={pack} onOpen={() => onPackOpen(pack)} />)}
    </div> : <Empty kind="packs" />}
  </section>;
}

function Empty({ kind }: { kind: string }) {
  return <div className="flex flex-col items-center text-center gap-3 py-20 text-muted">
    <Heart className="size-7" aria-hidden="true" />
    <p>{t(kind == "sounds" ? "No favorite sounds yet. Use the heart to save them here." : "No favorite packs yet. Use the heart to save them here.")}</p>
  </div>;
}
