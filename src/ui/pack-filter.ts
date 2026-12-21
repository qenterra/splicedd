import type { SplicePackSearchResult } from "../splice/api";

/** A missing count means the catalog did not say; only an explicit zero excludes a pack. */
export function hasSamples(pack: Pick<SplicePackSearchResult, "child_asset_counts">): boolean {
  return pack.child_asset_counts.find(count => count.type == "sample")?.count !== 0;
}
