import type { FoodItem, ZoneConfig } from '../types';
import { CATEGORIES, findZone } from '../data/presets';
import { diffDays, formatRemainingText, todayISO } from './date';

export function formatWeChatList(
  items: FoodItem[],
  zones: ZoneConfig[],
  alertDays: number,
  mode: 'all' | 'urgent',
  baseISO: string = todayISO(),
): string {
  const active = items.filter((i) => i.status === 'active');

  if (mode === 'urgent') {
    const urgent = active
      .filter((i) => diffDays(i.expiryDate, baseISO) <= alertDays)
      .sort((a, b) => diffDays(a.expiryDate, baseISO) - diffDays(b.expiryDate, baseISO));

    if (urgent.length === 0) {
      return '🧊【鲜匣冰箱日报】\n目前冰箱食材全部处于新鲜期，暂时无需紧急清理！';
    }

    const lines = [`⏰【鲜匣冰箱 · 今日优先消耗清单】(${baseISO})`, ''];
    for (const item of urgent) {
      const cat = CATEGORIES[item.category] ?? CATEGORIES.other;
      const zone = findZone(zones, item.zone);
      const d = diffDays(item.expiryDate, baseISO);
      lines.push(
        `• ${cat.emoji} ${item.name}（${item.quantity}${item.unit}）— ${formatRemainingText(d)}｜${zone.shortLabel}`,
      );
    }
    lines.push('', '💡 建议今晚优先消耗以上食材，避免浪费~');
    return lines.join('\n');
  }

  if (active.length === 0) {
    return '🧊【鲜匣冰箱库存】\n冰箱目前空空如也，去采购补货吧！';
  }

  const lines = [`🧊【鲜匣冰箱库存清单】(${baseISO} · 共 ${active.length} 件)`, ''];
  for (const z of zones) {
    const group = active
      .filter((i) => i.zone === z.id)
      .sort((a, b) => diffDays(a.expiryDate, baseISO) - diffDays(b.expiryDate, baseISO));
    if (group.length === 0) continue;

    lines.push(`${z.emoji} ${z.label}（${group.length}）`);
    for (const item of group) {
      const d = diffDays(item.expiryDate, baseISO);
      lines.push(
        `  - ${item.name} ×${item.quantity}${item.unit}（${formatRemainingText(d)}）`,
      );
    }
    lines.push('');
  }

  // Items whose zone was removed or unrecognized
  const knownIds = new Set(zones.map((z) => z.id));
  const others = active.filter((i) => !knownIds.has(i.zone));
  if (others.length > 0) {
    lines.push(`📦 其他位置（${others.length}）`);
    for (const item of others) {
      const d = diffDays(item.expiryDate, baseISO);
      lines.push(`  - ${item.name} ×${item.quantity}${item.unit}（${formatRemainingText(d)}）`);
    }
  }

  return lines.join('\n').trim();
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}
