// İşlem eklenince, düzenlenince ya da silinince kart borcunun nasıl değişeceği (saf hesap)
import type { CreditCardAccount, Transaction } from '../types/budget';
import { convertCurrency } from './currencies';

const pos = (n: number) => Math.max(0, Math.round(n * 100) / 100);
const tl = (t: Transaction) => convertCurrency(t.amount, t.currency, 'TRY');
const spentOn = (t: Transaction | undefined, cardId: string) => (t && t.type === 'expense' && t.cardId === cardId ? tl(t) : 0);
export const paidCardOf = (t: Transaction | undefined) => (t && t.type === 'expense' ? t.paidCardId : undefined);

// Ödeme: borç ve ekstre borcu düşer. Gerçekte ne kadar düştüğü kayda yazılır ki geri alınınca aynı tutar dönsün
// (borçtan fazla ödendiyse ya da ekstre borcu zaten küçükse ödeme tutarından azdır).
export function payCard(card: CreditCardAccount, amount: number): { card: CreditCardAccount; parts: { debt: number; statement: number } } {
  const statement = card.statementDebt ?? card.currentDebt;
  const next = { ...card, currentDebt: pos(card.currentDebt - amount), statementDebt: pos(statement - amount) };
  return { card: next, parts: { debt: pos(card.currentDebt - next.currentDebt), statement: pos(statement - next.statementDebt) } };
}

export function undoCardPayment(card: CreditCardAccount, tx: Transaction): CreditCardAccount {
  const parts = tx.paidParts ?? { debt: tl(tx), statement: tl(tx) };
  const currentDebt = pos(card.currentDebt + parts.debt);
  return { ...card, currentDebt, statementDebt: Math.min(currentDebt, pos((card.statementDebt ?? card.currentDebt) + parts.statement)) };
}

// Kartla yapılan harcama: yalnızca eski ile yeni tutarın farkı uygulanır. Önce tamamını silip sonra eklemek,
// borcu ödenmiş karttaki eski bir harcamanın açıklaması değişince borcu yeniden doğuruyordu.
export function moveSpending(card: CreditCardAccount, before: Transaction | undefined, after: Transaction | undefined): CreditCardAccount {
  const delta = Math.round((spentOn(after, card.id) - spentOn(before, card.id)) * 100) / 100;
  if (delta === 0) return card;
  const currentDebt = pos(card.currentDebt + delta);
  return card.statementDebt === undefined ? { ...card, currentDebt } : { ...card, currentDebt, statementDebt: Math.min(card.statementDebt, currentDebt) };
}
