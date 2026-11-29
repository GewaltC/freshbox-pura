import { useMemo } from 'react';
import { Bell, CalendarPlus, Check, ChefHat, Clock, Share2, Trash2 } from 'lucide-react';
import type { AppSettings, FoodItem, FreshnessLevel, ZoneConfig } from '../types';
import { CATEGORIES, findZone } from '../data/presets';
import { diffDays, formatDateCN, formatRemainingText, getFreshnessLevel, todayISO } from '../utils/date';
import { downloadIcsFile } from '../utils/ics';
import { sendTestNotification } from '../utils/notifications';
import { suggestRecipes } from '../utils/recipes';

interface AlertViewProps {
  items: FoodItem[];
  zones: ZoneConfig[];
  settings: AppSettings;
  onEditItem: (item: FoodItem) => void;
  onConsume: (id: string) => void;
  onDiscard: (id: string) => void;
  onCopyUrgentWeChat: () => void;
  onNotifyToast: (msg: string) => void;
}

export function AlertView({
  items,
  zones,
  settings,
  onEditItem,
  onConsume,
  onDiscard,
  onCopyUrgentWeChat,
  onNotifyToast,
}: AlertViewProps) {
  const { alertDays, dailyReminderEnabled, dailyReminderTime } = settings;
  const today = todayISO();

  const grouped = useMemo(() => {
    const groups: Record<FreshnessLevel, FoodItem[]> = {
      expired: [],
      urgent: [],
      soon: [],
      fresh: [],
    };
    const sorted = [...items].sort(
      (a, b) => diffDays(a.expiryDate, today) - diffDays(b.expiryDate, today),
    );
    for (const item of sorted) {
      groups[getFreshnessLevel(item.expiryDate, alertDays, today)].push(item);
    }
    return groups;
  }, [items, alertDays, today]);

  const recipes = useMemo(() => suggestRecipes(items, alertDays, today), [items, alertDays, today]);

  const handleExportAllIcs = () => {
    const targets = [...grouped.expired, ...grouped.urgent, ...grouped.soon, ...grouped.fresh];
    if (targets.length === 0) {
      onNotifyToast('当前冰箱没有可导出提醒的食材');
      return;
    }
    downloadIcsFile(targets, alertDays, '鲜匣冰箱保质期提醒.ics', zones);
    onNotifyToast('已生成 .ics 日历文件，华为手机可直接导入「华为日历」');
  };

  const handleTestNotification = async () => {
    const res = await sendTestNotification(items, alertDays);
    onNotifyToast(res.message);
  };

  return (
    <div className="space-y-4 px-4 pb-6 pt-3 pt-safe">
      <header className="pt-1">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">保质期提醒中心</h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
          {dailyReminderEnabled
            ? `每日 ${dailyReminderTime} 自动汇总推送 · 提前 ${alertDays} 天预警`
            : `每日汇总推送已关闭 · 提前 ${alertDays} 天预警`}
        </p>
      </header>

      {/* Huawei Calendar, Notification & WeChat Share Actions */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleExportAllIcs}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-teal-500 to-teal-600 px-2 py-2.5 text-[11px] font-bold text-white shadow-md shadow-teal-500/20 transition active:scale-[0.98]"
        >
          <CalendarPlus className="h-4 w-4" />
          <span>华为日历.ics</span>
        </button>

        <button
          type="button"
          onClick={() => void handleTestNotification()}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200/80 bg-white px-2 py-2.5 text-[11px] font-bold text-slate-700 transition active:scale-[0.98] dark:border-white/10 dark:bg-[#121417] dark:text-zinc-200"
        >
          <Bell className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span>测试系统通知</span>
        </button>

        <button
          type="button"
          onClick={onCopyUrgentWeChat}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200/80 bg-white px-2 py-2.5 text-[11px] font-bold text-slate-700 transition active:scale-[0.98] dark:border-white/10 dark:bg-[#121417] dark:text-zinc-200"
        >
          <Share2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <span>发微信清单</span>
        </button>
      </div>

      {/* Smart Consumption Recipe Ideas */}
      {recipes.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-200">
            <ChefHat className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>今日优先消耗灵感（不浪费冰箱好食材）</span>
          </div>
          <div className="space-y-2">
            {recipes.map((recipe) => (
              <div
                key={recipe.id}
                className="rounded-2xl border border-teal-500/20 bg-teal-500/[0.06] p-3.5 dark:border-teal-400/15 dark:bg-teal-500/[0.08]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{recipe.emoji}</span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {recipe.title}
                    </h3>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:bg-zinc-900 dark:text-teal-300">
                    <Clock className="h-3 w-3" />
                    {recipe.prepMinutes} 分钟
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-teal-700 dark:text-teal-300">
                  {recipe.reason} · 涉及：{recipe.matchedItems.join('、')}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
                  {recipe.tip}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Timeline Groups */}
      <TimelineSection
        title="已过期 · 建议检查或清理"
        accent="rose"
        items={grouped.expired}
        zones={zones}
        onEditItem={onEditItem}
        onConsume={onConsume}
        onDiscard={onDiscard}
        onExportSingle={(item) => {
          downloadIcsFile([item], alertDays, `${item.name}-提醒.ics`, zones);
          onNotifyToast(`已导出「${item.name}」日历提醒`);
        }}
      />

      <TimelineSection
        title="今明到期 · 优先吃掉"
        accent="orange"
        items={grouped.urgent}
        zones={zones}
        onEditItem={onEditItem}
        onConsume={onConsume}
        onDiscard={onDiscard}
        onExportSingle={(item) => {
          downloadIcsFile([item], alertDays, `${item.name}-提醒.ics`, zones);
          onNotifyToast(`已导出「${item.name}」日历提醒`);
        }}
      />

      <TimelineSection
        title={`即将临期（${alertDays} 天内）`}
        accent="amber"
        items={grouped.soon}
        zones={zones}
        onEditItem={onEditItem}
        onConsume={onConsume}
        onDiscard={onDiscard}
        onExportSingle={(item) => {
          downloadIcsFile([item], alertDays, `${item.name}-提醒.ics`, zones);
          onNotifyToast(`已导出「${item.name}」日历提醒`);
        }}
      />

      <TimelineSection
        title="新鲜充裕"
        accent="teal"
        items={grouped.fresh}
        zones={zones}
        onEditItem={onEditItem}
        onConsume={onConsume}
        onDiscard={onDiscard}
        onExportSingle={(item) => {
          downloadIcsFile([item], alertDays, `${item.name}-提醒.ics`, zones);
          onNotifyToast(`已导出「${item.name}」日历提醒`);
        }}
      />
    </div>
  );
}

interface TimelineSectionProps {
  title: string;
  accent: 'rose' | 'orange' | 'amber' | 'teal';
  items: FoodItem[];
  zones: ZoneConfig[];
  onEditItem: (item: FoodItem) => void;
  onConsume: (id: string) => void;
  onDiscard: (id: string) => void;
  onExportSingle: (item: FoodItem) => void;
}

function TimelineSection({
  title,
  accent,
  items,
  zones,
  onEditItem,
  onConsume,
  onDiscard,
  onExportSingle,
}: TimelineSectionProps) {
  if (items.length === 0) return null;

  const dotColor = {
    rose: 'bg-rose-500',
    orange: 'bg-orange-500',
    amber: 'bg-amber-500',
    teal: 'bg-teal-500',
  }[accent];

  const badgeColor = {
    rose: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
    orange: 'bg-orange-500/12 text-orange-600 dark:text-orange-300',
    amber: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
    teal: 'bg-teal-500/12 text-teal-700 dark:text-teal-300',
  }[accent];

  return (
    <section className="space-y-2">
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${dotColor}`} />
        <h2 className="text-xs font-bold text-slate-700 dark:text-zinc-200">
          {title} ({items.length})
        </h2>
      </div>

      <div className="space-y-2">
        {items.map((item) => {
          const cat = CATEGORIES[item.category] ?? CATEGORIES.other;
          const zone = findZone(zones, item.zone);
          const daysLeft = diffDays(item.expiryDate);
          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/75 bg-white p-3 dark:border-white/8 dark:bg-[#121417]"
            >
              <button
                type="button"
                onClick={() => onEditItem(item)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl dark:bg-zinc-900">
                  {cat.emoji}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {item.name}
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeColor}`}>
                      {formatRemainingText(daysLeft)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                    {zone.shortLabel} · {item.quantity} {item.unit} · {formatDateCN(item.expiryDate)}
                  </div>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onExportSingle(item)}
                  title="添加到华为日历"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:text-teal-600 dark:bg-zinc-800 dark:text-zinc-400"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onConsume(item.id)}
                  title="标记已吃完"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDiscard(item.id)}
                  title="丢弃"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
