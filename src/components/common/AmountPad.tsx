import React, { useState } from 'react';
import { Delete } from 'lucide-react';
import { pressAmountKey, readAmount, showAmount } from '../../utils/amountInput';
import { isTouch } from '../../utils/viewport';

interface Props {
  value: string; // "1234.5"
  onChange: (v: string) => void;
}

interface FieldProps extends Props {
  unit?: string;
  title?: string; // verilirse alanın üstünde küçük yazı (iki alan yan yana)
  active?: boolean; // tuşların yazdığı alan
  autoFocus?: boolean;
  onFocus?: () => void;
}

// Büyük tutar alanı. Telefonda sistem klavyesini açmaz; altındaki AmountKeys ile yazılır.
export const AmountField: React.FC<FieldProps> = ({ value, onChange, unit = '₺', title, active, autoFocus = true, onFocus }) => {
  const [touch] = useState(isTouch);
  const long = unit.length > 1;
  return (
    <label className={`flex-1 min-w-0 flex flex-wrap items-center gap-x-2 rounded-2xl bg-neutral-100 dark:bg-neutral-800 focus-within:ring-2 focus-within:ring-sky-500 ${title ? 'px-3 pt-2' : 'px-4'} ${active ? 'ring-2 ring-sky-500' : ''}`}>
      {title && <span className="w-full text-xs font-semibold text-neutral-600 dark:text-neutral-400">{title}</span>}
      <span className={`font-bold text-neutral-500 ${title ? 'text-lg' : 'text-2xl'} ${long ? 'order-last' : ''}`}>{unit}</span>
      <input
        aria-label={title ?? 'Tutar'}
        type="text"
        inputMode={touch ? 'none' : 'decimal'}
        autoComplete="off"
        autoFocus={!touch && autoFocus}
        onFocus={onFocus}
        placeholder="0"
        value={showAmount(value)}
        onChange={(e) => {
          const ev = e.nativeEvent as InputEvent;
          onChange(readAmount(e.target.value, ev.inputType === 'insertFromPaste' ? null : ev.data ?? ''));
        }}
        className={`flex-1 w-0 min-w-0 ${title ? 'py-1.5 text-2xl' : 'py-2.5 text-3xl'} font-extrabold tabular-nums bg-transparent focus:outline-none`}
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
