import { Check, Copy, ExternalLink, Heart, MessageCircle, Wallet, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCopy?: () => void;
}

const FB_PAGE_URL = 'https://www.facebook.com/deac12';
const GCASH_NUMBER = '09060061602';

export const SupportModal: React.FC<SupportModalProps> = ({ isOpen, onClose, onCopy }) => {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleCopyGCash = async () => {
    try {
      await navigator.clipboard.writeText(GCASH_NUMBER);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = GCASH_NUMBER;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'absolute';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    onCopy?.();
    setCopied(true);
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Heart className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Engr. Caed Mark</p>
              <h2 id="support-modal-title" className="text-base font-semibold text-slate-100">
                Feedback &amp; Support
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback and support"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-700/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {/* Feedback via Facebook */}
          <div className="rounded-xl border border-slate-700/70 bg-[#0F172A]/80 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-400">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Send Feedback</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Have suggestions, bug reports, or new Sutra requests? Message the developer directly on
              his Facebook page.
            </p>
            <a
              href={FB_PAGE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl bg-sky-500 px-3.5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 active:scale-[0.98]"
            >
              <span className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Message on Facebook</span>
              </span>
              <span className="flex items-center gap-1 font-math text-xs font-medium text-slate-900">
                <span>fb.com/deac12</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </a>
          </div>

          {/* Support via GCash */}
          <div className="rounded-xl border border-slate-700/70 bg-[#0F172A]/80 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Support Continuous Development</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Keep Vedic Math Trainer growing by sending any amount via GCash.
            </p>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-[#1E293B] px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium text-slate-400">
                  GCash · Engr. Caed Mark
                </span>
                <span className="font-math text-lg font-bold tracking-wider text-slate-100">
                  {GCASH_NUMBER}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyGCash()}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition active:scale-95 whitespace-nowrap ${
                  copied
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                    : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full min-h-[44px] rounded-xl border border-slate-700 bg-[#0F172A] py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.98]"
        >
          Close
        </button>
      </div>
    </div>
  );
};
