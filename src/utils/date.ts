import type { FreshnessLevel } from '../types';

const MS_PER_DAY = 86_400_000;

/**
 * Parse a YYYY-MM-DD string as local midnight so UTC+8 devices never suffer off-by-one day shifts.
 */
export function parseLocalISO(iso: string): Date {
  const parts = iso.split('-').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  const [y, m, d] = parts;
  return new Date(y, m - 1, d);
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return formatLocalDate(new Date());
}

export function addDaysISO(baseISO: string, days: number): string {
  const base = parseLocalISO(baseISO);
  base.setDate(base.getDate() + days);
  return formatLocalDate(base);
}

export function diffDays(targetISO: string, baseISO: string = todayISO()): number {
  const target = parseLocalISO(targetISO);
  const base = parseLocalISO(baseISO);
  return Math.round((target.getTime() - base.getTime()) / MS_PER_DAY);
}

export function computeExpiryFromProdDate(prodDateISO: string, shelfDays: number): string {
  const safeDays = Math.max(0, Math.round(shelfDays));
  return addDaysISO(prodDateISO, safeDays);
}

export function getFreshnessLevel(
  expiryDate: string,
  alertDays: number,
  baseISO: string = todayISO(),
): FreshnessLevel {
  const days = diffDays(expiryDate, baseISO);
  if (days < 0) return 'expired';
  if (days <= 1) return 'urgent';
  if (days <= alertDays) return 'soon';
  return 'fresh';
}

export function getFreshnessProgress(
  addedDate: string,
  expiryDate: string,
  baseISO: string = todayISO(),
): number {
  const total = diffDays(expiryDate, addedDate);
  const remaining = diffDays(expiryDate, baseISO);
  if (remaining <= 0) return 0;
  if (total <= 0) return 100;
  const pct = Math.round((remaining / total) * 100);
  return Math.max(4, Math.min(100, pct));
}

export function formatDateCN(iso: string): string {
  const d = parseLocalISO(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatFullDateCN(iso: string): string {
  const d = parseLocalISO(iso);
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatRemainingText(daysLeft: number): string {
  if (daysLeft < 0) {
    return `已过期 ${Math.abs(daysLeft)} 天`;
  }
  if (daysLeft === 0) return '今天到期';
  if (daysLeft === 1) return '明天到期';
  return `剩 ${daysLeft} 天`;
}
