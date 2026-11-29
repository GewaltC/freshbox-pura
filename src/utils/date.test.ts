import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  computeExpiryFromProdDate,
  diffDays,
  formatRemainingText,
  getFreshnessLevel,
  getFreshnessProgress,
  parseLocalISO,
} from './date';

describe('date utilities (local timezone safe)', () => {
  it('parses YYYY-MM-DD strictly at local midnight without UTC day shift', () => {
    const parsed = parseLocalISO('2026-11-28');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(10); // November is 10
    expect(parsed.getDate()).toBe(28);
    expect(parsed.getHours()).toBe(0);
  });

  it('adds days accurately across month boundaries', () => {
    expect(addDaysISO('2026-11-28', 5)).toBe('2026-12-03');
    expect(addDaysISO('2026-11-28', -2)).toBe('2026-11-26');
  });

  it('computes exact day differences', () => {
    expect(diffDays('2026-11-28', '2026-11-28')).toBe(0);
    expect(diffDays('2026-12-01', '2026-11-28')).toBe(3);
    expect(diffDays('2026-11-25', '2026-11-28')).toBe(-3);
  });

  it('computes expiry date from production date and shelf life days', () => {
    expect(computeExpiryFromProdDate('2026-11-20', 7)).toBe('2026-11-27');
    expect(computeExpiryFromProdDate('2026-11-20', 30)).toBe('2026-12-20');
  });

  it('classifies freshness levels properly', () => {
    expect(getFreshnessLevel('2026-11-27', 3, '2026-11-28')).toBe('expired');
    expect(getFreshnessLevel('2026-11-28', 3, '2026-11-28')).toBe('urgent');
    expect(getFreshnessLevel('2026-11-29', 3, '2026-11-28')).toBe('urgent');
    expect(getFreshnessLevel('2026-12-01', 3, '2026-11-28')).toBe('soon');
    expect(getFreshnessLevel('2026-12-05', 3, '2026-11-28')).toBe('fresh');
  });

  it('formats Chinese remaining days labels cleanly', () => {
    expect(formatRemainingText(-2)).toBe('已过期 2 天');
    expect(formatRemainingText(0)).toBe('今天到期');
    expect(formatRemainingText(1)).toBe('明天到期');
    expect(formatRemainingText(5)).toBe('剩 5 天');
  });

  it('computes freshness progress percentage within [0, 100]', () => {
    expect(getFreshnessProgress('2026-11-20', '2026-11-30', '2026-11-25')).toBe(50);
    expect(getFreshnessProgress('2026-11-20', '2026-11-25', '2026-11-26')).toBe(0);
  });
});
