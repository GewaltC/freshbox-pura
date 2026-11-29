import { Undo2 } from 'lucide-react';
import type { ToastState } from '../hooks/useFridgeStore';

interface ToastProps {
  toast: ToastState | null;
  onUndo: () => void;
}

export function Toast({ toast, onUndo }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-pop fixed bottom-22 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm items-center justify-between gap-3 rounded-2xl bg-slate-900/95 px-4 py-3 text-sm font-medium text-white shadow-xl backdrop-blur dark:bg-zinc-800/95"
    >
      <span className="truncate">{toast.message}</span>
      {toast.canUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="flex shrink-0 items-center gap-1 rounded-lg bg-teal-500/20 px-2.5 py-1 text-xs font-bold text-teal-300 transition hover:bg-teal-500/30"
        >
          <Undo2 className="h-3.5 w-3.5" />
          <span>撤销</span>
        </button>
      )}
    </div>
  );
}
