import { exists, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { BaseDirectory } from "@tauri-apps/api/path";
import { useSyncExternalStore } from "react";
import { IN_TAURI } from "./native";
import type { SpliceSample, SpliceSamplePack } from "./splice/api";

type Favorites = { samples: SpliceSample[], packs: SpliceSamplePack[] };
const FILE = "favorites.json";
let state: Favorites = { samples: [], packs: [] };
let loading: Promise<void> | null = null;
let writes = Promise.resolve();
const listeners = new Set<() => void>();

function publish(next: Favorites) {
  state = next;
  for (const listener of listeners) listener();
}

export function initializeFavorites() {
  if (loading) return loading;
  loading = (async () => {
    let raw: string | null = null;
    if (IN_TAURI) {
      if (await exists(FILE, { baseDir: BaseDirectory.AppConfig }))
        raw = await readTextFile(FILE, { baseDir: BaseDirectory.AppConfig });
    } else raw = localStorage.getItem(FILE);
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<Favorites>;
    publish({ samples: Array.isArray(saved.samples) ? saved.samples : [], packs: Array.isArray(saved.packs) ? saved.packs : [] });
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

export async function toggleFavoritePack(pack: SpliceSamplePack) {
  await initializeFavorites();
  const packs = state.packs.some(x => x.uuid == pack.uuid)
    ? state.packs.filter(x => x.uuid != pack.uuid) : [pack, ...state.packs];
  publish({ ...state, packs });
  await save();
}

export async function toggleFavoriteSample(sample: SpliceSample) {
  await initializeFavorites();
  const samples = state.samples.some(x => x.uuid == sample.uuid)
    ? state.samples.filter(x => x.uuid != sample.uuid) : [sample, ...state.samples];
  publish({ ...state, samples });
  await save();
}

export function useFavorites() {
  return useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, () => state);
}
