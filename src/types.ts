export type FoodCategory =
  | 'vegetable'
  | 'fruit'
  | 'meat'
  | 'seafood'
  | 'dairy'
  | 'egg_tofu'
  | 'beverage'
  | 'condiment'
  | 'leftover'
  | 'frozen'
  | 'other';

export type StorageZone = string;

export type FoodStatus = 'active' | 'consumed' | 'discarded';

export type FreshnessLevel = 'expired' | 'urgent' | 'soon' | 'fresh';

export type ThemeMode = 'system' | 'light' | 'dark';

export type TabId = 'fridge' | 'alerts' | 'stats' | 'settings';

export type SortMode = 'expiry' | 'added' | 'name';

export interface ZoneConfig {
  id: string;
  label: string;
  shortLabel: string;
  temp: string;
  emoji: string;
  hint: string;
  isDefault?: boolean;
}

export interface CustomTemplate {
  id: string;
  name: string;
  category: FoodCategory;
  zone: string;
  shelfDays: number;
  unit: string;
  favorite: boolean;
}

export interface BarcodeRecord {
  code: string;
  name: string;
  category: FoodCategory;
  zone: string;
  shelfDays: number;
  unit: string;
  updatedAt: string;
}

export interface ParsedFoodDraft {
  id: string;
  name: string;
  category: FoodCategory;
  zone: string;
  quantity: number;
  unit: string;
  expiryDate: string;
  shelfDays: number;
  rawSegment: string;
}

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  zone: StorageZone;
  quantity: number;
  unit: string;
  addedDate: string; // YYYY-MM-DD (local)
  expiryDate: string; // YYYY-MM-DD (local)
  opened?: boolean;
  photoDataUrl?: string;
  barcode?: string;
  note?: string;
  status: FoodStatus;
  updatedAt: string; // ISO timestamp
}

export interface FoodPreset {
  id: string;
  name: string;
  category: FoodCategory;
  zone: StorageZone;
  shelfDays: number;
  freezerDays?: number;
  unit: string;
  keywords?: string[];
}

export interface AppSettings {
  alertDays: number;
  theme: ThemeMode;
  showPhoneFrame: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // HH:mm
}

export interface UndoAction {
  label: string;
  snapshot: FoodItem[];
}

export interface RecipeIdea {
  id: string;
  title: string;
  emoji: string;
  prepMinutes: number;
  matchedItems: string[];
  reason: string;
  tip: string;
}

export interface BackupPayload {
  version: 1 | 2;
  exportedAt: string;
  app: 'freshbox-pura';
  items: FoodItem[];
  settings: AppSettings;
  zones?: ZoneConfig[];
  customTemplates?: CustomTemplate[];
  barcodeMemory?: Record<string, BarcodeRecord>;
}
