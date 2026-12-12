import type { User } from 'firebase/auth';
import { Check, Edit3, Loader2, LogIn, Trash2, Trophy, X, Zap } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { sanitizeNickname, type CloudLeaderboardEntry } from '../lib/leaderboardService';
import type { MathRushEntry } from '../lib/storage';

interface MathRushLeaderboardModalProps {
  isOpen: boolean;
  user: User | null;
  nickname: string;
  isOnline: boolean;
  cloudEntries: CloudLeaderboardEntry[];
  cloudError: string | null;
  localEntries: MathRushEntry[];
  highlightId?: string | null;
  onClose: () => void;
  onStartRush: () => void;
  onClearLocal: () => void;
  onSignIn: () => Promise<void>;
  onSaveNickname: (nickname: string) => Promise<void>;
}

function formatMMSS(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatDateLabel(iso: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export const MathRushLeaderboardModal: React.FC<MathRushLeaderboardModalProps> = ({
  isOpen,
  user,
  nickname,
  isOnline,
  cloudEntries,
  cloudError,
  localEntries,
  highlightId = null,
  onClose,
  onStartRush,
  onClearLocal,
  onSignIn,
  onSaveNickname,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [editingNickname, setEditingNickname] = useState(false);
  const [draftName, setDraftName] = useState(nickname);
  const [busy, setBusy] = useState<'signin' | 'nickname' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftName(nickname);
      setEditingNickname(false);
      setConfirmClear(false);
      setActionError(null);
      setBusy(null);
    }
  }, [isOpen, nickname]);

  if (!isOpen) return null;

  const handleSignInClick = async () => {
    if (!isOnline) {
      setActionError('Connect to the internet to sign in with Google.');
      return;
    }
    setBusy('signin');
    setActionError(null);
    try {
      await onSignIn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleNicknameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!isOnline) {
      setActionError('Connect to the internet to update your cloud nickname.');
      return;
    }
    const clean = sanitizeNickname(draftName, user.displayName || 'Challenger');
    setDraftName(clean);
    setBusy('nickname');
    setActionError(null);
    try {
      await onSaveNickname(clean);
      setEditingNickname(false);
    } catch {
      setActionError('Could not update nickname right now.');
    } finally {
      setBusy(null);
    }
  };

  const showCloud = Boolean(user && isOnline);
  const displayedEntries = showCloud
    ? cloudEntries.map((c) => ({
        id: c.id,
        playerName: c.playerName,
        correct: c.correct,
        wrong: c.wrong,
        elapsedSec: c.elapsedSec,
        createdAt: c.createdAtIso,
        isOwn: c.uid === user?.uid,
      }))
    : localEntries.map((l) => ({
        id: l.id,
        playerName: l.playerName,
        correct: l.correct,
        wrong: l.wrong,
        elapsedSec: l.elapsedSec,
        createdAt: l.createdAt,
        isOwn: true,
      }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rush-leaderboard-title"
    >
      <div className="flex max-h-[86dvh] w-full max-w-md flex-col rounded-2xl border border-slate-700/80 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">
                {showCloud ? 'Global Leaderboard' : 'Local Device Scores'}
              </p>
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

        {/* Account & Quick Nickname Bar */}
        <div className="mt-3 shrink-0 rounded-xl border border-slate-800 bg-[#0F172A]/85 p-3">
          {user ? (
            editingNickname ? (
              <form onSubmit={handleNicknameSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={20}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Leaderboard nickname"
                  aria-label="Leaderboard nickname"
                  className="h-10 min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#1E293B] px-3 text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy === 'nickname'}
                  aria-label="Save nickname"
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                >
                  {busy === 'nickname' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(nickname);
                    setEditingNickname(false);
                  }}
                  aria-label="Cancel nickname edit"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 text-slate-400 hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400">Your Leaderboard Nickname</p>
                  <p className="truncate text-sm font-semibold text-slate-100">{nickname}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(nickname);
                    setEditingNickname(true);
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1E293B] px-2.5 py-1.5 text-xs font-medium text-amber-300 hover:bg-slate-800 whitespace-nowrap"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Change Name</span>
                </button>
              </div>
            )
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-200">
                  Compete on the Global Leaderboard
                </p>
                <p className="text-[11px] text-slate-400">
                  Sign in with Google to post scores and set a custom nickname.
                </p>
              </div>
              <button
                type="button"
                disabled={busy === 'signin'}
                onClick={handleSignInClick}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 whitespace-nowrap"
              >
                {busy === 'signin' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Sign In</span>
              </button>
            </div>
          )}

          {actionError && <p className="mt-2 text-xs font-medium text-rose-400">{actionError}</p>}
        </div>

        {/* Entries List */}
        <div className="mt-3 flex-1 min-h-0 overflow-y-auto pr-0.5">
          {cloudError && showCloud && (
            <p className="mb-2 text-xs font-medium text-rose-400">{cloudError}</p>
          )}

          {displayedEntries.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0F172A]/70 px-4 py-8 text-center">
              <Zap className="mx-auto h-7 w-7 text-amber-400/70" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium text-slate-200">
                {showCloud ? 'No global scores yet' : 'No local Math Rush runs yet'}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Answer questions from all Sutras in 3 minutes before 3 wrong answers to set a score.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800 overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A]/80">
              {displayedEntries.map((entry, idx) => {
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
                      isHighlighted
                        ? 'bg-amber-500/15'
                        : entry.isOwn && showCloud
                        ? 'bg-sky-500/5'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-6 shrink-0 font-math text-sm font-bold ${rankColor}`}>
                        #{rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-100">
                            {entry.playerName}
                          </p>
                          {entry.isOwn && showCloud && (
                            <span className="shrink-0 text-[10px] font-semibold text-sky-400">
                              (you)
                            </span>
                          )}
                        </div>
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
          {!showCloud && localEntries.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!confirmClear) {
                  setConfirmClear(true);
                } else {
                  onClearLocal();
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
              <span>{confirmClear ? 'Confirm Clear' : 'Clear Local'}</span>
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
