import { describe, expect, it } from 'vitest';
import type { FoodItem } from '../types';
import { DEFAULT_ZONES } from '../data/presets';
import { formatWeChatList } from './shareList';

const sample: FoodItem[] = [
  {
    id: '1',
    name: '鲜牛奶',
    category: 'dairy',
    zone: 'fridge',
    quantity: 1,
    unit: '盒',
    addedDate: '2026-11-24',
    expiryDate: '2026-11-29',
    status: 'active',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: '2',
    name: '速冻水饺',
    category: 'frozen',
    zone: 'freezer',
    quantity: 2,
    unit: '袋',
    addedDate: '2026-11-20',
    expiryDate: '2027-03-01',
    status: 'active',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
];

describe('WeChat share list formatter', () => {
  it('formats urgent list containing only expiring items', () => {
    const text = formatWeChatList(sample, DEFAULT_ZONES, 3, 'urgent', '2026-11-28');
    expect(text).toContain('鲜牛奶');
    expect(text).toContain('明天到期');
    expect(text).not.toContain('速冻水饺');
  });

  it('formats full inventory grouped by zone', () => {
    const text = formatWeChatList(sample, DEFAULT_ZONES, 3, 'all', '2026-11-28');
    expect(text).toContain('冷藏室 4℃');
    expect(text).toContain('冷冻室 -18℃');
    expect(text).toContain('速冻水饺');
  });
});
