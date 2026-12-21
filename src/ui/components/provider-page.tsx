import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { t } from "../../i18n";
import { createLogger } from "../../log";
import { createPackSearchRequest, MAX_PACK_PAGE, type SplicePackSearchResult, type SpliceSamplePack } from "../../splice/api";
import { searchAssets } from "../../splice/request";
import ResultPagination from "./result-pagination";
import StatusMessage, { LoadingState } from "./status-message";
import { PackCard } from "./pack-list";
import { hasSamples } from "../pack-filter";

const log = createLogger("provider");
export default function ProviderPage({ provider, onBack, onPackOpen, onProviderOpen }: {
  provider: { uuid: string, name: string }, onBack: () => void,
  onPackOpen: (pack: SpliceSamplePack) => void, onProviderOpen: (pack: SpliceSamplePack) => void
}) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ packs: SplicePackSearchResult[], total: number, limited: boolean } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { setPage(1); }, [provider.uuid]);
  useEffect(() => {
    let alive = true; setResult(null); setError(false);
    const payload = createPackSearchRequest(""); payload.variables.provider = provider.uuid; payload.variables.page = page;
    searchAssets<SplicePackSearchResult>(payload, log.span("search", { provider: provider.uuid, page }))
      .then(data => { if (alive) setResult({ packs: data.items.filter(x => x.provider_uuid == provider.uuid && hasSamples(x)), total: Math.min(MAX_PACK_PAGE, data.pagination_metadata.totalPages), limited: data.pagination_metadata.totalPages > MAX_PACK_PAGE }); })
      .catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [provider.uuid, page]);
  return <section className="library-panel flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6">
    <button type="button" onClick={onBack} className="flex items-center gap-2 text-sm text-muted hover:text-foreground cursor-pointer"><ArrowLeft className="size-4" />{t("Back")}</button>
    <h1 className="text-lg font-semibold mt-4">{provider.name}</h1><p className="text-sm text-muted mt-1">{t("Packs by this creator")}</p>
    {error ? <StatusMessage>{t("Couldn't load this creator's packs.")}</StatusMessage> : !result ? <LoadingState layout="cards">{t("Looking for packs...")}</LoadingState> : <>
      {result.packs.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3 mt-5">{result.packs.map(pack => <PackCard key={pack.uuid} pack={pack} onOpen={() => onPackOpen(pack)} onProviderOpen={onProviderOpen} />)}</div> : <StatusMessage>{t("No packs found.")}</StatusMessage>}
      {result.limited && <p className="text-sm text-muted mt-3">{t("Only the first 100 pages are available.")}</p>}
      <ResultPagination currentPage={page} totalPages={result.total} onChange={setPage} />
    </>}
  </section>;
}
