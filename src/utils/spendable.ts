// Ana sayfadaki tek rakam: "ay sonuna kadar harcayabilirsin"
// elindeki para + beklenen gelir − ödenecekler − bu ay kartla harcadığın (parası ekstreye ayrılır)
import type { BankBalance, CreditCardAccount, Transaction } from '../types/budget';
import { currentBalance } from './bankBalance';
import { budgetMonthOf, isCardPayment, isCashExpense } from './budgetMonth';
import { lastStatementKey } from './cardStatement';
import { convertCurrency } from './currencies';
import { dayInMonth, MonthPlan } from './monthPlan';

const round = (n: number) => Math.round(n * 100) / 100;

export interface Spendable {
  hasBalance: boolean;
  cash: number; // elindeki para (bakiye yazılmadıysa bu ayın geliri)
  income: number;
  due: number;
  card: number;
  other: number; // yalnızca bakiye yoksa: bu ay elden çıkmış para
  value: number;
  perDay: number;
  until: string; // hangi ayın sonuna kadar (YYYY-MM)
}

// Kartla yapılan alışverişin bu aya düşen parası. Elle girilen taksitli alışverişte kayıt toplam fiyattır, bir taksiti sayılır.
function cardSpending(transactions: Transaction[], plans: MonthPlan[], cards: CreditCardAccount[], today: string): number {
  let total = 0;
  for (const t of transactions) {
    if (t.type !== 'expense' || isCashExpense(t) || isCardPayment(t)) continue;
    const plan = plans.find((p) => p.month === budgetMonthOf(t));
    if (!plan) continue;
    // Ekstrenin tamamı (ya da elle yazılan tutar) ödenecekse kesimden önceki alışveriş zaten "ödenecek"in içindedir
    const card = cards.find((c) => c.id === t.cardId);
    const item = card && plan.items.find((i) => i.key === `card-${card.id}`);
    if (card && item && !item.estimated && (item.payFull || item.custom)) {
      const key = card.statementKey ?? lastStatementKey(card, new Date(`${today}T12:00:00`));
      if (t.date <= dayInMonth(key, card.statementDay)) continue;
    }
    const parts = !t.id.startsWith('stmt-') && (t.installmentInfo?.total ?? 1) > 1 ? t.installmentInfo!.total : 1;
    total += convertCurrency(t.amount, t.currency, 'TRY') / parts;
  }
  return Math.max(0, round(total));
}

// plans: bekleyen kalemleri sayılacak aylar (bu ay, ay sonunda ayrıca sonraki ay); en az bir ay
export function spendable(d: { balance?: BankBalance; transactions: Transaction[]; creditCards: CreditCardAccount[] }, plans: MonthPlan[], today: string): Spendable {
  const sum = (f: (p: MonthPlan) => number) => round(plans.reduce((s, p) => s + f(p), 0));
  const last = plans[plans.length - 1];
  const until = last.month;
  const due = sum((p) => p.duePending);
  const card = cardSpending(d.transactions, plans, d.creditCards, today);
  let r: Pick<Spendable, 'cash' | 'income' | 'other'>;
  if (d.balance) r = { cash: currentBalance(d.balance, d.transactions, today).value, income: sum((p) => p.incomePending), other: 0 };
  else {
    // Bakiye bilinmiyorsa yalnızca bu ayın geliri ve hareketleri
    const out = d.transactions.filter((t) => (t.type === 'saving' || isCashExpense(t)) && plans.some((p) => p.month === budgetMonthOf(t)));
    r = { cash: sum((p) => p.income), income: 0, other: round(out.reduce((s, t) => s + convertCurrency(t.amount, t.currency, 'TRY'), 0)) };
  }
  const value = round(r.cash + r.income - due - card - r.other);
  const days = Math.round((Date.parse(dayInMonth(until, 31)) - Date.parse(today)) / 86400000) + 1;
  return { hasBalance: !!d.balance, ...r, due, card, value, perDay: Math.max(0, value) / Math.max(1, days), until };
}
