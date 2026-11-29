import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles, Trash2 } from 'lucide-react';
import type { CustomTemplate, ParsedFoodDraft, ZoneConfig } from '../types';
import { CATEGORIES, findZone } from '../data/presets';
import { formatDateCN } from '../utils/date';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { parseChineseFoodSentence } from '../utils/voiceParser';

interface VoiceQuickEntryPanelProps {
  zones: ZoneConfig[];
  customTemplates: CustomTemplate[];
  onConfirmBatch: (drafts: ParsedFoodDraft[]) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const EXAMPLE_SENTENCES = [
  '刚买了两盒鲜牛奶5天过期，还有一斤草莓放保鲜层和两袋水饺放冷冻',
  '买了六个西红柿，一盒嫩豆腐后天到期，一瓶老干妈放门架',
];

export function VoiceQuickEntryPanel({
  zones,
  customTemplates,
  onConfirmBatch,
}: VoiceQuickEntryPanelProps) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [speechMsg, setSpeechMsg] = useState<string | null>(null);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    return () => {
      try {
        recogRef.current?.stop();
      } catch {
        // Ignore
      }
    };
  }, []);

  const drafts = useMemo(() => {
    const parsed = parseChineseFoodSentence(text, zones, customTemplates);
    return parsed.filter((d) => !removedIds.includes(d.id));
  }, [text, zones, customTemplates, removedIds]);

  const toggleVoiceInput = () => {
    if (listening) {
      recogRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechMsg('当前环境不支持网页语音识别，可直接点华为键盘上的「小艺语音输入」说话');
      return;
    }

    try {
      const recog = new SpeechRec();
      recog.lang = 'zh-CN';
      recog.continuous = false;
      recog.interimResults = true;
      recog.onresult = (event) => {
        const transcript = Array.from({ length: event.results.length })
          .map((_, idx) => event.results[idx]?.[0]?.transcript ?? '')
          .join('');
        setRemovedIds([]);
        setText(transcript);
      };
      recog.onerror = () => {
        setListening(false);
        setSpeechMsg('语音识别未完成，也可直接用键盘语音输入或打字');
      };
      recog.onend = () => {
        setListening(false);
      };
      recogRef.current = recog;
      setSpeechMsg(null);
      setListening(true);
      recog.start();
      hapticTap();
    } catch {
      setListening(false);
      setSpeechMsg('启动语音失败，请使用键盘小艺语音或手动输入');
    }
  };

  const handleConfirm = () => {
    if (drafts.length === 0) return;
    hapticSuccess();
    onConfirmBatch(drafts);
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
        {/* Mic + Textarea */}
        <div className="rounded-2xl border border-teal-500/20 bg-teal-500/[0.06] p-3.5 dark:border-teal-400/15">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 dark:text-teal-200">
              <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>一句话智能拆分入库</span>
            </div>
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                listening
                  ? 'animate-pulse bg-rose-500 text-white'
                  : 'bg-teal-600 text-white active:scale-95'
              }`}
            >
              {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              <span>{listening ? '停止听写' : '语音说话'}</span>
            </button>
          </div>

          <textarea
            rows={3}
            value={text}
            onChange={(e) => {
              setRemovedIds([]);
              setText(e.target.value);
            }}
            placeholder="说一句或粘贴一句话，例如：买了两盒鲜牛奶5天过期，还有一斤草莓放保鲜层"
            className="mt-2.5 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-teal-500 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-100"
          />

          {speechMsg && (
            <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-300">{speechMsg}</p>
          )}

          <div className="mt-2 space-y-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              试试示例语音句：
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_SENTENCES.map((example, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setRemovedIds([]);
                    setText(example);
                    hapticTap();
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-left text-[11px] text-slate-600 hover:border-teal-500 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Parsed results preview */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-zinc-200">
            <span>智能解析预览 ({drafts.length} 件)</span>
            {text && (
              <button
                type="button"
                onClick={() => {
                  setText('');
                  setRemovedIds([]);
                }}
                className="text-[11px] font-semibold text-slate-400 hover:text-slate-600"
              >
                清空重说
              </button>
            )}
          </div>

          {drafts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400 dark:border-zinc-800 dark:text-zinc-500">
              输入或说出食材后，这里会实时拆分成多张食材卡片
            </div>
          ) : (
            <div className="space-y-2">
              {drafts.map((draft) => {
                const cat = CATEGORIES[draft.category] ?? CATEGORIES.other;
                const zone = findZone(zones, draft.zone);
                return (
                  <div
                    key={draft.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3 dark:border-white/10 dark:bg-zinc-900"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${cat.bgClass}`}
                      >
                        {cat.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-slate-900 dark:text-zinc-100">
                            {draft.name}
                          </span>
                          <span className="rounded-md bg-teal-500/12 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">
                            {draft.quantity} {draft.unit}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          {zone.emoji} {zone.shortLabel} · {cat.label} · 约 {draft.shelfDays} 天（
                          {formatDateCN(draft.expiryDate)}到期）
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setRemovedIds((prev) => [...prev, draft.id])}
                      aria-label="移除该条"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-500/12 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-slate-100 px-5 py-3.5 pb-safe dark:border-white/8">
        <button
          type="button"
          disabled={drafts.length === 0}
          onClick={handleConfirm}
          className="w-full rounded-2xl bg-gradient-to-r from-teal-500 to-teal-600 py-3 text-sm font-bold text-white shadow-lg shadow-teal-500/25 transition disabled:opacity-40"
        >
          {drafts.length === 0
            ? '请先输入或说出食材内容'
            : `一键全部放入冰箱（共 ${drafts.length} 件）`}
        </button>
      </div>
    </div>
  );
}
