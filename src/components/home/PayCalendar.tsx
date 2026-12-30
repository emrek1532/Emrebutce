import React from 'react';
import { PlanItem } from '../../utils/monthPlan';

export const KIND_COLOR: Record<PlanItem['kind'], string> = { inst: '#8b7bff', card: '#38bdf8', rec: '#fbbf24' };

// Ayın takvimi: ödeme olan günler renkli, noktalar ödemenin türünü gösterir (halkadaki renkler)
export const PayCalendar: React.FC<{
  month: string;
  items: PlanItem[];
  selected: string | null;
  today: string;
  onSelect: (date: string) => void;
}> = ({ month, items, selected, today, onSelect }) => {
  const [y, m] = month.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  return (
    <div className="mt-3 grid grid-cols-7 gap-1 text-center">
      {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((d) => (
        <span key={d} className="pb-1 text-xs text-neutral-500 dark:text-neutral-400">{d}</span>
      ))}
      {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
      {Array.from({ length: days }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, '0')}`;
        const list = items.filter((x) => x.date === date);
        const pending = list.filter((x) => !x.done);
        const late = pending.length > 0 && date < today;
        const active = date === selected;
        const ring = date === today && !active ? 'ring-2 ring-inset ring-sky-400' : '';
        if (!list.length)
          return (
            <span key={date} className={`h-11 rounded-xl flex items-center justify-center text-sm text-neutral-500 dark:text-neutral-400 ${ring}`}>
              {i + 1}
            </span>
          );
        return (
          <button
            key={date}
            type="button"
            aria-pressed={active}
            aria-label={`${i + 1}: ${pending.length ? `${pending.length} ödeme` : 'ödendi'}`}
            onClick={() => onSelect(date)}
            className={`h-11 rounded-xl flex flex-col items-center justify-center gap-1 text-sm font-bold ${ring} ${
              active
                ? 'bg-sky-900 dark:bg-lime-300 text-white dark:text-sky-950'
                : late
                  ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-200'
                  : pending.length
                    ? 'bg-sky-100 dark:bg-sky-900 text-sky-900 dark:text-sky-100'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {i + 1}
            <span className="h-1.5 flex gap-0.5">
              {pending.length === 0 ? (
                <span className="text-[10px] leading-[0.375rem]">✓</span>
              ) : (
                pending.slice(0, 4).map((x) => <i key={x.key} className="w-1.5 h-1.5 shrink-0 rounded-full" style={{ background: KIND_COLOR[x.kind] }} />)
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
};
