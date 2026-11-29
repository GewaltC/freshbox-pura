import type { BarcodeRecord, FoodCategory } from '../types';
import { BUILTIN_BARCODES } from '../data/presets';

export interface BarcodeLookupResult {
  code: string;
  found: boolean;
  source: 'memory' | 'builtin' | 'openfoodfacts' | 'unknown';
  record?: Omit<BarcodeRecord, 'updatedAt'>;
}

function guessCategoryFromTags(name: string, tags: string[] = []): {
  category: FoodCategory;
  zone: string;
  shelfDays: number;
  unit: string;
} {
  const joined = `${name} ${tags.join(' ')}`.toLowerCase();
  if (/milk|yogurt|dairy|cheese|奶|酸奶|乳/.test(joined)) {
    return { category: 'dairy', zone: 'fridge', shelfDays: 14, unit: '盒' };
  }
  if (/frozen|dumpling|ice-cream|冻|饺/.test(joined)) {
    return { category: 'frozen', zone: 'freezer', shelfDays: 180, unit: '袋' };
  }
  if (/sauce|condiment|oil|vinegar|酱|调味/.test(joined)) {
    return { category: 'condiment', zone: 'door', shelfDays: 180, unit: '瓶' };
  }
  if (/beverage|drink|tea|coffee|water|juice|茶|饮|水|咖啡/.test(joined)) {
    return { category: 'beverage', zone: 'door', shelfDays: 180, unit: '瓶' };
  }
  if (/meat|beef|pork|chicken|肉/.test(joined)) {
    return { category: 'meat', zone: 'chiller', shelfDays: 5, unit: '盒' };
  }
  return { category: 'other', zone: 'fridge', shelfDays: 14, unit: '件'.replace('件', '盒') };
}

export async function lookupBarcode(
  rawCode: string,
  memory: Record<string, BarcodeRecord>,
): Promise<BarcodeLookupResult> {
  const code = rawCode.trim();
  if (!code) {
    return { code, found: false, source: 'unknown' };
  }

  // 1. User's personal local barcode memory (offline instant hit)
  const memorized = memory[code];
  if (memorized) {
    return {
      code,
      found: true,
      source: 'memory',
      record: {
        code: memorized.code,
        name: memorized.name,
        category: memorized.category,
        zone: memorized.zone,
        shelfDays: memorized.shelfDays,
        unit: memorized.unit,
      },
    };
  }

  // 2. Built-in Chinese supermarket barcode presets (offline instant hit)
  const builtin = BUILTIN_BARCODES[code];
  if (builtin) {
    return {
      code,
      found: true,
      source: 'builtin',
      record: builtin,
    };
  }

  // 3. Optional online lookup via Open Food Facts (graceful timeout fallback)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`,
      { signal: controller.signal },
    );
    clearTimeout(timer);

    if (resp.ok) {
      const data = (await resp.json()) as {
        status?: number;
        product?: {
          product_name_zh?: string;
          product_name?: string;
          brands?: string;
          categories_tags?: string[];
        };
      };
      const prod = data.product;
      const productName = prod?.product_name_zh || prod?.product_name;
      if (data.status === 1 && productName) {
        const displayName = prod?.brands
          ? `${prod.brands.split(',')[0].trim()} ${productName}`.trim()
          : productName.trim();
        const guessed = guessCategoryFromTags(displayName, prod?.categories_tags);
        return {
          code,
          found: true,
          source: 'openfoodfacts',
          record: {
            code,
            name: displayName,
            ...guessed,
          },
        };
      }
    }
  } catch {
    // Offline or network timeout: fall back cleanly to unknown
  }

  return { code, found: false, source: 'unknown' };
}
