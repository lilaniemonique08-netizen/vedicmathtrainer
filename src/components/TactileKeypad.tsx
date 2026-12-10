import { Delete } from 'lucide-react';
import React from 'react';
import type { KeypadLayout } from '../lib/storage';

interface TactileKeypadProps {
  layout: KeypadLayout;
  onDigit: (digit: string) => void;
  onClear: () => void;
  onBackspace: () => void;
  disabled?: boolean;
}

const CALCULATOR_ROWS = [
  ['7', '8', '9'],
  ['4', '5', '6'],
  ['1', '2', '3'],
  ['C', '0', 'BACKSPACE'],
] as const;

const PHONE_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['C', '0', 'BACKSPACE'],
] as const;

export const TactileKeypad: React.FC<TactileKeypadProps> = ({
  layout,
  onDigit,
  onClear,
  onBackspace,
  disabled = false,
}) => {
  const rows = layout === 'phone' ? PHONE_ROWS : CALCULATOR_ROWS;
  const radiusClass = layout === 'phone' ? 'rounded-full' : 'rounded-xl';

  return (
    <div
      className="grid grid-cols-3 gap-2 sm:gap-2.5 select-none"
      role="group"
      aria-label="Number keypad"
    >
      {rows.flat().map((key) => {
        if (key === 'C') {
          return (
            <button
              key="clear"
              type="button"
              disabled={disabled}
              onClick={onClear}
              aria-label="Clear input"
              className={`flex h-[clamp(46px,6.8dvh,64px)] items-center justify-center ${radiusClass} border border-slate-700/70 bg-[#1E293B] font-math text-base sm:text-lg font-semibold text-rose-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-transform duration-100 hover:bg-slate-700/70 active:scale-95 active:bg-slate-700 disabled:opacity-50 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              C
            </button>
          );
        }

        if (key === 'BACKSPACE') {
          return (
            <button
              key="backspace"
              type="button"
              disabled={disabled}
              onClick={onBackspace}
              aria-label="Backspace"
              className={`flex h-[clamp(46px,6.8dvh,64px)] items-center justify-center ${radiusClass} border border-slate-700/70 bg-[#1E293B] text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-transform duration-100 hover:bg-slate-700/70 active:scale-95 active:bg-slate-700 disabled:opacity-50 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            >
              <Delete className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            </button>
          );
        }

        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onDigit(key)}
            className={`flex h-[clamp(46px,6.8dvh,64px)] items-center justify-center ${radiusClass} border border-slate-700/70 bg-[#1E293B] font-math text-xl sm:text-2xl font-semibold text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-transform duration-100 hover:bg-slate-700/70 active:scale-95 active:bg-slate-700 disabled:opacity-50 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
          >
            {key}
          </button>
        );
      })}
    </div>
  );
};
