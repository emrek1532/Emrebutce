// İşlem eklenince, düzenlenince ya da silinince kart borcunun nasıl değişeceği (saf hesap)
import type { CreditCardAccount, Transaction } from '../types/budget';
import { convertCurrency } from './currencies';

const pos = (n: number) => Math.max(0, Math.round(n * 100) / 100);
const tl = (t: Transaction) => convertCurrency(t.amount, t.currency, 'TRY');
const spentOn = (t: Transaction | undefined, cardId: string) => {
  if (!t || t.type !== 'expense' || t.cardId !== cardId) return 0;
  // İade borçtan fazlaysa yalnızca gerçekte düşen kısmı sayılır ki silinince borç fazladan artmasın
  return t.refund && t.paidParts ? -t.paidParts.debt : tl(t);
};
const refundedStatement = (t: Transaction | undefined, cardId: string) => (t?.refund && t.cardId === cardId ? t.paidParts?.statement ?? 0 : 0);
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
  const back = refundedStatement(before, card.id) - refundedStatement(after, card.id);
  const delta = Math.round((spentOn(after, card.id) - spentOn(before, card.id)) * 100) / 100;
  if (delta === 0 && back === 0) return card;
  const currentDebt = pos(card.currentDebt + delta);
  return card.statementDebt === undefined ? { ...card, currentDebt } : { ...card, currentDebt, statementDebt: Math.min(pos(card.statementDebt + back), currentDebt) };
}

// Karta iade: dönem içi borcu düşürür, ekstre borcu ancak güncel borcu aşarsa küçülür.
// Gerçekte ne kadar düştüğü kayda yazılır (silinince aynısı döner).
export function refundParts(card: CreditCardAccount, amount: number): { debt: number; statement: number } {
  const debt = Math.min(card.currentDebt, Math.abs(amount));
  const statement = card.statementDebt ?? card.currentDebt;
  return { debt: pos(debt), statement: card.statementDebt === undefined ? 0 : pos(statement - Math.min(statement, pos(card.currentDebt - debt))) };
}
