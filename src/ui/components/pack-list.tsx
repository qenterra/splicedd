import { t } from "../../i18n";
import { useRef } from "react";

import { SpliceSamplePack } from "../../splice/api";
import { PackSearch } from "../pack-search";
import ResultPagination from "./result-pagination";
import StatusMessage, { LoadingState } from "./status-message";
import TagPills from "./tag-pills";
import PackDownloadButton from "./pack-download-button";
import FavoriteButton from "./favorite-button";
import CollectionButton from "./collection-button";

/**
 * Provides a view of the packs found by the given search, alongside genres to filter them by.
 */
export default function PackList({ search, onPackOpen, onProviderOpen }: {
  search: PackSearch,
  onPackOpen: (pack: SpliceSamplePack) => void,
  onProviderOpen: (pack: SpliceSamplePack) => void
}) {
  const container = useRef<HTMLDivElement | null>(null);

  const { results, loading, error } = search;
  const knownGenres = results?.genres ?? [];

  function changePage(page: number) {
    search.setPage(page);
    container.current?.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }

  // When there's nothing to display, this needs to be around for the user to be able to leave the page.
  const pagination = <ResultPagination currentPage={search.page} totalPages={results?.totalPages ?? 0} onChange={changePage} />;

  return (<>
    { (knownGenres.length > 0 || search.genres.length > 0) &&
      <TagPills
        tags={knownGenres} selected={search.genres} onToggle={search.toggleGenre}
        expandLabel={t("Show all genres")} collapseLabel={t("Show fewer genres")}
      />
    }

    { error != null
      ? <>
          <StatusMessage>{t("Something went wrong while searching.")}</StatusMessage>
          { search.page > 1 && pagination }
        </>
      : results == null
      ? <LoadingState layout="cards">{t("Looking for packs...")}</LoadingState>
      : results.packs.length == 0
      ? <>
          <StatusMessage>{t("Couldn't find any packs. Try changing your query and genres.")}</StatusMessage>
          { pagination }
        </>
      : <div ref={container}
          className="library-panel flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6 flex flex-col gap-6"
        >
          <div className={`flex-1 grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] content-start gap-3
                          transition-opacity duration-150 ${loading ? "opacity-50 pointer-events-none" : ""}`}
          >
            { results.packs.map(x => <PackCard key={x.uuid} pack={x} onOpen={() => onPackOpen(x)} onProviderOpen={onProviderOpen} />) }
          </div>

          { pagination }
        </div>
    }
  </>);
}

export function PackCard({ pack, onOpen, onProviderOpen }: {
  pack: SpliceSamplePack,
  onOpen: () => void,
  onProviderOpen?: (pack: SpliceSamplePack) => void
}) {
  const cover = pack.files.find(x => x.asset_file_type_slug == "cover_image")?.url ?? "img/missing-cover.png";

  return (
    <div className="library-row min-w-0 h-full flex flex-col hover:bg-surface-secondary">
    <button
      type="button"
      onClick={onOpen}
      title={pack.name}
      className="library-row flex flex-col gap-2 p-2 min-w-0 text-left select-none cursor-pointer transition-colors"
    >
      <span className="relative block w-full">
        <img src={cover} alt="" loading="lazy" draggable={false} className="w-full aspect-square rounded-lg object-cover bg-surface-tertiary" />
        {pack.main_genre && <span className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-black/65 px-2.5 py-1 text-xs leading-4 text-white backdrop-blur-sm">{pack.main_genre}</span>}
      </span>

      <span className="flex flex-col w-full min-w-0">
        <span className="line-clamp-2 min-h-[2.5rem] wrap-break-word font-medium leading-snug">{pack.name}</span>
      </span>
    </button>
    {pack.provider && (onProviderOpen ? <button type="button" className="text-left truncate text-sm text-muted px-2 hover:text-foreground cursor-pointer" onClick={() => onProviderOpen(pack)}>{pack.provider.name}</button> : <span className="truncate text-sm text-muted px-2">{pack.provider.name}</span>)}
    <div className="mt-auto flex flex-wrap items-center gap-1 p-2">
      <div className="min-w-[7.5rem] flex-[1_1_7.5rem]"><PackDownloadButton pack={pack} compact /></div>
      <div className="ml-auto flex shrink-0 items-center gap-1"><FavoriteButton kind="pack" item={pack} /><CollectionButton kind="packs" items={[pack]} /></div>
    </div>
    </div>
  );
}
