import type { FoodCategory, FoodItem, FreshnessLevel } from '../types';
import { getFreshnessLevel, todayISO } from './date';

/**
 * Exact normalized dimensions of Haier 小奶芙 165L (HC2-165WGHC2E9WV):
 * Real physical size: 528mm (W) × 500mm (D) × 1326mm (H)
 * Scaled by 1/500 so D = 1.00 scene unit.
 */
export const HAIER_165L_DIMS = {
  width: 1.056,
  depth: 1.0,
  height: 2.652,
  wall: 0.068,
  upperDoorRatio: 0.595,
  lowerDoorRatio: 0.39,
  doorThickness: 0.088,
  gap: 0.022,
} as const;

export type Food3DShape = 'carton' | 'bottle' | 'fruit' | 'bowl' | 'box' | 'pouch';
export type CompartmentBucket = 'fridge' | 'chiller' | 'door' | 'freezer';

export interface Food3DPlacement {
  id: string;
  name: string;
  bucket: CompartmentBucket;
  shape: Food3DShape;
  freshness: FreshnessLevel;
  bodyColor: string;
  accentColor: string;
  /** Local coordinates inside the target compartment container */
  position: [number, number, number];
  scale: number;
}

const CATEGORY_VISUALS: Record<
  FoodCategory,
  { shape: Food3DShape; bodyColor: string; accentColor: string }
> = {
  dairy: { shape: 'carton', bodyColor: '#f8fafc', accentColor: '#38bdf8' },
  beverage: { shape: 'bottle', bodyColor: '#7dd3fc', accentColor: '#0284c7' },
  condiment: { shape: 'bottle', bodyColor: '#fb923c', accentColor: '#c2410c' },
  fruit: { shape: 'fruit', bodyColor: '#fb7185', accentColor: '#4ade80' },
  vegetable: { shape: 'bowl', bodyColor: '#4ade80', accentColor: '#15803d' },
  meat: { shape: 'box', bodyColor: '#f87171', accentColor: '#fef2f2' },
  seafood: { shape: 'box', bodyColor: '#60a5fa', accentColor: '#e0f2fe' },
  egg_tofu: { shape: 'box', bodyColor: '#fde68a', accentColor: '#f59e0b' },
  leftover: { shape: 'bowl', bodyColor: '#c4b5fd', accentColor: '#7c3aed' },
  frozen: { shape: 'pouch', bodyColor: '#93c5fd', accentColor: '#2563eb' },
  other: { shape: 'box', bodyColor: '#e2d9cb', accentColor: '#8d7b68' },
};

export const FRESHNESS_RING_COLORS: Record<FreshnessLevel, string> = {
  expired: '#f43f5e',
  urgent: '#f97316',
  soon: '#f59e0b',
  fresh: '#10b981',
};

function mapZoneToBucket(zoneId: string): CompartmentBucket {
  if (zoneId === 'freezer') return 'freezer';
  if (zoneId === 'chiller') return 'chiller';
  if (zoneId === 'door') return 'door';
  return 'fridge';
}

// Local coordinates inside the upper fridge cavity (centered on fridge body)
const FRIDGE_SHELF_SLOTS: [number, number, number][] = [
  // Top shelf (y = 0.88)
  [-0.26, 0.88, -0.06],
  [0.0, 0.88, -0.04],
  [0.26, 0.88, -0.06],
  // Middle shelf (y = 0.54)
  [-0.26, 0.54, -0.04],
  [0.0, 0.54, -0.02],
  [0.26, 0.54, -0.04],
  // Lower shelf above crisper (y = 0.21)
  [-0.26, 0.21, -0.03],
  [0.0, 0.21, -0.02],
  [0.26, 0.21, -0.03],
  // Back row overflow
  [-0.14, 0.88, -0.24],
  [0.14, 0.54, -0.24],
  [-0.14, 0.21, -0.24],
];

// Local coordinates inside the sliding 0°C crisper drawer (origin at drawer center)
const CHILLER_SLOTS: [number, number, number][] = [
  [-0.22, 0.0, 0.06],
  [0.08, 0.0, 0.06],
  [-0.08, 0.0, -0.14],
  [0.22, 0.0, -0.12],
];

// Local coordinates on the inside of the swinging upper door (origin at door pivot x = 0, width = 1.056)
const DOOR_RACK_SLOTS: [number, number, number][] = [
  // Lower bottle rack
  [0.28, -0.44, -0.11],
  [0.52, -0.44, -0.11],
  [0.76, -0.44, -0.11],
  // Middle rack
  [0.32, -0.06, -0.11],
  [0.72, -0.06, -0.11],
  // Upper egg/condiment rack
  [0.52, 0.34, -0.11],
];

// Local coordinates inside the sliding lower freezer drawer assembly (origin at freezer drawer group)
const FREEZER_SLOTS: [number, number, number][] = [
  // Top freezer drawer
  [-0.2, 0.27, 0.02],
  [0.2, 0.27, 0.02],
  // Middle freezer drawer
  [-0.2, -0.04, 0.02],
  [0.2, -0.04, 0.02],
  // Bottom freezer drawer
  [-0.2, -0.35, 0.02],
  [0.2, -0.35, 0.02],
];

const SLOT_TABLE: Record<CompartmentBucket, [number, number, number][]> = {
  fridge: FRIDGE_SHELF_SLOTS,
  chiller: CHILLER_SLOTS,
  door: DOOR_RACK_SLOTS,
  freezer: FREEZER_SLOTS,
};

export function buildFridge3DPlacements(
  items: FoodItem[],
  alertDays: number,
  baseISO: string = todayISO(),
): Food3DPlacement[] {
  const active = items.filter((item) => item.status === 'active');
  const counters: Record<CompartmentBucket, number> = {
    fridge: 0,
    chiller: 0,
    door: 0,
    freezer: 0,
  };

  const placements: Food3DPlacement[] = [];

  for (const item of active) {
    const bucket = mapZoneToBucket(item.zone);
    const slots = SLOT_TABLE[bucket];
    const index = counters[bucket];
    if (index >= slots.length) continue;
    counters[bucket] = index + 1;

    const visual = CATEGORY_VISUALS[item.category] ?? CATEGORY_VISUALS.other;
    const freshness = getFreshnessLevel(item.expiryDate, alertDays, baseISO);

    placements.push({
      id: item.id,
      name: item.name,
      bucket,
      shape: visual.shape,
      freshness,
      bodyColor: visual.bodyColor,
      accentColor: visual.accentColor,
      position: slots[index],
      scale: bucket === 'door' ? 0.85 : 1,
    });
  }

  return placements;
}
