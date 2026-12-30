import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAdvice, buildMonthPlan, defaultPlanMonth, PlanData } from '../src/utils/monthPlan';
import { cutStatement } from '../src/utils/cardStatement';

// Bütün rakamlar uydurmadır
const today = new Date(2030, 4, 3);
const income = { id: 'g', title: 'Maaş', type: 'income', amount: 10000, category: 'Maaş & Ücret', member: 'A', dayOfMonth: 31, paymentMethod: 'Havale/EFT', active: true, countForNextMonth: true };
const rent = { ...income, id: 'k', title: 'Kira', type: 'expense', amount: 3000, dayOfMonth: 20, countForNextMonth: undefined, overrides: { '2030-05': 2000 } };
const loan = (x: object = {}) => ({ id: 'l', title: 'Taksit', creditor: 'X', member: 'A', monthlyAmount: 500, totalInstallments: 6, paidInstallments: 3, remainingInstallments: 3, paymentDayOfMonth: 10, startDate: '2030-02-10', endDate: '', category: 'Borç & Kredi', ...x });
const card = (x: object = {}) => ({ id: 'c', bank: 'B', name: 'Kart', member: 'A', limit: 10000, currentDebt: 5000, statementDebt: 5000, statementTotal: 5000, statementDay: 27, dueDay: 6, statementKey: '2030-04', ...x });
const data = (x: object = {}) => ({ transactions: [], recurring: [income, rent], installments: [loan()], creditCards: [card()], livingBudget: 4000, ...x }) as unknown as PlanData;

test('plan: gelir, indirimli kira, taksit ve asgari ile boşta kalan', () => {
  const p = buildMonthPlan(data(), '2030-05', today);
  assert.equal(p.income, 10000);
  assert.deepEqual(p.items.map((i) => [i.refId, i.amount]), [['c', 1000], ['l', 500], ['k', 2000]]);
  assert.equal(p.free, 10000 - 3500 - 4000);
  assert.equal(buildMonthPlan(data(), '2030-06', today).items.find((i) => i.refId === 'k')?.amount, 3000);
});

test('plan: 4/6 taksit üçüncü ayda biter', () => {
  const note = (m: string) => buildMonthPlan(data(), m, today).items.find((i) => i.refId === 'l')?.note;
  assert.deepEqual(['2030-05', '2030-06', '2030-07', '2030-08'].map(note), ['4/6', '5/6', '6/6', undefined]);
});

test('plan: ödeme yapınca boşta kalan değişmez, kalan ödeme azalır', () => {
  const tx = { id: 't', type: 'expense', amount: 500, currency: 'TRY', category: 'Borç & Kredi', member: 'A', date: '2030-05-03', description: 'Taksit', paymentMethod: 'Havale/EFT', installmentInfo: { current: 4, total: 6, installmentId: 'l' }, createdAt: '' };
  const before = buildMonthPlan(data(), '2030-05', today);
  const after = buildMonthPlan(data({ transactions: [tx], installments: [loan({ paidInstallments: 4, remainingInstallments: 2 })] }), '2030-05', today);
  assert.equal(after.free, before.free);
  assert.equal(after.duePending, before.duePending - 500);
});

test('plan: kart asgarisi ödenince satır tamamlanır; market harcaması yaşam bütçesinden düşer', () => {
  const pay = { id: 'p', type: 'expense', amount: 1000, currency: 'TRY', category: 'Borç & Kredi', member: 'A', date: '2030-05-03', description: 'B Kart kart borcu ödemesi', paymentMethod: 'Havale/EFT', paidCardId: 'c', createdAt: '' };
  const market = { ...pay, id: 'm', amount: 700, description: 'Market', paidCardId: undefined };
  const p = buildMonthPlan(data({ transactions: [pay, market], creditCards: [card({ currentDebt: 4000, statementDebt: 4000 })] }), '2030-05', today);
  assert.equal(p.items.find((i) => i.refId === 'c')?.done, true);
  assert.equal(p.livingSpent, 700);
  assert.equal(p.free, 2500);
});

test('öneri: para yetmezse açık söylenir, birikim önerilmez', () => {
  const d = data({ livingBudget: 9000 });
  const a = buildAdvice(d, buildMonthPlan(d, '2030-05', today), today);
  assert.ok(a.some((x) => x.id === 'gap'));
  assert.ok(!a.some((x) => x.id === 'save' || x.id === 'extra'));
});

test('öneri: para artınca önce küçük vadesiz borç, sonra kart ve birikim; toplam boşta kalanı aşmaz', () => {
  const d = data({ livingBudget: 1000, installments: [loan(), loan({ id: 'u', title: 'Usta', monthlyAmount: 1500, totalInstallments: 1, paidInstallments: 0, remainingInstallments: 1, flexible: true })], creditCards: [card({ currentDebt: 9000, statementDebt: 9000, statementTotal: 9000 })] });
  const p = buildMonthPlan(d, '2030-05', today);
  const a = buildAdvice(d, p, today);
  assert.deepEqual(a.map((x) => x.id), ['minimums', 'flex-u', 'extra', 'save']);
  const total = 1500 + a.reduce((s, x) => s + (x.action && 'amount' in x.action ? x.action.amount : 0), 0);
  assert.ok(total <= p.free, `${total} > ${p.free}`);
});

test('öneri: kartın tamamına rahat yetiyorsa tamamı önerilir', () => {
  const d = data({ livingBudget: 1000, creditCards: [card({ currentDebt: 2000, statementDebt: 2000, statementTotal: 2000 })] });
  assert.ok(buildAdvice(d, buildMonthPlan(d, '2030-05', today), today).some((x) => x.id === 'full-c'));
});

test('ayın son iki gününde sonraki ay planlanır', () => {
  assert.equal(defaultPlanMonth(new Date(2030, 4, 29)), '2030-05');
  assert.equal(defaultPlanMonth(new Date(2030, 4, 30)), '2030-06');
});

test('hesap kesilince o ayın taksiti borca eklenir, kalan limit değişmez', () => {
  const c = cutStatement(card({ currentDebt: 1000, futureInstallments: 500, installmentSchedule: [{ month: '2030-05', amount: 300 }, { month: '2030-06', amount: 200 }] }) as any, '2030-05');
  assert.deepEqual([c.statementDebt, c.currentDebt, c.futureInstallments, c.installmentSchedule], [1300, 1300, 200, [{ month: '2030-06', amount: 200 }]]);
});
