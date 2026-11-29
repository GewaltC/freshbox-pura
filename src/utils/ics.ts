import type { FoodItem, ZoneConfig } from '../types';
import { DEFAULT_ZONES, findZone } from '../data/presets';
import { addDaysISO, diffDays, formatDateCN, parseLocalISO, todayISO } from './date';

function escapeIcsText(text: string): string {
  return text
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\r\n', '\\n')
    .replaceAll('\n', '\\n');
}

function toIcsDateTime(isoDate: string, hour = 9, minute = 0): string {
  const d = parseLocalISO(isoDate);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `${y}${m}${day}T${hh}${mm}00`;
}

function toIcsUtcStamp(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

export function buildExpiryIcs(
  items: FoodItem[],
  alertDays: number,
  baseISO: string = todayISO(),
  zones: ZoneConfig[] = DEFAULT_ZONES,
): string {
  const dtstamp = toIcsUtcStamp();
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FreshBox Pura//HarmonyOS Fridge Tracker//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:鲜匣冰箱保质期提醒',
  ];

  for (const item of items) {
    if (item.status !== 'active') continue;
    const daysLeft = diffDays(item.expiryDate, baseISO);
    const remindDate =
      daysLeft <= alertDays ? baseISO : addDaysISO(item.expiryDate, -Math.max(1, alertDays));
    const zoneLabel = findZone(zones, item.zone).label;
    const summary = `【鲜匣提醒】${item.name}（${item.quantity}${item.unit}）将于 ${formatDateCN(item.expiryDate)} 到期`;
    const description = [
      `食材：${item.name}`,
      `数量：${item.quantity} ${item.unit}`,
      `存放区域：${zoneLabel}`,
      `到期日期：${item.expiryDate}`,
      item.opened ? '状态：已开封，建议优先食用' : '',
      item.note ? `备注：${item.note}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:freshbox-${item.id}@pura.local`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${toIcsDateTime(remindDate, 9, 0)}`,
      `DTEND:${toIcsDateTime(remindDate, 9, 30)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT0M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(summary)}`,
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(summary)}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadIcsFile(
  items: FoodItem[],
  alertDays: number,
  filename = '鲜匣冰箱保质期提醒.ics',
  zones: ZoneConfig[] = DEFAULT_ZONES,
): void {
  const content = buildExpiryIcs(items, alertDays, todayISO(), zones);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
