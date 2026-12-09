import { AlertTriangle, ArrowRight } from 'lucide-react';
import React from 'react';
import type { MathProblem } from '../lib/vedicMath';

interface TimeoutModalProps {
  isOpen: boolean;
  problem: MathProblem;
  onNext: () => void;
}

export const TimeoutModal: React.FC<TimeoutModalProps> = ({ isOpen, problem, onNext }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="timeout-modal-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-[#1E293B] p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 id="timeout-modal-title" className="mt-3 text-lg font-semibold text-slate-100">
          Time&apos;s Up
        </h2>
        <p className="mt-1 text-sm text-rose-300">1 point deducted from session score</p>

        <div className="mt-4 rounded-xl border border-slate-700/80 bg-[#0F172A] p-4">
          <p className="font-math text-sm text-slate-400">{problem.display}</p>
          <p className="mt-1.5 font-math text-2xl font-bold text-emerald-400">
            {problem.answer.toLocaleString()}
          </p>
        </div>

        <button
          type="button"
          onClick={onNext}
          autoFocus
          className="mt-5 inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
        >
          <span>Next Question</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
