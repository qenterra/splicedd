import { useState } from "react";
import { toast } from "@heroui/react";
import { ArrowLeft, FolderHeart, Pencil, Trash2 } from "lucide-react";
import { createCollection, deleteCollection, renameCollection, updateCollection, useCollections } from "../../collections";
import { isRussian, t } from "../../i18n";
import type { SpliceSamplePack } from "../../splice/api";
import type { SpliceTag } from "../../splice/entities";
import type { PlaybackController } from "../playback";
import SampleListEntry from "./sample-list-entry";
import { PackCard } from "./pack-list";
import { EmptyState } from "./status-message";
import { hasSampleFilters, matchesSampleFilters } from "../scoped-search";
import type { SampleSearchParams } from "../sample-search";
import { NO_PACKS, usePackSampleSearch } from "../use-pack-sample-search";

function countLabel(count: number, kind: "sounds" | "packs") {
  if (!isRussian()) return `${count} ${count == 1 ? kind.slice(0, -1) : kind}`;
  const form = new Intl.PluralRules("ru").select(count);
  const words = kind == "sounds" ? { one: "звук", few: "звука", many: "звуков", other: "звука" } : { one: "набор", few: "набора", many: "наборов", other: "набора" };
  return `${count} ${words[form as keyof typeof words]}`;
}

export default function CollectionsPage({ playback, onPackOpen, onTagClick, onProviderOpen, query, onQueryChange, filters, genres }: {
  query: string, onQueryChange: (value: string) => void, filters: SampleSearchParams, genres: SpliceTag[], playback: PlaybackController, onPackOpen: (pack: SpliceSamplePack) => void,
  onTagClick: (tag: SpliceTag) => void, onProviderOpen: (pack: SpliceSamplePack) => void
}) {
  const collections = useCollections();
  const [selected, setSelected] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(false);
  const current = collections.find(x => x.id == selected);
  const term = query.trim().toLocaleLowerCase();
  const { found, searching, searchError } = usePackSampleSearch(current?.packs ?? NO_PACKS, query, filters, !!current);
  const matchingCollections = collections.filter(item => item.name.toLocaleLowerCase().includes(term));
  const localSounds = current?.samples.filter(item => matchesSampleFilters(item, filters) && [item.name, ...item.tags.map(tag => tag.label)].some(value => value.toLocaleLowerCase().includes(term))) ?? [];
  const matchingSounds = [...new Map([...localSounds, ...found].map(item => [item.uuid, item])).values()];
  const genreNames = filters.genres.map(id => genres.find(genre => genre.uuid == id)?.label.toLocaleLowerCase()).filter(Boolean);
  const matchingPacks = current?.packs.filter(item => (!genreNames.length || genreNames.includes(item.main_genre?.toLocaleLowerCase())) && [item.name, item.provider?.name ?? "", item.main_genre ?? ""].some(value => value.toLocaleLowerCase().includes(term))) ?? [];
  const fail = () => toast.danger(t("Couldn't save collection"));
  return <section className="library-panel flex-1 min-h-0 mt-2 overflow-y-auto scrollbar-thin shadow-md bg-surface p-6">
    {current ? <>
      <button type="button" className="flex items-center gap-2 text-sm text-muted hover:text-foreground cursor-pointer" onClick={() => { playback.stop(); setSelected(null); setEditing(false); onQueryChange(""); }}><ArrowLeft className="size-4" />{t("Collections")}</button>
      <div className="flex items-center gap-3 mt-4">
        {editing ? <form onSubmit={event => { event.preventDefault(); void renameCollection(current.id, name).then(() => setEditing(false)).catch(fail); }} className="flex gap-2">
          <input autoFocus aria-label={t("Collection name")} value={name} onChange={event => setName(event.target.value)} className="rounded-lg bg-surface-secondary px-3 py-2" />
          <button type="submit" className="px-3 py-2 rounded-lg bg-surface-tertiary cursor-pointer">{t("Save")}</button>
        </form> : <><h1 className="text-lg font-semibold flex-1">{current.name}</h1><button type="button" aria-label={t("Rename collection")} title={t("Rename collection")} onClick={() => { setName(current.name); setEditing(true); }} className="p-2 rounded-lg hover:bg-surface-secondary cursor-pointer"><Pencil className="size-4" /></button></>}
        <button type="button" aria-label={t("Delete collection")} title={t("Delete collection")} onClick={() => { if (window.confirm(t("Delete this collection? Saved audio and favorites will remain."))) void deleteCollection(current.id).then(() => setSelected(null)).catch(fail); }} className="p-2 rounded-lg hover:bg-surface-secondary cursor-pointer"><Trash2 className="size-4" /></button>
      </div>
      {(term || hasSampleFilters(filters)) && <p className="mt-4 text-xs text-muted">{t("Search includes sounds in this collection’s packs.")}</p>}
      {searching && <p role="status" className="mt-3 text-sm text-muted">{t("Searching packs...")}</p>}
      {searchError && <p role="status" className="mt-3 text-sm text-danger">{t("Some packs couldn't be searched. Try again.")}</p>}
      <h2 className="font-medium mt-6">{t("Sounds")} · {current.samples.length}</h2>
      {matchingSounds.length ? matchingSounds.map(sample => <div key={sample.uuid} className="flex items-center gap-1"><SampleListEntry sample={sample} playback={playback} onPackClick={onPackOpen} onTagClick={onTagClick} />{current.samples.some(saved => saved.uuid == sample.uuid) && <button type="button" title={t("Remove from collection")} aria-label={`${t("Remove from collection")}: ${sample.name}`} className="p-2 rounded-lg hover:bg-surface-secondary cursor-pointer" onClick={() => void updateCollection(current.id, "samples", [sample], false).catch(fail)}><Trash2 className="size-4" /></button>}</div>) : !searching && <p className="text-sm text-muted mt-2">{t(term ? "No matching sounds." : "No sounds in this collection.")}</p>}
      <h2 className="font-medium mt-6">{t("Packs")} · {current.packs.length}</h2>
      {matchingPacks.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3 mt-3">{matchingPacks.map(pack => <div key={pack.uuid}><PackCard pack={pack} onOpen={() => onPackOpen(pack)} onProviderOpen={onProviderOpen} /><button type="button" className="text-sm text-muted px-2 py-1 cursor-pointer hover:text-foreground" onClick={() => void updateCollection(current.id, "packs", [pack], false).catch(fail)}>{t("Remove from collection")}</button></div>)}</div> : <p className="text-sm text-muted mt-2">{t(term ? "No matching packs." : "No packs in this collection.")}</p>}
    </> : <>
      <h1 className="text-lg font-semibold">{t("Collections")}</h1><p className="text-sm text-muted mt-1">{t("Organize sounds and packs on this device.")}</p>
      <form className="flex gap-2 mt-3 max-w-lg" onSubmit={event => { event.preventDefault(); void createCollection(name).then(() => setName("")).catch(fail); }}>
        <input aria-label={t("Collection name")} placeholder={t("Name your collection")} value={name} onChange={event => setName(event.target.value)} className="flex-1 min-w-0 rounded-lg bg-surface-secondary px-3 py-2" />
        <button type="submit" disabled={!name.trim()} className="px-3 py-2 rounded-lg bg-surface-tertiary cursor-pointer disabled:opacity-50">{t("Create")}</button>
      </form>
      {matchingCollections.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3 mt-6">{matchingCollections.map(collection => <button key={collection.id} type="button" onClick={() => { setSelected(collection.id); onQueryChange(""); }} className="rounded-xl bg-surface-secondary p-4 flex flex-col gap-2 text-left hover:bg-surface-tertiary cursor-pointer"><FolderHeart className="size-5" /><span className="font-medium truncate w-full">{collection.name}</span><span className="text-xs text-muted">{countLabel(collection.samples.length, "sounds")} · {countLabel(collection.packs.length, "packs")}</span></button>)}</div> : <EmptyState icon={FolderHeart} detail={!term && t("Create a collection to keep sounds and packs together.")}>{t(term ? "No matching collections." : "No collections yet.")}</EmptyState>}
    </>}
  </section>;
}
