import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDueIn, nextPayment, remindIn, skipPassed, yearlyCost } from '../src/utils/yearly';
import { buildMonthPlan, forecast } from '../src/utils/monthPlan';
import { vehicleYear } from '../src/utils/vehicles';

// Bütün rakamlar uydurmadır
const today = new Date(2030, 0, 10);
const kasko = (x: object = {}) => ({ id: 'k', title: 'Kasko', type: 'expense', amount: 24000, category: 'Sigorta & Araç', member: 'A', dayOfMonth: 15, paymentMethod: 'Havale/EFT', active: true, months: [6], ...x }) as any;
const data = (r: any[], transactions: any[] = []) => ({ recurring: r, transactions, installments: [], creditCards: [], livingBudget: 0 }) as any;

test('yıllık kalem yalnızca kendi ayında, ayı seçilmemiş kalem her ay', () => {
  assert.deepEqual(['2030-05', '2030-06', '2031-06'].map((m) => isDueIn(kasko(), m)), [false, true, true]);
  assert.equal(isDueIn(kasko({ months: undefined }), '2030-05'), true);
  const muayene = kasko({ everyYears: 2, firstYear: 2031 });
  assert.deepEqual(['2030-06', '2031-06', '2032-06', '2033-06'].map((m) => isDueIn(muayene, m)), [false, true, false, true]);
});

test('yıllık ödeme 12 aylık planda bir kez görünür', () => {
  const dues = forecast(data([kasko()]), '2030-01', 12, today).map((p) => p.due);
  assert.deepEqual(dues, [0, 0, 0, 0, 0, 24000, 0, 0, 0, 0, 0, 0]);
  assert.equal(buildMonthPlan(data([kasko({ months: [1, 7], dayOfMonth: 31 })]), '2030-07', today).due, 24000);
});

test('sıradaki ödeme ve ayda ayrılacak tutar; ödenen ya da atlanan ay geçilir', () => {
  const n = nextPayment(kasko(), [], today)!;
  assert.deepEqual([n.date, n.monthsLeft, n.perMonth], ['2030-06-15', 5, 4800]);
  assert.equal(nextPayment(kasko(), [{ id: 'rec-k-2030-06' }], today)?.month, '2031-06');
  assert.equal(nextPayment(kasko({ skipMonths: ['2030-06'] }), [], today)?.month, '2031-06');
  assert.equal(nextPayment(kasko({ months: [1] }), [], today)?.perMonth, 24000);
});

test('erken ödenen yıllık kalem ödendiği ayda görünür, asıl ayında yeniden beklenmez', () => {
  const tx = { id: 'rec-k-2030-06', type: 'expense', amount: 23000, currency: 'TRY', category: 'x', member: 'A', date: '2030-05-20', description: 'Kasko', paymentMethod: 'Havale/EFT', createdAt: '' };
  const d = data([kasko({ skipMonths: ['2030-06'] })], [tx]);
  assert.equal(buildMonthPlan(d, '2030-05', new Date(2030, 4, 21)).due, 23000);
  assert.equal(buildMonthPlan(d, '2030-06', new Date(2030, 4, 21)).due, 0);
});

test('yeni girilen kalemin bu ayki günü geçtiyse kendiliğinden ödendi yazılmaz', () => {
  assert.deepEqual(skipPassed(kasko({ months: [1], dayOfMonth: 5 }), null, today), ['2030-01']);
  assert.equal(skipPassed(kasko({ months: [1], dayOfMonth: 15 }), null, today), undefined);
  assert.equal(skipPassed(kasko({ months: undefined, dayOfMonth: 5 }), null, today), undefined);
});

test('yıllık maliyet: iki yılda bir olan yarıya bölünür', () => {
  assert.equal(yearlyCost(kasko({ everyYears: 2 })), 12000);
  assert.equal(yearlyCost(kasko({ months: [1, 7] })), 48000);
  assert.equal(yearlyCost(kasko({ months: undefined, amount: 100 })), 1200);
});

test('hatırlatma listesine yıllık ödeme yalnızca sıradaki günü o aya denk gelince girer', () => {
  assert.equal(remindIn(kasko(), '2030-06', false), true);
  assert.equal(remindIn(kasko(), '2030-06', true), false);
  assert.equal(remindIn(kasko(), '2030-07', false), false);
  assert.equal(remindIn(kasko({ skipMonths: ['2030-06'] }), '2030-06', false), false);
  assert.equal(remindIn(kasko({ months: undefined }), '2030-07', true), true);
});

test('araç toplamı: yalnızca o aracın o yılki giderleri, iade düşülür', () => {
  const t = (x: object) => ({ id: String(Math.random()), type: 'expense', amount: 100, currency: 'TRY', category: 'x', member: 'A', date: '2030-03-01', description: '', paymentMethod: 'Nakit', vehicleId: 'a', vehicleKind: 'Yakıt', createdAt: '', ...x }) as any;
  const y = vehicleYear([t({}), t({ amount: 500, vehicleKind: 'Tamir' }), t({ amount: -200, refund: true, vehicleKind: 'Tamir' }), t({ vehicleId: 'b' }), t({ date: '2029-03-01' }), t({ vehicleId: undefined })], 'a', 2030);
  assert.deepEqual([y.total, y.byKind], [400, [{ kind: 'Tamir', amount: 300 }, { kind: 'Yakıt', amount: 100 }]]);
});
