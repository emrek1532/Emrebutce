import React, { useMemo, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { ask } from '../../utils/ask';
import { celebrate } from '../../utils/celebrate';
import { budgetMonthOf, monthKeyOf } from '../../utils/budgetMonth';
import { formatCurrency } from '../../utils/currencies';
import { buildMonthPlan, defaultPlanMonth, MonthPlan, PlanData, PlanItem } from '../../utils/monthPlan';
import { localToday } from '../../utils/quickEntry';
import { AmountSheet, SheetState } from '../common/AmountSheet';

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const money = (v: number) => formatCurrency(Math.round(v), 'TRY');

export function usePlanData(): PlanData {
  const { transactions, recurring, installments, creditCards, planSettings } = useBudget();
  return useMemo(
    () => ({ transactions, recurring, installments, creditCards, livingBudget: planSettings.livingBudget, fullCards: planSettings.fullCards, myPlan: planSettings.myPlan }),
    [transactions, recurring, installments, creditCards, planSettings.livingBudget, planSettings.fullCards, planSettings.myPlan]
  );
}

// Ödemesi beklenen aylar: ay sonunda sonraki aya geçilir, bu ayın ödenmemişi varsa o da başta durur
export function openPlans(data: PlanData): MonthPlan[] {
  const now = monthKeyOf(new Date());
  const first = defaultPlanMonth();
  const current = first === now ? null : buildMonthPlan(data, now);
  return [...(current && current.duePending > 0 ? [current] : []), buildMonthPlan(data, first)];
}

// Aynı yere aynı gün ödenen taksitler tek satırda toplanır
export function groupItems(items: PlanItem[]): { key: string; items: PlanItem[] }[] {
  const map = new Map<string, PlanItem[]>();
  for (const i of items) {
    if (i.done) continue;
    const k = i.kind === 'inst' && i.group ? `${i.group}|${i.date}` : i.key;
    map.set(k, [...(map.get(k) ?? []), i]);
  }
  return [...map.entries()].map(([key, list]) => ({ key, items: list }));
}

// Yaklaşan ve geçen günler yazıyla: "bugün", "yarın", "2 gün geçti"
export const PayWhen: React.FC<{ date: string; flexible?: boolean }> = ({ date: d, flexible }) => {
  if (flexible) return <span>günü belli değil</span>;
  const left = Math.round((new Date(`${d}T00:00:00`).getTime() - new Date(`${localToday()}T00:00:00`).getTime()) / 86400000);
  const date = `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
  const text = left < 0 ? `${-left} gün geçti` : left === 0 ? 'bugün' : left === 1 ? 'yarın' : left <= 7 ? `${date}, ${left} gün` : date;
  return <b className={`font-semibold ${left <= 1 ? 'text-rose-600 dark:text-rose-400' : 'text-neutral-700 dark:text-neutral-300'}`}>{text}</b>;
};

// Ödendi işaretleme ve geri alma: ana sayfa ve aylık plan aynı davranır
export function usePayments() {
  const b = useBudget();
  const [sheet, setSheet] = useState<SheetState | null>(null);

  const payCard = (id: string, plan: MonthPlan, suggested?: number) => {
    const c = b.creditCards.find((x) => x.id === id);
    const item = plan.items.find((i) => i.key === `card-${id}`);
    if (!c) return;
    const min = item?.min ?? 0;
    const full = item?.full ?? c.currentDebt;
    setSheet({
      title: `${item?.title ?? `${c.bank} ${c.name}`} ödemesi`,
      hint: item?.estimated
        ? 'Bu ayın ekstresi henüz kesilmedi, tutarlar tahmindir. Bankadaki gerçek tutarı yaz.'
        : 'Bankadan ödediğin tutarı yaz; kartın borcu düşer.',
      value: suggested ?? (item && !item.done ? Math.max(0, item.amount - item.paid) : 0),
      options: [...(min > 0 ? [{ label: 'Asgari', value: Math.round(min * 100) / 100 }] : []), ...(full > min ? [{ label: 'Tamamı', value: full }] : [])],
      submit: 'Ödedim',
      onSubmit: (v) => {
        b.payCardDebt(id, v, true, plan.month);
        celebrate();
      }
    });
  };
  const markPaid = (ids: string[], month: string) => {
    ids.forEach((id) => b.markInstallmentPaid(id, undefined, month));
    celebrate();
  };
  const toggle = async (i: PlanItem, plan: MonthPlan) => {
    if (i.kind === 'card') return payCard(i.refId, plan);
    if (i.kind === 'rec') return;
    if (!i.done) return markPaid([i.refId], plan.month);
    const tx = b.transactions.find((t) => t.installmentInfo?.installmentId === i.refId && budgetMonthOf(t) === plan.month);
    if (tx && (await ask(`${i.title} ödemesi geri alınsın mı?`, 'Geri al', true))) b.deleteTransaction(tx.id);
  };
  const payRow = async (items: PlanItem[], plan: MonthPlan) => {
    if (items.length === 1) return toggle(items[0], plan);
    const sum = items.reduce((s, i) => s + i.amount, 0);
    if (await ask(`${items[0].group}: ${items.length} taksit (${money(sum)}) ödendi olarak işaretlensin mi?`, 'Ödendi'))
      markPaid(items.map((i) => i.refId), plan.month);
  };
  return { payCard, markPaid, toggle, payRow, setSheet, sheet: sheet && <AmountSheet state={sheet} onClose={() => setSheet(null)} /> };
}
