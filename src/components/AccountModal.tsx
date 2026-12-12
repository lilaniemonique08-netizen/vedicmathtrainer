import type { User } from 'firebase/auth';
import { Check, Loader2, LogIn, LogOut, UserCheck, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { sanitizeNickname } from '../lib/leaderboardService';

interface AccountModalProps {
  isOpen: boolean;
  user: User | null;
  nickname: string;
  isOnline: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveNickname: (nickname: string) => Promise<void>;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  user,
  nickname,
  isOnline,
  onClose,
  onSignIn,
  onSignOut,
  onSaveNickname,
}) => {
  const [draftName, setDraftName] = useState(nickname);
  const [busyAction, setBusyAction] = useState<'signin' | 'save' | 'signout' | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftName(nickname);
      setStatusMessage(null);
      setBusyAction(null);
    }
  }, [isOpen, nickname]);

  if (!isOpen) return null;

  const handleSignInClick = async () => {
    if (!isOnline) {
      setStatusMessage({
        type: 'error',
        text: 'Connect to the internet to sign in with Google.',
      });
      return;
    }
    setBusyAction('signin');
    setStatusMessage(null);
    try {
      await onSignIn();
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Google sign-in failed. Please try again.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!isOnline) {
      setStatusMessage({
        type: 'error',
        text: 'Connect to the internet to update your cloud leaderboard nickname.',
      });
      return;
    }
    const clean = sanitizeNickname(draftName, user.displayName || 'Challenger');
    setDraftName(clean);
    setBusyAction('save');
    setStatusMessage(null);
    try {
      await onSaveNickname(clean);
      setStatusMessage({
        type: 'success',
        text: 'Leaderboard nickname updated!',
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Could not update nickname right now. Please try again.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSignOutClick = async () => {
    setBusyAction('signout');
    setStatusMessage(null);
    try {
      await onSignOut();
      onClose();
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Could not sign out. Please try again.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const avatarInitial = (nickname || user?.displayName || 'C').charAt(0).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Math Rush Profile</p>
              <h2 id="account-modal-title" className="text-base font-semibold text-slate-100">
                {user ? 'Google Account & Nickname' : 'Sign in with Google'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account settings"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-700/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="mt-4 space-y-4">
            {/* Signed-in user summary */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0F172A]/80 p-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={nickname}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 shrink-0 rounded-full border border-slate-700 object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/20 font-bold text-amber-300">
                  {avatarInitial}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-100">{nickname}</p>
                <p className="truncate text-xs text-slate-400">
                  {user.email || 'Google Account connected'}
                </p>
              </div>
            </div>

            {/* Nickname Editor */}
            <form onSubmit={handleSaveSubmit} className="space-y-2.5">
              <div>
                <label
                  htmlFor="account-nickname-input"
                  className="block text-xs font-medium text-slate-300"
                >
                  Leaderboard Name / Nickname
                </label>
                <input
                  id="account-nickname-input"
                  type="text"
                  maxLength={20}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Enter display name or nickname"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#0F172A] px-3.5 text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Updating your nickname updates your name across your Math Rush leaderboard runs.
                </p>
              </div>

              {statusMessage && (
                <p
                  className={`text-xs font-medium ${
                    statusMessage.type === 'success' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {statusMessage.text}
                </p>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60"
                >
                  {busyAction === 'save' ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Save Nickname</span>
                </button>

                <button
                  type="button"
                  onClick={handleSignOutClick}
                  disabled={busyAction !== null}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0F172A] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-rose-300 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="text-sm leading-relaxed text-slate-300">
              Sign in with your Google account to save your Math Rush scores to the global
              leaderboard and customize the nickname shown next to your scores.
            </p>

            {statusMessage && (
              <p className="text-xs font-medium text-rose-400">{statusMessage.text}</p>
            )}

            <button
              type="button"
              onClick={handleSignInClick}
              disabled={busyAction !== null}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60"
            >
              {busyAction === 'signin' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Sign in with Google</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
