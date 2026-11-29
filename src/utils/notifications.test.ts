import { describe, expect, it } from 'vitest';
import type { FoodItem } from '../types';
import { buildDailyDigestPlan, parseReminderTime } from './notifications';

const items: FoodItem[] = [
  {
    id: 'a',
    name: '鲜牛奶',
    category: 'dairy',
    zone: 'fridge',
    quantity: 1,
    unit: '盒',
    addedDate: '2026-11-24',
    expiryDate: '2026-11-28',
    status: 'active',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'b',
    name: '嫩豆腐',
    category: 'egg_tofu',
    zone: 'fridge',
    quantity: 1,
    unit: '盒',
    addedDate: '2026-11-26',
    expiryDate: '2026-11-30',
    status: 'active',
    updatedAt: '2026-11-28T00:00:00.000Z',
  },
];

describe('daily digest notification planner', () => {
  it('parses reminder HH:mm safely', () => {
    expect(parseReminderTime('09:00')).toEqual({ hour: 9, minute: 0 });
    expect(parseReminderTime('21:30')).toEqual({ hour: 21, minute: 30 });
    expect(parseReminderTime('invalid')).toEqual({ hour: 9, minute: 0 });
  });

  it('builds consolidated daily summary alerts across upcoming days', () => {
    const plan = buildDailyDigestPlan(items, 3, '08:30', '2026-11-28', 3);
    expect(plan).toHaveLength(3);
    expect(plan[0]).toMatchObject({
      dateISO: '2026-11-28',
      hour: 8,
      minute: 30,
      urgentCount: 2,
    });
    expect(plan[0].body).toContain('鲜牛奶(今天到期)');
    expect(plan[0].body).toContain('嫩豆腐(剩2天)');
  });
});
