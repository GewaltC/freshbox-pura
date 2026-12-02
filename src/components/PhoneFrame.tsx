import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Monitor, Smartphone, Wifi } from 'lucide-react';

interface PhoneFrameProps {
  children: ReactNode;
  showFrame: boolean;
  onToggleFrame: () => void;
}

function getTimeString(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function PhoneFrame({ children, showFrame, onToggleFrame }: PhoneFrameProps) {
  const [timeStr, setTimeStr] = useState(getTimeString);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)');
    setIsStandalone(mq.matches);
    const timer = window.setInterval(() => setTimeStr(getTimeString()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (isStandalone || !showFrame) {
    return (
      <div className="relative h-dvh w-full overflow-hidden bg-[#f6f2ea] dark:bg-black">
        {!isStandalone && (
          <button
            type="button"
            onClick={onToggleFrame}
            className="fixed right-4 top-4 z-50 hidden items-center gap-1.5 rounded-full border border-[#e3d9c9] bg-[#fffdf9]/90 px-3 py-1.5 text-xs font-medium text-[#4e4337] shadow-sm backdrop-blur transition hover:bg-white sm:flex dark:border-white/15 dark:bg-zinc-900/90 dark:text-zinc-200"
            title="切换华为 Pura 70 Pro+ 机模预览"
          >
            <Smartphone className="h-3.5 w-3.5 text-[#1f8a70] dark:text-teal-400" />
            <span>Pura 70 Pro+ 视图</span>
          </button>
        )}
        <div className="mx-auto flex h-full max-w-lg flex-col overflow-hidden bg-[#f6f2ea] dark:bg-black">
          <div
            id="app-scroll-container"
            className="relative flex-1 overflow-y-auto overflow-x-hidden no-scrollbar"
          >
            {children}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#f6f2ea] sm:flex sm:items-center sm:justify-center sm:bg-gradient-to-br sm:from-[#ece4d6] sm:via-[#f6f2ea] sm:to-[#e5dbcb] sm:p-6 dark:bg-black dark:sm:from-zinc-950 dark:sm:via-[#0a0c0e] dark:sm:to-black">
      {/* Desktop mode switcher outside frame */}
      <div className="fixed right-5 top-5 z-50 hidden items-center gap-2 sm:flex">
        <div className="rounded-full border border-[#dfd5c4] bg-[#fffdf9]/85 px-3 py-1.5 text-xs text-[#5d5043] shadow-sm backdrop-blur dark:border-white/10 dark:bg-zinc-900/85 dark:text-zinc-300">
          HUAWEI Pura 70 Pro+ · 海尔小奶芙 165L 3D
        </div>
        <button
          type="button"
          onClick={onToggleFrame}
          className="flex items-center gap-1.5 rounded-full border border-[#dfd5c4] bg-[#fffdf9]/90 px-3 py-1.5 text-xs font-medium text-[#4a3f34] shadow-sm backdrop-blur transition hover:bg-white dark:border-white/10 dark:bg-zinc-900/90 dark:text-zinc-200"
        >
          <Monitor className="h-3.5 w-3.5 text-[#1f8a70] dark:text-teal-400" />
          <span>铺满屏幕</span>
        </button>
      </div>

      {/* Mobile renders full screen; >= sm renders Pura 70 Pro+ OLED shell */}
      <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#f6f2ea] sm:h-[868px] sm:w-[412px] sm:rounded-[48px] sm:border-[8px] sm:border-zinc-900 sm:shadow-[0_28px_80px_-16px_rgba(48,38,24,0.32)] dark:bg-black dark:sm:border-zinc-800 dark:sm:shadow-[0_28px_90px_-16px_rgba(20,184,166,0.16)]">
        {/* Simulated HarmonyOS status bar & centered punch-hole on desktop preview only */}
        <div className="relative z-30 hidden shrink-0 items-center justify-between bg-[#f6f2ea]/95 px-6 pb-1.5 pt-2.5 text-[11px] font-semibold tracking-tight text-[#342c24] backdrop-blur sm:flex dark:bg-black/95 dark:text-zinc-100">
          <span>{timeStr}</span>
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-2 h-4 w-4 -translate-x-1/2 rounded-full bg-zinc-950 ring-1 ring-zinc-700/60"
          />
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold">5G</span>
            <Wifi className="h-3 w-3" />
            <div className="flex items-center gap-0.5">
              <div className="flex h-2.5 w-4.5 items-center rounded-[3px] border border-current p-[1px]">
                <div className="h-full w-3/4 rounded-[1px] bg-emerald-500" />
              </div>
            </div>
          </div>
        </div>

        <div
          id="app-scroll-container"
          className="relative flex-1 overflow-y-auto overflow-x-hidden no-scrollbar"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
