import { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import type { FoodItem, ZoneConfig } from '../types';
import { CATEGORIES, CATEGORY_LIST } from '../data/presets';

interface StatsViewProps {
  activeItems: FoodItem[];
  historyItems: FoodItem[];
  zones: ZoneConfig[];
  zoneCounts: Record<string, number>;
  onRestoreItem: (id: string) => void;
}

export function StatsView({
  activeItems,
  historyItems,
  zones,
  zoneCounts,
  onRestoreItem,
}: StatsViewProps) {
  const consumedCount = useMemo(
    () => historyItems.filter((i) => i.status === 'consumed').length,
    [historyItems],
  );
  const discardedCount = useMemo(
    () => historyItems.filter((i) => i.status === 'discarded').length,
    [historyItems],
  );
  const totalFinished = consumedCount + discardedCount;
  const freshRate = totalFinished > 0 ? Math.round((consumedCount / totalFinished) * 100) : 100;

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of activeItems) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return CATEGORY_LIST.map((cat) => ({
      ...cat,
      count: map.get(cat.id) ?? 0,
    }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [activeItems]);

  const maxZoneCount = Math.max(1, ...zones.map((z) => zoneCounts[z.id] ?? 0));

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (freshRate / 100) * circumference;

  return (
    <div className="space-y-4 px-4 pb-6 pt-3 pt-safe">
      <header className="pt-1">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">鲜度消耗统计</h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
          追踪浪费与消耗习惯，把每一分食材价值留住
        </p>
      </header>

      {/* Hero Donut Card */}
      <section className="flex items-center justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-white/8 dark:bg-[#121417]">
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
          <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
            <circle
              cx="48"
              cy="48"
              r={radius}
              strokeWidth="10"
              fill="none"
              className="stroke-slate-100 dark:stroke-zinc-800"
            />
            <circle
              cx="48"
              cy="48"
              r={radius}
              strokeWidth="10"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="stroke-teal-500 transition-all duration-500"
            />
          </svg>
          <div className="absolute text-center">
            <div className="text-lg font-extrabold text-slate-900 dark:text-white">{freshRate}%</div>
            <div className="text-[10px] text-slate-400 dark:text-zinc-500">守护率</div>
          </div>
        </div>

        <div className="flex-1 space-y-2">
          <div className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            {freshRate >= 85
              ? '冰箱管理大师！几乎零浪费'
              : freshRate >= 60
                ? '表现不错，继续关注临期菜品'
                : '最近扔掉较多，建议开启每日汇总通知'}
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <MiniStat label="已吃掉" value={consumedCount} color="text-emerald-600 dark:text-emerald-400" />
            <MiniStat label="已丢弃" value={discardedCount} color="text-rose-500 dark:text-rose-400" />
            <MiniStat label="当前在库" value={activeItems.length} color="text-teal-600 dark:text-teal-400" />
          </div>
        </div>
      </section>

      {/* Dynamic Zone Distribution */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 dark:border-white/8 dark:bg-[#121417]">
        <h2 className="mb-3 text-xs font-bold text-slate-700 dark:text-zinc-200">
          冰箱分区存放分布
        </h2>
        <div className="space-y-2.5">
          {zones.map((z) => {
            const count = zoneCounts[z.id] ?? 0;
            const widthPct = Math.round((count / maxZoneCount) * 100);
            return (
              <div key={z.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-zinc-300">
                    {z.emoji} {z.label}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-zinc-100">{count} 件</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-900">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-teal-400 to-teal-600 transition-all duration-300"
                    style={{ width: `${count === 0 ? 0 : Math.max(8, widthPct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Category Distribution */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 dark:border-white/8 dark:bg-[#121417]">
        <h2 className="mb-3 text-xs font-bold text-slate-700 dark:text-zinc-200">
          在库食材种类占比
        </h2>
        {categoryBreakdown.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400 dark:text-zinc-500">
            暂无在库食材数据
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categoryBreakdown.map((cat) => (
              <div
                key={cat.id}
                className={`flex items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-semibold ${cat.bgClass} ${cat.textClass}`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.label}</span>
                <span className="ml-0.5 font-extrabold">×{cat.count}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent History */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 dark:border-white/8 dark:bg-[#121417]">
        <h2 className="mb-3 text-xs font-bold text-slate-700 dark:text-zinc-200">
          最近消耗与清理记录
        </h2>
        {historyItems.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400 dark:text-zinc-500">
            暂无历史记录，在冰箱页面右滑「吃完了」或左滑「丢弃」后会记录在这里
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/5">
            {historyItems.slice(0, 10).map((item) => {
              const cat = CATEGORIES[item.category] ?? CATEGORIES.other;
              return (
                <div key={item.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="text-lg">{cat.emoji}</span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-800 dark:text-zinc-200">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                        {item.status === 'consumed' ? '已顺利吃完' : '已过期清理'} · {item.quantity}{' '}
                        {item.unit}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreItem(item.id)}
                    className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>放回冰箱</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2.5 py-1.5 dark:bg-zinc-900">
      <div className={`text-sm font-extrabold ${color}`}>{value}</div>
      <div className="text-[10px] text-slate-500 dark:text-zinc-400">{label}</div>
    </div>
  );
}
