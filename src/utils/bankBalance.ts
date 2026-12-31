// Güncel bakiye: kullanıcı hesabındaki (ve cebindeki) parayı bir kez yazar, sonraki kayıtlar üstüne işlenir.
import type { BankBalance, Transaction } from '../types/budget';
import { isCashExpense } from './budgetMonth';
import { convertCurrency } from './currencies';

// from–to günleri arasında hesaba giren ve hesaptan çıkan para (kartla alışveriş hesaptan çıkmaz)
const flow = (txs: Transaction[], from: string, to: string) => {
  let inn = 0;
  let out = 0;
  for (const t of txs) {
    if (t.date < from || t.date > to) continue;
    const v = convertCurrency(t.amount, t.currency, 'TRY');
    if (t.type === 'income') inn += v;
    else if (t.type === 'saving' || isCashExpense(t)) out += v;
  }
  return { inn, out };
};
const round = (n: number) => Math.round(n * 100) / 100;

// O gün önceden girilmiş kayıtlar yazılan tutarın içindedir; toplamları saklanır ki ikinci kez sayılmasın
export const setBalance = (amount: number, txs: Transaction[], today: string): BankBalance => {
  const { inn, out } = flow(txs, today, today);
  return { amount, date: today, inn: round(inn), out: round(out) };
};

// Yazılan günden önceki tarihli kayıtlar sayılmaz: banka bakiyesi onları zaten içeriyordu
export const currentBalance = (b: BankBalance, txs: Transaction[], today: string) => {
  const { inn, out } = flow(txs, b.date, today);
  return { value: round(b.amount + inn - b.inn - (out - b.out)), change: round(inn - b.inn - (out - b.out)) };
};

// Cepteki nakit: güncel bakiyenin parçasıdır, yalnızca "Nakit" ödenen harcamalar düşer
const cashOnly = (txs: Transaction[]) => txs.filter((t) => t.type === 'expense' && t.paymentMethod === 'Nakit');
export const setCash = (amount: number, txs: Transaction[], today: string) => setBalance(amount, cashOnly(txs), today);
export const currentCash = (cash: BankBalance | undefined, txs: Transaction[], today: string) => (cash ? currentBalance(cash, cashOnly(txs), today).value : 0);
