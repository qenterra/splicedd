import { t } from "../i18n";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";

import { Alert, AlertContent, AlertDescription, AlertIndicator, AlertTitle, Button, toast, ListBox, ListBoxItem, ListBoxItemIndicator, ProgressCircle, ProgressCircleFillCircle, ProgressCircleTrack, ProgressCircleTrackCircle } from "@heroui/react";
import { InputGroup, InputGroupInput, InputGroupPrefix, InputGroupSuffix, Popover, PopoverContent, PopoverDialog, Select, SelectIndicator, SelectPopover, SelectTrigger, SelectValue } from "@heroui/react";
import { ArrowLeft, ArrowUpDown, ChevronDown, Disc3, Guitar, Layers, Metronome, MoveRight, Music2, Repeat, Search, X } from "lucide-react";
import { cfg } from "../config";
import { enqueueSample, initializeDownloadQueue } from "../download-queue";
import { createPackSearchRequest, SpliceSample, SpliceSamplePack, type SplicePackSearchResult } from "../splice/api";
import { searchAssets } from "../splice/request";
import { SpliceSampleType, SpliceSortBy, SpliceTag } from "../splice/entities";

import SampleListEntry from "./components/sample-list-entry";
import SettingsPage from "./components/settings-page";
import UpdateModal from "./components/update-modal";
import { UpdateInfo, checkForUpdates } from "../updater";
import KeyScaleSelection from "./components/key-scale-selection";
import BpmSelection from "./components/bpm-selection";
import ModeToggle, { BrowsingMode } from "./components/mode-toggle";
import PackList from "./components/pack-list";
import PackDownloadButton from "./components/pack-download-button";
import DownloadsPage from "./components/downloads-page";
import FavoritesPage from "./components/favorites-page";
import CollectionsPage from "./components/collections-page";
import CollectionButton from "./components/collection-button";
import ProviderPage from "./components/provider-page";
import { initializeCollections } from "../collections";
import { IN_TAURI } from "../native";
import FavoriteButton from "./components/favorite-button";
import { initializeFavorites } from "../favorites";
import { useLanguage } from "../i18n";
import ResultPagination from "./components/result-pagination";
import StatusMessage, { LoadingState } from "./components/status-message";
import TagPills from "./components/tag-pills";
import { usePackSearch } from "./pack-search";
import { useSampleSearch } from "./sample-search";
import { previousPage, rememberPage } from "./navigation-history";
import { PlaybackController } from "./playback";
import { checkDirExists } from "../native";
import { createLogger } from "../log";
import { FIELD_BUTTON_CLASSES, NO_PRESS_SCALE } from "./field-styles";

const log = createLogger("app");

function App() {
  useLanguage();
  const navigationVersion = useRef(0);
  const [mode, setMode] = useState<BrowsingMode>(() => cfg().configured ? "samples" : "settings");
  const packSearch = usePackSearch(mode == "packs");

  const search = useSampleSearch();
  const { sortBy, sampleType, bpmType, bpm, instruments, genres, tags, musicKey, chordType, pack: packFilter } = search.params;

  const [scopedQuery, setScopedQuery] = useState("");
  const [selectedSamples, setSelectedSamples] = useState<Record<string, SpliceSample>>({});
  const [bulkPending, setBulkPending] = useState(false);
  const [packDetails, setPackDetails] = useState<SpliceSamplePack | null>(null);
  const [provider, setProvider] = useState<{ uuid: string, name: string } | null>(null);
  const history = useRef<{ mode: BrowsingMode, pack: SpliceSamplePack | null, provider: { uuid: string, name: string } | null }[]>([]);

  const [bpmOpen, setBpmOpen] = useState(false);

  const resultContainer = useRef<HTMLDivElement | null>(null);

  const previousSearch = useRef<typeof search.params | null>(null);

  const [update, setUpdate] = useState<UpdateInfo | null>(null);

  useEffect(() => {
    setPackDetails(null);
    if (mode != "pack" || !packFilter || (packFilter.description && packFilter.provider_uuid && packFilter.main_genre)) return;
    let alive = true;
    searchAssets<SplicePackSearchResult>(createPackSearchRequest(packFilter.name), log.span("pack details", { uuid: packFilter.uuid }))
      .then(result => { if (alive) setPackDetails(result.items.find(item => item.uuid == packFilter.uuid) ?? null); })
      .catch(error => log.warn("could not refresh pack details", { error }));
    return () => { alive = false; };
  }, [mode, packFilter?.uuid]);

  useEffect(() => { void initializeDownloadQueue(); }, []);
  useEffect(() => { void initializeFavorites().catch(err => log.error("couldn't load favorites", { err })); }, []);
  useEffect(() => { void initializeCollections().catch(err => log.error("couldn't load collections", { err })); }, []);

  // Drags silently fail when the sample folder doesn't exist (e.g. it was deleted,
  // or lives on a drive that's been unplugged), so warn about it up front.
  const [sampleDirMissing, setSampleDirMissing] = useState(false);

  useEffect(() => {
    if (mode == "settings")
      return; // re-check once the user is done changing settings

    const refresh = () => {
      checkDirExists(cfg().sampleDir)
        .then(exists => {
          if (!exists) {
            log.warn("sample folder not found", { sampleDir: cfg().sampleDir });
          }

          setSampleDirMissing(!exists);
        })
        .catch(err => log.error("failed to check the sample folder", { err }));
    };

    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [mode]);

  useEffect(() => {
    checkForUpdates()
      .then(setUpdate)
      .catch(err => log.error("update check failed", { err }));
  }, []);

  // Results should be visible not only when a text query is entered, but also
  // when the user is filtering solely by tags, key, BPM, etc.
  const filtersActive =
    tags.length > 0 || instruments.length > 0 || genres.length > 0 ||
    musicKey != null || chordType != null || bpm != null || sampleType != "any" ||
    packFilter != null;

  const resultsVisible = search.query.length > 0 || filtersActive;

  const [playback] = useState(() => new PlaybackController());

  // Stop any playing sample when the window loses focus (e.g. the user tabs
  // away or drags a sample into their DAW).
  useEffect(() => {
    const stopOnBlur = () => playback.stop();
    window.addEventListener("blur", stopOnBlur);
    return () => window.removeEventListener("blur", stopOnBlur);
  }, [playback]);

  useEffect(() => {
    playback.stop(); // the sample that's playing might not be a part of the new results
    resultContainer.current?.scrollTo({ top: 0, left: 0 });
  }, [playback, search.results]);

  function changeMode(newMode: BrowsingMode, keepHistory = false) {
    navigationVersion.current++;
    if (!keepHistory) history.current = [];
    playback.stop(); // the sample that's playing is about to be hidden
    if ((mode == "pack" || mode == "provider") && newMode != "pack" && newMode != "provider" && previousSearch.current) {
      search.refine(previousSearch.current);
      previousSearch.current = null;
    }
    setMode(newMode);
  }

  function ensureOptionsGathered() {
    const { options, error, loading } = search;
    if (error != null && !loading && (options.instruments.length == 0 || options.genres.length == 0)) {
      search.retry();
    }
  }

  function changePage(n: number) {
    search.setPage(n);
    resultContainer.current?.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }

  function handleSearchInput(ev: React.ChangeEvent<HTMLInputElement>) {
    if (mode == "packs") {
      packSearch.setQuery(ev.target.value);
      return;
    }

    if (mode == "favorites" || mode == "collections") setScopedQuery(ev.target.value);
    else search.setQuery(ev.target.value);
  }

  function handleSearchKeyDown(ev: React.KeyboardEvent<HTMLInputElement>) {
    if (ev.key != "Enter")
      return;

    if (mode == "packs") {
      packSearch.submit();
    }
    else if (mode == "samples") {
      search.submit();
    }
  }

  function toggleTag(tag: SpliceTag) {
    search.refine({
      tags: tags.some(x => x.uuid == tag.uuid)
        ? tags.filter(x => x.uuid != tag.uuid)
        : [...tags, tag]
    });
  }

  function handleTagClick(tag: SpliceTag) {
    if (tags.some(x => x.uuid == tag.uuid)) {
      return;
    }

    toggleTag(tag);
  }

  function handlePackClick(pack: SpliceSamplePack) {
    if (mode == "pack" && packFilter?.uuid == pack.uuid) return;
    openPack(pack);
  }

  function openPack(pack: SpliceSamplePack) {
    if (mode != "pack" && !previousSearch.current) previousSearch.current = search.params;
    search.refine({
      query: "", tags: [], instruments: [], genres: [], musicKey: null,
      chordType: null, bpm: undefined, sampleType: "any", pack
    });
    history.current = rememberPage(history.current, { mode, pack: packFilter, provider });
    changeMode("pack", true);
  }

  async function openProvider(pack: SpliceSamplePack) {
    if (!pack.provider?.name) return;
    const version = navigationVersion.current;
    let details = pack;
    if (!details.provider_uuid) {
      try {
        const result = await searchAssets<SplicePackSearchResult>(createPackSearchRequest(pack.name), log.span("resolve creator", { uuid: pack.uuid }));
        details = result.items.find(item => item.uuid == pack.uuid) ?? pack;
      } catch (error) { log.warn("could not find creator", { error }); }
    }
    if (version != navigationVersion.current) return;
    if (!details.provider_uuid) { toast.danger(t("Couldn't open this creator.")); return; }
    history.current = rememberPage(history.current, { mode, pack: packFilter, provider });
    setProvider({ uuid: details.provider_uuid, name: pack.provider.name });
    changeMode("provider", true);
  }

  function goBack() {
    const result = previousPage(history.current);
    history.current = result.history;
    if (!result.page) { changeMode("packs"); return; }
    if (result.page.mode == "pack" && result.page.pack) search.refine({ pack: result.page.pack });
    if (result.page.mode == "provider") setProvider(result.page.provider);
    changeMode(result.page.mode, true);
  }

  async function queueSelected() {
    setBulkPending(true);
    const completed: string[] = [];
    try {
      for (const sample of Object.values(selectedSamples)) {
        await enqueueSample(sample);
        completed.push(sample.uuid);
      }
      setSelectedSamples(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !completed.includes(id))));
      toast.success(t("Selected sounds added to downloads"));
    } catch (error) {
      setSelectedSamples(previous => Object.fromEntries(Object.entries(previous).filter(([id]) => !completed.includes(id))));
      toast.danger(t("Couldn't add all selected sounds"), { description: error instanceof Error ? t(error.message) : t("Please try again.") });
    } finally { setBulkPending(false); }
  }

  // When there's nothing to display, this needs to be around for the user to be able to leave the page.
  const pagination = <ResultPagination currentPage={search.params.page} totalPages={search.totalPages} onChange={changePage} />;

  return (
    <main className="flex h-screen gap-3 p-3 md:gap-5 md:p-5">
      { update != null &&
        <UpdateModal update={update} onDismiss={() => setUpdate(null)} />
      }

      <aside className="w-12 md:w-40 shrink-0 flex flex-col gap-6 pt-2">
        <div className="px-3 font-semibold tracking-tight" aria-label="Splicedd"><span className="md:hidden">S</span><span className="hidden md:inline">splicedd</span></div>
        <ModeToggle mode={mode} onChange={changeMode} />
      </aside>
      <div className="flex flex-col gap-2 flex-1 min-w-0 min-h-0">
      <div className="flex gap-2 min-h-10">

        {(mode == "samples" || mode == "packs" || mode == "favorites" || mode == "collections") && <InputGroup className="flex-1">
          <InputGroupPrefix>
            <Search className="size-5" />
          </InputGroupPrefix>
          <InputGroupInput
            type="text"
            aria-label={mode == "packs" ? t("Search packs") : mode == "favorites" ? t("Search favorites") : mode == "collections" ? t("Search collections") : t("Search sounds")}
            placeholder={mode == "packs" ? t("Search packs...") : mode == "favorites" ? t("Search favorites...") : mode == "collections" ? t("Search collections...") : t("Search sounds...")}
            value={mode == "packs" ? packSearch.query : mode == "favorites" || mode == "collections" ? scopedQuery : search.query}
            onKeyDown={handleSearchKeyDown}
            onChange={handleSearchInput}
          />
          {(mode == "packs" ? packSearch.query : mode == "favorites" || mode == "collections" ? scopedQuery : search.query) != "" &&
            <InputGroupSuffix>
              <button type="button" aria-label={t("Clear search")} title={t("Clear search")}
                onClick={() => mode == "packs" ? packSearch.clearQuery() : mode == "favorites" || mode == "collections" ? setScopedQuery("") : search.clearQuery()}
                className="p-1 rounded-full cursor-pointer text-muted hover:text-foreground hover:bg-surface-tertiary">
                <X className="size-4" />
              </button>
            </InputGroupSuffix>}
          { (mode == "packs" ? packSearch.loading : mode == "samples" && search.loading) &&
            <InputGroupSuffix>
              <ProgressCircle aria-label={t("Loading results...")} isIndeterminate className="size-5">
                <ProgressCircleTrack>
                  <ProgressCircleTrackCircle />
                  <ProgressCircleFillCircle />
                </ProgressCircleTrack>
              </ProgressCircle>
            </InputGroupSuffix>
          }
        </InputGroup>}

        {(mode == "samples" || mode == "packs") && <Select
          aria-label={t("Sort by")}
          value={mode == "packs" ? packSearch.sortBy : sortBy}
          onChange={v => mode == "packs" ? packSearch.setSortBy(v as SpliceSortBy) : search.refine({ sortBy: v as SpliceSortBy })}
          className="w-36 sm:w-48"
        >
          <SelectTrigger>
            <ArrowUpDown className="size-4 me-2 self-center shrink-0 text-muted" />
            <SelectValue />
            <SelectIndicator />
          </SelectTrigger>
          <SelectPopover>
            <ListBox>
              <ListBoxItem id="relevance" textValue={t("Most relevant")}>{t("Most relevant")}<ListBoxItemIndicator /></ListBoxItem>
              <ListBoxItem id="popularity" textValue={t("Most popular")}>{t("Most popular")}<ListBoxItemIndicator /></ListBoxItem>
              <ListBoxItem id="recency" textValue={t("Most recent")}>{t("Most recent")}<ListBoxItemIndicator /></ListBoxItem>
              <ListBoxItem id="random" textValue={t("Random")}>{t("Random")}<ListBoxItemIndicator /></ListBoxItem>
            </ListBox>
          </SelectPopover>
        </Select>}

        {(mode == "downloads" || mode == "provider" || mode == "pack" || mode == "settings") && <div className="flex-1" />}
      </div>

      { /* The results of both modes are kept around, so that switching back and forth doesn't lose them. */ }
      <div className={mode == "samples" || mode == "favorites" || mode == "collections" ? "contents" : "hidden"}>
        <div className="flex gap-2">
          <Select aria-label={t("Instruments")}
            selectionMode="multiple"
            placeholder={t("Instruments")}
            value={instruments}
            onChange={x => search.refine({ instruments: x as string[] })}
            className="flex-1 min-w-0"
            fullWidth
          >
            <SelectTrigger onPress={ensureOptionsGathered} className="max-w-full">
              <Guitar className="size-4 me-2 self-center shrink-0 text-muted" />
              <SelectValue className="truncate" />
              <SelectIndicator />
            </SelectTrigger>
            <SelectPopover>
              <ListBox items={search.options.instruments}>
                {(x: SpliceTag) => <ListBoxItem id={x.uuid} textValue={x.label}>{x.label}<ListBoxItemIndicator /></ListBoxItem>}
              </ListBox>
            </SelectPopover>
          </Select>

          <Select aria-label={t("Genres")}
            selectionMode="multiple"
            placeholder={t("Genres")}
            value={genres}
            onChange={x => search.refine({ genres: x as string[] })}
            className="flex-1 min-w-0"
            fullWidth
          >
            <SelectTrigger onPress={ensureOptionsGathered} className="max-w-full">
              <Disc3 className="size-4 me-2 self-center shrink-0 text-muted" />
              <SelectValue className="truncate" />
              <SelectIndicator />
            </SelectTrigger>
            <SelectPopover>
              <ListBox items={search.options.genres}>
                {(x: SpliceTag) => <ListBoxItem id={x.uuid} textValue={x.label}>{x.label}<ListBoxItemIndicator /></ListBoxItem>}
              </ListBox>
            </SelectPopover>
          </Select>

          <Popover>
            <Button variant="outline" className={`${FIELD_BUTTON_CLASSES} flex-1 min-w-0 group ${NO_PRESS_SCALE}`}>
              <Music2 className="size-4 shrink-0 text-muted" />
              <span className="flex-1 truncate text-left">
                {
                  (musicKey == null && chordType == null) ? t("Key")
                    : `${musicKey ?? ""}${chordType == null ? "" : ` ${t(chordType == "major" ? "Major" : "Minor")}`}`
                }
              </span>
              <ChevronDown className="size-4 shrink-0 transition-transform duration-150 group-aria-expanded:rotate-180" />
            </Button>

            <PopoverContent placement="bottom">
              <PopoverDialog className="flex p-4">
                <KeyScaleSelection
                  onChordSet={chordType => search.refine({ chordType })}
                  onKeySet={musicKey => search.refine({ musicKey })}
                  selectedChord={chordType} selectedKey={musicKey}
                />
              </PopoverDialog>
            </PopoverContent>
          </Popover>

          <Popover isOpen={bpmOpen} onOpenChange={setBpmOpen}>
            <Button variant="outline" className={`${FIELD_BUTTON_CLASSES} flex-1 min-w-0 group ${NO_PRESS_SCALE}`}>
              <Metronome className="size-4 shrink-0 text-muted" />
              <span className="flex-1 truncate text-left">
                { (bpmType == "exact" && bpm?.bpm
                    ? `${bpm?.bpm} BPM`
                    : bpmType == "range" && bpm?.maxBpm && bpm.minBpm
                      ? `${bpm.minBpm} – ${bpm.maxBpm} BPM`
                      : "BPM"
                  )
                }
              </span>
              <ChevronDown className="size-4 shrink-0 transition-transform duration-150 group-aria-expanded:rotate-180" />
            </Button>

            <PopoverContent placement="bottom">
              <PopoverDialog className="p-4">
                <BpmSelection
                  bpmType={bpmType}
                  bpm={bpm}
                  onSave={(type, newBpm) => {
                    search.refine({ bpmType: type, bpm: newBpm });
                    setBpmOpen(false);
                  }}
                  onClear={() => {
                    search.refine({ bpm: undefined });
                    setBpmOpen(false);
                  }}
                />
              </PopoverDialog>
            </PopoverContent>
          </Popover>

          <Select aria-label={t("Type")}
            value={sampleType}
            onChange={v => search.refine({ sampleType: v as SpliceSampleType | "any" })}
            className="flex-1 min-w-0"
          >
            <SelectTrigger>
              <Layers className="size-4 me-2 self-center shrink-0 text-muted" />
              { /* Render only the label here; the per-item icons belong in the dropdown. */ }
              <SelectValue>{({ selectedText }) => selectedText}</SelectValue>
              <SelectIndicator />
            </SelectTrigger>
            <SelectPopover>
              <ListBox>
                <ListBoxItem id="any" textValue={t("Any")}>
                  <span className="size-4 shrink-0" aria-hidden="true" />
                  {t("Any")}<ListBoxItemIndicator />
                </ListBoxItem>
                <ListBoxItem id="oneshot" textValue={t("One-Shots")}>
                  <MoveRight className="size-4 shrink-0 text-muted" />
                  {t("One-Shots")}<ListBoxItemIndicator />
                </ListBoxItem>
                <ListBoxItem id="loop" textValue={t("Loops")}>
                  <Repeat className="size-4 shrink-0 text-muted" />
                  {t("Loops")}<ListBoxItemIndicator />
                </ListBoxItem>
              </ListBox>
            </SelectPopover>
          </Select>
        </div>

        { resultsVisible && (search.options.tags.length > 0 || tags.length > 0) &&
          <TagPills tags={search.options.tags} selected={tags} onToggle={toggleTag} expandLabel={t("Show all tags")} collapseLabel={t("Show fewer tags")} />
        }


      </div>

      { sampleDirMissing && mode != "settings" &&
        <Alert status="warning" className="items-center">
          <AlertIndicator />
          <AlertContent>
            <AlertTitle>{t("Sample folder not found")}</AlertTitle>
            <AlertDescription>
              {t("Downloads and drag-and-drop need an existing folder. Choose one in Settings.")}</AlertDescription>
          </AlertContent>
          <Button size="sm" variant="secondary" onClick={() => changeMode("settings")}>{t("Open settings")}</Button>
        </Alert>
      }

      <div className={mode == "samples" || mode == "pack" ? "contents" : "hidden"}>
        {mode == "pack" && packFilter && <div className="library-panel mt-2 bg-surface p-6">
          <button type="button" className="flex items-center gap-2 text-sm text-muted hover:text-foreground cursor-pointer mb-4" onClick={goBack}><ArrowLeft className="size-4" />{t("Back")}</button>
          <div className="flex flex-wrap gap-4 items-start">
            <img src={packFilter.files.find(x => x.asset_file_type_slug == "cover_image")?.url ?? "img/missing-cover.png"} alt="" className="size-24 rounded-lg object-cover bg-surface-tertiary shrink-0" />
            <div className="min-w-[min(100%,16rem)] flex-1"><h1 className="text-lg font-semibold leading-snug break-words">{packFilter.name}</h1>
              {packFilter.provider?.name && <button type="button" className="mt-1 block text-sm leading-5 text-muted hover:text-foreground cursor-pointer" onClick={() => void openProvider(packDetails ?? packFilter)}>{packFilter.provider.name}</button>}
              {(packFilter.main_genre || packDetails?.main_genre) && <div className="mt-2"><span className="genre-pill">{packFilter.main_genre || packDetails?.main_genre}</span></div>}
            </div>
            <div className="flex items-center gap-1 shrink-0 ml-auto"><PackDownloadButton pack={packFilter} /><FavoriteButton kind="pack" item={packFilter} /><CollectionButton kind="packs" items={[packFilter]} /></div>
          </div>
          {(packFilter.description || packDetails?.description) && <div className="mt-4 max-h-32 overflow-y-auto text-sm leading-6 text-muted"><ReactMarkdown rehypePlugins={[rehypeRaw, rehypeSanitize]}>{packFilter.description || packDetails?.description || ""}</ReactMarkdown></div>}
        </div>}
        {
          search.error != null
          ? <>
              <StatusMessage>{t("Something went wrong while searching.")}</StatusMessage>
              { search.params.page > 1 && pagination }
            </>
          : search.results == null
          ? <LoadingState>{t("Looking for samples...")}</LoadingState>
          : search.results.length == 0
          ? <>
              <StatusMessage>{t("Couldn't find anything. Try changing your query and filters.")}</StatusMessage>
              { search.params.page > 1 && pagination }
            </>
          : <div ref={resultContainer}
              className="library-panel flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6 flex flex-col gap-6"
          >
                <div className={`flex-1 flex flex-col transition-opacity duration-150
                                ${search.loading ? "opacity-50 pointer-events-none" : ""}`}
                >
                <div className="flex items-center gap-3 px-3 py-2 text-sm text-muted flex-wrap">
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={search.results.every(x => !!selectedSamples[x.uuid])}
                    onChange={event => { const checked = event.currentTarget.checked; setSelectedSamples(previous => { const next = { ...previous }; for (const item of search.results ?? []) { if (checked) next[item.uuid] = item; else delete next[item.uuid]; } return next; }); }} />{t("Select page")}</label>
                  <span>{t("Selected")} · {Object.keys(selectedSamples).length}</span>
                  {Object.keys(selectedSamples).length > 0 && <><button type="button" disabled={!IN_TAURI || bulkPending} onClick={() => void queueSelected()} className="px-3 py-1 rounded-lg bg-surface-secondary hover:bg-surface-tertiary cursor-pointer disabled:opacity-50">{t("Download selected")}</button>
                    <CollectionButton kind="samples" items={Object.values(selectedSamples)} />
                    <button type="button" onClick={() => setSelectedSamples({})} className="hover:text-foreground cursor-pointer">{t("Clear selection")}</button></>}
                </div>
                { search.results.map(
                  x => <SampleListEntry key={x.uuid} sample={x} onTagClick={handleTagClick} onPackClick={handlePackClick} playback={playback} selected={!!selectedSamples[x.uuid]}
                    onSelect={checked => setSelectedSamples(previous => { const next = { ...previous }; if (checked) next[x.uuid] = x; else delete next[x.uuid]; return next; })}/>
                ) }
                </div>

                { pagination }
              </div>
        }
      </div>

      <div className={mode == "packs" ? "contents" : "hidden"}>
        <PackList search={packSearch} onPackOpen={openPack} onProviderOpen={openProvider} />
      </div>

      {mode == "provider" && provider && <ProviderPage provider={provider} onBack={goBack} onPackOpen={openPack} onProviderOpen={openProvider} />}
      {mode == "collections" && <CollectionsPage query={scopedQuery} onQueryChange={setScopedQuery} filters={search.params} genres={search.options.genres} playback={playback} onPackOpen={openPack} onProviderOpen={openProvider} onTagClick={tag => { changeMode("samples"); handleTagClick(tag); }} />}
      {mode == "downloads" && <DownloadsPage />}
      {mode == "settings" && <section className="library-panel flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6">
        <div className="max-w-2xl"><SettingsPage onClose={() => changeMode("samples")} /></div>
      </section>}
      {mode == "favorites" && <FavoritesPage query={scopedQuery} filters={search.params} genres={search.options.genres} playback={playback} onPackOpen={openPack} onProviderOpen={openProvider} onTagClick={tag => {
        changeMode("samples");
        handleTagClick(tag);
      }} />}
      </div>
    </main>
  );
}

export default App;
