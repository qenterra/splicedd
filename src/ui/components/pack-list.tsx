import { t } from "../../i18n";
import { useRef } from "react";

import { SpliceSamplePack } from "../../splice/api";
import { PackSearch } from "../pack-search";
import ResultPagination from "./result-pagination";
import StatusMessage from "./status-message";
import TagPills from "./tag-pills";
import PackDownloadButton from "./pack-download-button";
import FavoriteButton from "./favorite-button";

/**
 * Provides a view of the packs found by the given search, alongside genres to filter them by.
 */
export default function PackList({ search, onPackOpen }: {
  search: PackSearch,
  onPackOpen: (pack: SpliceSamplePack) => void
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
      ? <StatusMessage>{t("Looking for packs...")}</StatusMessage>
      : results.packs.length == 0
      ? <>
          <StatusMessage>{t("Couldn't find any packs. Try changing your query and genres.")}</StatusMessage>
          { pagination }
        </>
      : <div ref={container}
          className="library-panel flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6 flex flex-col gap-6"
        >
          <div className={`flex-1 grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] content-start gap-x-2 gap-y-4
                          transition-opacity duration-150 ${loading ? "opacity-50 pointer-events-none" : ""}`}
          >
            { results.packs.map(x => <PackCard key={x.uuid} pack={x} onOpen={() => onPackOpen(x)} />) }
          </div>

          { pagination }
        </div>
    }
  </>);
}

export function PackCard({ pack, onOpen }: {
  pack: SpliceSamplePack,
  onOpen: () => void
}) {
  const cover = pack.files.find(x => x.asset_file_type_slug == "cover_image")?.url ?? "img/missing-cover.png";

  return (
    <div className="library-row min-w-0 flex flex-col hover:bg-surface-secondary">
    <button
      type="button"
      onClick={onOpen}
      title={pack.name}
      className="library-row flex flex-col gap-2 p-2 min-w-0 text-left select-none cursor-pointer transition-colors"
    >
      <img
        src={cover} alt="" loading="lazy" draggable={false}
        className="w-full aspect-square rounded-lg object-cover bg-surface-tertiary"
      />

      <span className="flex flex-col w-full min-w-0">
        <span className="line-clamp-2 wrap-break-word font-medium leading-snug">{pack.name}</span>
        { pack.provider != null && <span className="truncate text-sm text-muted">{pack.provider.name}</span> }
        { pack.main_genre && <span className="truncate text-xs text-muted">{pack.main_genre}</span> }
      </span>
    </button>
    <div className="flex items-center gap-1 p-2 pt-0"><div className="flex-1 min-w-0"><PackDownloadButton pack={pack} compact /></div><FavoriteButton kind="pack" item={pack} /></div>
    </div>
  );
}
