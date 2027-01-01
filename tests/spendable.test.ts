import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spendable } from '../src/utils/spendable';
import { buildMonthPlan } from '../src/utils/monthPlan';

// Bütün rakamlar uydurmadır
const today = '2030-05-10';
const now = new Date(2030, 4, 10);
const tx = (x: object) => ({ id: 't1', type: 'expense', amount: 100, currency: 'TRY', category: 'Giyim', member: 'A', date: '2030-05-08', description: 'x', paymentMethod: 'Nakit', createdAt: '', ...x }) as any;
const rent = { id: 'kira', title: 'Kira', type: 'expense', amount: 4000, category: 'Konut', member: 'A', dayOfMonth: 20, paymentMethod: 'Havale/EFT', active: true } as any;
const pay = { id: 'maas', title: 'Maaş', type: 'income', amount: 9000, category: 'Maaş', member: 'A', dayOfMonth: 15, paymentMethod: 'Havale/EFT', active: true } as any;
const card = { id: 'c', bank: 'B', name: 'K', member: 'A', limit: 50000, currentDebt: 1000, statementDebt: 1000, statementDay: 5, dueDay: 18, statementKey: '2030-05' } as any;
const balance = { amount: 10000, date: '2030-05-01', inn: 0, out: 0 };
const run = (transactions: any[], extra: object = {}, b: any = balance) => {
  const data = { transactions, recurring: [rent, pay], installments: [], creditCards: [card], livingBudget: 0, ...extra };
  return spendable({ balance: b ?? undefined, transactions, creditCards: [card] }, [buildMonthPlan(data, '2030-05', now)], today);
};

test('harcayabilirsin = elindeki + gelecek gelir − ödenecekler; parçalar toplamı tutar', () => {
  const s = run([tx({ amount: 500 })]);
  assert.deepEqual([s.cash, s.income, s.due, s.card, s.value], [9500, 9000, 4200, 0, 14300]); // asgari 200
  assert.equal(s.until, '2030-05');
  assert.equal(Math.round(s.perDay), 650); // 22 gün
});

test('nakit de kartla da harcanınca aynı kadar düşer', () => {
  const before = run([]).value;
  assert.equal(before - run([tx({ amount: 300 })]).value, 300);
  assert.equal(before - run([tx({ amount: 300, paymentMethod: 'Kredi Kartı', cardId: 'c' })]).value, 300);
  assert.equal(before - run([tx({ amount: -300, refund: true })]).value, -300);
});

test('planlı ödeme yapılınca rakam değişmez', () => {
  assert.equal(run([tx({ id: 'rec-kira-2030-05', amount: 4000, description: 'Kira' })]).value, run([]).value);
});

test('elle girilen taksitli alışverişte bir taksit, ekstreden gelende yazan tutar sayılır', () => {
  const buy = { amount: 600, paymentMethod: 'Kredi Kartı', cardId: 'c', installmentInfo: { current: 1, total: 6 } };
  assert.equal(run([tx(buy)]).card, 100);
  assert.equal(run([tx({ ...buy, id: 'stmt-1' })]).card, 600);
});

test('ekstrenin tamamı ödenecekse kesimden önceki alışveriş iki kez düşülmez', () => {
  const list = [tx({ amount: 300, paymentMethod: 'Kredi Kartı', cardId: 'c', date: '2030-05-03' }), tx({ id: 't2', amount: 50, paymentMethod: 'Kredi Kartı', cardId: 'c', date: '2030-05-09' })];
  const s = run(list, { fullCards: { '2030-05': ['c'] } });
  assert.deepEqual([s.due, s.card], [5000, 50]);
  assert.equal(run(list).card, 350);
});

test('bakiye yazılmadıysa bu ayın geliri ve hareketleri kullanılır', () => {
  const s = run([tx({ amount: 500 }), tx({ id: 't2', type: 'saving', amount: 1000 })], {}, null);
  assert.equal(s.hasBalance, false);
  assert.equal(s.value, 9000 - 4200 - 1500);
});
