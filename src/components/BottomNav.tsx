import { BarChart3, BellRing, Plus, Refrigerator, Settings } from 'lucide-react';
import type { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  onAddClick: () => void;
  alertCount: number;
}

export function BottomNav({ activeTab, onTabChange, onAddClick, alertCount }: BottomNavProps) {
  const handleTab = (tab: TabId) => {
    navigator.vibrate?.(8);
    onTabChange(tab);
  };

  return (
    <nav
      aria-label="底部导航"
      className="sticky bottom-0 z-30 border-t border-slate-200/80 bg-white/90 px-2 pb-safe backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/90"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        <NavButton
          active={activeTab === 'fridge'}
          label="冰箱"
          icon={<Refrigerator className="h-5 w-5" />}
          onClick={() => handleTab('fridge')}
        />
        <NavButton
          active={activeTab === 'alerts'}
          label="提醒"
          badge={alertCount > 0 ? alertCount : undefined}
          icon={<BellRing className="h-5 w-5" />}
          onClick={() => handleTab('alerts')}
        />

        {/* Center raised HarmonyOS-style Quick Add FAB */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => {
              navigator.vibrate?.(12);
              onAddClick();
            }}
            aria-label="添加食材"
            className="-mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-teal-600 text-white shadow-lg shadow-teal-500/30 transition active:scale-95"
          >
            <Plus className="h-6 w-6 stroke-[2.5]" />
          </button>
        </div>

        <NavButton
          active={activeTab === 'stats'}
          label="统计"
          icon={<BarChart3 className="h-5 w-5" />}
          onClick={() => handleTab('stats')}
        />
        <NavButton
          active={activeTab === 'settings'}
          label="设置"
          icon={<Settings className="h-5 w-5" />}
          onClick={() => handleTab('settings')}
        />
      </div>
    </nav>
  );
}

interface NavButtonProps {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  onClick: () => void;
}

function NavButton({ active, label, icon, badge, onClick }: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center gap-0.5 py-1 transition active:scale-95 ${
        active
          ? 'font-semibold text-teal-600 dark:text-teal-400'
          : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200'
      }`}
    >
      <div className="relative">
        {icon}
        {badge !== undefined && (
          <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-zinc-950">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </div>
      <span className="text-[11px] leading-tight">{label}</span>
    </button>
  );
}
