import { t } from "../../i18n";
import { useMemo, useState } from "react";
import { Heart } from "lucide-react";
import { useFavorites } from "../../favorites";
import { type SpliceSample, type SpliceSamplePack } from "../../splice/api";
import type { SpliceTag } from "../../splice/entities";
import type { PlaybackController } from "../playback";
import { PackCard } from "./pack-list";
import SampleListEntry from "./sample-list-entry";
import { EmptyState } from "./status-message";
import { hasSampleFilters, matchesSampleFilters } from "../scoped-search";
import type { SampleSearchParams } from "../sample-search";
import { usePackSampleSearch } from "../use-pack-sample-search";


export default function FavoritesPage({ playback, onPackOpen, onTagClick, onProviderOpen, query, filters, genres }: {
  query: string, filters: SampleSearchParams, genres: SpliceTag[], playback: PlaybackController, onPackOpen: (pack: SpliceSamplePack) => void, onProviderOpen: (pack: SpliceSamplePack) => void, onTagClick: (tag: SpliceTag) => void
}) {
  const { packs, samples } = useFavorites();
  const [tab, setTab] = useState<"samples" | "packs">("samples");
  const term = query.trim().toLocaleLowerCase();
  const filtered = hasSampleFilters(filters);
  const genreNames = filters.genres.map(id => genres.find(genre => genre.uuid == id)?.label.toLocaleLowerCase()).filter(Boolean);
  const localSamples = useMemo(() => samples.filter(sample => matchesSampleFilters(sample, filters) && [sample.name, ...sample.tags.map(tag => tag.label)].some(value => value.toLocaleLowerCase().includes(term))), [samples, term, filters]);
  const matchingPacks = useMemo(() => packs.filter(pack => (!genreNames.length || genreNames.includes(pack.main_genre?.toLocaleLowerCase())) && [pack.name, pack.provider?.name ?? "", pack.main_genre ?? ""].some(value => value.toLocaleLowerCase().includes(term))), [packs, term, filters, genres]);

  const { found, searching, searchError } = usePackSampleSearch(packs, query, filters, tab == "samples");

  const visibleSamples = useMemo(() => {
    const unique = new Map<string, SpliceSample>();
    [...localSamples, ...((term || filtered) ? found : [])].forEach(sample => unique.set(sample.uuid, sample));
    return [...unique.values()];
  }, [localSamples, found, term, filtered]);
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
    {tab == "samples" && (term || filtered) && <p className="mt-2 text-xs text-muted">{t("Search includes sounds in your favorite packs.")}</p>}
    {searching && tab == "samples" && <p role="status" className="mt-4 text-sm text-muted">{t("Searching favorite packs...")}</p>}
    {searchError && tab == "samples" && <p role="status" className="mt-4 text-sm text-danger">{t("Some favorite packs couldn't be searched. Try again.")}</p>}
    {tab == "samples" ? visibleSamples.length ? <div className="mt-4">
      {visibleSamples.map(sample => <SampleListEntry key={sample.uuid} sample={sample} playback={playback} onPackClick={onPackOpen} onTagClick={onTagClick} />)}
    </div> : !searching && <EmptyState icon={Heart}>{t(term || filtered ? "No matching favorites." : "No favorite sounds yet. Use the heart to save them here.")}</EmptyState> : matchingPacks.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3 mt-5">
      {matchingPacks.map(pack => <PackCard key={pack.uuid} pack={pack} onOpen={() => onPackOpen(pack)} onProviderOpen={onProviderOpen} />)}
    </div> : <EmptyState icon={Heart}>{t(term || filtered ? "No matching favorites." : "No favorite packs yet. Use the heart to save them here.")}</EmptyState>}
  </section>;
}
