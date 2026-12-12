import { Trash2, Trophy, X, Zap } from 'lucide-react';
import React, { useState } from 'react';
import type { MathRushEntry } from '../lib/storage';

interface MathRushLeaderboardModalProps {
  isOpen: boolean;
  entries: MathRushEntry[];
  highlightId?: string | null;
  onClose: () => void;
  onStartRush: () => void;
  onClear: () => void;
}

function formatMMSS(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatDateLabel(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export const MathRushLeaderboardModal: React.FC<MathRushLeaderboardModalProps> = ({
  isOpen,
  entries,
  highlightId = null,
  onClose,
  onStartRush,
  onClear,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rush-leaderboard-title"
    >
      <div className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-2xl border border-slate-700/80 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">3-Minute Challenge</p>
              <h2 id="rush-leaderboard-title" className="text-base font-semibold text-slate-100">
                Math Rush Leaderboard
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              onClose();
            }}
            aria-label="Close leaderboard"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-700/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Entries List */}
        <div className="mt-4 flex-1 min-h-0 overflow-y-auto pr-0.5">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0F172A]/70 px-4 py-8 text-center">
              <Zap className="mx-auto h-7 w-7 text-amber-400/70" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium text-slate-200">No Math Rush runs yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Answer questions from all Sutras in 3 minutes before 3 wrong answers to set a score.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800 overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A]/80">
              {entries.map((entry, idx) => {
                const rank = idx + 1;
                const isHighlighted = highlightId === entry.id;
                const rankColor =
                  rank === 1
                    ? 'text-amber-400'
                    : rank === 2
                    ? 'text-slate-200'
                    : rank === 3
                    ? 'text-orange-400'
                    : 'text-slate-500';

                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                      isHighlighted ? 'bg-amber-500/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-6 shrink-0 font-math text-sm font-bold ${rankColor}`}>
                        #{rank}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-100">
                          {entry.playerName}
                        </p>
                        <p className="text-[11px] text-slate-400 font-math">
                          {entry.wrong}/3 wrong · {formatMMSS(entry.elapsedSec)}
                          {entry.createdAt ? ` · ${formatDateLabel(entry.createdAt)}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="font-math text-lg font-bold text-emerald-400">
                        {entry.correct}
                      </span>
                      <span className="block text-[10px] font-medium text-slate-400">correct</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="mt-4 flex shrink-0 items-center justify-between gap-2">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!confirmClear) {
                  setConfirmClear(true);
                } else {
                  onClear();
                  setConfirmClear(false);
                }
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                confirmClear
                  ? 'border-rose-500/70 bg-rose-500/15 text-rose-300'
                  : 'border-slate-700 bg-[#0F172A] text-slate-400 hover:text-rose-300'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{confirmClear ? 'Confirm Clear' : 'Clear'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              onStartRush();
            }}
            className="inline-flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
          >
            <Zap className="h-4 w-4" aria-hidden="true" />
            <span>Start Math Rush</span>
          </button>
        </div>
      </div>
    </div>
  );
};
