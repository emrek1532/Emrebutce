// Yılda bir (ya da birkaç ayda bir) gelen düzenli ödemeler: kasko, sigorta, MTV, okul kaydı…
import type { RecurringItem, Transaction } from '../types/budget';
import { monthKeyOf, shiftMonthKey } from './budgetMonth';

type Timing = Pick<RecurringItem, 'months' | 'everyYears' | 'firstYear'>;

export const isYearly = (r: Timing) => !!r.months?.length;

// Kalemin o ay (YYYY-MM) ödemesi var mı; ay seçilmemişse her ay vardır
export function isDueIn(r: Timing, month: string): boolean {
  if (!isYearly(r)) return true;
  const [y, m] = month.split('-').map(Number);
  if (!r.months!.includes(m)) return false;
  const step = r.everyYears ?? 1;
  if (step < 2 || !r.firstYear) return true;
  return y >= r.firstYear && (y - r.firstYear) % step === 0;
}

// Kalemin bir yıla düşen ortalama tutarı
export const yearlyCost = (r: Pick<RecurringItem, 'amount'> & Timing) => (isYearly(r) ? (r.amount * r.months!.length) / (r.everyYears ?? 1) : r.amount * 12);

// Sıradaki günü "next" ayına düşen kalem hatırlatılsın mı (aylık kalemler her zaman)
export const remindIn = (r: RecurringItem, next: string, paid: boolean) => !isYearly(r) || (isDueIn(r, next) && !r.skipMonths?.includes(next) && !paid);

export interface NextPayment {
  month: string;
  date: string;
  monthsLeft: number;
  amount: number;
  // O aya kadar ayda ayrılması gereken tutar
  perMonth: number;
}

// Sıradaki ödenmemiş ödeme (4 yıl içinde yoksa null)
export function nextPayment(r: RecurringItem, transactions: Pick<Transaction, 'id'>[], today = new Date()): NextPayment | null {
  const now = monthKeyOf(today);
  const paid = new Set(transactions.map((t) => t.id));
  for (let i = 0; i < 49; i++) {
    const month = shiftMonthKey(now, i);
    if (!isDueIn(r, month) || r.skipMonths?.includes(month) || paid.has(`rec-${r.id}-${month}`)) continue;
    const [y, m] = month.split('-').map(Number);
    const day = Math.min(r.dayOfMonth, new Date(y, m, 0).getDate());
    const amount = r.overrides?.[month] ?? r.amount;
    return { month, date: `${month}-${String(day).padStart(2, '0')}`, monthsLeft: i, amount, perMonth: Math.ceil(amount / Math.max(1, i)) };
  }
  return null;
}

// Yeni girilen yıllık kalemin bu ayki günü geçtiyse "bugün ödendi" sayılmasın: o ödeme çoktan yapılmıştır
export function skipPassed(item: Omit<RecurringItem, 'id'>, before: RecurringItem | null | undefined, today = new Date()): string[] | undefined {
  const now = monthKeyOf(today);
  const fresh = isYearly(item) && isDueIn(item, now) && !(before && isDueIn(before, now));
  if (!fresh || item.dayOfMonth >= today.getDate()) return item.skipMonths;
  return [...new Set([...(item.skipMonths ?? []), now])];
}
