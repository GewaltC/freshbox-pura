import { useRef, useState } from 'react';
import { Check, Minus, Plus, Trash2 } from 'lucide-react';
import type { FoodItem, ZoneConfig } from '../types';
import { CATEGORIES, findZone } from '../data/presets';
import {
  diffDays,
  formatDateCN,
  formatRemainingText,
  getFreshnessLevel,
  getFreshnessProgress,
} from '../utils/date';
import { hapticTap } from '../utils/haptics';

interface FoodCardProps {
  item: FoodItem;
  zones: ZoneConfig[];
  alertDays: number;
  onEdit: (item: FoodItem) => void;
  onAdjustQty: (id: string, delta: number) => void;
  onConsume: (id: string) => void;
  onDiscard: (id: string) => void;
}

const SWIPE_THRESHOLD = 72;
const MAX_OFFSET = 108;

export function FoodCard({
  item,
  zones,
  alertDays,
  onEdit,
  onAdjustQty,
  onConsume,
  onDiscard,
}: FoodCardProps) {
  const cat = CATEGORIES[item.category] ?? CATEGORIES.other;
  const zone = findZone(zones, item.zone);
  const daysLeft = diffDays(item.expiryDate);
  const level = getFreshnessLevel(item.expiryDate, alertDays);
  const progress = getFreshnessProgress(item.addedDate, item.expiryDate);

  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touchRef = useRef<{
    startX: number;
    startY: number;
    locked: 'x' | 'y' | null;
    triggeredHint: boolean;
  } | null>(null);

  const badgeStyles = {
    expired: 'bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
    urgent: 'bg-orange-500/15 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300',
    soon: 'bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
    fresh: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  }[level];

  const barColor = {
    expired: 'bg-rose-500',
    urgent: 'bg-orange-500',
    soon: 'bg-amber-500',
    fresh: 'bg-teal-500',
  }[level];

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      locked: null,
      triggeredHint: false,
    };
    setDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const state = touchRef.current;
    if (!state || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - state.startX;
    const dy = t.clientY - state.startY;

    if (!state.locked) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        state.locked = 'y';
        return;
      }
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        state.locked = 'x';
      } else {
        return;
      }
    }

    if (state.locked === 'y') return;

    const clamped = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, dx));
    if (!state.triggeredHint && Math.abs(clamped) >= SWIPE_THRESHOLD) {
      state.triggeredHint = true;
      hapticTap();
    }
    setOffsetX(clamped);
  };

  const handleTouchEnd = () => {
    const state = touchRef.current;
    touchRef.current = null;
    setDragging(false);

    if (state?.locked === 'x') {
      if (offsetX >= SWIPE_THRESHOLD) {
        setOffsetX(0);
        onConsume(item.id);
        return;
      }
      if (offsetX <= -SWIPE_THRESHOLD) {
        setOffsetX(0);
        if (item.quantity > 1) {
          onAdjustQty(item.id, -1);
        } else {
          onDiscard(item.id);
        }
        return;
      }
    }
    setOffsetX(0);
  };

  const rightTriggered = offsetX >= SWIPE_THRESHOLD;
  const leftTriggered = offsetX <= -SWIPE_THRESHOLD;

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Swipe background actions */}
      {offsetX > 0 && (
        <div
          className={`absolute inset-0 flex items-center justify-start px-5 text-xs font-bold text-white transition-colors ${
            rightTriggered ? 'bg-emerald-500' : 'bg-emerald-500/75'
          }`}
        >
          <Check className="mr-1.5 h-4 w-4 stroke-[2.5]" />
          <span>{rightTriggered ? '松手标记吃完了' : '右滑吃完了'}</span>
        </div>
      )}
      {offsetX < 0 && (
        <div
          className={`absolute inset-0 flex items-center justify-end px-5 text-xs font-bold text-white transition-colors ${
            leftTriggered ? 'bg-rose-500' : 'bg-rose-500/75'
          }`}
        >
          <span>
            {item.quantity > 1
              ? leftTriggered
                ? '松手数量 -1'
                : '左滑数量 -1'
              : leftTriggered
                ? '松手丢弃'
                : '左滑丢弃'}
          </span>
          <Trash2 className="ml-1.5 h-4 w-4" />
        </div>
      )}

      <article
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          transform: offsetX !== 0 ? `translateX(${offsetX}px)` : undefined,
          transition: dragging ? 'none' : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="group relative overflow-hidden rounded-2xl border border-[#ebe2d5] bg-[#fffdf9] shadow-[0_2px_10px_-4px_rgba(74,56,36,0.08)] dark:border-white/8 dark:bg-[#121417]"
      >
        <div className="flex items-start gap-3 p-3.5">
          {/* Photo thumbnail or Category emoji */}
          <button
            type="button"
            onClick={() => onEdit(item)}
            className={`relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl ${cat.bgClass}`}
          >
            {item.photoDataUrl ? (
              <img
                src={item.photoDataUrl}
                alt={item.name}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <span className="text-2xl leading-none">{cat.emoji}</span>
            )}
          </button>

          {/* Main details (tap to edit) */}
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <h3 className="truncate text-[15px] font-semibold text-[#2d251d] dark:text-zinc-100">
                  {item.name}
                </h3>
                {item.opened && (
                  <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    已开封
                  </span>
                )}
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeStyles}`}
              >
                {formatRemainingText(daysLeft)}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#7d7061] dark:text-zinc-400">
              <span>
                {zone.emoji} {zone.shortLabel}
              </span>
              <span>·</span>
              <span>{cat.label}</span>
              <span>·</span>
              <span>到期 {formatDateCN(item.expiryDate)}</span>
            </div>

            {item.note && (
              <p className="mt-1 truncate text-[11px] text-[#9b8d7e] dark:text-zinc-500">
                备注：{item.note}
              </p>
            )}
          </button>
        </div>

        {/* Bottom quick action bar */}
        <div className="flex items-center justify-between border-t border-[#f1e9dc] px-3.5 py-2 dark:border-white/5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onAdjustQty(item.id, -1)}
              aria-label="减少数量"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#f3ede2] text-[#615446] transition hover:bg-[#e9e0d1] active:scale-90 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-12 text-center text-xs font-semibold text-[#453a2f] dark:text-zinc-200">
              {item.quantity} {item.unit}
            </span>
            <button
              type="button"
              onClick={() => onAdjustQty(item.id, 1)}
              aria-label="增加数量"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#f3ede2] text-[#615446] transition hover:bg-[#e9e0d1] active:scale-90 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onConsume(item.id)}
              className="flex items-center gap-1 rounded-xl bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 active:scale-95 dark:bg-emerald-500/18 dark:text-emerald-300"
            >
              <Check className="h-3.5 w-3.5" />
              <span>吃完了</span>
            </button>
            <button
              type="button"
              onClick={() => onDiscard(item.id)}
              aria-label="丢弃"
              className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#f3ede2] text-[#9b8d7e] transition hover:bg-rose-500/15 hover:text-rose-500 active:scale-95 dark:bg-zinc-800/80 dark:text-zinc-500 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Freshness hairline progress */}
        <div className="h-[3px] w-full bg-[#f1e9dc] dark:bg-zinc-900">
          <div
            className={`h-full transition-all duration-300 ${barColor}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </article>
    </div>
  );
}
