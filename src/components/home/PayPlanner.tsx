import React, { useMemo, useState } from 'react';
import { autoPick, CardChoice, MonthPlan, PlanData, PlannerRow, plannerRows, rowAmount, salaryPlan, savePlan } from '../../utils/monthPlan';
import { formatCurrency } from '../../utils/currencies';
import { monthLabel } from '../common/MonthSwitcher';
import { Check, X } from 'lucide-react';

const money = (v: number) => `${Math.round(v) < 0 ? '−' : ''}${formatCurrency(Math.abs(Math.round(v)), 'TRY')}`;
const toNumber = (v: string) => Number(v.replace(/\./g, '').replace(',', '.')) || 0;

// Kendi ödeme planın: maaşı seç, ondan ödenecekleri işaretle, kalanı gör. Kaydedene kadar hiçbir şey değişmez.
export const PayPlanner: React.FC<{
  data: PlanData;
  plan: MonthPlan;
  onClose: () => void;
  onSave: (v: ReturnType<typeof savePlan>) => void;
}> = ({ data, plan, onClose, onSave }) => {
  const month = plan.month;
  const rows = useMemo(() => plannerRows(data, month), [data, month]);
  const salaries = useMemo(() => salaryPlan(plan).salaries.map(({ id, title, amount }) => ({ id, title, amount })), [plan]);
  const [picks, setPicks] = useState<Record<string, string>>(() =>
    // Artık olmayan maaşa ya da ödemeye bağlı seçimler atılır
    Object.fromEntries(Object.entries(data.myPlan?.[month]?.salary ?? {}).filter(([k, s]) => rows.some((r) => r.item.key === k) && salaries.some((x) => x.id === s)))
  );
  const [choices, setChoices] = useState<Record<string, CardChoice>>({});
  const [written, setWritten] = useState<Record<string, string>>({});
  const [active, setActive] = useState(salaries[0]?.id ?? '');

  const choiceOf = (r: PlannerRow) => (r.card ? choices[r.item.refId] ?? r.card.choice : undefined);
  const amountOf = (r: PlannerRow) => rowAmount(r, choiceOf(r));
  const total = (list: PlannerRow[]) => list.reduce((s, r) => s + amountOf(r), 0);
  const leftOf = (id: string) => (salaries.find((s) => s.id === id)?.amount ?? 0) - total(rows.filter((r) => picks[r.item.key] === id));
  const current = salaries.find((s) => s.id === active);
  const mine = rows.filter((r) => picks[r.item.key] === active);
  // Seçilmeyenler: zorunlu ödemeler (günü belli olmayanlar isteğe bağlıdır)
  const unpicked = rows.filter((r) => !picks[r.item.key] && !(r.item.flexible && !r.item.done) && amountOf(r) > 0);
  const other = plan.living + plan.otherPaid + plan.saved;
  const afterAll = plan.income - total(rows.filter((r) => picks[r.item.key])) - other;

  const toggle = (key: string) => {
    const next = { ...picks };
    if (next[key] === active) delete next[key];
    else next[key] = active;
    setPicks(next);
  };
  const dateText = (r: PlannerRow) => (r.item.flexible ? 'günü belli değil' : `${Number(r.item.date.slice(8))}.${r.item.date.slice(5, 7)}`);
  const chip = (on: boolean) => `min-h-10 px-3 rounded-xl text-xs font-semibold tabular-nums ${on ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`;

  return (
    <div className="overlay z-50 bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ödeme planım"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg h-[94%] sm:h-auto sm:max-h-[90%] flex flex-col bg-white dark:bg-neutral-900 rounded-t-3xl sm:rounded-3xl text-neutral-900 dark:text-neutral-100 overflow-hidden"
      >
        <div className="px-5 pt-5 pb-3 space-y-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-start justify-between gap-3">
            <span>
              <h3 className="text-lg font-bold">Ödeme planım</h3>
              <span className="block text-sm text-neutral-500">{monthLabel(month)} · maaşı seç, ondan ödeyeceklerini işaretle</span>
            </span>
            <button type="button" onClick={onClose} aria-label="Kapat" className="p-2 -m-1 rounded-full text-neutral-500">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="Maaşlar">
            {salaries.map((s) => {
              const left = leftOf(s.id);
              const on = s.id === active;
              return (
                <button key={s.id} type="button" aria-pressed={on} onClick={() => setActive(s.id)} className={`flex-1 min-w-36 px-3.5 py-2.5 rounded-2xl text-left ${on ? 'bg-sky-900 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
                  <span className="block text-sm font-bold truncate">{s.title}</span>
                  <span className={`block text-xs tabular-nums ${on ? 'text-sky-100' : 'text-neutral-500'}`}>{money(s.amount)}</span>
                  <span className={`block text-sm font-bold tabular-nums ${left < -0.5 ? (on ? 'text-rose-300' : 'text-rose-600 dark:text-rose-400') : on ? 'text-lime-300' : 'text-emerald-700 dark:text-emerald-400'}`}>
                    {left < -0.5 ? `${money(-left)} eksik` : `${money(left)} kalır`}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPicks(autoPick(rows.map((r) => ({ key: r.item.key, amount: amountOf(r), skip: (r.item.flexible && !r.item.done) || amountOf(r) <= 0 })), salaries))} className={chip(false)}>
              Otomatik doldur
            </button>
            <button type="button" onClick={() => setPicks({})} disabled={Object.keys(picks).length === 0} className={`${chip(false)} disabled:opacity-40`}>
              Seçimi temizle
            </button>
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto px-5 divide-y divide-neutral-100 dark:divide-neutral-800">
          {rows.map((r) => {
            const key = r.item.key;
            const on = picks[key] === active;
            const elsewhere = !on && picks[key] ? salaries.find((s) => s.id === picks[key]) : undefined;
            const choice = choiceOf(r);
            const set = (c: CardChoice) => setChoices({ ...choices, [r.item.refId]: c });
            const typed = r.card && typeof choice === 'number';
            return (
              <li key={key} className="py-2">
                <button type="button" aria-pressed={on} onClick={() => toggle(key)} className="w-full min-h-12 flex items-center gap-3 text-left">
                  <span className={`w-6 h-6 shrink-0 rounded-lg border-2 flex items-center justify-center ${on ? 'bg-sky-600 border-sky-600 text-white' : 'border-neutral-300 dark:border-neutral-600'}`}>
                    {on && <Check className="w-4 h-4" strokeWidth={3} />}
                  </span>
                  <span className={`flex-1 min-w-0 ${elsewhere ? 'opacity-60' : ''}`}>
                    <span className="block font-semibold leading-snug">{r.item.title}</span>
                    <span className="block text-xs text-neutral-500">
                      {[dateText(r), r.item.note, r.item.group, r.item.done && 'ödendi', r.item.estimated && 'tahmini', elsewhere && `${elsewhere.title} ile ödenecek`].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className={`font-bold tabular-nums ${elsewhere ? 'opacity-60' : ''}`}>{money(amountOf(r))}</span>
                </button>
                {on && r.card && (
                  <div className="pl-9 pb-2 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {r.card.min > r.item.paid && (
                        <button type="button" aria-pressed={choice === 'min'} onClick={() => set('min')} className={chip(choice === 'min')}>
                          Asgari {money(r.card.min)}
                        </button>
                      )}
                      <button type="button" aria-pressed={choice === 'full'} onClick={() => set('full')} className={chip(choice === 'full')}>
                        Tamamı {money(r.card.full)}
                      </button>
                      <input
                        inputMode="decimal"
                        aria-label={`${r.item.title}: başka tutar`}
                        placeholder="Başka tutar"
                        value={typed ? written[r.item.refId] ?? String(Math.round(choice as number)) : ''}
                        onChange={(e) => {
                          setWritten({ ...written, [r.item.refId]: e.target.value });
                          set(toNumber(e.target.value) > 0 ? toNumber(e.target.value) : r.card!.min > r.item.paid ? 'min' : 'full');
                        }}
                        className={`w-28 min-h-10 px-3 rounded-xl border bg-white dark:bg-neutral-800 text-sm tabular-nums ${typed ? 'border-sky-600' : 'border-neutral-300 dark:border-neutral-700'}`}
                      />
                    </div>
                    {typed && (choice as number) < r.card.min && <p className="text-xs text-amber-700 dark:text-amber-400">Asgariden az olamaz; {money(r.card.min)} sayıldı.</p>}
                    {typed && (choice as number) > r.card.full && <p className="text-xs text-amber-700 dark:text-amber-400">Ekstre borcundan fazla; {money(r.card.full)} sayıldı.</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-neutral-100 dark:border-neutral-800 space-y-3">
          <dl className="text-sm space-y-1 tabular-nums" aria-live="polite">
            <div className="flex justify-between gap-3 font-bold">
              <dt className="truncate">{current?.title}: {mine.length} ödeme, {money(total(mine))}</dt>
              <dd className={`whitespace-nowrap ${leftOf(active) < -0.5 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {leftOf(active) < -0.5 ? `${money(-leftOf(active))} eksik` : `${money(leftOf(active))} kalır`}
              </dd>
            </div>
            <div className="flex justify-between gap-3 text-neutral-500">
              <dt>Bütün maaşlardan kalan{other > 0 ? ' (yaşam ve birikim düşülmüş)' : ''}</dt>
              <dd>{money(afterAll)}</dd>
            </div>
            {unpicked.length > 0 && (
              <div className="flex justify-between gap-3 text-amber-700 dark:text-amber-400">
                <dt>Seçmediğin {unpicked.length} ödeme</dt>
                <dd>{money(total(unpicked))}</dd>
              </div>
            )}
          </dl>
          <button
            type="button"
            onClick={() => {
              onSave(savePlan(data, month, rows, picks, choices));
              onClose();
            }}
            className="w-full h-12 rounded-2xl bg-lime-300 text-sky-950 font-bold"
          >
            {Object.keys(picks).length ? 'Planı kaydet' : 'Otomatik sıralamayı kullan'}
          </button>
        </div>
      </div>
    </div>
  );
};
