import React, { useState } from 'react';
import { Delete } from 'lucide-react';
import { pressAmountKey, readAmount, showAmount } from '../../utils/amountInput';
import { isTouch } from '../../utils/viewport';

interface Props {
  value: string; // "1234.5"
  onChange: (v: string) => void;
}

// Büyük tutar alanı. Telefonda sistem klavyesini açmaz; altındaki AmountKeys ile yazılır.
export const AmountField: React.FC<Props> = ({ value, onChange }) => {
  const [touch] = useState(isTouch);
  return (
    <label className="flex items-center gap-2 px-4 rounded-2xl bg-neutral-100 dark:bg-neutral-800 focus-within:ring-2 focus-within:ring-sky-500">
      <span className="text-2xl font-bold text-neutral-500">₺</span>
      <input
        aria-label="Tutar"
        type="text"
        inputMode={touch ? 'none' : 'decimal'}
        autoComplete="off"
        autoFocus={!touch}
        placeholder="0"
        value={showAmount(value)}
        onChange={(e) => {
          const ev = e.nativeEvent as InputEvent;
          onChange(readAmount(e.target.value, ev.inputType === 'insertFromPaste' ? null : ev.data ?? ''));
        }}
        className="w-full min-w-0 py-2.5 text-3xl font-extrabold tabular-nums bg-transparent focus:outline-none"
      />
    </label>
  );
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'sil'];

export const AmountKeys: React.FC<Props> = ({ value, onChange }) => {
  const [touch] = useState(isTouch);
  if (!touch) return null;
  return (
    <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Tutar tuşları">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          aria-label={k === 'sil' ? 'Sil' : k === ',' ? 'Virgül' : k}
          // Basılı tutunca hepsini sil
          onContextMenu={(e) => {
            e.preventDefault();
            if (k === 'sil') onChange('');
          }}
          onClick={() => onChange(pressAmountKey(value, k))}
          className="h-11 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xl font-semibold tabular-nums flex items-center justify-center select-none active:bg-lime-300 active:text-sky-950"
        >
          {k === 'sil' ? <Delete className="w-5 h-5" /> : k}
        </button>
      ))}
    </div>
  );
};
