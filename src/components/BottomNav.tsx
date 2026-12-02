import { BarChart3, BellRing, Plus, Refrigerator, Settings } from 'lucide-react';
import type { TabId } from '../types';
import { hapticTap } from '../utils/haptics';

interface BottomNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  onAddClick: () => void;
  alertCount: number;
}

export function BottomNav({ activeTab, onTabChange, onAddClick, alertCount }: BottomNavProps) {
  const handleTab = (tab: TabId) => {
    hapticTap();
    onTabChange(tab);
  };

  return (
    <nav
      aria-label="底部导航"
      className="sticky bottom-0 z-30 border-t border-[#e8dfd2] bg-[#fffdf9]/92 px-2 pb-safe backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/92"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
        <NavButton
          active={activeTab === 'fridge'}
          label="小奶芙"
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

        {/* Center raised warm-sage Quick Add FAB */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onAddClick();
            }}
            aria-label="添加食材"
            className="-mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2a9d7e] to-[#1a785f] text-white shadow-lg shadow-[#1f8a70]/30 transition active:scale-95"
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
          ? 'font-semibold text-[#1f8a70] dark:text-teal-400'
          : 'text-[#877969] hover:text-[#3d3329] dark:text-zinc-400 dark:hover:text-zinc-200'
      }`}
    >
      <div className="relative">
        {icon}
        {badge !== undefined && (
          <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-[#fffdf9] dark:ring-zinc-950">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </div>
      <span className="text-[11px] leading-tight">{label}</span>
    </button>
  );
}
