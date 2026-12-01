// Persistence of the mock API: the whole database lives in localStorage under one key, with a schema version.
// A version bump, unreadable data or a slice of the wrong shape falls back to the seed.
import { SLICES, isObj, seedDb, type Db } from "./seed";

export const STORAGE_KEY = "healthcare-demo:v1";
export const SCHEMA_VERSION = 1; // bump when a slice's shape changes; old stored data is then dropped

export function loadDb(): Db {
  const db = seedDb();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!isObj(stored) || stored.version !== SCHEMA_VERSION || !isObj(stored.data)) return db;
    for (const k of Object.keys(SLICES) as (keyof Db)[]) {
      if (SLICES[k].valid(stored.data[k])) (db as unknown as Record<string, unknown>)[k] = stored.data[k];
    }
  } catch { /* unreadable: seed */ }
  return db;
}

export function saveDb(db: Db): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, data: db })); } catch { /* storage blocked: nothing persists */ }
}

export function resetDb(): void {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}

/** Read or change one slice. `update` loads, applies the change and saves. */
export const slice = {
  get: <K extends keyof Db>(k: K): Db[K] => loadDb()[k],
  update: <K extends keyof Db>(k: K, fn: (s: Db[K]) => Db[K]): Db[K] => {
    const db = loadDb();
    db[k] = fn(db[k]);
    saveDb(db);
    return db[k];
  },
};
