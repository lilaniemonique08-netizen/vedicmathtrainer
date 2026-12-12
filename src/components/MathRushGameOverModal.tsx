import type { User } from 'firebase/auth';
import {
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { sanitizeNickname } from '../lib/leaderboardService';

interface MathRushGameOverModalProps {
  isOpen: boolean;
  correct: number;
  wrong: number;
  elapsedSec: number;
  reason: 'timeout' | 'strikes';
  user: User | null;
  initialNickname: string;
  isOnline: boolean;
  onSaveCloudAndViewLeaderboard: (nickname: string) => Promise<void>;
  onSignInAndSave: (nickname: string) => Promise<void>;
  onSaveLocalOnly: (nickname: string) => void;
  onPlayAgain: (nickname: string | null) => Promise<void>;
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
  user,
  initialNickname,
  isOnline,
  onSaveCloudAndViewLeaderboard,
  onSignInAndSave,
  onSaveLocalOnly,
  onPlayAgain,
  onExitToPractice,
}) => {
  const [nickname, setNickname] = useState<string>(initialNickname);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNickname(initialNickname);
      setIsSaving(false);
      setErrorText(null);
    }
  }, [isOpen, initialNickname]);

  if (!isOpen) return null;

  const trimmedName = sanitizeNickname(nickname, user?.displayName || 'Challenger');

  const handlePrimaryAction = async () => {
    setErrorText(null);
    if (!isOnline) {
      onSaveLocalOnly(trimmedName);
      return;
    }
    setIsSaving(true);
    try {
      if (user) {
        await onSaveCloudAndViewLeaderboard(trimmedName);
      } else {
        await onSignInAndSave(trimmedName);
      }
    } catch (err) {
      setErrorText(
        err instanceof Error
          ? err.message
          : 'Could not save to cloud leaderboard. You can still save locally.'
      );
      setIsSaving(false);
    }
  };

  const handleRetryAction = async () => {
    setErrorText(null);
    setIsSaving(true);
    try {
      await onPlayAgain(user && isOnline ? trimmedName : null);
    } catch {
      await onPlayAgain(null);
    } finally {
      setIsSaving(false);
    }
  };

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

        {/* Player Nickname Input */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rush-player-name" className="text-xs font-medium text-slate-300">
              Leaderboard Name / Nickname
            </label>
            {user && (
              <span className="truncate text-[11px] text-emerald-400">
                Google connected
              </span>
            )}
          </div>
          <input
            id="rush-player-name"
            type="text"
            maxLength={20}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Enter name or nickname"
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#0F172A] px-3.5 text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        {errorText && <p className="mt-2 text-xs font-medium text-rose-400">{errorText}</p>}

        <div className="mt-4 flex flex-col gap-2">
          {user && isOnline ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={handlePrimaryAction}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trophy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Save to Global Leaderboard</span>
            </button>
          ) : isOnline ? (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={handlePrimaryAction}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Sign in with Google &amp; Save</span>
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => onSaveLocalOnly(trimmedName)}
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-slate-700/80 bg-[#0F172A]/75 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-60"
              >
                Save on This Device Only
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onSaveLocalOnly(trimmedName)}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
            >
              <Trophy className="h-4 w-4" aria-hidden="true" />
              <span>Save Locally (Offline)</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleRetryAction}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0F172A] px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>{user && isOnline ? 'Save & Retry' : 'Play Again'}</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={onExitToPractice}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-700 bg-[#0F172A] px-3 py-2 text-sm font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200 active:scale-[0.98] disabled:opacity-60"
            >
              Back to Practice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
