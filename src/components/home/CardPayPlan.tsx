import React, { useMemo, useState } from 'react';
import { CardOption, cardOptions, chooseFullCards } from '../../utils/monthPlan';
import { useBudget } from '../../context/BudgetContext';
import { usePlanData } from './usePayments';
import { formatCurrency } from '../../utils/currencies';
import { Check, ChevronDown } from 'lucide-react';

const money = (v: number) => `${Math.round(v) < 0 ? '−' : ''}${formatCurrency(Math.abs(Math.round(v)), 'TRY')}`;
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

// Kartları nasıl ödeyeyim: hepsi asgari mi, bir iki kart tam mı? Seçim yalnızca planı değiştirir, ödeme yapmaz.
export const CardPayPlan: React.FC<{ month: string }> = ({ month }) => {
  const { planSettings, setPlanSettings } = useBudget();
  const data = usePlanData();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const { cards, options, selected, recommended, custom: written } = useMemo(() => cardOptions(data, month), [data, month]);
  if (cards.length === 0) return null;

  const choose = (ids: string[]) => {
    const fullCards = chooseFullCards(data, month, cards.map((c) => c.refId), ids);
    // Buradan yapılan seçim, planda elle yazılan kart tutarlarının yerine geçer
    const mine = planSettings.myPlan?.[month];
    setPlanSettings({ ...planSettings, fullCards, ...(mine?.cards ? { myPlan: { ...planSettings.myPlan, [month]: { salary: mine.salary } } } : {}) });
  };
  const names = (ids: string[]) => cards.filter((c) => ids.includes(c.refId)).map((c) => c.title).join(', ');
  // Çok kart varsa liste uzamasın: asgari, 1 kart, 2 kart, önerilen ve hepsi
  const shown = options.filter((o, n) => n <= 2 || n === options.length - 1 || o === recommended);
  const isCustom = written || !shown.some((o) => same(o.ids, selected.ids));
  const titleOf = (o: CardOption) => {
    if (o.ids.length === 0) return cards.length === 1 ? 'Asgari öde' : 'Hepsine asgari';
    if (o.ids.length === cards.length) return cards.length === 1 ? 'Tamamını öde' : 'Hepsini tam öde';
    return `${o.ids.length} kart tam, ${cards.length - o.ids.length} kart asgari`;
  };
  const mark = (on: boolean) => (
    <span className={`mt-0.5 w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center ${on ? 'bg-sky-600 border-sky-600 text-white' : 'border-neutral-300 dark:border-neutral-600'}`}>
      {on && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
    </span>
  );
  const row = (o: CardOption, title: string, active: boolean) => (
    <li key={title}>
      <button type="button" aria-pressed={active} onClick={() => choose(o.ids)} className="w-full py-3 flex items-start gap-3 text-left">
        {mark(active)}
        <span className="flex-1 min-w-0">
          <span className="flex justify-between gap-3">
            <span className="font-semibold leading-snug">{title}</span>
            <span className="font-bold tabular-nums whitespace-nowrap">{money(o.pay)}</span>
          </span>
          {o.ids.length > 0 && o.ids.length < cards.length && <span className="block text-xs text-neutral-500">Tam: {names(o.ids)}</span>}
          <span className="block text-xs text-neutral-500 tabular-nums">
            <span className={o.free < 0 ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}>{o.free < 0 ? `${money(-o.free)} eksik kalır` : `sana ${money(o.free)} kalır`}</span>
            {' · '}
            {o.interest >= 1 ? `faiz ayda ≈${money(o.interest)}` : 'faiz işlemez'}
          </span>
          {o.free >= 0 && o.shortage && (
            <span className="block text-xs text-amber-700 dark:text-amber-400 tabular-nums">
              {Number(o.shortage.date.slice(8))}.{o.shortage.date.slice(5, 7)} günü {money(o.shortage.amount)} eksik kalabilir
            </span>
          )}
          {o === recommended && <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-lime-300 text-sky-950 text-xs font-semibold">Önerilen</span>}
        </span>
      </button>
    </li>
  );

  return (
    <section className="rounded-3xl bg-white dark:bg-neutral-900 p-5 order-3" aria-label="Kartları nasıl ödeyeyim?">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full flex items-center gap-3 text-left">
        <span className="flex-1 min-w-0">
          <h2 className="font-bold">Kartları nasıl ödeyeyim?</h2>
          <span className="block text-sm text-neutral-500 tabular-nums">
            {isCustom ? 'Kendi seçimin' : titleOf(selected)} · {money(selected.pay)}
          </span>
        </span>
        <ChevronDown className={`w-5 h-5 text-neutral-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
      <>
      <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
        Seçince plan ona göre değişir.{!data.livingBudget && ' Öneri için yaşam bütçeni yaz.'}
      </p>
      <ul className="mt-1 divide-y divide-neutral-100 dark:divide-neutral-800">
        {shown.map((o) => row(o, titleOf(o), !written && same(o.ids, selected.ids)))}
        {isCustom && row(selected, 'Kendi seçimin', true)}
      </ul>
      {cards.length > 1 && (
        <>
          <button type="button" aria-expanded={custom} onClick={() => setCustom(!custom)} className="min-h-11 flex items-center gap-1 text-sm font-semibold text-sky-700 dark:text-sky-300">
            Kartları kendim seçeyim <ChevronDown className={`w-4 h-4 transition-transform ${custom ? 'rotate-180' : ''}`} />
          </button>
          {custom && (
            <ul className="pb-3 space-y-3">
              {cards.map((c) => {
                const full = selected.ids.includes(c.refId);
                const option = (on: boolean, label: string, value: number) => (
                  <button
                    type="button"
                    aria-pressed={full === on}
                    aria-label={`${c.title}: ${label}`}
                    onClick={() => choose(on ? [...selected.ids.filter((id) => id !== c.refId), c.refId] : selected.ids.filter((id) => id !== c.refId))}
                    className={`min-h-11 px-2 rounded-xl text-sm font-semibold tabular-nums ${full === on ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
                  >
                    {label} · {c.estimated ? '≈' : ''}
                    {money(value)}
                  </button>
                );
                return (
                  <li key={c.refId}>
                    <span className="block text-sm font-semibold">{c.title}</span>
                    <span className="mt-1 grid grid-cols-2 gap-2">
                      {option(false, 'Asgari', c.min ?? 0)}
                      {option(true, 'Tamamı', c.full ?? 0)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      </>
      )}
    </section>
  );
};
