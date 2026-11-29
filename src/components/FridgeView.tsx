import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BellRing,
  Plus,
  Search,
  Share2,
  Sparkles,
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
import { CATEGORIES, CATEGORY_LIST } from '../data/presets';
import { diffDays, formatFullDateCN, getFreshnessLevel, todayISO } from '../utils/date';
import { FoodCard } from './FoodCard';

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
    sortMode === 'expiry' ? '按到期最近' : sortMode === 'added' ? '按新近存入' : '按名称排序';

  const warningCount = counts.expired + counts.urgent + counts.soon;

  return (
    <div className="space-y-3.5 px-4 pb-6 pt-3 pt-safe">
      {/* HarmonyOS Top Header */}
      <header className="flex items-center justify-between gap-2 pt-1">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              鲜匣 FreshBox
            </h1>
            <span className="shrink-0 rounded-full bg-teal-500/12 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
              Pura 70 Pro+
            </span>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-zinc-400">
            {formatFullDateCN(today)} · 左滑减量/丢弃，右滑吃完了
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShareOpen((v) => !v)}
            aria-label="复制微信清单"
            title="复制微信清单"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
              shareOpen
                ? 'border-teal-500 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                : 'border-slate-200/80 bg-white text-slate-600 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-300'
            }`}
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              if (searchOpen) setQuery('');
            }}
            aria-label="搜索食材"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
              searchOpen
                ? 'border-teal-500 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                : 'border-slate-200/80 bg-white text-slate-600 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-300'
            }`}
          >
            {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={cycleSort}
            className="flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200/80 bg-white px-2.5 text-xs font-medium text-slate-700 transition active:scale-95 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-200"
          >
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span>{sortLabel}</span>
          </button>
        </div>
      </header>

      {/* WeChat Share quick menu */}
      {shareOpen && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-teal-500/25 bg-white p-2.5 shadow-sm dark:border-teal-400/20 dark:bg-[#121417]">
          <button
            type="button"
            onClick={() => {
              onCopyWeChatList('all');
              setShareOpen(false);
            }}
            className="rounded-xl bg-teal-500/12 px-3 py-2 text-xs font-bold text-teal-700 transition active:scale-95 dark:text-teal-300"
          >
            📋 复制全部库存发微信
          </button>
          <button
            type="button"
            onClick={() => {
              onCopyWeChatList('urgent');
              setShareOpen(false);
            }}
            className="rounded-xl bg-amber-500/12 px-3 py-2 text-xs font-bold text-amber-700 transition active:scale-95 dark:text-amber-300"
          >
            ⏰ 复制临期清单发微信
          </button>
        </div>
      )}

      {/* Search bar */}
      {searchOpen && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索冰箱里的食物名称或备注..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-900 shadow-xs outline-none focus:border-teal-500 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* 4 KPI Quick Filter Cards */}
      <section className="grid grid-cols-4 gap-2" aria-label="冰箱状态总览">
        <KpiCard
          label="在库总数"
          value={counts.total}
          active={freshFilter === 'all'}
          tone="slate"
          onClick={() => setFreshFilter('all')}
        />
        <KpiCard
          label="已过期"
          value={counts.expired}
          active={freshFilter === 'expired'}
          tone="rose"
          onClick={() => setFreshFilter((v) => (v === 'expired' ? 'all' : 'expired'))}
        />
        <KpiCard
          label="临期预警"
          value={counts.urgent + counts.soon}
          active={freshFilter === 'warning'}
          tone="amber"
          onClick={() => setFreshFilter((v) => (v === 'warning' ? 'all' : 'warning'))}
        />
        <KpiCard
          label="新鲜充足"
          value={counts.fresh}
          active={freshFilter === 'fresh'}
          tone="teal"
          onClick={() => setFreshFilter((v) => (v === 'fresh' ? 'all' : 'fresh'))}
        />
      </section>

      {/* Favorite Quick Restock Bar */}
      {favoriteTemplates.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <span className="flex shrink-0 items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
            <Star className="h-3 w-3 fill-current" />
            常买+1
          </span>
          {favoriteTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onQuickRestockTemplate(tpl)}
              className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition active:scale-95 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-200"
            >
              <span>{CATEGORIES[tpl.category]?.emoji ?? '📦'}</span>
              <span>{tpl.name}</span>
              <span className="font-extrabold text-teal-600 dark:text-teal-400">+1</span>
            </button>
          ))}
        </div>
      )}

      {/* Urgent Action Banner */}
      {warningCount > 0 && freshFilter === 'all' && !query && (
        <button
          type="button"
          onClick={onGoAlerts}
          className="flex w-full items-center justify-between rounded-2xl border border-amber-300/60 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-3 text-left transition active:scale-[0.99] dark:border-amber-500/20 dark:from-amber-950/40 dark:to-orange-950/30"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <BellRing className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                有 {warningCount} 件食材已过期或即将在 {alertDays} 天内到期
              </div>
              <div className="text-[11px] text-amber-700/80 dark:text-amber-300/75">
                点击查看优先消耗菜单与每日通知设置
              </div>
            </div>
          </div>
          <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
        </button>
      )}

      {/* Dynamic Zone Pills */}
      <div className="flex gap-2 overflow-x-auto pb-0.5 no-scrollbar">
        <button
          type="button"
          onClick={() => setZoneFilter('all')}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            zoneFilter === 'all'
              ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-black'
              : 'bg-white text-slate-600 dark:bg-[#121417] dark:text-zinc-300'
          }`}
        >
          全部分区 ({counts.total})
        </button>
        {zones.map((z) => (
          <button
            key={z.id}
            type="button"
            onClick={() => setZoneFilter((prev) => (prev === z.id ? 'all' : z.id))}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              zoneFilter === z.id
                ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-black'
                : 'bg-white text-slate-600 dark:bg-[#121417] dark:text-zinc-300'
            }`}
          >
            {z.emoji} {z.shortLabel} ({counts.zones[z.id] ?? 0})
          </button>
        ))}
      </div>

      {/* Category Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition ${
            catFilter === 'all'
              ? 'border-teal-500 bg-teal-500/12 text-teal-700 dark:text-teal-300'
              : 'border-slate-200/80 bg-white text-slate-500 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-400'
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
                ? 'border-teal-500 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                : 'border-slate-200/80 bg-white text-slate-600 dark:border-white/10 dark:bg-[#121417] dark:text-zinc-300'
            }`}
          >
            {cat.emoji} {cat.label}
          </button>
        ))}
      </div>

      {/* Active filter hint */}
      {(zoneFilter !== 'all' || catFilter !== 'all' || freshFilter !== 'all' || query) && (
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
          <span>当前筛选结果：{filteredItems.length} 件食材</span>
          <button
            type="button"
            onClick={() => {
              setZoneFilter('all');
              setCatFilter('all');
              setFreshFilter('all');
              setQuery('');
            }}
            className="font-semibold text-teal-600 dark:text-teal-400"
          >
            重置筛选
          </button>
        </div>
      )}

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
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300/80 bg-white/70 px-6 py-12 text-center dark:border-zinc-800 dark:bg-[#121417]/60">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500/12 text-3xl">
            🧊
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-zinc-200">
            {items.length === 0 ? '冰箱目前空空如也' : '没有符合当前筛选的食材'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {items.length === 0
              ? '点击下方「+」号，支持扫码、语音一句话或超市批量录入'
              : '试试切换其他分区、食物种类或重置筛选条件'}
          </p>
          <button
            type="button"
            onClick={onAddClick}
            className="mt-4 flex items-center gap-1.5 rounded-full bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>立即录入食材</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface KpiCardProps {
  label: string;
  value: number;
  active: boolean;
  tone: 'slate' | 'rose' | 'amber' | 'teal';
  onClick: () => void;
}

function KpiCard({ label, value, active, tone, onClick }: KpiCardProps) {
  const toneClasses = {
    slate: 'text-slate-900 dark:text-zinc-100',
    rose: 'text-rose-600 dark:text-rose-400',
    amber: 'text-amber-600 dark:text-amber-400',
    teal: 'text-teal-600 dark:text-teal-400',
  }[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border p-2.5 text-left transition active:scale-95 ${
        active
          ? 'border-teal-500 bg-teal-500/8 shadow-xs dark:bg-teal-500/12'
          : 'border-slate-200/75 bg-white dark:border-white/8 dark:bg-[#121417]'
      }`}
    >
      <div className={`text-lg font-extrabold leading-tight ${toneClasses}`}>{value}</div>
      <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-zinc-400">
        {label}
      </div>
    </button>
  );
}
