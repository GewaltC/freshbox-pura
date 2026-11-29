import { useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Database,
  Download,
  Moon,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  BarcodeRecord,
  CustomTemplate,
  FoodItem,
  ThemeMode,
  ZoneConfig,
} from '../types';
import { exportBackupJson, parseBackupJson } from '../storage';
import { sendTestNotification } from '../utils/notifications';

interface SettingsViewProps {
  items: FoodItem[];
  settings: AppSettings;
  zones: ZoneConfig[];
  customTemplates: CustomTemplate[];
  barcodeMemory: Record<string, BarcodeRecord>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddZone: (zone: Omit<ZoneConfig, 'id'>) => void;
  onUpdateZone: (id: string, patch: Partial<ZoneConfig>) => void;
  onDeleteZone: (id: string) => void;
  onClearBarcodeMemory: () => void;
  onClearExpired: () => void;
  onResetDemo: () => void;
  onClearAll: () => void;
  onImportBackup: (
    items: FoodItem[],
    settings?: AppSettings,
    zones?: ZoneConfig[],
    templates?: CustomTemplate[],
    barcodeMemory?: Record<string, BarcodeRecord>,
  ) => void;
  onNotifyToast: (msg: string) => void;
}

const ZONE_EMOJIS = ['❄️', '🧊', '🏔️', '🚪', '🍼', '🍷', '🥬', '📦'];

export function SettingsView({
  items,
  settings,
  zones,
  customTemplates,
  barcodeMemory,
  onUpdateSettings,
  onAddZone,
  onUpdateZone,
  onDeleteZone,
  onClearBarcodeMemory,
  onClearExpired,
  onResetDemo,
  onClearAll,
  onImportBackup,
  onNotifyToast,
}: SettingsViewProps) {
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [addingZone, setAddingZone] = useState(false);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneTemp, setNewZoneTemp] = useState('2℃');
  const [newZoneEmoji, setNewZoneEmoji] = useState('🍼');
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [editZoneName, setEditZoneName] = useState('');
  const [editZoneTemp, setEditZoneTemp] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const photoCount = items.filter((i) => Boolean(i.photoDataUrl)).length;
  const barcodeCount = Object.keys(barcodeMemory).length;

  const handleExportJson = () => {
    const json = exportBackupJson(items, settings, zones, customTemplates, barcodeMemory);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `鲜匣冰箱备份-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotifyToast('已导出 V2 完整备份文件');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      onImportBackup(
        parsed.items,
        parsed.settings,
        parsed.zones,
        parsed.customTemplates,
        parsed.barcodeMemory,
      );
    } catch (err) {
      onNotifyToast(err instanceof Error ? err.message : '导入失败，请检查文件格式');
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateZone = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newZoneName.trim();
    if (!label) return;
    onAddZone({
      label: newZoneTemp.trim() ? `${label} ${newZoneTemp.trim()}` : label,
      shortLabel: label.slice(0, 6),
      temp: newZoneTemp.trim(),
      emoji: newZoneEmoji,
      hint: '自定义冰箱分区',
    });
    setNewZoneName('');
    setNewZoneTemp('2℃');
    setAddingZone(false);
  };

  const startEditZone = (z: ZoneConfig) => {
    setEditingZoneId(z.id);
    setEditZoneName(z.label);
    setEditZoneTemp(z.temp);
  };

  const saveEditZone = (id: string) => {
    const clean = editZoneName.trim();
    if (!clean) return;
    onUpdateZone(id, {
      label: clean,
      shortLabel: clean.split(' ')[0].slice(0, 6),
      temp: editZoneTemp.trim(),
    });
    setEditingZoneId(null);
  };

  const themeOptions: { id: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { id: 'light', label: '羽纱白', icon: <Sun className="h-3.5 w-3.5" /> },
    { id: 'dark', label: '魅影黑 OLED', icon: <Moon className="h-3.5 w-3.5" /> },
    { id: 'system', label: '跟随系统', icon: <Smartphone className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-4 px-4 pb-6 pt-3 pt-safe">
      <header className="pt-1">
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">设置与设备适配</h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
          IndexedDB 高容量本地隐私库 · 支持打包为原生 APK
        </p>
      </header>

      {/* Huawei Pura 70 Pro+ Native APK & PWA Guide */}
      <section className="rounded-3xl border border-teal-500/25 bg-gradient-to-br from-teal-500/10 via-emerald-500/5 to-transparent p-4 dark:border-teal-400/20">
        <div className="flex items-center gap-2 text-sm font-bold text-teal-800 dark:text-teal-200">
          <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span>华为 Pura 70 Pro+ 原生 APK & 适配说明</span>
        </div>
        <ol className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-zinc-300">
          <li>1. 项目已集成 Capacitor Android 工程与 GitHub Actions 自动打包工作流，推送代码即可下载 `.apk` 安装到手机。</li>
          <li>2. 安装 APK 后在「设置 → 应用 → 应用启动管理」中将鲜匣设为手动管理（允许自启动与后台活动），每日定时推送更稳定。</li>
          <li>3. 「魅影黑 OLED」采用纯黑 #000000 像素，专为 Pura 70 Pro+ LTPO OLED 屏幕省电优化。</li>
        </ol>
      </section>

      {/* Daily Digest Push Settings */}
      <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-4 dark:border-white/8 dark:bg-[#121417]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <div>
              <h2 className="text-xs font-bold text-slate-800 dark:text-zinc-100">
                每日定时汇总推送（防遗忘）
              </h2>
              <p className="text-[11px] text-slate-400 dark:text-zinc-500">
                每天固定时间推送一条当日需优先消耗汇总
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.dailyReminderEnabled}
            onClick={() =>
              onUpdateSettings({ dailyReminderEnabled: !settings.dailyReminderEnabled })
            }
            className={`relative h-6 w-11 rounded-full transition-colors ${
              settings.dailyReminderEnabled ? 'bg-teal-500' : 'bg-slate-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                settings.dailyReminderEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 dark:bg-zinc-900">
          <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">每日提醒时间</span>
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={settings.dailyReminderTime}
              onChange={(e) => onUpdateSettings({ dailyReminderTime: e.target.value })}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await sendTestNotification(items, settings.alertDays);
                onNotifyToast(res.message);
              }}
              className="rounded-xl bg-teal-500/12 px-2.5 py-1 text-xs font-bold text-teal-700 dark:text-teal-300"
            >
              测试推送
            </button>
          </div>
        </div>
      </section>

      {/* Custom Fridge Zones Manager */}
      <section className="space-y-2.5 rounded-3xl border border-slate-200/80 bg-white p-4 dark:border-white/8 dark:bg-[#121417]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold text-slate-700 dark:text-zinc-200">
              自定义冰箱分区隔层 ({zones.length})
            </h2>
            <p className="text-[11px] text-slate-400 dark:text-zinc-500">
              可按自家真实冰箱改名、改温度或新增抽屉
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddingZone((v) => !v)}
            className="flex items-center gap-1 rounded-full bg-teal-500/12 px-3 py-1 text-xs font-bold text-teal-700 dark:text-teal-300"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新增分区</span>
          </button>
        </div>

        {addingZone && (
          <form
            onSubmit={handleCreateZone}
            className="space-y-2 rounded-2xl border border-teal-500/25 bg-teal-500/[0.05] p-3"
          >
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {ZONE_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setNewZoneEmoji(em)}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base ${
                    newZoneEmoji === em
                      ? 'bg-teal-600 text-white'
                      : 'bg-white dark:bg-zinc-900'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                placeholder="如：母婴变温抽屉"
                className="col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
              />
              <input
                type="text"
                value={newZoneTemp}
                onChange={(e) => setNewZoneTemp(e.target.value)}
                placeholder="2℃"
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddingZone(false)}
                className="rounded-xl px-3 py-1 text-xs font-semibold text-slate-500"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-600 px-3 py-1 text-xs font-bold text-white"
              >
                确认添加
              </button>
            </div>
          </form>
        )}

        <div className="space-y-1.5">
          {zones.map((z) => {
            const isEditing = editingZoneId === z.id;
            return (
              <div
                key={z.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3 py-2 dark:bg-zinc-900"
              >
                {isEditing ? (
                  <div className="flex flex-1 items-center gap-1.5">
                    <input
                      type="text"
                      value={editZoneName}
                      onChange={(e) => setEditZoneName(e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-teal-500 bg-white px-2 py-1 text-xs dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <input
                      type="text"
                      value={editZoneTemp}
                      onChange={(e) => setEditZoneTemp(e.target.value)}
                      placeholder="温度"
                      className="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <button
                      type="button"
                      onClick={() => saveEditZone(z.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-600 text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-base">{z.emoji}</span>
                      <span className="truncate text-xs font-semibold text-slate-800 dark:text-zinc-200">
                        {z.label}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditZone(z)}
                        aria-label="编辑分区"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-zinc-800"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {zones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteZone(z.id)}
                          aria-label="删除分区"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Theme Mode */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 dark:border-white/8 dark:bg-[#121417]">
        <h2 className="mb-2.5 text-xs font-bold text-slate-700 dark:text-zinc-200">外观主题</h2>
        <div className="grid grid-cols-3 gap-2">
          {themeOptions.map((opt) => {
            const active = settings.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: opt.id })}
                className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-teal-500 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Alert Threshold */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-4 dark:border-white/8 dark:bg-[#121417]">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-bold text-slate-700 dark:text-zinc-200">临期提前预警天数</h2>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-zinc-500">
              距离到期 ≤ {settings.alertDays} 天时显示黄色预警并计入提醒徽标
            </p>
          </div>
          <span className="rounded-xl bg-teal-500/12 px-2.5 py-1 text-xs font-extrabold text-teal-700 dark:text-teal-300">
            {settings.alertDays} 天
          </span>
        </div>
        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 5, 7].map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => onUpdateSettings({ alertDays: days })}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                settings.alertDays === days
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-zinc-900 dark:text-zinc-300'
              }`}
            >
              {days}天
            </button>
          ))}
        </div>
      </section>

      {/* IndexedDB & Barcode Cache & Data Management */}
      <section className="space-y-2 rounded-3xl border border-slate-200/80 bg-white p-4 dark:border-white/8 dark:bg-[#121417]">
        <div className="mb-1 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-zinc-200">
            <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>本地隐私存储与备份</span>
          </div>
          <span className="flex items-center gap-1 text-[11px] text-slate-400 dark:text-zinc-500">
            <Database className="h-3 w-3" />
            IndexedDB · {photoCount} 张实拍图
          </span>
        </div>

        <button
          type="button"
          onClick={handleExportJson}
          className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <span className="flex items-center gap-2">
            <Download className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            导出 JSON 完整备份（含分区与条码记忆）
          </span>
          <span className="text-[11px] text-slate-400">共 {items.length} 条</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <span className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            从 JSON 备份恢复数据
          </span>
          <span className="text-[11px] text-slate-400">选择文件</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportFile}
          className="hidden"
        />

        <button
          type="button"
          onClick={onClearBarcodeMemory}
          className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <span className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-indigo-500" />
            清空本地扫码记忆库
          </span>
          <span className="text-[11px] text-slate-400">已记 {barcodeCount} 个</span>
        </button>

        <button
          type="button"
          onClick={onClearExpired}
          className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <span className="flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            一键清理全部已过期食物
          </span>
          <span className="text-[11px] text-slate-400">移入历史</span>
        </button>

        <button
          type="button"
          onClick={onResetDemo}
          className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <span className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-slate-500" />
            恢复默认示例冰箱数据
          </span>
          <span className="text-[11px] text-slate-400">体验用</span>
        </button>

        {!confirmClearAll ? (
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-rose-500/8 px-3.5 py-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/15 dark:text-rose-400"
          >
            <span className="flex items-center gap-2">
              <Trash2 className="h-4 w-4" />
              清空全部冰箱记录
            </span>
            <span className="text-[11px]">谨慎操作</span>
          </button>
        ) : (
          <div className="flex items-center justify-between rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5">
            <span className="text-xs font-bold text-rose-600 dark:text-rose-300">
              确定清空所有记录？
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClearAll(false);
                }}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white"
              >
                确认清空
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
