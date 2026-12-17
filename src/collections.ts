import { exists, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { BaseDirectory } from "@tauri-apps/api/path";
import { useSyncExternalStore } from "react";
import { IN_TAURI } from "./native";
import type { SpliceSample, SpliceSamplePack } from "./splice/api";

export type Collection = { id: string, name: string, samples: SpliceSample[], packs: SpliceSamplePack[] };
const FILE = "collections.json";
let state: Collection[] = [];
let loading: Promise<void> | null = null;
let writes = Promise.resolve();
const listeners = new Set<() => void>();
function publish(next: Collection[]) { state = next; listeners.forEach(fn => fn()); }
export function initializeCollections() {
  if (loading) return loading;
  loading = (async () => {
    const raw = IN_TAURI ? (await exists(FILE, { baseDir: BaseDirectory.AppConfig }) ? await readTextFile(FILE, { baseDir: BaseDirectory.AppConfig }) : null) : localStorage.getItem(FILE);
    if (!raw) return;
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) throw new Error("Invalid collections data");
    publish(value.filter(x => x && typeof x.id == "string" && typeof x.name == "string" && Array.isArray(x.samples) && Array.isArray(x.packs)));
  })();
  return loading;
}
async function save() {
  const data = JSON.stringify(state, null, 2);
  writes = writes.catch(() => {}).then(async () => {
    if (IN_TAURI) await writeTextFile(FILE, data, { baseDir: BaseDirectory.AppConfig });
    else localStorage.setItem(FILE, data);
  });
  return writes;
}
export async function createCollection(name: string) {
  await initializeCollections();
  const trimmed = name.trim();
  if (!trimmed) return;
  publish([...state, { id: crypto.randomUUID(), name: trimmed, samples: [], packs: [] }]);
  await save();
}
export async function deleteCollection(id: string) {
  await initializeCollections(); publish(state.filter(x => x.id != id)); await save();
}
export async function renameCollection(id: string, name: string) {
  await initializeCollections(); const trimmed = name.trim(); if (!trimmed) return;
  publish(state.map(x => x.id == id ? { ...x, name: trimmed } : x)); await save();
}
export async function updateCollection(id: string, kind: "samples" | "packs", items: (SpliceSample | SpliceSamplePack)[], add: boolean) {
  await initializeCollections();
  publish(state.map(collection => {
    if (collection.id != id) return collection;
    if (kind == "samples") {
      const existing = collection.samples.filter(x => !items.some(y => y.uuid == x.uuid));
      return { ...collection, samples: add ? [...existing, ...items as SpliceSample[]] : existing };
    }
    const existing = collection.packs.filter(x => !items.some(y => y.uuid == x.uuid));
    return { ...collection, packs: add ? [...existing, ...items as SpliceSamplePack[]] : existing };
  }));
  await save();
}
export function useCollections() {
  return useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => state);
}
