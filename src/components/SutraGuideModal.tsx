import { BookOpen, X } from 'lucide-react';
import React from 'react';
import type { SutraMeta } from '../lib/vedicMath';

interface SutraGuideModalProps {
  isOpen: boolean;
  sutra: SutraMeta;
  onClose: () => void;
}

export const SutraGuideModal: React.FC<SutraGuideModalProps> = ({ isOpen, sutra, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sutra-guide-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Vedic Sutra Technique</p>
              <h2 id="sutra-guide-title" className="text-base font-semibold text-slate-100">
                {sutra.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sutra guide"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-700/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-300">{sutra.ruleSummary}</p>

        <div className="mt-4 rounded-xl border border-slate-700/70 bg-[#0F172A] p-3.5">
          <p className="text-xs font-medium text-slate-400">Worked Example</p>
          <p className="mt-1 font-math text-sm font-semibold text-amber-300">{sutra.example}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
        >
          Back to Practice
        </button>
      </div>
    </div>
  );
};
