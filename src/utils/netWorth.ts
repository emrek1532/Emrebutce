// Net durum: elindeki para + birikim − bütün borçlar (kartlar ve kalan taksitler)
import type { AssetHolding, BankBalance, CreditCardAccount, InstallmentDebt, NetSnapshot, SavingsGoal, Transaction } from '../types/budget';
import { currentBalance } from './bankBalance';
import { shiftMonthKey } from './budgetMonth';
import { convertCurrency } from './currencies';
import type { PriceSnapshot } from './priceOrder';

const round = (n: number) => Math.round(n * 100) / 100;

// Taksitte kalan toplam; süresiz borçta (toplamı belli değil) yalnızca bir aylık tutar
export function remainingDebt(i: InstallmentDebt): number {
  if (i.schedule) return i.schedule.filter((s) => !s.paid).reduce((s, x) => s + x.amount, 0);
  return i.totalInstallments ? (i.remainingInstallments ?? 0) * i.monthlyAmount : i.monthlyAmount;
}

export interface NetWorth {
  cash: number;
  hasBalance: boolean; // güncel bakiye hiç yazılmadıysa para 0 sayılır
  savings: number; // altın, döviz, TL ve ayrılan para
  goals: number;
  cards: number;
  debts: number;
  net: number;
  missingPrice: boolean; // fiyatı bilinmeyen varlık var (toplama girmedi)
}

export function netWorth(
  d: {
    balance?: BankBalance;
    transactions: Transaction[];
    assets: AssetHolding[];
    savingsGoals: SavingsGoal[];
    creditCards: CreditCardAccount[];
    installments: InstallmentDebt[];
  },
  prices: PriceSnapshot | null,
  today: string
): NetWorth {
  const cash = d.balance ? currentBalance(d.balance, d.transactions, today).value : 0;
  let missingPrice = false;
  const held = d.assets.reduce((s, a) => {
    const p = a.kind === 'TRY' ? 1 : prices?.items?.[a.kind];
    if (p == null) missingPrice = true;
    return s + (p ?? 0) * a.amount;
  }, 0);
  // Hedefe yazılan para hedefin, altına/dövize dönen para varlığın içindedir
  const aside = d.transactions
    .filter((t) => t.type === 'saving' && !t.turnedToAsset && !d.savingsGoals.some((g) => g.id === t.goalId))
    .reduce((s, t) => s + convertCurrency(t.amount, t.currency, 'TRY'), 0);
  const goals = d.savingsGoals.reduce((s, g) => s + convertCurrency(g.currentAmount, g.currency, 'TRY'), 0);
  // Kartta ekstreye girmemiş taksitler de borçtur
  const cards = d.creditCards.reduce((s, c) => s + c.currentDebt + Math.max(0, c.futureInstallments ?? 0), 0);
  const debts = d.installments.reduce((s, i) => s + remainingDebt(i), 0);
  const savings = held + aside;
  return {
    cash: round(cash),
    hasBalance: !!d.balance,
    savings: round(savings),
    goals: round(goals),
    cards: round(cards),
    debts: round(debts),
    net: round(cash + savings + goals - cards - debts),
    missingPrice
  };
}

// Ayda tek kayıt tutulur ve günde en çok bir kez yenilenir (iki telefon birbirinin kaydını sürekli ezmesin)
export function addNetSnapshot(history: NetSnapshot[], today: string, net: number, hasBalance: boolean): NetSnapshot[] {
  const id = today.slice(0, 7);
  const old = history.find((s) => s.id === id);
  if (old && old.day === today && old.hasBalance === hasBalance) return history;
  return [...history.filter((s) => s.id !== id), { id, day: today, net: Math.round(net), hasBalance }].sort((a, b) => a.id.localeCompare(b.id)).slice(-36);
}

// Geçen ayın son kaydına göre değişim; kayıt yoksa ya da bakiye sonradan yazıldıysa karşılaştırılmaz
export function netChange(history: NetSnapshot[], now: Pick<NetWorth, 'net' | 'hasBalance'>, today: string): number | null {
  const before = history.find((s) => s.id === shiftMonthKey(today.slice(0, 7), -1));
  return before && before.hasBalance === now.hasBalance ? round(now.net - before.net) : null;
}
