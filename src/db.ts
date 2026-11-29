import type { AppSettings, BarcodeRecord, CustomTemplate, FoodItem, ZoneConfig } from './types';
import {
  createDemoItems,
  DEFAULT_FAVORITE_TEMPLATES,
  DEFAULT_ZONES,
} from './data/presets';
import { DEFAULT_SETTINGS, STORAGE_KEY } from './storage';

export interface PersistedState {
  items: FoodItem[];
  settings: AppSettings;
  zones: ZoneConfig[];
  customTemplates: CustomTemplate[];
  barcodeMemory: Record<string, BarcodeRecord>;
}

const DB_NAME = 'freshbox_pura_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'app_state_v2';

export function buildDefaultState(): PersistedState {
  return {
    items: createDemoItems(),
    settings: { ...DEFAULT_SETTINGS },
    zones: DEFAULT_ZONES.map((z) => ({ ...z })),
    customTemplates: DEFAULT_FAVORITE_TEMPLATES.map((t) => ({ ...t })),
    barcodeMemory: {},
  };
}

function normalizeState(raw: Partial<PersistedState> | null | undefined): PersistedState {
  const fallback = buildDefaultState();
  if (!raw) return fallback;
  return {
    items: Array.isArray(raw.items) ? raw.items : fallback.items,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(raw.settings ?? {}),
    },
    zones:
      Array.isArray(raw.zones) && raw.zones.length > 0 ? raw.zones : fallback.zones,
    customTemplates: Array.isArray(raw.customTemplates)
      ? raw.customTemplates
      : fallback.customTemplates,
    barcodeMemory:
      raw.barcodeMemory && typeof raw.barcodeMemory === 'object' ? raw.barcodeMemory : {},
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB 打开失败'));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
  });
}

function tryReadLegacyLocalStorage(): Partial<PersistedState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return null;
  }
}

export async function loadStateFromDB(): Promise<PersistedState> {
  if (typeof indexedDB === 'undefined') {
    return normalizeState(tryReadLegacyLocalStorage());
  }

  try {
    const db = await openDB();
    const record = await new Promise<Partial<PersistedState> | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as Partial<PersistedState> | undefined);
      req.onerror = () => reject(req.error);
    });

    if (record) {
      return normalizeState(record);
    }

    // First run on V2: migrate legacy localStorage data if present, else seed demo data
    const legacy = tryReadLegacyLocalStorage();
    const initialState = normalizeState(legacy);
    await saveStateToDB(initialState);
    return initialState;
  } catch {
    return normalizeState(tryReadLegacyLocalStorage());
  }
}

export async function saveStateToDB(state: PersistedState): Promise<boolean> {
  if (typeof indexedDB === 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return true;
  } catch {
    return false;
  }
}
