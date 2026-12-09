import { Infinity as InfinityIcon, Minus, Plus, Timer, X } from 'lucide-react';
import React, { useState } from 'react';
import type { TimeMode } from '../lib/storage';

interface TimerConfigModalProps {
  isOpen: boolean;
  timeMode: TimeMode;
  timerDuration: number;
  onClose: () => void;
  onSave: (mode: TimeMode, duration: number) => void;
}

const PRESET_SECONDS = [15, 30, 45, 60];

export const TimerConfigModal: React.FC<TimerConfigModalProps> = ({
  isOpen,
  timeMode,
  timerDuration,
  onClose,
  onSave,
}) => {
  const [draftMode, setDraftMode] = useState<TimeMode>(timeMode);
  const [draftDuration, setDraftDuration] = useState<number>(timerDuration);

  if (!isOpen) return null;

  const clampDuration = (val: number) => Math.max(5, Math.min(300, Math.round(val)));

  const handleApply = () => {
    onSave(draftMode, clampDuration(draftDuration));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="timer-config-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-700/80 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="timer-config-title" className="text-base font-semibold text-slate-100">
            Practice Mode &amp; Timer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close timer settings"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-700/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-[#0F172A] p-1">
          <button
            type="button"
            onClick={() => setDraftMode('unlimited')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              draftMode === 'unlimited'
                ? 'bg-[#1E293B] text-amber-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <InfinityIcon className="h-4 w-4" aria-hidden="true" />
            <span>Unlimited</span>
          </button>
          <button
            type="button"
            onClick={() => setDraftMode('timed')}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
              draftMode === 'timed'
                ? 'bg-[#1E293B] text-amber-400 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>Timed</span>
          </button>
        </div>

        {draftMode === 'timed' && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Seconds per question</span>
              <span className="font-math text-slate-300">5s – 300s</span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {PRESET_SECONDS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setDraftDuration(sec)}
                  className={`min-h-[42px] rounded-lg border font-math text-sm font-medium transition ${
                    draftDuration === sec
                      ? 'border-amber-500/80 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-[#0F172A] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDraftDuration((d) => clampDuration(d - 5))}
                aria-label="Decrease timer by 5 seconds"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#0F172A] text-slate-200 hover:bg-slate-800 active:scale-95"
              >
                <Minus className="h-4 w-4" />
              </button>
              <div className="relative flex-1">
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={draftDuration}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (!Number.isNaN(parsed)) {
                      setDraftDuration(parsed);
                    }
                  }}
                  aria-label="Custom countdown in seconds"
                  className="h-11 w-full rounded-xl border border-slate-700 bg-[#0F172A] px-3 text-center font-math text-base font-semibold text-slate-100 focus:border-amber-500 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-math text-xs text-slate-400">
                  sec
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDraftDuration((d) => clampDuration(d + 5))}
                aria-label="Increase timer by 5 seconds"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#0F172A] text-slate-200 hover:bg-slate-800 active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-700 bg-[#0F172A] py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 min-h-[44px] rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
          >
            Apply Mode
          </button>
        </div>
      </div>
    </div>
  );
};
