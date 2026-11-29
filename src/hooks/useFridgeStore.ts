import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  BarcodeRecord,
  CustomTemplate,
  FoodItem,
  FoodStatus,
  UndoAction,
  ZoneConfig,
} from '../types';
import { createDemoItems } from '../data/presets';
import { buildDefaultState, loadStateFromDB, saveStateToDB } from '../db';
import { diffDays, getFreshnessLevel, todayISO } from '../utils/date';
import { hapticHeavy, hapticSuccess, hapticTap, hapticWarning } from '../utils/haptics';
import { syncDailyNotifications } from '../utils/notifications';

export interface ToastState {
  id: number;
  message: string;
  canUndo: boolean;
}

export interface NewFoodInput {
  name: string;
  category: FoodItem['category'];
  zone: FoodItem['zone'];
  quantity: number;
  unit: string;
  addedDate: string;
  expiryDate: string;
  opened?: boolean;
  photoDataUrl?: string;
  barcode?: string;
  note?: string;
}

function createId(prefix = 'fb'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useFridgeStore() {
  const fallback = useMemo(() => buildDefaultState(), []);
  const [items, setItems] = useState<FoodItem[]>(fallback.items);
  const [settings, setSettings] = useState<AppSettings>(fallback.settings);
  const [zones, setZones] = useState<ZoneConfig[]>(fallback.zones);
  const [customTemplates, setCustomTemplates] = useState<CustomTemplate[]>(
    fallback.customTemplates,
  );
  const [barcodeMemory, setBarcodeMemory] = useState<Record<string, BarcodeRecord>>(
    fallback.barcodeMemory,
  );
  const [dbReady, setDbReady] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const undoRef = useRef<UndoAction | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, undoSnapshot?: FoodItem[]) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    undoRef.current = undoSnapshot ? { label: message, snapshot: undoSnapshot } : null;
    setToast({
      id: Date.now(),
      message,
      canUndo: Boolean(undoSnapshot),
    });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      undoRef.current = null;
    }, 3800);
  }, []);

  // Hydrate from IndexedDB (migrating legacy localStorage automatically)
  useEffect(() => {
    let alive = true;
    loadStateFromDB().then((loaded) => {
      if (!alive) return;
      setItems(loaded.items);
      setSettings(loaded.settings);
      setZones(loaded.zones);
      setCustomTemplates(loaded.customTemplates);
      setBarcodeMemory(loaded.barcodeMemory);
      setDbReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Persist to IndexedDB whenever state changes after initial hydration
  useEffect(() => {
    if (!dbReady) return;
    void saveStateToDB({
      items,
      settings,
      zones,
      customTemplates,
      barcodeMemory,
    }).then((ok) => {
      if (!ok) {
        showToast('本地存储空间写入受限，建议导出备份');
      }
    });
  }, [dbReady, items, settings, zones, customTemplates, barcodeMemory, showToast]);

  // Sync native daily digest notifications on Capacitor Android
  useEffect(() => {
    if (!dbReady) return;
    void syncDailyNotifications(items, settings);
  }, [dbReady, items, settings.alertDays, settings.dailyReminderEnabled, settings.dailyReminderTime]);

  // Apply light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldDark =
        settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      root.classList.toggle('dark', shouldDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  const undoLastAction = useCallback(() => {
    const pending = undoRef.current;
    if (!pending) return;
    setItems(pending.snapshot);
    undoRef.current = null;
    setToast(null);
    hapticTap();
  }, []);

  const addItem = useCallback(
    (input: NewFoodInput) => {
      const now = new Date().toISOString();
      const newItem: FoodItem = {
        ...input,
        id: createId(),
        status: 'active',
        updatedAt: now,
      };
      setItems((prev) => [newItem, ...prev]);
      showToast(`已放入冰箱：${input.name}`);
      hapticSuccess();
    },
    [showToast],
  );

  const addBatchItems = useCallback(
    (inputs: NewFoodInput[]) => {
      if (inputs.length === 0) return;
      const now = new Date().toISOString();
      const created: FoodItem[] = inputs.map((input) => ({
        ...input,
        id: createId(),
        status: 'active',
        updatedAt: now,
      }));
      setItems((prev) => [...created, ...prev]);
      showToast(`已批量放入 ${created.length} 件食材`);
      hapticSuccess();
    },
    [showToast],
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<FoodItem>) => {
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item,
        ),
      );
      showToast('已更新食材信息');
      hapticTap();
    },
    [showToast],
  );

  const deleteItem = useCallback(
    (id: string) => {
      setItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (!target) return prev;
        showToast(`已删除「${target.name}」`, prev);
        return prev.filter((i) => i.id !== id);
      });
      hapticWarning();
    },
    [showToast],
  );

  const adjustQuantity = useCallback(
    (id: string, delta: number) => {
      setItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (!target) return prev;
        const nextQty = Math.max(0, Number((target.quantity + delta).toFixed(1)));
        if (nextQty === 0) {
          showToast(`「${target.name}」已吃完`, prev);
          return prev.map((item) =>
            item.id === id
              ? { ...item, quantity: 0, status: 'consumed', updatedAt: new Date().toISOString() }
              : item,
          );
        }
        return prev.map((item) =>
          item.id === id
            ? { ...item, quantity: nextQty, updatedAt: new Date().toISOString() }
            : item,
        );
      });
      hapticTap();
    },
    [showToast],
  );

  const markStatus = useCallback(
    (id: string, status: FoodStatus) => {
      setItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (!target) return prev;
        const label =
          status === 'consumed'
            ? `「${target.name}」已吃完`
            : status === 'discarded'
              ? `「${target.name}」已丢弃`
              : `「${target.name}」已放回冰箱`;
        showToast(label, prev);
        return prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status,
                quantity: status === 'active' && item.quantity <= 0 ? 1 : item.quantity,
                updatedAt: new Date().toISOString(),
              }
            : item,
        );
      });
      if (status === 'consumed') hapticSuccess();
      else if (status === 'discarded') hapticWarning();
      else hapticTap();
    },
    [showToast],
  );

  const clearExpired = useCallback(() => {
    const today = todayISO();
    setItems((prev) => {
      const expiredCount = prev.filter(
        (i) => i.status === 'active' && diffDays(i.expiryDate, today) < 0,
      ).length;
      if (expiredCount === 0) {
        showToast('当前没有已过期食材');
        return prev;
      }
      showToast(`已清理 ${expiredCount} 件过期食材`, prev);
      const now = new Date().toISOString();
      return prev.map((item) =>
        item.status === 'active' && diffDays(item.expiryDate, today) < 0
          ? { ...item, status: 'discarded', updatedAt: now }
          : item,
      );
    });
    hapticHeavy();
  }, [showToast]);

  const resetDemoData = useCallback(() => {
    setItems((prev) => {
      showToast('已恢复示例冰箱数据', prev);
      return createDemoItems();
    });
    hapticTap();
  }, [showToast]);

  const clearAllData = useCallback(() => {
    setItems((prev) => {
      showToast('已清空所有冰箱记录', prev);
      return [];
    });
    hapticWarning();
  }, [showToast]);

  const importBackup = useCallback(
    (
      newItems: FoodItem[],
      newSettings?: AppSettings,
      newZones?: ZoneConfig[],
      newTemplates?: CustomTemplate[],
      newBarcodeMemory?: Record<string, BarcodeRecord>,
    ) => {
      setItems((prev) => {
        showToast(`成功恢复 ${newItems.length} 条食材记录`, prev);
        return newItems;
      });
      if (newSettings) setSettings(newSettings);
      if (newZones && newZones.length > 0) setZones(newZones);
      if (newTemplates) setCustomTemplates(newTemplates);
      if (newBarcodeMemory) setBarcodeMemory(newBarcodeMemory);
      hapticSuccess();
    },
    [showToast],
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Zone CRUD
  const addZone = useCallback(
    (zone: Omit<ZoneConfig, 'id'>) => {
      const newZone: ZoneConfig = {
        ...zone,
        id: `zone-${Date.now().toString(36)}`,
        isDefault: false,
      };
      setZones((prev) => [...prev, newZone]);
      showToast(`已新增冰箱分区：${newZone.label}`);
      hapticSuccess();
    },
    [showToast],
  );

  const updateZone = useCallback(
    (id: string, patch: Partial<ZoneConfig>) => {
      setZones((prev) => prev.map((z) => (z.id === id ? { ...z, ...patch } : z)));
      showToast('已更新分区信息');
      hapticTap();
    },
    [showToast],
  );

  const deleteZone = useCallback(
    (id: string) => {
      if (zones.length <= 1) {
        showToast('至少需要保留 1 个冰箱分区');
        return;
      }
      const inUse = items.some((i) => i.status === 'active' && i.zone === id);
      if (inUse) {
        showToast('该分区内还有在库食材，请先转移或清理后再删除');
        hapticWarning();
        return;
      }
      setZones((prev) => prev.filter((z) => z.id !== id));
      showToast('已删除分区');
      hapticTap();
    },
    [items, zones.length, showToast],
  );

  // Favorite / Custom Template CRUD
  const toggleFavoriteTemplate = useCallback(
    (tpl: Omit<CustomTemplate, 'id' | 'favorite'>) => {
      setCustomTemplates((prev) => {
        const existing = prev.find((t) => t.name === tpl.name);
        if (existing) {
          const nextFav = !existing.favorite;
          showToast(nextFav ? `已收藏常买：${tpl.name}` : `已取消收藏：${tpl.name}`);
          return prev.map((t) =>
            t.id === existing.id
              ? { ...t, ...tpl, favorite: nextFav }
              : t,
          );
        }
        showToast(`已添加到常买清单：${tpl.name}`);
        return [{ ...tpl, id: createId('tpl'), favorite: true }, ...prev];
      });
      hapticTap();
    },
    [showToast],
  );

  const upsertCustomTemplate = useCallback((tpl: Omit<CustomTemplate, 'id'>) => {
    setCustomTemplates((prev) => {
      const idx = prev.findIndex((t) => t.name === tpl.name);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...tpl };
        return copy;
      }
      return [{ ...tpl, id: createId('tpl') }, ...prev];
    });
  }, []);

  const deleteCustomTemplate = useCallback(
    (id: string) => {
      setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
      showToast('已移除常买模板');
    },
    [showToast],
  );

  // Barcode Memory CRUD
  const saveBarcodeRecord = useCallback(
    (record: Omit<BarcodeRecord, 'updatedAt'>) => {
      if (!record.code.trim()) return;
      setBarcodeMemory((prev) => ({
        ...prev,
        [record.code]: {
          ...record,
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [],
  );

  const clearBarcodeMemory = useCallback(() => {
    setBarcodeMemory({});
    showToast('已清空本地扫码记忆库');
  }, [showToast]);

  const activeItems = useMemo(
    () => items.filter((item) => item.status === 'active'),
    [items],
  );

  const historyItems = useMemo(
    () =>
      items
        .filter((item) => item.status !== 'active')
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [items],
  );

  const favoriteTemplates = useMemo(
    () => customTemplates.filter((t) => t.favorite),
    [customTemplates],
  );

  const counts = useMemo(() => {
    const today = todayISO();
    let expired = 0;
    let urgent = 0;
    let soon = 0;
    let fresh = 0;
    const zoneCounts: Record<string, number> = Object.fromEntries(zones.map((z) => [z.id, 0]));

    for (const item of activeItems) {
      zoneCounts[item.zone] = (zoneCounts[item.zone] ?? 0) + 1;
      const level = getFreshnessLevel(item.expiryDate, settings.alertDays, today);
      if (level === 'expired') expired += 1;
      else if (level === 'urgent') urgent += 1;
      else if (level === 'soon') soon += 1;
      else fresh += 1;
    }

    return {
      total: activeItems.length,
      expired,
      urgent,
      soon,
      fresh,
      warningTotal: expired + urgent + soon,
      zones: zoneCounts,
    };
  }, [activeItems, settings.alertDays, zones]);

  return {
    items,
    activeItems,
    historyItems,
    settings,
    zones,
    customTemplates,
    favoriteTemplates,
    barcodeMemory,
    dbReady,
    counts,
    toast,
    addItem,
    addBatchItems,
    updateItem,
    deleteItem,
    adjustQuantity,
    markStatus,
    clearExpired,
    resetDemoData,
    clearAllData,
    importBackup,
    updateSettings,
    addZone,
    updateZone,
    deleteZone,
    toggleFavoriteTemplate,
    upsertCustomTemplate,
    deleteCustomTemplate,
    saveBarcodeRecord,
    clearBarcodeMemory,
    undoLastAction,
    showToast,
  };
}
