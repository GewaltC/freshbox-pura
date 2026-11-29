import type {
  AppSettings,
  BackupPayload,
  BarcodeRecord,
  CustomTemplate,
  FoodItem,
  ZoneConfig,
} from './types';
import { createDemoItems, DEFAULT_FAVORITE_TEMPLATES, DEFAULT_ZONES } from './data/presets';

export const STORAGE_KEY = 'freshbox_pura_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  alertDays: 3,
  theme: 'system',
  showPhoneFrame: true,
  dailyReminderEnabled: true,
  dailyReminderTime: '09:00',
};

interface LegacyPersistedState {
  items: FoodItem[];
  settings: AppSettings;
}

export function loadPersistedState(): LegacyPersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        items: createDemoItems(),
        settings: DEFAULT_SETTINGS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<LegacyPersistedState>;
    const items = Array.isArray(parsed.items) ? parsed.items : createDemoItems();
    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
    };
    return { items, settings };
  } catch {
    return {
      items: createDemoItems(),
      settings: DEFAULT_SETTINGS,
    };
  }
}

export function savePersistedState(state: LegacyPersistedState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportBackupJson(
  items: FoodItem[],
  settings: AppSettings,
  zones: ZoneConfig[] = DEFAULT_ZONES,
  customTemplates: CustomTemplate[] = DEFAULT_FAVORITE_TEMPLATES,
  barcodeMemory: Record<string, BarcodeRecord> = {},
): string {
  const payload: BackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    app: 'freshbox-pura',
    items,
    settings,
    zones,
    customTemplates,
    barcodeMemory,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(rawText: string): {
  items: FoodItem[];
  settings?: AppSettings;
  zones?: ZoneConfig[];
  customTemplates?: CustomTemplate[];
  barcodeMemory?: Record<string, BarcodeRecord>;
} {
  const parsed = JSON.parse(rawText) as Partial<BackupPayload>;
  if (!parsed || !Array.isArray(parsed.items)) {
    throw new Error('备份文件格式不正确：缺少食材列表');
  }
  const validItems: FoodItem[] = parsed.items.filter(
    (item): item is FoodItem =>
      Boolean(
        item &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.expiryDate === 'string',
      ),
  );
  if (validItems.length === 0 && parsed.items.length > 0) {
    throw new Error('备份文件中的食材记录格式无效');
  }
  return {
    items: validItems,
    settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : undefined,
    zones: Array.isArray(parsed.zones) && parsed.zones.length > 0 ? parsed.zones : undefined,
    customTemplates: Array.isArray(parsed.customTemplates) ? parsed.customTemplates : undefined,
    barcodeMemory:
      parsed.barcodeMemory && typeof parsed.barcodeMemory === 'object'
        ? parsed.barcodeMemory
        : undefined,
  };
}
