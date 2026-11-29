import { describe, expect, it } from 'vitest';
import type { FoodItem } from '../types';
import { buildExpiryIcs } from './ics';
import { suggestRecipes } from './recipes';

const sampleItems: FoodItem[] = [
  {
    id: '1',
    name: '鲜牛奶',
    category: 'dairy',
    zone: 'fridge',
    quantity: 1,
    unit: '盒',
    addedDate: '2026-11-24',
    expiryDate: '2026-11-28',
    opened: true,
    status: 'active',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: '2',
    name: '西红柿',
    category: 'vegetable',
    zone: 'fridge',
    quantity: 3,
    unit: '个',
    addedDate: '2026-11-26',
    expiryDate: '2026-11-30',
    status: 'active',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: '3',
    name: '土鸡蛋',
    category: 'egg_tofu',
    zone: 'door',
    quantity: 6,
    unit: '个',
    addedDate: '2026-11-25',
    expiryDate: '2026-12-10',
    status: 'active',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: '4',
    name: '已吃完酸奶',
    category: 'dairy',
    zone: 'fridge',
    quantity: 0,
    unit: '杯',
    addedDate: '2026-11-20',
    expiryDate: '2026-11-26',
    status: 'consumed',
    updatedAt: '2026-11-26T00:00:00.000Z',
  },
];

describe('Huawei Calendar .ics export & recipe suggestions', () => {
  it('generates valid RFC 5545 VCALENDAR with CRLF and VALARM for active items only', () => {
    const ics = buildExpiryIcs(sampleItems, 3, '2026-11-28');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('END:VCALENDAR\r\n');
    expect(ics).toContain('【鲜匣提醒】鲜牛奶（1盒）');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).not.toContain('已吃完酸奶');
    // Fresh item (2026-12-10) should remind 3 days before (20261207)
    expect(ics).toContain('DTSTART:20261207T090000');
  });

  it('suggests matching recipes for expiring or opened foods', () => {
    const ideas = suggestRecipes(sampleItems, 3, '2026-11-28');
    expect(ideas.length).toBeGreaterThan(0);
    expect(ideas.some((idea) => idea.id === 'tomato-egg')).toBe(true);
  });
});
