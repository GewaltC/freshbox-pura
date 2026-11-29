import type { CustomTemplate, FoodCategory, ParsedFoodDraft, ZoneConfig } from '../types';
import { FOOD_PRESETS } from '../data/presets';
import { addDaysISO, todayISO } from './date';

const UNITS_PATTERN = '盒|袋|瓶|个|斤|克|包|份|杯|把|排|罐|根|条|块';

const CN_DIGIT: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  俩: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

export function parseChineseNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed === '半') return 0.5;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number.parseFloat(trimmed);
  }
  if (trimmed === '十') return 10;
  if (trimmed.length === 2 && trimmed[0] === '十' && CN_DIGIT[trimmed[1]] !== undefined) {
    return 10 + CN_DIGIT[trimmed[1]];
  }
  if (trimmed.length === 2 && trimmed[1] === '十' && CN_DIGIT[trimmed[0]] !== undefined) {
    return CN_DIGIT[trimmed[0]] * 10;
  }
  if (
    trimmed.length === 3 &&
    trimmed[1] === '十' &&
    CN_DIGIT[trimmed[0]] !== undefined &&
    CN_DIGIT[trimmed[2]] !== undefined
  ) {
    return CN_DIGIT[trimmed[0]] * 10 + CN_DIGIT[trimmed[2]];
  }
  if (trimmed.length === 1 && CN_DIGIT[trimmed] !== undefined) {
    return CN_DIGIT[trimmed];
  }
  return null;
}

const DEFAULT_DAYS_BY_CATEGORY: Record<FoodCategory, number> = {
  vegetable: 5,
  fruit: 5,
  meat: 4,
  seafood: 2,
  dairy: 7,
  egg_tofu: 7,
  beverage: 30,
  condiment: 90,
  leftover: 2,
  frozen: 180,
  other: 7,
};

function inferCategoryFromName(name: string): FoodCategory {
  if (/奶|酸奶|芝士|黄油|乳/.test(name)) return 'dairy';
  if (/蛋|豆腐|豆干|千张/.test(name)) return 'egg_tofu';
  if (/牛排|猪肉|五花|牛肉|鸡胸|鸡腿|排骨|培根|肉/.test(name)) return 'meat';
  if (/鱼|虾|蟹|贝|海鲜|三文鱼/.test(name)) return 'seafood';
  if (/水饺|饺子|汤圆|肥牛|雪糕|冰淇淋|速冻/.test(name)) return 'frozen';
  if (/草莓|蓝莓|车厘子|苹果|葡萄|青提|橙|桃|梨|瓜|水果/.test(name)) return 'fruit';
  if (/菜|番茄|西红柿|黄瓜|香菇|金针菇|西兰花|葱|蒜|菠菜/.test(name)) return 'vegetable';
  if (/咖啡|茶|可乐|雪碧|啤酒|苏打|饮料|果汁/.test(name)) return 'beverage';
  if (/酱|油|醋|调料|老干妈/.test(name)) return 'condiment';
  if (/剩|汤|熟食|饭/.test(name)) return 'leftover';
  return 'other';
}

function matchZoneFromSegment(
  segment: string,
  zones: ZoneConfig[],
): { zoneId: string | null; stripped: string } {
  let working = segment;

  // Match explicit user-configured zone names first
  for (const z of zones) {
    const candidates = [z.label, z.shortLabel].filter(Boolean);
    for (const c of candidates) {
      if (working.includes(c)) {
        working = working.replace(c, ' ');
        return { zoneId: z.id, stripped: working };
      }
    }
  }

  const synonymRules: { regex: RegExp; target: string }[] = [
    { regex: /(?:放|进|入|存)?(?:在)?(?:冷冻室|速冻区|冷冻|冻起来|冰柜)/, target: 'freezer' },
    { regex: /(?:放|进|入|存)?(?:在)?(?:0度保鲜层|零度保鲜|保鲜层|0℃|0度)/, target: 'chiller' },
    { regex: /(?:放|进|入|存)?(?:在)?(?:门架饮品区|门架区|门架|侧门)/, target: 'door' },
    { regex: /(?:放|进|入|存)?(?:在)?(?:冷藏室|冷藏区|冷藏)/, target: 'fridge' },
  ];

  for (const rule of synonymRules) {
    if (rule.regex.test(working)) {
      working = working.replace(rule.regex, ' ');
      const exists = zones.some((z) => z.id === rule.target);
      return { zoneId: exists ? rule.target : (zones[0]?.id ?? rule.target), stripped: working };
    }
  }

  return { zoneId: null, stripped: working };
}

function extractShelfDays(segment: string): { days: number | null; stripped: string } {
  let working = segment;

  if (/今天(?:过期|到期)/.test(working)) {
    working = working.replace(/今天(?:过期|到期)/g, ' ');
    return { days: 0, stripped: working };
  }
  if (/明天(?:过期|到期)/.test(working)) {
    working = working.replace(/明天(?:过期|到期)/g, ' ');
    return { days: 1, stripped: working };
  }
  if (/后天(?:过期|到期)/.test(working)) {
    working = working.replace(/后天(?:过期|到期)/g, ' ');
    return { days: 2, stripped: working };
  }

  const dayMatch = working.match(
    /(?:保质期(?:还有|剩|有)?|还有|剩)?([零〇一二两三四五六七八九十\d]+)\s*天(?:后)?(?:过期|到期)?/,
  );
  if (dayMatch) {
    const n = parseChineseNumber(dayMatch[1]);
    if (n !== null && n >= 0) {
      working = working.replace(dayMatch[0], ' ');
      return { days: Math.round(n), stripped: working };
    }
  }

  const weekMatch = working.match(
    /(?:保质期)?([零〇一二两三四五六七八九十\d]+)\s*(?:周|星期|礼拜)(?:后)?(?:过期|到期)?/,
  );
  if (weekMatch) {
    const n = parseChineseNumber(weekMatch[1]);
    if (n !== null && n > 0) {
      working = working.replace(weekMatch[0], ' ');
      return { days: Math.round(n * 7), stripped: working };
    }
  }

  const monthMatch = working.match(
    /(?:保质期)?([零〇一二两三四五六七八九十\d]+)\s*个?月(?:后)?(?:过期|到期)?/,
  );
  if (monthMatch) {
    const n = parseChineseNumber(monthMatch[1]);
    if (n !== null && n > 0) {
      working = working.replace(monthMatch[0], ' ');
      return { days: Math.round(n * 30), stripped: working };
    }
  }

  return { days: null, stripped: working };
}

export function parseChineseFoodSentence(
  input: string,
  zones: ZoneConfig[],
  customTemplates: CustomTemplate[] = [],
  baseISO: string = todayISO(),
): ParsedFoodDraft[] {
  const cleaned = input.trim();
  if (!cleaned) return [];

  const segments = cleaned
    .split(/[，,、；;\n]+|\s*(?:还有|以及|另外|再加|外加|和)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: ParsedFoodDraft[] = [];

  segments.forEach((rawSegment, idx) => {
    let working = rawSegment
      .replace(/^(?:我)?(?:刚)?(?:买了点|买了|买回|放入了|放入|放了|加了|记一下|帮我记|记录)\s*/g, '')
      .replace(/[。！!？?]+$/g, '')
      .trim();

    if (!working) return;

    const { days: explicitDays, stripped: afterDays } = extractShelfDays(working);
    working = afterDays.trim();

    const { zoneId: explicitZone, stripped: afterZone } = matchZoneFromSegment(working, zones);
    working = afterZone.replace(/(?:放|存|进|入)(?:在)?$/g, '').trim();

    // Parse leading or inline quantity + unit
    let quantity = 1;
    let unit = '份';
    const qtyUnitRegex = new RegExp(
      `([半零〇一二两俩三四五六七八九十\\d]+(?:\\.\\d+)?)\\s*(${UNITS_PATTERN})`,
    );
    const qtyMatch = working.match(qtyUnitRegex);
    if (qtyMatch) {
      const parsedQty = parseChineseNumber(qtyMatch[1]);
      if (parsedQty !== null && parsedQty > 0) {
        quantity = parsedQty;
      }
      unit = qtyMatch[2];
      working = working.replace(qtyMatch[0], ' ').trim();
    }

    const cleanName = working
      .replace(/^(?:的|点|些)\s*/g, '')
      .replace(/\s+/g, '')
      .trim();
    if (!cleanName) return;

    // Match user custom templates first, then built-in presets
    const matchedTemplate = customTemplates.find(
      (t) => cleanName.includes(t.name) || t.name.includes(cleanName),
    );
    const matchedPreset = !matchedTemplate
      ? FOOD_PRESETS.find(
          (p) =>
            cleanName.includes(p.name) ||
            p.name.includes(cleanName) ||
            p.keywords?.some((k) => cleanName.includes(k)),
        )
      : undefined;

    const category: FoodCategory =
      matchedTemplate?.category ?? matchedPreset?.category ?? inferCategoryFromName(cleanName);

    const fallbackZone =
      category === 'frozen'
        ? (zones.find((z) => z.id === 'freezer')?.id ?? zones[0]?.id ?? 'freezer')
        : (zones[0]?.id ?? 'fridge');

    const zone =
      explicitZone ?? matchedTemplate?.zone ?? matchedPreset?.zone ?? fallbackZone;

    const defaultShelfDays =
      matchedTemplate?.shelfDays ??
      (zone === 'freezer' && matchedPreset?.freezerDays
        ? matchedPreset.freezerDays
        : matchedPreset?.shelfDays) ??
      (zone === 'freezer' ? 180 : DEFAULT_DAYS_BY_CATEGORY[category]);

    const shelfDays = explicitDays ?? defaultShelfDays;
    if (!qtyMatch) {
      unit = matchedTemplate?.unit ?? matchedPreset?.unit ?? '份';
    }

    results.push({
      id: `draft-${idx}-${cleanName}`,
      name: cleanName,
      category,
      zone,
      quantity,
      unit,
      shelfDays,
      expiryDate: addDaysISO(baseISO, shelfDays),
      rawSegment,
    });
  });

  return results;
}
