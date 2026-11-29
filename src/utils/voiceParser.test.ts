import { describe, expect, it } from 'vitest';
import { DEFAULT_ZONES } from '../data/presets';
import { parseChineseFoodSentence, parseChineseNumber } from './voiceParser';

describe('voiceParser (Chinese natural sentence food extraction)', () => {
  it('parses Chinese and Arabic numerals accurately', () => {
    expect(parseChineseNumber('两')).toBe(2);
    expect(parseChineseNumber('十二')).toBe(12);
    expect(parseChineseNumber('半')).toBe(0.5);
    expect(parseChineseNumber('15')).toBe(15);
  });

  it('splits multi-item sentences and infers quantity, unit, zone, and expiry', () => {
    const drafts = parseChineseFoodSentence(
      '刚买了两盒鲜牛奶5天过期，还有一斤草莓放保鲜层和两袋水饺放冷冻',
      DEFAULT_ZONES,
      [],
      '2026-11-28',
    );

    expect(drafts).toHaveLength(3);

    expect(drafts[0]).toMatchObject({
      name: '鲜牛奶',
      quantity: 2,
      unit: '盒',
      category: 'dairy',
      zone: 'fridge',
      shelfDays: 5,
      expiryDate: '2026-12-03',
    });

    expect(drafts[1]).toMatchObject({
      name: '草莓',
      quantity: 1,
      unit: '斤',
      category: 'fruit',
      zone: 'chiller',
    });

    expect(drafts[2]).toMatchObject({
      name: '水饺',
      quantity: 2,
      unit: '袋',
      category: 'frozen',
      zone: 'freezer',
    });
  });

  it('matches user custom zones and relative expiry words like 后天到期', () => {
    const customZones = [
      ...DEFAULT_ZONES,
      {
        id: 'zone-baby',
        label: '母婴变温抽屉 2℃',
        shortLabel: '母婴抽屉',
        temp: '2℃',
        emoji: '🍼',
        hint: '',
      },
    ];

    const drafts = parseChineseFoodSentence(
      '一盒嫩豆腐后天到期，一瓶酸奶放母婴抽屉',
      customZones,
      [],
      '2026-11-28',
    );

    expect(drafts).toHaveLength(2);
    expect(drafts[0].expiryDate).toBe('2026-11-30');
    expect(drafts[1].zone).toBe('zone-baby');
  });
});
