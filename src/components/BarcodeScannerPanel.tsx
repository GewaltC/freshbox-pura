import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Loader2, QrCode, Search, Sparkles } from 'lucide-react';
import type { BarcodeRecord } from '../types';
import { lookupBarcode, type BarcodeLookupResult } from '../utils/barcode';
import { hapticSuccess, hapticTap } from '../utils/haptics';

interface BarcodeScannerPanelProps {
  barcodeMemory: Record<string, BarcodeRecord>;
  onResolved: (result: BarcodeLookupResult) => void;
}

export function BarcodeScannerPanel({
  barcodeMemory,
  onResolved,
}: BarcodeScannerPanelProps) {
  const scannerDomId = useId().replaceAll(':', '_');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const stopCamera = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
        inst.clear();
      } catch {
        // Ignore cleanup errors
      }
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const resolveCode = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;
    setLookingUp(true);
    setStatusMsg('正在检索条码数据库...');
    try {
      const res = await lookupBarcode(code, barcodeMemory);
      hapticSuccess();
      await stopCamera();
      onResolved(res);
    } finally {
      setLookingUp(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setStatusMsg(null);
    try {
      await stopCamera();
      const scanner = new Html5Qrcode(scannerDomId);
      scannerRef.current = scanner;
      setCameraActive(true);
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 240, height: 120 },
          aspectRatio: 1.5,
        },
        (decodedText) => {
          void resolveCode(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        },
      );
      hapticTap();
    } catch {
      setCameraActive(false);
      setCameraError('无法打开摄像头（请授权相机权限，或直接下方输入条码数字查询）');
    }
  };

  return (
    <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 pb-safe">
      <div className="rounded-2xl border border-teal-500/20 bg-teal-500/[0.06] p-3.5 dark:border-teal-400/15">
        <div className="flex items-center gap-2 text-xs font-bold text-teal-800 dark:text-teal-200">
          <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span>商品条形码录入 + 离线记忆库</span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-zinc-400">
          已记住的条码在地下室/断网也能秒出名称与保质期；新条码录入保存一次后会自动记住，下次一扫即入库。
        </p>
      </div>

      {/* Camera viewfinder */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-zinc-950 dark:border-white/10">
        <div
          id={scannerDomId}
          className={`min-h-[190px] w-full ${cameraActive ? 'block' : 'hidden'}`}
        />

        {!cameraActive && (
          <div className="flex min-h-[190px] flex-col items-center justify-center gap-3 px-6 py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-400">
              <QrCode className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-bold text-white">对准食品包装背面的条形码</div>
              <div className="text-[11px] text-zinc-400">
                支持 EAN-13 / EAN-8 / UPC / 常见超市商品条码
              </div>
            </div>
            <button
              type="button"
              onClick={startCamera}
              className="flex items-center gap-1.5 rounded-full bg-teal-500 px-4 py-2 text-xs font-bold text-white shadow-md transition active:scale-95"
            >
              <Camera className="h-4 w-4" />
              <span>启动后置相机扫码</span>
            </button>
          </div>
        )}

        {cameraActive && (
          <div className="flex items-center justify-between bg-zinc-900 px-4 py-2 text-xs text-zinc-300">
            <span>正在实时识别条形码...</span>
            <button
              type="button"
              onClick={() => void stopCamera()}
              className="rounded-lg bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-200"
            >
              关闭相机
            </button>
          </div>
        )}
      </div>

      {cameraError && (
        <div className="rounded-xl bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
          {cameraError}
        </div>
      )}

      {/* Manual barcode entry & offline quick test */}
      <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-white/10 dark:bg-zinc-900/70">
        <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-200">
          手动输入或测试商品条码
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="例如：6901234567890"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <button
            type="button"
            disabled={lookingUp || !manualCode.trim()}
            onClick={() => void resolveCode(manualCode)}
            className="flex items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            {lookingUp ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            <span>查询</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-400 dark:text-zinc-500">示例条码：</span>
          {[
            { code: '6901234567890', label: '蒙牛鲜牛奶' },
            { code: '6922266454295', label: '思念水饺' },
            { code: '6921804700757', label: '老干妈' },
          ].map((sample) => (
            <button
              key={sample.code}
              type="button"
              onClick={() => {
                setManualCode(sample.code);
                void resolveCode(sample.code);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-teal-500 hover:text-teal-600 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-300"
            >
              {sample.label} ({sample.code})
            </button>
          ))}
        </div>

        {statusMsg && (
          <p className="text-xs font-medium text-teal-600 dark:text-teal-400">{statusMsg}</p>
        )}
      </div>

      <div className="text-center text-[11px] text-slate-400 dark:text-zinc-500">
        当前本地已记忆商品条码：{Object.keys(barcodeMemory).length} 个
      </div>
    </div>
  );
}
