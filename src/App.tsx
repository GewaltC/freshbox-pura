import { useEffect, useState } from 'react';
import type { CustomTemplate, FoodItem, TabId } from './types';
import { useFridgeStore } from './hooks/useFridgeStore';
import { addDaysISO, todayISO } from './utils/date';
import { copyTextToClipboard, formatWeChatList } from './utils/shareList';
import { PhoneFrame } from './components/PhoneFrame';
import { BottomNav } from './components/BottomNav';
import { FridgeView } from './components/FridgeView';
import { AlertView } from './components/AlertView';
import { StatsView } from './components/StatsView';
import { SettingsView } from './components/SettingsView';
import { AddFoodSheet } from './components/AddFoodSheet';
import { Toast } from './components/Toast';

export function App() {
  const {
    items,
    activeItems,
    historyItems,
    settings,
    zones,
    customTemplates,
    favoriteTemplates,
    barcodeMemory,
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
    saveBarcodeRecord,
    clearBarcodeMemory,
    undoLastAction,
    showToast,
  } = useFridgeStore();

  const [activeTab, setActiveTab] = useState<TabId>('fridge');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);

  // Support PWA shortcut /?action=add
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'add') {
      setEditingItem(null);
      setSheetOpen(true);
    }
  }, []);

  const openAddSheet = () => {
    setEditingItem(null);
    setSheetOpen(true);
  };

  const openEditSheet = (item: FoodItem) => {
    setEditingItem(item);
    setSheetOpen(true);
  };

  const handleQuickRestock = (tpl: CustomTemplate) => {
    const today = todayISO();
    const resolvedZone = zones.some((z) => z.id === tpl.zone) ? tpl.zone : (zones[0]?.id ?? 'fridge');
    addItem({
      name: tpl.name,
      category: tpl.category,
      zone: resolvedZone,
      quantity: 1,
      unit: tpl.unit,
      addedDate: today,
      expiryDate: addDaysISO(today, tpl.shelfDays),
      opened: false,
    });
  };

  const handleCopyWeChat = async (mode: 'all' | 'urgent') => {
    const text = formatWeChatList(activeItems, zones, settings.alertDays, mode);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      showToast(mode === 'urgent' ? '已复制临期消耗清单，可粘贴发微信' : '已复制全部库存清单，可粘贴发微信');
    } else {
      showToast('复制失败，请手动长按复制');
    }
  };

  return (
    <PhoneFrame
      showFrame={settings.showPhoneFrame}
      onToggleFrame={() => updateSettings({ showPhoneFrame: !settings.showPhoneFrame })}
    >
      <div className="flex min-h-full flex-col">
        <main className="flex-1">
          {activeTab === 'fridge' && (
            <FridgeView
              items={activeItems}
              zones={zones}
              favoriteTemplates={favoriteTemplates}
              alertDays={settings.alertDays}
              counts={counts}
              onAddClick={openAddSheet}
              onEditItem={openEditSheet}
              onAdjustQty={adjustQuantity}
              onConsume={(id) => markStatus(id, 'consumed')}
              onDiscard={(id) => markStatus(id, 'discarded')}
              onGoAlerts={() => setActiveTab('alerts')}
              onQuickRestockTemplate={handleQuickRestock}
              onCopyWeChatList={(mode) => void handleCopyWeChat(mode)}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertView
              items={activeItems}
              zones={zones}
              settings={settings}
              onEditItem={openEditSheet}
              onConsume={(id) => markStatus(id, 'consumed')}
              onDiscard={(id) => markStatus(id, 'discarded')}
              onCopyUrgentWeChat={() => void handleCopyWeChat('urgent')}
              onNotifyToast={(msg) => showToast(msg)}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView
              activeItems={activeItems}
              historyItems={historyItems}
              zones={zones}
              zoneCounts={counts.zones}
              onRestoreItem={(id) => markStatus(id, 'active')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              items={items}
              settings={settings}
              zones={zones}
              customTemplates={customTemplates}
              barcodeMemory={barcodeMemory}
              onUpdateSettings={updateSettings}
              onAddZone={addZone}
              onUpdateZone={updateZone}
              onDeleteZone={deleteZone}
              onClearBarcodeMemory={clearBarcodeMemory}
              onClearExpired={clearExpired}
              onResetDemo={resetDemoData}
              onClearAll={clearAllData}
              onImportBackup={importBackup}
              onNotifyToast={(msg) => showToast(msg)}
            />
          )}
        </main>

        <BottomNav
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onAddClick={openAddSheet}
          alertCount={counts.warningTotal}
        />
      </div>

      <AddFoodSheet
        open={sheetOpen}
        editingItem={editingItem}
        zones={zones}
        customTemplates={customTemplates}
        barcodeMemory={barcodeMemory}
        onClose={() => setSheetOpen(false)}
        onSave={addItem}
        onUpdate={updateItem}
        onBatchAdd={addBatchItems}
        onDelete={deleteItem}
        onToggleFavorite={toggleFavoriteTemplate}
        onSaveBarcodeRecord={saveBarcodeRecord}
      />

      <Toast toast={toast} onUndo={undoLastAction} />
    </PhoneFrame>
  );
}

export default App;
