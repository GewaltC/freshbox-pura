import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  Check,
  ImagePlus,
  Layers,
  Mic,
  QrCode,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BarcodeRecord,
  CustomTemplate,
  FoodCategory,
  FoodItem,
  FoodPreset,
  ParsedFoodDraft,
  StorageZone,
  ZoneConfig,
} from '../types';
import type { NewFoodInput } from '../hooks/useFridgeStore';
import { CATEGORIES, CATEGORY_LIST, FOOD_PRESETS, UNITS } from '../data/presets';
import { addDaysISO, computeExpiryFromProdDate, diffDays, formatDateCN, todayISO } from '../utils/date';
import { captureNativePhoto, compressImageFile } from '../utils/image';
import { hapticTap } from '../utils/haptics';
import type { BarcodeLookupResult } from '../utils/barcode';
import { BarcodeScannerPanel } from './BarcodeScannerPanel';
import { VoiceQuickEntryPanel } from './VoiceQuickEntryPanel';

interface AddFoodSheetProps {
  open: boolean;
  editingItem: FoodItem | null;
  zones: ZoneConfig[];
  customTemplates: CustomTemplate[];
  barcodeMemory: Record<string, BarcodeRecord>;
  onClose: () => void;
  onSave: (input: NewFoodInput) => void;
  onUpdate: (id: string, patch: Partial<FoodItem>) => void;
  onBatchAdd: (inputs: NewFoodInput[]) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (tpl: Omit<CustomTemplate, 'id' | 'favorite'>) => void;
  onSaveBarcodeRecord: (record: Omit<BarcodeRecord, 'updatedAt'>) => void;
}

type SheetMode = 'single' | 'scan' | 'voice' | 'batch';
type ExpiryMode = 'date' | 'production';

const QUICK_DAYS = [
  { label: '+2天', days: 2 },
  { label: '+3天', days: 3 },
  { label: '+7天', days: 7 },
  { label: '+14天', days: 14 },
  { label: '+30天', days: 30 },
  { label: '+90天', days: 90 },
  { label: '+180天', days: 180 },
];

export function AddFoodSheet({
  open,
  editingItem,
  zones,
  customTemplates,
  barcodeMemory,
  onClose,
  onSave,
  onUpdate,
  onBatchAdd,
  onDelete,
  onToggleFavorite,
  onSaveBarcodeRecord,
}: AddFoodSheetProps) {
  const isEditing = Boolean(editingItem);
  const defaultZoneId = zones[0]?.id ?? 'fridge';

  const [mode, setMode] = useState<SheetMode>('single');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('vegetable');
  const [zone, setZone] = useState<StorageZone>(defaultZoneId);
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('盒');
  const [expiryMode, setExpiryMode] = useState<ExpiryMode>('date');
  const [expiryDate, setExpiryDate] = useState(() => addDaysISO(todayISO(), 5));
  const [prodDate, setProdDate] = useState(() => todayISO());
  const [shelfDays, setShelfDays] = useState(7);
  const [opened, setOpened] = useState(false);
  const [note, setNote] = useState('');
  const [barcode, setBarcode] = useState<string | undefined>(undefined);
  const [barcodeBadge, setBarcodeBadge] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [activePreset, setActivePreset] = useState<FoodPreset | null>(null);
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [batchSearch, setBatchSearch] = useState('');

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setMode('single');
      setName(editingItem.name);
      setCategory(editingItem.category);
      setZone(editingItem.zone);
      setQuantity(editingItem.quantity);
      setUnit(editingItem.unit);
      setExpiryMode('date');
      setExpiryDate(editingItem.expiryDate);
      setProdDate(editingItem.addedDate);
      setShelfDays(Math.max(1, diffDays(editingItem.expiryDate, editingItem.addedDate)));
      setOpened(Boolean(editingItem.opened));
      setNote(editingItem.note ?? '');
      setBarcode(editingItem.barcode);
      setBarcodeBadge(null);
      setPhotoDataUrl(editingItem.photoDataUrl);
      setActivePreset(null);
      setSaveAsFavorite(false);
    } else {
      setMode('single');
      setName('');
      setCategory('vegetable');
      setZone(defaultZoneId);
      setQuantity(1);
      setUnit('盒');
      setExpiryMode('date');
      setExpiryDate(addDaysISO(todayISO(), 5));
      setProdDate(todayISO());
      setShelfDays(7);
      setOpened(false);
      setNote('');
      setBarcode(undefined);
      setBarcodeBadge(null);
      setPhotoDataUrl(undefined);
      setActivePreset(null);
      setSaveAsFavorite(false);
      setSelectedBatchIds([]);
      setBatchSearch('');
    }
  }, [open, editingItem, defaultZoneId]);

  const computedExpiry = useMemo(() => {
    if (expiryMode === 'production') {
      return computeExpiryFromProdDate(prodDate, shelfDays);
    }
    return expiryDate;
  }, [expiryMode, prodDate, shelfDays, expiryDate]);

  const favoriteTemplates = useMemo(
    () => customTemplates.filter((t) => t.favorite),
    [customTemplates],
  );

  const presetMatches = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (!q) return FOOD_PRESETS.slice(0, 12);
    return FOOD_PRESETS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.keywords?.some((k) => k.toLowerCase().includes(q)),
    ).slice(0, 12);
  }, [name]);

  const batchList = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    if (!q) return FOOD_PRESETS;
    return FOOD_PRESETS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        CATEGORIES[p.category].label.includes(q) ||
        p.keywords?.some((k) => k.toLowerCase().includes(q)),
    );
  }, [batchSearch]);

  if (!open) return null;

  const ensureValidZone = (zId: string) =>
    zones.some((z) => z.id === zId) ? zId : defaultZoneId;

  const applyPreset = (preset: FoodPreset) => {
    const resolvedZone = ensureValidZone(preset.zone);
    setActivePreset(preset);
    setName(preset.name);
    setCategory(preset.category);
    setZone(resolvedZone);
    setUnit(preset.unit);
    const days =
      resolvedZone === 'freezer' && preset.freezerDays ? preset.freezerDays : preset.shelfDays;
    setShelfDays(days);
    setExpiryDate(addDaysISO(todayISO(), days));
    hapticTap();
  };

  const applyTemplate = (tpl: CustomTemplate) => {
    const resolvedZone = ensureValidZone(tpl.zone);
    setActivePreset(null);
    setName(tpl.name);
    setCategory(tpl.category);
    setZone(resolvedZone);
    setUnit(tpl.unit);
    setShelfDays(tpl.shelfDays);
    setExpiryDate(addDaysISO(todayISO(), tpl.shelfDays));
    hapticTap();
  };

  const handleZoneChange = (nextZone: StorageZone) => {
    setZone(nextZone);
    if (activePreset) {
      const days =
        nextZone === 'freezer'
          ? (activePreset.freezerDays ?? Math.max(activePreset.shelfDays * 6, 90))
          : activePreset.shelfDays;
      setShelfDays(days);
      setExpiryDate(addDaysISO(todayISO(), days));
    } else if (nextZone === 'freezer' && expiryMode === 'date') {
      const today = todayISO();
      if (expiryDate <= addDaysISO(today, 10)) {
        setExpiryDate(addDaysISO(today, 90));
      }
    }
  };

  const triggerPhotoPicker = async (source: 'camera' | 'photos') => {
    try {
      setPhotoLoading(true);
      const nativeDataUrl = await captureNativePhoto(source);
      if (nativeDataUrl) {
        setPhotoDataUrl(nativeDataUrl);
        return;
      }
    } catch {
      // User cancelled native camera or permission denied
      return;
    } finally {
      setPhotoLoading(false);
    }

    if (source === 'camera') {
      cameraInputRef.current?.click();
    } else {
      albumInputRef.current?.click();
    }
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoLoading(true);
    try {
      const dataUrl = await compressImageFile(file);
      setPhotoDataUrl(dataUrl);
    } catch {
      // Ignore invalid image silently
    } finally {
      setPhotoLoading(false);
      e.target.value = '';
    }
  };

  const handleBarcodeResolved = (res: BarcodeLookupResult) => {
    setBarcode(res.code);
    setMode('single');
    if (res.found && res.record) {
      setName(res.record.name);
      setCategory(res.record.category);
      setZone(ensureValidZone(res.record.zone));
      setUnit(res.record.unit);
      setShelfDays(res.record.shelfDays);
      setExpiryDate(addDaysISO(todayISO(), res.record.shelfDays));
      const srcLabel =
        res.source === 'memory'
          ? '本地条码记忆命中'
          : res.source === 'builtin'
            ? '内置商品库匹配'
            : '公开商品库识别';
      setBarcodeBadge(`${srcLabel} · ${res.code}`);
    } else {
      setBarcodeBadge(`新条码 ${res.code}（保存后将自动记住，下次一扫即出）`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const today = todayISO();
    const finalExpiry = computedExpiry;
    const payload: NewFoodInput = {
      name: cleanName,
      category,
      zone,
      quantity: Math.max(0.5, quantity),
      unit,
      addedDate: editingItem ? editingItem.addedDate : today,
      expiryDate: finalExpiry,
      opened,
      photoDataUrl,
      barcode,
      note: note.trim() || undefined,
    };

    const inferredDays = Math.max(1, diffDays(finalExpiry, today));

    if (barcode) {
      onSaveBarcodeRecord({
        code: barcode,
        name: cleanName,
        category,
        zone,
        shelfDays: inferredDays,
        unit,
      });
    }

    if (saveAsFavorite) {
      const alreadyFav = favoriteTemplates.some((t) => t.name === cleanName);
      if (!alreadyFav) {
        onToggleFavorite({
          name: cleanName,
          category,
          zone,
          shelfDays: inferredDays,
          unit,
        });
      }
    }

    if (editingItem) {
      onUpdate(editingItem.id, payload);
    } else {
      onSave(payload);
    }
    onClose();
  };

  const toggleBatchPreset = (id: string) => {
    hapticTap();
    setSelectedBatchIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleBatchSubmit = () => {
    if (selectedBatchIds.length === 0) return;
    const today = todayISO();
    const inputs: NewFoodInput[] = selectedBatchIds
      .map((id) => FOOD_PRESETS.find((p) => p.id === id))
      .filter((p): p is FoodPreset => Boolean(p))
      .map((p) => ({
        name: p.name,
        category: p.category,
        zone: ensureValidZone(p.zone),
        quantity: 1,
        unit: p.unit,
        addedDate: today,
        expiryDate: addDaysISO(today, p.shelfDays),
        opened: false,
      }));
    onBatchAdd(inputs);
    onClose();
  };

  const handleVoiceBatchSubmit = (drafts: ParsedFoodDraft[]) => {
    const today = todayISO();
    const inputs: NewFoodInput[] = drafts.map((d) => ({
      name: d.name,
      category: d.category,
      zone: ensureValidZone(d.zone),
      quantity: d.quantity,
      unit: d.unit,
      addedDate: today,
      expiryDate: d.expiryDate,
      opened: false,
    }));
    onBatchAdd(inputs);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? '编辑食材' : '录入冰箱食材'}
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px] dark:bg-[#14171c]"
      >
        {/* Top drag bar + header */}
        <div className="shrink-0 border-b border-slate-100 px-5 pb-3 pt-2.5 dark:border-white/8">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-300/80 dark:bg-zinc-700" />
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
              {isEditing ? '编辑食材详情' : '放入冰箱 · 极速录入'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!isEditing && (
            <div className="mt-3 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-zinc-900">
              <ModeTab
                active={mode === 'single'}
                icon={<Sparkles className="h-3.5 w-3.5" />}
                label="单件"
                onClick={() => setMode('single')}
              />
              <ModeTab
                active={mode === 'scan'}
                icon={<QrCode className="h-3.5 w-3.5" />}
                label="扫码"
                onClick={() => setMode('scan')}
              />
              <ModeTab
                active={mode === 'voice'}
                icon={<Mic className="h-3.5 w-3.5" />}
                label="语音"
                onClick={() => setMode('voice')}
              />
              <ModeTab
                active={mode === 'batch'}
                icon={<Layers className="h-3.5 w-3.5" />}
                label="批量"
                onClick={() => setMode('batch')}
              />
            </div>
          )}
        </div>

        {/* Body */}
        {mode === 'scan' && !isEditing && (
          <BarcodeScannerPanel
            barcodeMemory={barcodeMemory}
            onResolved={handleBarcodeResolved}
          />
        )}

        {mode === 'voice' && !isEditing && (
          <VoiceQuickEntryPanel
            zones={zones}
            customTemplates={customTemplates}
            onConfirmBatch={handleVoiceBatchSubmit}
          />
        )}

        {mode === 'single' && (
          <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4 pb-safe">
            {barcodeBadge && (
              <div className="flex items-center justify-between rounded-xl bg-teal-500/12 px-3 py-2 text-xs font-medium text-teal-800 dark:text-teal-200">
                <span>📦 {barcodeBadge}</span>
                <button
                  type="button"
                  onClick={() => {
                    setBarcode(undefined);
                    setBarcodeBadge(null);
                  }}
                  className="text-teal-600 dark:text-teal-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Favorites + Quick presets strip */}
            {!isEditing && (
              <div className="space-y-2">
                {favoriteTemplates.length > 0 && (
                  <div>
                    <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      <Star className="h-3 w-3 fill-current" />
                      <span>我的常买收藏</span>
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                      {favoriteTemplates.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl)}
                          className="flex shrink-0 items-center gap-1 rounded-full border border-amber-300/70 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-800 transition active:scale-95 dark:border-amber-500/25 dark:text-amber-300"
                        >
                          <span>{CATEGORIES[tpl.category]?.emoji ?? '📦'}</span>
                          <span>{tpl.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
                    常见食材一键填入（自动匹配分区与保质期）
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    {presetMatches.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition active:scale-95 ${
                          activePreset?.id === preset.id
                            ? 'border-teal-500 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300'
                        }`}
                      >
                        <span>{CATEGORIES[preset.category].emoji}</span>
                        <span>{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Name + Photo capture */}
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  食物名称 *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：鲜牛奶、奶油草莓、五花肉"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:bg-white dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-900"
                />
              </div>

              {/* Photo capture box */}
              <div className="shrink-0">
                <span className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  拍照/配图
                </span>
                <div className="flex items-center gap-1.5">
                  {photoDataUrl ? (
                    <div className="relative h-10 w-10 overflow-hidden rounded-xl border border-slate-200 dark:border-white/15">
                      <img src={photoDataUrl} alt="预览" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPhotoDataUrl(undefined)}
                        aria-label="清除图片"
                        className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={photoLoading}
                        onClick={() => void triggerPhotoPicker('camera')}
                        title="华为相机拍照"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        <Camera className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={photoLoading}
                        onClick={() => void triggerPhotoPicker('photos')}
                        title="从相册选择"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        <ImagePlus className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoFile}
                  className="hidden"
                />
                <input
                  ref={albumInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFile}
                  className="hidden"
                />
              </div>
            </div>

            {/* Quantity & Unit */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  数量
                </label>
                <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 dark:border-white/10 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(0.5, Number((q - 1).toFixed(1))))}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-base font-bold text-slate-600 hover:bg-slate-200/70 dark:text-zinc-300"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(0.5, Number(e.target.value) || 1))}
                    className="w-full bg-transparent text-center text-sm font-bold text-slate-900 outline-none dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Number((q + 1).toFixed(1)))}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-base font-bold text-slate-600 hover:bg-slate-200/70 dark:text-zinc-300"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  单位
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="h-[38px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium leading-normal text-slate-900 outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Dynamic Storage Zone */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                冰箱存放分区
              </span>
              <div className="grid grid-cols-2 gap-2">
                {zones.map((z) => {
                  const selected = zone === z.id;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => handleZoneChange(z.id)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                        selected
                          ? 'border-teal-500 bg-teal-500/10 text-teal-800 dark:text-teal-200'
                          : 'border-slate-200 bg-slate-50/80 text-slate-700 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300'
                      }`}
                    >
                      <span className="text-lg">{z.emoji}</span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{z.label}</div>
                        <div className="truncate text-[10px] opacity-75">
                          {z.hint || z.temp || '自定义分区'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                食物种类
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {CATEGORY_LIST.map((cat) => {
                  const selected = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-[11px] font-medium transition ${
                        selected
                          ? 'border-teal-500 bg-teal-500/12 font-semibold text-teal-700 dark:text-teal-300'
                          : 'border-slate-200/80 bg-slate-50/70 text-slate-600 dark:border-white/8 dark:bg-zinc-900/80 dark:text-zinc-300'
                      }`}
                    >
                      <span className="text-base leading-none">{cat.emoji}</span>
                      <span className="truncate px-1">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dual Expiry Input */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-zinc-900/70">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-zinc-200">
                  <Calendar className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                  <span>保质期设定</span>
                </span>
                <div className="flex rounded-lg bg-slate-200/70 p-0.5 text-[11px] dark:bg-zinc-800">
                  <button
                    type="button"
                    onClick={() => setExpiryMode('date')}
                    className={`rounded-md px-2 py-0.5 font-semibold transition ${
                      expiryMode === 'date'
                        ? 'bg-white text-teal-600 shadow-xs dark:bg-zinc-700 dark:text-teal-300'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    按到期日
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpiryMode('production')}
                    className={`rounded-md px-2 py-0.5 font-semibold transition ${
                      expiryMode === 'production'
                        ? 'bg-white text-teal-600 shadow-xs dark:bg-zinc-700 dark:text-teal-300'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    生产日期推算
                  </button>
                </div>
              </div>

              {expiryMode === 'date' ? (
                <div className="space-y-2">
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_DAYS.map((opt) => (
                      <button
                        key={opt.days}
                        type="button"
                        onClick={() => setExpiryDate(addDaysISO(todayISO(), opt.days))}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-teal-400 hover:text-teal-600 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-300"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-500 dark:text-zinc-400">
                        生产日期
                      </label>
                      <input
                        type="date"
                        value={prodDate}
                        onChange={(e) => setProdDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-500 dark:text-zinc-400">
                        保质期（天）
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="3650"
                        value={shelfDays}
                        onChange={(e) => setShelfDays(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </div>
                  </div>
                  <div className="rounded-xl bg-teal-500/10 px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-300">
                    推算到期日：{computedExpiry}（{formatDateCN(computedExpiry)}）
                  </div>
                </div>
              )}
            </div>

            {/* Opened & Favorite toggles */}
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-2.5 dark:border-white/10">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                    已开封食材
                  </div>
                  <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                    开封后保质期会缩短，卡片将高亮提醒
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={opened}
                  onClick={() => setOpened((v) => !v)}
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    opened ? 'bg-teal-500' : 'bg-slate-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      opened ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {!isEditing && (
                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3.5 py-2.5 dark:border-white/10">
                  <div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-zinc-200">
                      <Star className="h-3.5 w-3.5 text-amber-500" />
                      <span>收藏为常买模板</span>
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                      可在首页「常买一键 +1」栏直接补货
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={saveAsFavorite}
                    onClick={() => setSaveAsFavorite((v) => !v)}
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      saveAsFavorite ? 'bg-amber-500' : 'bg-slate-300 dark:bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        saveAsFavorite ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-zinc-300">
                备注（可选）
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="如：宝宝辅食专用、盒马购入..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 focus:bg-white dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            {/* Submit & optional Delete */}
            <div className="flex items-center gap-2 pt-1">
              {editingItem && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(editingItem.id);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>删除</span>
                </button>
              )}
              <button
                type="submit"
                className="flex-1 rounded-2xl bg-gradient-to-r from-teal-500 to-teal-600 py-3 text-sm font-bold text-white shadow-lg shadow-teal-500/25 transition active:scale-[0.98]"
              >
                {isEditing ? '保存修改' : '放入冰箱'}
              </button>
            </div>
          </form>
        )}

        {mode === 'batch' && !isEditing && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="px-5 pt-3">
              <input
                type="text"
                value={batchSearch}
                onChange={(e) => setBatchSearch(e.target.value)}
                placeholder="搜索常见食材（如：牛奶、肉、蔬菜...）"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-teal-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-3">
              <div className="grid grid-cols-2 gap-2">
                {batchList.map((preset) => {
                  const selected = selectedBatchIds.includes(preset.id);
                  const cat = CATEGORIES[preset.category];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => toggleBatchPreset(preset.id)}
                      className={`flex items-center justify-between rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${
                        selected
                          ? 'border-teal-500 bg-teal-500/12 dark:bg-teal-500/15'
                          : 'border-slate-200/80 bg-slate-50/70 dark:border-white/10 dark:bg-zinc-900'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-xl leading-none">{cat.emoji}</span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-900 dark:text-zinc-100">
                            {preset.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-zinc-400">
                            保鲜 {preset.shelfDays} 天
                          </div>
                        </div>
                      </div>
                      <div
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          selected
                            ? 'bg-teal-500 text-white'
                            : 'border border-slate-300 dark:border-zinc-600'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 border-t border-slate-100 px-5 py-3.5 pb-safe dark:border-white/8">
              <button
                type="button"
                disabled={selectedBatchIds.length === 0}
                onClick={handleBatchSubmit}
                className="w-full rounded-2xl bg-gradient-to-r from-teal-500 to-teal-600 py-3 text-sm font-bold text-white shadow-lg shadow-teal-500/25 transition disabled:opacity-40"
              >
                {selectedBatchIds.length === 0
                  ? '请勾选刚买回来的食材'
                  : `一键批量放入冰箱（已选 ${selectedBatchIds.length} 件）`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ModeTab({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition ${
        active
          ? 'bg-white text-teal-600 shadow-xs dark:bg-zinc-800 dark:text-teal-400'
          : 'text-slate-500 dark:text-zinc-400'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
