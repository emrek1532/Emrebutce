import React, { useState } from 'react';
import { X } from 'lucide-react';
import { amountToRaw } from '../../utils/amountInput';
import { formatCurrency } from '../../utils/currencies';
import { AmountField, AmountKeys } from './AmountPad';

const money = (v: number) => formatCurrency(Math.round(v), 'TRY');

export interface SheetState {
  title: string;
  hint?: string;
  value: number;
  options?: { label: string; value: number }[];
  submit: string;
  allowZero?: boolean;
  allowNegative?: boolean; // eksi hesap (KMH) yazılabilir
  onSubmit: (v: number) => void;
}

// Tek tutar soran alttan açılan pencere (kart ödemesi, birikim, yaşam bütçesi)
export const AmountSheet: React.FC<{ state: SheetState; onClose: () => void }> = ({ state, onClose }) => {
  const [raw, setRaw] = useState(amountToRaw(state.allowNegative ? Math.abs(state.value) : state.value));
  // İlk tuş önerilen tutarı siler, sonrakiler ekler
  const [fresh, setFresh] = useState(true);
  const [minus, setMinus] = useState(!!state.allowNegative && state.value < 0);
  const value = Number(raw || 0) * (minus ? -1 : 1);
  const ok = value > 0 || !!state.allowZero;
  const set = (v: string) => {
    setRaw(v);
    setFresh(false);
  };
  return (
    <div className="overlay z-50 bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label={state.title}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          state.onSubmit(value);
          onClose();
        }}
        className="w-full sm:max-w-md max-h-full overflow-y-auto bg-white dark:bg-neutral-900 rounded-t-3xl sm:rounded-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3 text-neutral-900 dark:text-neutral-100"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold">{state.title}</h3>
          <button type="button" onClick={onClose} aria-label="Kapat" className="p-2 -m-1 rounded-full text-neutral-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        {state.hint && <p className="text-sm text-neutral-600 dark:text-neutral-400">{state.hint}</p>}
        {state.options && (
          <div className="flex flex-wrap gap-2">
            {state.options.map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={value === o.value}
                onClick={() => {
                  setRaw(amountToRaw(o.value));
                  setFresh(true);
                }}
                className={`px-4 h-11 rounded-full text-sm font-semibold ${value === o.value ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
              >
                {o.label} · {money(o.value)}
              </button>
            ))}
          </div>
        )}
        <AmountField value={raw} onChange={set} />
        {state.allowNegative && (
          <label className="min-h-11 flex items-center gap-2.5 text-sm font-semibold">
            <input type="checkbox" checked={minus} onChange={(e) => setMinus(e.target.checked)} className="w-5 h-5 accent-sky-700" />
            Hesabım ekside{minus && value !== 0 ? ` (−${money(-value)})` : ''}
          </label>
        )}
        <AmountKeys value={fresh ? '' : raw} onChange={set} />
        <button type="submit" disabled={!ok} className="w-full h-12 rounded-2xl bg-lime-300 text-sky-950 font-bold disabled:opacity-50">
          {state.submit}
        </button>
      </form>
    </div>
  );
};
