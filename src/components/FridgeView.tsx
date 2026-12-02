import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BellRing,
  Plus,
  Search,
  Share2,
  Star,
  X,
} from 'lucide-react';
import type {
  CustomTemplate,
  FoodCategory,
  FoodItem,
  FreshnessLevel,
  SortMode,
  StorageZone,
  ZoneConfig,
} from '../types';
import { CATEGORIES, CATEGORY_LIST, findZone } from '../data/presets';
import { diffDays, formatFullDateCN, getFreshnessLevel, todayISO } from '../utils/date';
import { FoodCard } from './FoodCard';
import { HaierFridge3D } from './HaierFridge3D';

interface FridgeViewProps {
  items: FoodItem[];
  zones: ZoneConfig[];
  favoriteTemplates: CustomTemplate[];
  alertDays: number;
  counts: {
    total: number;
    expired: number;
    urgent: number;
    soon: number;
    fresh: number;
    zones: Record<string, number>;
  };
  onAddClick: () => void;
  onEditItem: (item: FoodItem) => void;
  onAdjustQty: (id: string, delta: number) => void;
  onConsume: (id: string) => void;
  onDiscard: (id: string) => void;
  onGoAlerts: () => void;
  onQuickRestockTemplate: (tpl: CustomTemplate) => void;
  onCopyWeChatList: (mode: 'all' | 'urgent') => void;
}

type FreshFilter = 'all' | 'warning' | FreshnessLevel;

const BUILTIN_ZONE_IDS = new Set(['fridge', 'chiller', 'freezer', 'door']);

export function FridgeView({
  items,
  zones,
  favoriteTemplates,
  alertDays,
  counts,
  onAddClick,
  onEditItem,
  onAdjustQty,
  onConsume,
  onDiscard,
  onGoAlerts,
  onQuickRestockTemplate,
  onCopyWeChatList,
}: FridgeViewProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState<StorageZone | 'all'>('all');
  const [catFilter, setCatFilter] = useState<FoodCategory | 'all'>('all');
  const [freshFilter, setFreshFilter] = useState<FreshFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('expiry');

  const today = todayISO();

  const customZones = useMemo(
    () => zones.filter((z) => !BUILTIN_ZONE_IDS.has(z.id)),
    [zones],
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((item) => {
        if (zoneFilter !== 'all' && item.zone !== zoneFilter) return false;
        if (catFilter !== 'all' && item.category !== catFilter) return false;
        const level = getFreshnessLevel(item.expiryDate, alertDays, today);
        if (freshFilter === 'warning') {
          if (level === 'fresh') return false;
        } else if (freshFilter !== 'all' && level !== freshFilter) {
          return false;
        }
        if (q) {
          const hit =
            item.name.toLowerCase().includes(q) || (item.note?.toLowerCase().includes(q) ?? false);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'expiry') {
          return diffDays(a.expiryDate, today) - diffDays(b.expiryDate, today);
        }
        if (sortMode === 'added') {
          return b.addedDate.localeCompare(a.addedDate);
        }
        return a.name.localeCompare(b.name, 'zh-CN');
      });
  }, [items, zoneFilter, catFilter, freshFilter, query, sortMode, alertDays, today]);

  const cycleSort = () => {
    setSortMode((prev) => (prev === 'expiry' ? 'added' : prev === 'added' ? 'name' : 'expiry'));
  };

  const sortLabel =
    sortMode === 'expiry' ? '按到期' : sortMode === 'added' ? '按存入' : '按名称';

  const warningCount = counts.expired + counts.urgent + counts.soon;
  const activeZoneLabel =
    zoneFilter === 'all' ? '全部隔层' : findZone(zones, zoneFilter).label;

  return (
    <div className="space-y-3.5 px-4 pb-6 pt-3 pt-safe">
      {/* Minimalist Cream Header */}
      <header className="flex items-center justify-between gap-2 pt-0.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-extrabold tracking-tight text-[#2b231b] dark:text-white">
              鲜匣 · 小奶芙
            </h1>
            {warningCount > 0 && (
              <button
                type="button"
                onClick={onGoAlerts}
                className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300"
              >
                <BellRing className="h-3 w-3" />
                <span>{warningCount} 件临期</span>
              </button>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#837566] dark:text-zinc-400">
            {formatFullDateCN(today)} · 在库 {counts.total} 件
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShareOpen((v) => !v)}
            aria-label="复制微信清单"
            title="复制微信清单"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
              shareOpen
                ? 'border-[#1f8a70] bg-[#1f8a70]/10 text-[#1f8a70] dark:text-teal-300'
                : 'border-[#e5dac9] bg-[#fffdf9] text-[#5e5143] dark:border-white/10 dark:bg-[#121417] dark:text-zinc-300'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              if (searchOpen) setQuery('');
            }}
            aria-label="搜索食材"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
              searchOpen
                ? 'border-[#1f8a70] bg-[#1f8a70]/10 text-[#1f8a70] dark:text-teal-300'
                : 'border-[#e5dac9] bg-[#fffdf9] text-[#5e5143] dark:border-white/10 dark:bg-[#121417] dark:text-zinc-300'
            }`}
          >
            {searchOpen ? <X className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={cycleSort}
            className="flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#e5dac9] bg-[#fffdf9] px-2.5 text-[11px] font-semibold text-[#4e4236] transition active:scale-95 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-200"
          >
            <ArrowUpDown className="h-3 w-3 shrink-0 text-[#1f8a70] dark:text-teal-400" />
            <span>{sortLabel}</span>
          </button>
        </div>
      </header>

      {/* WeChat Share quick menu */}
      {shareOpen && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#e2d6c4] bg-[#fffdf9] p-2.5 shadow-sm dark:border-white/10 dark:bg-[#121417]">
          <button
            type="button"
            onClick={() => {
              onCopyWeChatList('all');
              setShareOpen(false);
            }}
            className="rounded-xl bg-[#1f8a70]/12 px-3 py-2 text-xs font-bold text-[#1a735d] transition active:scale-95 dark:text-teal-300"
          >
            📋 复制全部库存发微信
          </button>
          <button
            type="button"
            onClick={() => {
              onCopyWeChatList('urgent');
              setShareOpen(false);
            }}
            className="rounded-xl bg-amber-500/12 px-3 py-2 text-xs font-bold text-amber-800 transition active:scale-95 dark:text-amber-300"
          >
            ⏰ 复制临期清单发微信
          </button>
        </div>
      )}

      {/* Search bar */}
      {searchOpen && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a8c7d]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索冰箱里的食物名称或备注..."
            className="w-full rounded-2xl border border-[#e3d9c9] bg-[#fffdf9] py-2.5 pl-10 pr-9 text-sm text-[#2d251d] shadow-xs outline-none focus:border-[#1f8a70] dark:border-white/10 dark:bg-[#121417] dark:text-zinc-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9a8c7d]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* HERO: Smooth Interactive 3D Haier 小奶芙 165L */}
      <HaierFridge3D
        items={items}
        alertDays={alertDays}
        selectedZone={zoneFilter}
        zoneCounts={counts.zones}
        onSelectZone={setZoneFilter}
      />

      {/* Sleek Single-Row Freshness Status Pills */}
      <section
        aria-label="鲜度状态筛选"
        className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[#e9e0d3] bg-[#fffdf9] p-1.5 dark:border-white/8 dark:bg-[#121417]"
      >
        <StatusPill
          label="全部"
          value={counts.total}
          active={freshFilter === 'all'}
          tone="neutral"
          onClick={() => setFreshFilter('all')}
        />
        <StatusPill
          label="已过期"
          value={counts.expired}
          active={freshFilter === 'expired'}
          tone="rose"
          onClick={() => setFreshFilter((v) => (v === 'expired' ? 'all' : 'expired'))}
        />
        <StatusPill
          label="临期"
          value={counts.urgent + counts.soon}
          active={freshFilter === 'warning'}
          tone="amber"
          onClick={() => setFreshFilter((v) => (v === 'warning' ? 'all' : 'warning'))}
        />
        <StatusPill
          label="新鲜"
          value={counts.fresh}
          active={freshFilter === 'fresh'}
          tone="sage"
          onClick={() => setFreshFilter((v) => (v === 'fresh' ? 'all' : 'fresh'))}
        />
      </section>

      {/* Custom user-added zones (if any) */}
      {customZones.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <span className="shrink-0 text-[11px] font-semibold text-[#8c7e6f] dark:text-zinc-500">
            自定义隔层:
          </span>
          {customZones.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => setZoneFilter((prev) => (prev === z.id ? 'all' : z.id))}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                zoneFilter === z.id
                  ? 'bg-[#2d251d] text-white dark:bg-teal-500 dark:text-black'
                  : 'border border-[#e5dac9] bg-[#fffdf9] text-[#574a3d] dark:border-white/10 dark:bg-[#121417] dark:text-zinc-300'
              }`}
            >
              {z.emoji} {z.shortLabel} ({counts.zones[z.id] ?? 0})
            </button>
          ))}
        </div>
      )}

      {/* Favorite Quick Restock Bar */}
      {favoriteTemplates.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <span className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-[#b87b33] dark:text-amber-400">
            <Star className="h-3 w-3 fill-current" />
            常买+1
          </span>
          {favoriteTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onQuickRestockTemplate(tpl)}
              className="flex shrink-0 items-center gap-1 rounded-full border border-[#e7decf] bg-[#fffdf9] px-2.5 py-1 text-[11px] font-semibold text-[#473c31] transition active:scale-95 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-200"
            >
              <span>{CATEGORIES[tpl.category]?.emoji ?? '📦'}</span>
              <span>{tpl.name}</span>
              <span className="font-extrabold text-[#1f8a70] dark:text-teal-400">+1</span>
            </button>
          ))}
        </div>
      )}

      {/* Category Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition ${
            catFilter === 'all'
              ? 'border-[#1f8a70] bg-[#1f8a70]/10 font-semibold text-[#1a735d] dark:border-teal-500 dark:text-teal-300'
              : 'border-[#e7decf] bg-[#fffdf9] text-[#7a6c5d] dark:border-white/10 dark:bg-[#121417] dark:text-zinc-400'
          }`}
        >
          全部种类
        </button>
        {CATEGORY_LIST.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCatFilter((prev) => (prev === cat.id ? 'all' : cat.id))}
            className={`shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition ${
              catFilter === cat.id
                ? 'border-[#1f8a70] bg-[#1f8a70]/10 font-semibold text-[#1a735d] dark:border-teal-500 dark:text-teal-300'
                : 'border-[#e7decf] bg-[#fffdf9] text-[#5e5143] dark:border-white/10 dark:bg-[#121417] dark:text-zinc-300'
            }`}
          >
            {cat.emoji} {cat.label}
          </button>
        ))}
      </div>

      {/* Contextual Compartment Inventory Header */}
      <div className="flex items-center justify-between pt-0.5">
        <div className="text-xs font-bold text-[#4a3f34] dark:text-zinc-200">
          {activeZoneLabel} · 共 {filteredItems.length} 件
        </div>
        {(zoneFilter !== 'all' || catFilter !== 'all' || freshFilter !== 'all' || query) && (
          <button
            type="button"
            onClick={() => {
              setZoneFilter('all');
              setCatFilter('all');
              setFreshFilter('all');
              setQuery('');
            }}
            className="text-xs font-semibold text-[#1f8a70] dark:text-teal-400"
          >
            显示全部
          </button>
        )}
      </div>

      {/* Food Items List */}
      {filteredItems.length > 0 ? (
        <div className="space-y-2.5">
          {filteredItems.map((item) => (
            <FoodCard
              key={item.id}
              item={item}
              zones={zones}
              alertDays={alertDays}
              onEdit={onEditItem}
              onAdjustQty={onAdjustQty}
              onConsume={onConsume}
              onDiscard={onDiscard}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#dfd4c3] bg-[#fffdf9]/75 px-6 py-10 text-center dark:border-zinc-800 dark:bg-[#121417]/60">
          <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1e9dc] text-2xl dark:bg-zinc-900">
            🧊
          </div>
          <h3 className="text-sm font-bold text-[#3a3026] dark:text-zinc-200">
            {items.length === 0 ? '小奶芙目前空空如也' : `「${activeZoneLabel}」暂无符合条件食材`}
          </h3>
          <p className="mt-1 text-xs text-[#837566] dark:text-zinc-400">
            点击下方「+」号，支持扫码、语音一句话或超市批量放入冰箱
          </p>
          <button
            type="button"
            onClick={onAddClick}
            className="mt-3.5 flex items-center gap-1.5 rounded-full bg-[#1f8a70] px-4 py-2 text-xs font-bold text-white shadow-sm transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>放入新食材</span>
          </button>
        </div>
      )}
    </div>
  );
}

function StatusPill({
  label,
  value,
  active,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  active: boolean;
  tone: 'neutral' | 'rose' | 'amber' | 'sage';
  onClick: () => void;
}) {
  const numColor = {
    neutral: 'text-[#2d251d] dark:text-zinc-100',
    rose: 'text-rose-600 dark:text-rose-400',
    amber: 'text-amber-600 dark:text-amber-400',
    sage: 'text-[#1f8a70] dark:text-teal-400',
  }[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center rounded-xl py-1.5 transition active:scale-95 ${
        active
          ? 'bg-[#f2eadc] shadow-xs dark:bg-zinc-800'
          : 'hover:bg-[#f8f4ec] dark:hover:bg-zinc-900'
      }`}
    >
      <span className={`text-sm font-extrabold leading-tight ${numColor}`}>{value}</span>
      <span className="text-[10px] font-medium text-[#7e7060] dark:text-zinc-400">{label}</span>
    </button>
  );
}
