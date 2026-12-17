import { useEffect, useState } from "react";
import { createLogger } from "../log";
import { createSearchRequest, type SpliceSample, type SpliceSamplePack } from "../splice/api";
import { searchAssets } from "../splice/request";
import { applySampleFilters, hasSampleFilters } from "./scoped-search";
import type { SampleSearchParams } from "./sample-search";

const log = createLogger("saved-pack-search");
export const NO_PACKS: SpliceSamplePack[] = [];

export function usePackSampleSearch(packs: SpliceSamplePack[], query: string, filters: SampleSearchParams, active: boolean) {
  const [found, setFound] = useState<SpliceSample[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const term = query.trim().toLocaleLowerCase();
  useEffect(() => {
    let alive = true;
    setFound([]); setSearchError(false);
    if (!active || (!term && !hasSampleFilters(filters)) || !packs.length) { setSearching(false); return; }
    setSearching(true);
    const timer = setTimeout(() => {
      let index = 0;
      const results: SpliceSample[] = [];
      let failed = false;
      async function worker() {
        while (alive && index < packs.length) {
          const pack = packs[index++];
          try {
            let page = 1;
            let total = 1;
            do {
              const request = createSearchRequest(query.trim());
              applySampleFilters(request, filters);
              request.variables.parent_asset_uuid = pack.uuid;
              request.variables.parent_asset_type = "pack";
              request.variables.page = page;
              const result = await searchAssets<SpliceSample>(request, log.span("search pack", { pack: pack.uuid, page }));
              if (!alive) return;
              if (result.pagination_metadata.currentPage != page) throw new Error("Unexpected result page");
              results.push(...result.items);
              total = result.pagination_metadata.totalPages;
              page++;
            } while (alive && page <= Math.min(total, 100));
            if (total > 100) failed = true;
          } catch { failed = true; }
        }
      }
      void Promise.all(Array.from({ length: Math.min(4, packs.length) }, () => worker())).then(() => {
        if (!alive) return;
        setFound(results); setSearchError(failed); setSearching(false);
      });
    }, 350);
    return () => { alive = false; clearTimeout(timer); };
  }, [term, active, packs, filters]);
  return { found, searching, searchError };
}
