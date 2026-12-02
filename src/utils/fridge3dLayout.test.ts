import { describe, expect, it } from 'vitest';
import { createDemoItems } from '../data/presets';
import { buildFridge3DPlacements, HAIER_165L_DIMS } from './fridge3dLayout';

describe('Haier 小奶芙 165L 3D layout engine', () => {
  it('matches real physical aspect ratio 528x500x1326 mm', () => {
    expect(HAIER_165L_DIMS.width / HAIER_165L_DIMS.depth).toBeCloseTo(528 / 500, 3);
    expect(HAIER_165L_DIMS.height / HAIER_165L_DIMS.depth).toBeCloseTo(1326 / 500, 3);
  });

  it('places active demo items into their corresponding 3D compartments without overlap', () => {
    const demo = createDemoItems('2026-12-02');
    const placements = buildFridge3DPlacements(demo, 3, '2026-12-02');

    // Only active items (9 in demo) should be placed
    expect(placements).toHaveLength(9);

    const byBucket = (b: string) => placements.filter((p) => p.bucket === b);
    expect(byBucket('fridge').length).toBeGreaterThan(0);
    expect(byBucket('chiller')).toHaveLength(1);
    expect(byBucket('door')).toHaveLength(1);
    expect(byBucket('freezer')).toHaveLength(2);

    // Every slot inside the same bucket must have distinct coordinates
    for (const bucket of ['fridge', 'chiller', 'door', 'freezer'] as const) {
      const coords = byBucket(bucket).map((p) => p.position.join(','));
      expect(new Set(coords).size).toBe(coords.length);
    }
  });

  it('maps custom zones cleanly to fridge bucket and caps at max shelf slots', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      id: `item-${i}`,
      name: `蔬菜${i}`,
      category: 'vegetable' as const,
      zone: 'zone-custom-baby',
      quantity: 1,
      unit: '袋',
      addedDate: '2026-12-01',
      expiryDate: '2026-12-06',
      status: 'active' as const,
      updatedAt: '2026-12-01T00:00:00.000Z',
    }));

    const placements = buildFridge3DPlacements(many, 3, '2026-12-02');
    expect(placements).toHaveLength(12);
    expect(placements.every((p) => p.bucket === 'fridge')).toBe(true);
  });
});
