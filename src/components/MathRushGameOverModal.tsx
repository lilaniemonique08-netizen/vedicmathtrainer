import { Award, CheckCircle2, Clock, RotateCcw, Trophy, XCircle } from 'lucide-react';
import React, { useState } from 'react';
import { loadLastPlayerName } from '../lib/storage';

interface MathRushGameOverModalProps {
  isOpen: boolean;
  correct: number;
  wrong: number;
  elapsedSec: number;
  reason: 'timeout' | 'strikes';
  onSaveAndViewLeaderboard: (playerName: string) => void;
  onPlayAgain: (playerName: string | null) => void;
  onExitToPractice: () => void;
}

function formatMMSS(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const MathRushGameOverModal: React.FC<MathRushGameOverModalProps> = ({
  isOpen,
  correct,
  wrong,
  elapsedSec,
  reason,
  onSaveAndViewLeaderboard,
  onPlayAgain,
  onExitToPractice,
}) => {
  const [playerName, setPlayerName] = useState<string>(() => loadLastPlayerName());

  if (!isOpen) return null;

  const trimmedName = playerName.trim() || 'Challenger';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rush-gameover-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#1E293B] p-5 shadow-2xl">
        <div className="text-center">
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${
              reason === 'timeout'
                ? 'bg-amber-500/15 text-amber-400'
                : 'bg-rose-500/15 text-rose-400'
            }`}
          >
            {reason === 'timeout' ? (
              <Award className="h-6 w-6" aria-hidden="true" />
            ) : (
              <XCircle className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <h2 id="rush-gameover-title" className="mt-3 text-lg font-bold text-slate-100">
            {reason === 'timeout' ? "Time's Up! (3:00)" : 'Game Over'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {reason === 'timeout'
              ? '3-minute Math Rush completed across all Sutras'
              : '3 wrong answers reached — Math Rush ended'}
          </p>
        </div>

        {/* Result Summary */}
        <div className="mt-4 grid grid-cols-3 divide-x divide-slate-800 rounded-xl border border-slate-700/80 bg-[#0F172A] py-3">
          <div className="flex flex-col items-center px-2">
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
              <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              <span>Correct</span>
            </span>
            <span className="mt-1 font-math text-2xl font-bold text-emerald-400">{correct}</span>
          </div>

          <div className="flex flex-col items-center px-2">
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
              <XCircle className="h-3 w-3 text-rose-400" aria-hidden="true" />
              <span>Wrong</span>
            </span>
            <span className="mt-1 font-math text-2xl font-bold text-rose-400">{wrong}/3</span>
          </div>

          <div className="flex flex-col items-center px-2">
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
              <Clock className="h-3 w-3 text-sky-400" aria-hidden="true" />
              <span>Time</span>
            </span>
            <span className="mt-1 font-math text-2xl font-bold text-slate-100">
              {formatMMSS(elapsedSec)}
            </span>
          </div>
        </div>

        {/* Player Name Input */}
        <div className="mt-4">
          <label htmlFor="rush-player-name" className="block text-xs font-medium text-slate-300">
            Leaderboard Name
          </label>
          <input
            id="rush-player-name"
            type="text"
            maxLength={20}
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Enter your name"
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#0F172A] px-3.5 text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onSaveAndViewLeaderboard(trimmedName)}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
          >
            <Trophy className="h-4 w-4" aria-hidden="true" />
            <span>Save to Leaderboard</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onPlayAgain(trimmedName)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0F172A] px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Save &amp; Retry</span>
            </button>

            <button
              type="button"
              onClick={onExitToPractice}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-700 bg-[#0F172A] px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200 active:scale-[0.98]"
            >
              Back to Practice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
