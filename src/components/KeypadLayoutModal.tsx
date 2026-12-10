import { Check, X } from 'lucide-react';
import React from 'react';
import type { KeypadLayout } from '../lib/storage';

interface KeypadLayoutModalProps {
  isOpen: boolean;
  currentLayout: KeypadLayout;
  onSelect: (layout: KeypadLayout) => void;
  onClose: () => void;
}

const LAYOUT_OPTIONS: Array<{
  id: KeypadLayout;
  title: string;
  subtitle: string;
  preview: string[];
  pillShape: boolean;
}> = [
  {
    id: 'calculator',
    title: 'Calculator',
    subtitle: '7–9 on top row',
    preview: ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'C', '0', '⌫'],
    pillShape: false,
  },
  {
    id: 'phone',
    title: 'Phone Style',
    subtitle: '1–3 on top row',
    preview: ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'],
    pillShape: true,
  },
];

export const KeypadLayoutModal: React.FC<KeypadLayoutModalProps> = ({
  isOpen,
  currentLayout,
  onSelect,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keypad-layout-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="keypad-layout-title" className="text-base font-semibold text-slate-100">
              Keypad Layout
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Choose your preferred number pad arrangement
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keypad layout selector"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-700/60 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          {LAYOUT_OPTIONS.map((option) => {
            const isActive = option.id === currentLayout;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onSelect(option.id);
                  onClose();
                }}
                aria-pressed={isActive}
                className={`flex flex-col rounded-xl border p-3 text-left transition active:scale-[0.98] ${
                  isActive
                    ? 'border-amber-500 bg-[#0F172A] shadow-sm'
                    : 'border-slate-700/80 bg-[#0F172A]/60 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      isActive ? 'text-amber-300' : 'text-slate-200'
                    }`}
                  >
                    {option.title}
                  </span>
                  {isActive && (
                    <Check className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  )}
                </div>
                <span className="mt-0.5 text-[11px] text-slate-400">{option.subtitle}</span>

                <div className="mt-3 grid grid-cols-3 gap-1">
                  {option.preview.map((key) => (
                    <span
                      key={key}
                      className={`flex h-6 items-center justify-center border border-slate-700/70 bg-[#1E293B] font-math text-[11px] font-semibold text-slate-300 ${
                        option.pillShape ? 'rounded-full' : 'rounded-md'
                      }`}
                    >
                      {key}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
