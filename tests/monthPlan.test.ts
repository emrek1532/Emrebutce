import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAdvice, buildMonthPlan, cardOptions, chooseFullCards, defaultPlanMonth, payPeriods, PlanData, plannerRows, rowAmount, salaryPlan, savePlan, autoPick } from '../src/utils/monthPlan';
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

// Asgari: c 1000/5000, k 400/2000
const twoCards = [card(), card({ id: 'k', name: 'Küçük', currentDebt: 2000, statementDebt: 2000, statementTotal: 2000 })];

test('kart seçeneği: tamamı seçilen kart plana ekstrenin tamamıyla girer, sonraki ay borcu kalmaz', () => {
  const d = data({ creditCards: twoCards, fullCards: { '2030-05': ['k'] } });
  const p = buildMonthPlan(d, '2030-05', today);
  assert.deepEqual(p.items.filter((i) => i.kind === 'card').map((i) => [i.refId, i.amount, i.payFull]).sort(), [['c', 1000, false], ['k', 2000, true]]);
  const next = buildMonthPlan(d, '2030-06', today).items;
  assert.equal(next.find((i) => i.key === 'card-k'), undefined);
  assert.ok(next.find((i) => i.refId === 'c'));
});

test('kart seçeneği: gelecek ay için seçim ondan sonraki ayı da değiştirir', () => {
  const d = data({ fullCards: { '2030-06': ['c'] } });
  const june = buildMonthPlan(d, '2030-06', today).items.find((i) => i.refId === 'c');
  assert.equal(june?.amount, june?.full);
  assert.equal(buildMonthPlan(d, '2030-07', today).items.find((i) => i.refId === 'c'), undefined);
});

test('kart seçenekleri: hepsi asgari, bir kart tam, hepsi tam; rahat yeten önerilir', () => {
  const { options, recommended, selected } = cardOptions(data({ creditCards: twoCards }), '2030-05', today);
  assert.deepEqual(options.map((o) => [o.ids, o.pay, o.free, o.interest]), [
    [[], 1400, 2100, 224],
    [['k'], 3000, 500, 160],
    [['k', 'c'], 7000, -3500, 0]
  ]);
  assert.deepEqual(selected.ids, []);
  // 2100 kalıyor, ek 1600 için pay yok (2400 gerekir)
  assert.deepEqual(recommended?.ids, []);
  assert.deepEqual(cardOptions(data({ creditCards: twoCards, livingBudget: 3000 }), '2030-05', today).recommended?.ids, ['k']);
  assert.equal(cardOptions(data({ creditCards: twoCards, livingBudget: 0 }), '2030-05', today).recommended, undefined);
});

test('kart seçeneği: tamamı ödenince satır biter, boşta kalan değişmez, seçim silinmez', () => {
  const fullCards = { '2030-04': ['c'], '2030-05': ['k'] };
  const before = buildMonthPlan(data({ creditCards: twoCards, fullCards }), '2030-05', today);
  const pay = { id: 'p', type: 'expense', amount: 2000, currency: 'TRY', category: 'Borç & Kredi', member: 'A', date: '2030-05-03', description: 'kart', paymentMethod: 'Havale/EFT', paidCardId: 'k', createdAt: '' };
  const d = data({ transactions: [pay], creditCards: [card(), { ...twoCards[1], currentDebt: 0, statementDebt: 0 }], fullCards });
  const after = buildMonthPlan(d, '2030-05', today);
  assert.equal(after.items.find((i) => i.key === 'card-k')?.done, true);
  assert.equal(after.free, before.free);
  assert.deepEqual(cardOptions(d, '2030-05', today).cards.map((c) => c.refId), ['c']);
  assert.deepEqual(chooseFullCards(d, '2030-05', ['c'], ['c'], today), { '2030-05': ['k', 'c'] });
});

test('öneri: iki kart önerilirken aynı para iki kez sayılmaz; tamamı seçilen kart için asgari önerilmez', () => {
  const cards = [card({ currentDebt: 2000, statementDebt: 2000, statementTotal: 2000 }), twoCards[1]];
  // Boşta 2700: tek kart için ek 1600 yeter, ikincisine yetmez
  const d = data({ creditCards: cards, livingBudget: 4000 - 700 + 100 });
  const ids = buildAdvice(d, buildMonthPlan(d, '2030-05', today), today).map((a) => a.id);
  assert.equal(ids.filter((id) => id.startsWith('full-')).length, 1);
  const chosen = data({ creditCards: [twoCards[1]], fullCards: { '2030-05': ['k'] } });
  assert.ok(!buildAdvice(chosen, buildMonthPlan(chosen, '2030-05', today), today).some((a) => a.id === 'minimums' || a.id === 'full-k'));
});

const salary = (id: string, amount: number, dayOfMonth: number) => ({ ...income, id, title: id, amount, dayOfMonth, countForNextMonth: undefined });

test('maaş dönemleri: ödeme önceki son maaştan çıkar, kalan devreder, son kalan boşta kalana eşittir', () => {
  const save = { id: 's', type: 'saving', amount: 300, currency: 'TRY', category: 'Birikim', member: 'A', date: '2030-05-16', description: 'b', paymentMethod: 'Havale/EFT', createdAt: '' };
  const p = buildMonthPlan(data({ recurring: [salary('A', 5000, 1), salary('B', 6000, 15), rent], transactions: [save] }), '2030-05', today);
  const [a, b, ...rest] = payPeriods(p);
  assert.equal(rest.length, 0);
  assert.deepEqual([a.start, a.end, b.start, b.end], ['2030-05-01', '2030-05-14', '2030-05-15', '2030-05-31']);
  assert.deepEqual([a.items.map((i) => i.key), b.items.map((i) => i.key)], [['card-c', 'inst-l'], ['rec-k']]);
  assert.equal(a.left, Math.round((5000 - 1500 - (4000 * 14) / 31) * 100) / 100);
  assert.equal(b.carried, a.left);
  assert.equal(b.extra, 300);
  assert.equal(b.left, p.free);
});

test('maaş dönemleri: önceki ay sonunda yatan maaş ayın birinden başlar; maaştan önceki ödeme eksik gösterilir', () => {
  const [only] = payPeriods(buildMonthPlan(data(), '2030-05', today));
  assert.deepEqual([only.start, only.end, only.items.length], ['2030-05-01', '2030-05-31', 3]);
  const p = buildMonthPlan(data({ recurring: [salary('A', 10000, 8), rent] }), '2030-05', today);
  const [before, after] = payPeriods(p);
  assert.deepEqual([before.income, before.living, before.left], [0, 0, -1000]);
  assert.equal(after.left, p.free);
  assert.deepEqual(payPeriods(buildMonthPlan(data({ recurring: [rent] }), '2030-05', today)), []);
});

test('maaş dönemleri: küçük gelir yeni dönem açmaz ama hesaba katılır', () => {
  const refund = { id: 'i', type: 'income', amount: 200, currency: 'TRY', category: 'Diğer', member: 'A', date: '2030-05-12', description: 'iade', paymentMethod: 'Havale/EFT', createdAt: '' };
  const p = buildMonthPlan(data({ transactions: [refund] }), '2030-05', today);
  assert.equal(payPeriods(p).length, 1);
  assert.equal(payPeriods(p)[0].left, p.free);
});

test('kart seçeneği: ay toplamı yetse de ilk maaşı eksiye düşüren seçenek önerilmez', () => {
  const d = (first: number, second: number) => data({ recurring: [salary('A', first, 1), salary('B', second, 15)], installments: [], creditCards: [twoCards[1]], livingBudget: 3100 });
  // Kartın tamamı 2000, ilk 14 günün yaşam payı 1400
  assert.deepEqual(cardOptions(d(3000, 9000), '2030-05', today).recommended?.ids, []);
  assert.deepEqual(cardOptions(d(4000, 8000), '2030-05', today).recommended?.ids, ['k']);
});

test('maaş dağılımı: önce ilk maaştan, bitince sonrakinden; araya gelen ödeme bölünür', () => {
  // Sırayla: kart 1000 (6), taksit 500 (10), kira 2000 (20)
  const p = buildMonthPlan(data({ recurring: [salary('A', 2500, 1), salary('B', 6000, 5), rent] }), '2030-05', today);
  const { salaries, uncovered } = salaryPlan(p);
  assert.deepEqual(salaries.map((s) => [s.title, s.parts.map((x) => [x.item.key, x.amount]), s.left]), [
    ['A', [['card-c', 1000], ['inst-l', 500], ['rec-k', 1000]], 0],
    ['B', [['rec-k', 1000]], 5000]
  ]);
  assert.deepEqual(uncovered, []);
  assert.equal(salaries.reduce((s, x) => s + x.left, 0), p.income - p.due);
});

test('maaş dağılımı: yetmeyen ve maaştan önceki ödeme işaretlenir, küçük gelir maaşa eklenir', () => {
  const p = buildMonthPlan(data({ recurring: [salary('A', 1000, 1), salary('B', 1200, 15), rent] }), '2030-05', today);
  const { salaries, uncovered } = salaryPlan(p);
  assert.deepEqual(salaries[1].parts.map((x) => [x.item.key, x.amount, x.late]), [['inst-l', 500, true], ['rec-k', 700, false]]);
  assert.deepEqual(uncovered.map((x) => [x.item.key, x.amount]), [['rec-k', 1300]]);
  const refund = { id: 'i', type: 'income', amount: 200, currency: 'TRY', category: 'Diğer', member: 'A', date: '2030-05-12', description: 'iade', paymentMethod: 'Havale/EFT', createdAt: '' };
  assert.deepEqual(salaryPlan(buildMonthPlan(data({ transactions: [refund] }), '2030-05', today)).salaries.map((s) => s.amount), [10200]);
});

const two = [salary('A', 5000, 1), salary('B', 6000, 15), rent];
const usta = loan({ id: 'u', title: 'Usta', monthlyAmount: 1500, totalInstallments: 1, paidInstallments: 0, remainingInstallments: 1, flexible: true });

test('kendi planım: seçilen ödeme seçilen maaştan çıkar, seçilmeyen ayrı kalır; maaş yatınca seçim bozulmaz', () => {
  const myPlan = { '2030-05': { salary: { 'rec-k': 'rec-A', 'inst-l': 'rec-B' } } };
  const got = { id: 'rec-A-2030-05', type: 'income', amount: 5000, currency: 'TRY', category: 'Maaş & Ücret', member: 'A', date: '2030-05-01', description: 'A', paymentMethod: 'Havale/EFT', createdAt: '' };
  for (const transactions of [[], [got]]) {
    const d = data({ recurring: two, myPlan, transactions });
    const r = salaryPlan(buildMonthPlan(d, '2030-05', today), myPlan['2030-05']);
    assert.equal(r.manual, true);
    assert.deepEqual(r.salaries.map((s) => [s.title, s.parts.map((x) => x.item.key), s.left]), [['A', ['rec-k'], 3000], ['B', ['inst-l'], 5500]]);
    assert.deepEqual(r.uncovered.map((x) => x.item.key), ['card-c']);
  }
});

test('kendi planım: kart tutarı ve günsüz borç plana, kalana ve sonraki aya yansır', () => {
  const base = data({ recurring: two, installments: [loan(), usta] });
  const rows = plannerRows(base, '2030-05', today);
  assert.deepEqual(rows.map((r) => [r.item.key, rowAmount(r)]), [['card-c', 1000], ['inst-l', 500], ['rec-k', 2000], ['inst-u', 1500]]);
  const saved = savePlan(base, '2030-05', rows, { 'card-c': 'rec-A', 'inst-u': 'rec-B' }, { c: 3000 }, today);
  assert.deepEqual(saved.myPlan, { '2030-05': { salary: { 'card-c': 'rec-A', 'inst-u': 'rec-B' }, cards: { c: 3000 } } });
  const d = { ...base, ...saved };
  const before = buildMonthPlan(base, '2030-05', today);
  const after = buildMonthPlan(d, '2030-05', today);
  assert.equal(after.items.find((i) => i.key === 'card-c')?.amount, 3000);
  assert.equal(after.free, before.free - 2000 - 1500);
  const june = (x: PlanData) => buildMonthPlan(x, '2030-06', today).items.find((i) => i.key === 'card-c')!.full!;
  assert.equal(june(base), 4000 * 1.04);
  assert.equal(june(d), 2000 * 1.04);
  // Yazılan tutar ödenince satır biter, kalan değişmez
  const pay = { id: 'p', type: 'expense', amount: 3000, currency: 'TRY', category: 'Borç & Kredi', member: 'A', date: '2030-05-03', description: 'kart', paymentMethod: 'Havale/EFT', paidCardId: 'c', createdAt: '' };
  const paid = buildMonthPlan({ ...d, transactions: [pay], creditCards: [card({ currentDebt: 2000, statementDebt: 2000 })] } as unknown as PlanData, '2030-05', today);
  assert.equal(paid.items.find((i) => i.key === 'card-c')?.done, true);
  assert.equal(paid.free, after.free);
  // Seçim temizlenince ay plandan çıkar
  assert.deepEqual(savePlan(d, '2030-05', plannerRows(d, '2030-05', today), {}, {}, today).myPlan, {});
});

test('kendi planım: asgariden az yazılamaz, tamamı yazılırsa tam ödeme sayılır', () => {
  const base = data({ recurring: two });
  const rows = plannerRows(base, '2030-05', today);
  const card5 = rows.find((r) => r.card)!;
  assert.deepEqual([rowAmount(card5, 200), rowAmount(card5, 9000), rowAmount(card5, 'full')], [1000, 5000, 5000]);
  assert.deepEqual(savePlan(base, '2030-05', rows, { 'card-c': 'rec-A' }, { c: 9000 }, today), { fullCards: { '2030-05': ['c'] }, myPlan: { '2030-05': { salary: { 'card-c': 'rec-A' } } } });
});

test('otomatik doldur: bütün ödemeler yettiği ilk maaşa, sığmayan boş kalır', () => {
  assert.deepEqual(autoPick([{ key: 'a', amount: 80 }, { key: 'b', amount: 50 }, { key: 'c', amount: 20 }, { key: 'd', amount: 90 }, { key: 'e', amount: 1, skip: true }], [{ id: '1', amount: 100 }, { id: '2', amount: 60 }]), { a: '1', b: '2', c: '1' });
});

test('günü belli olmayan borç: seçilen maaştan düşer, gerisi otomatik kalır; ödenince de maaşta görünür', () => {
  const base = { recurring: two, installments: [loan(), usta] };
  const myPlan = { '2030-05': { salary: { 'inst-u': 'rec-B' } } };
  const r = salaryPlan(buildMonthPlan(data({ ...base, myPlan }), '2030-05', today), myPlan['2030-05']);
  assert.equal(r.manual, false);
  assert.deepEqual(r.salaries.map((s) => [s.parts.map((x) => x.item.key), s.left]), [[['card-c', 'inst-l', 'rec-k'], 1500], [['inst-u'], 4500]]);
  // Maaş seçilmeden ödenirse sıradaki maaştan düşer; boşta kalan bir kez azalır
  const tx = { id: 't', type: 'expense', amount: 1500, currency: 'TRY', category: 'Borç & Kredi', member: 'A', date: '2030-05-03', description: 'Usta', paymentMethod: 'Havale/EFT', installmentInfo: { current: 1, total: 1, installmentId: 'u' }, createdAt: '' };
  const before = buildMonthPlan(data(base), '2030-05', today);
  const paid = buildMonthPlan(data({ ...base, installments: [loan(), { ...usta, remainingInstallments: 0, paidInstallments: 1 }], transactions: [tx] }), '2030-05', today);
  assert.equal(paid.free, before.free - 1500);
  assert.equal(paid.otherPaid, 0);
  assert.ok(salaryPlan(paid).salaries[0].parts.some((x) => x.item.key === 'inst-u' && x.item.done));
});
