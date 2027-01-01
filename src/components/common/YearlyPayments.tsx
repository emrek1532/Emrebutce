import React, { useMemo, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import type { RecurringItem } from '../../types/budget';
import { budgetMonthOf } from '../../utils/budgetMonth';
import { convertCurrency, formatCurrency } from '../../utils/currencies';
import { celebrate } from '../../utils/celebrate';
import { isYearly, nextPayment } from '../../utils/yearly';
import { RecurringModal } from '../modals/DebtModals';
import { AmountSheet, SheetState } from './AmountSheet';
import { IconTile } from './IconTile';
import { monthLabel } from './MonthSwitcher';
import { Check, Plus } from 'lucide-react';

const money = (v: number) => formatCurrency(Math.round(v), 'TRY');

// Yılda bir gelen ödemeler: sıradaki gün, o güne kadar ayda ne kadar ayırmalı. Araç sayfasında yalnızca o aracınkiler.
export const YearlyPayments: React.FC<{ vehicleId?: string; preset?: Partial<RecurringItem> }> = ({ vehicleId, preset }) => {
  const { vehicles, recurring, transactions, payRecurringNow } = useBudget();
  const [modal, setModal] = useState<{ open: boolean; item: RecurringItem | null }>({ open: false, item: null });
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const rows = useMemo(
    () =>
      recurring
        .filter((r) => r.type === 'expense' && isYearly(r) && (!vehicleId || r.vehicleId === vehicleId))
        .map((r) => ({
          r,
          next: nextPayment(r, transactions),
          last: transactions.filter((t) => t.id.startsWith(`rec-${r.id}-`)).sort((a, b) => b.date.localeCompare(a.date))[0]
        }))
        .sort((a, b) => Number(b.r.active) - Number(a.r.active) || (a.next?.date ?? '9').localeCompare(b.next?.date ?? '9')),
    [recurring, transactions, vehicleId]
  );
  const perMonth = rows.reduce((s, x) => s + (x.r.active && x.next ? x.next.perMonth : 0), 0);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Yıllık ödemeler</h3>
        <button type="button" onClick={() => setModal({ open: true, item: null })} className="flex items-center gap-1.5 h-10 px-4 text-sm font-semibold rounded-full bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-100">
          <Plus className="w-3.5 h-3.5" /> Ekle
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="p-4 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-sm text-neutral-500 text-center">
          {vehicleId ? 'Trafik sigortası, kasko, MTV, muayene…' : 'Kasko, sigorta, MTV, okul kaydı…'} Bir kez ekle; ayı gelince plana girsin, bir ay kala haber verelim.
        </p>
      ) : (
        <>
          {perMonth > 0 && (
            <p className="rounded-2xl bg-lime-100 dark:bg-lime-950/50 px-4 py-3 text-sm text-neutral-800 dark:text-neutral-200">
              Hepsi hazır olsun diye ayda <b className="tabular-nums">{money(perMonth)}</b> ayır.
            </p>
          )}
          <ul className="rounded-3xl bg-white dark:bg-neutral-900 px-5 divide-y divide-neutral-100 dark:divide-neutral-800">
            {rows.map(({ r, next, last }) => (
              <li key={r.id} className={`py-3.5 flex items-center gap-3 ${r.active ? '' : 'opacity-50'}`}>
                <button type="button" onClick={() => setModal({ open: true, item: r })} aria-label={`${r.title}: düzenle`} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                  <IconTile text={vehicles.some((v) => v.id === r.vehicleId && v.kind === 'car') ? 'araç' : r.title} />
                  <span className="flex-1 min-w-0">
                    <span className="flex justify-between gap-3">
                      <span className="font-semibold leading-snug">{r.title}</span>
                      <span className="font-bold tabular-nums whitespace-nowrap">{money(next?.amount ?? r.amount)}</span>
                    </span>
                    <span className="block text-xs text-neutral-500">
                      {!r.active ? 'pasif' : next ? `${Number(next.date.slice(8))} ${monthLabel(next.month)} · ${next.monthsLeft === 0 ? 'bu ay' : `${next.monthsLeft} ay kaldı`}` : 'sırada ödeme yok'}
                    </span>
                    {r.active && next && next.monthsLeft > 1 && <span className="block text-xs text-sky-700 dark:text-sky-300">ayda {money(next.perMonth)} ayırırsan hazır olur</span>}
                    {last && <span className="block text-xs text-neutral-500">son ödeme {monthLabel(budgetMonthOf(last))} · {money(convertCurrency(last.amount, last.currency, 'TRY'))}</span>}
                  </span>
                </button>
                {r.active && next && next.monthsLeft <= 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSheet({
                        title: `${r.title} ödendi`,
                        hint: `${monthLabel(next.month)} ödemesi bugünün tarihiyle yazılır, ${Number(next.date.slice(8))} ${monthLabel(next.month)} günü yeniden işlenmez.`,
                        value: next.amount,
                        submit: 'Ödendi olarak kaydet',
                        onSubmit: (v) => {
                          payRecurringNow(r.id, next.month, v);
                          celebrate();
                        }
                      })
                    }
                    className="shrink-0 flex items-center gap-1 min-h-11 px-3 rounded-full bg-neutral-100 dark:bg-neutral-800 text-sm font-semibold"
                  >
                    <Check className="w-4 h-4" /> Ödedim
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <RecurringModal isOpen={modal.open} editItem={modal.item} preset={{ months: [], ...preset }} onClose={() => setModal({ open: false, item: null })} />
      {sheet && <AmountSheet state={sheet} onClose={() => setSheet(null)} />}
    </section>
  );
};
