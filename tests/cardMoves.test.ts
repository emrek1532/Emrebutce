import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveSpending, payCard, undoCardPayment } from '../src/utils/cardMoves';
import { entryMonth, payMonthFor } from '../src/utils/monthPlan';
import { lastEntryMonth } from '../src/utils/budgetMonth';

// Bütün rakamlar uydurmadır
const card = (x: object = {}) => ({ id: 'c', bank: 'B', name: 'Kart', member: 'A', limit: 10000, currentDebt: 1200, statementDebt: 500, statementDay: 1, dueDay: 10, ...x }) as any;
const tx = (x: object = {}) => ({ id: 't', type: 'expense', amount: 100, currency: 'TRY', category: 'Market', member: 'A', date: '2030-05-03', description: 'x', paymentMethod: 'Kredi Kartı', cardId: 'c', createdAt: '', ...x }) as any;

test('borcu ödenmiş karttaki eski harcamanın açıklaması değişince borç doğmaz', () => {
  assert.equal(moveSpending(card({ currentDebt: 0, statementDebt: 0 }), tx(), tx({ description: 'y' })).currentDebt, 0);
});

test('harcama tutarı değişince yalnızca fark uygulanır, silinince borç düşer', () => {
  assert.equal(moveSpending(card(), tx(), tx({ amount: 150 })).currentDebt, 1250);
  assert.equal(moveSpending(card(), tx(), undefined).currentDebt, 1100);
  assert.equal(moveSpending(card({ currentDebt: 500 }), tx(), undefined).statementDebt, 400);
});

test('kart ödemesi geri alınınca kart ödemeden önceki haline döner', () => {
  for (const amount of [300, 800, 5000]) {
    const { card: paid, parts } = payCard(card(), amount);
    const back = undoCardPayment(paid, tx({ cardId: undefined, amount, paidCardId: 'c', paidParts: parts }));
    assert.deepEqual([back.currentDebt, back.statementDebt], [1200, 500], String(amount));
  }
});

test('ayın son iki gününde girilen kayıt planlanan aya yazılır, önceki günler kendi ayında kalır', () => {
  const today = new Date(2030, 4, 30);
  assert.equal(entryMonth('2030-05-30', today), '2030-06');
  assert.equal(entryMonth('2030-05-15', today), undefined);
  assert.equal(entryMonth('2030-04-30', today), undefined);
});

test('ay sonunda ödeme: bu ayın ödenmemişi varsa ona, yoksa sonraki aya yazılır', () => {
  const today = new Date(2030, 4, 30);
  const loan = { id: 'l', title: 'T', creditor: 'X', member: 'A', monthlyAmount: 500, paymentDayOfMonth: 10, startDate: '2030-02-10', endDate: '', category: 'Borç & Kredi' } as any;
  const data = { recurring: [], creditCards: [], installments: [loan], transactions: [] as any[] };
  assert.equal(payMonthFor(data, 'inst-l', today), '2030-05');
  data.transactions = [tx({ cardId: undefined, date: '2030-05-10', installmentInfo: { current: 1, total: 0, installmentId: 'l' } })];
  assert.equal(payMonthFor(data, 'inst-l', today), '2030-06');
});

test('ileri aya yazılan kayıt varsa o aya gidilebilir', () => {
  const today = new Date(2030, 4, 30);
  assert.equal(lastEntryMonth([{ date: '2030-05-30', budgetMonth: '2030-06' }], today), '2030-06');
  assert.equal(lastEntryMonth([], today), '2030-05');
});
