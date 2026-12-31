// Ay planı: "bu ay param yetecek mi, neyi ne kadar ödeyeyim, ne kadar ayırayım?"
// Saf hesap: ekrandan ve sunucudan bağımsız, aynı veriyle her zaman aynı sonucu verir.
//
// Boşta kalan = gelir − o ayın ödemeleri − yaşam bütçesi − birikim.
// Kartla yapılan market vb. alışveriş de yaşam bütçesinden sayılır: parası ayrılır, ekstre gelince oradan ödenir.
import type { CreditCardAccount, InstallmentDebt, RecurringItem, Transaction } from '../types/budget';
import { budgetMonthOf, isCardPayment, isCashExpense, monthKeyOf, shiftMonthKey } from './budgetMonth';
import { availableLimitOf, lastStatementKey, minimumPaymentOf, minimumRateOf, statementDebtOf } from './cardStatement';
import { convertCurrency, formatCurrency } from './currencies';

// Asgari ödenince kalan borca işleyen yaklaşık aylık faiz; yalnızca gelecek ayların tahmininde kullanılır
export const ASSUMED_CARD_RATE = 0.04;

export interface PlanData {
  transactions: Transaction[];
  recurring: RecurringItem[];
  installments: InstallmentDebt[];
  creditCards: CreditCardAccount[];
  livingBudget: number;
  fullCards?: Record<string, string[]>; // ay → tamamı ödenecek kartlar (yoksa asgari)
}

export interface PlanIncome {
  id: string;
  title: string;
  amount: number;
  date: string;
  received: boolean;
}

export interface PlanItem {
  key: string;
  kind: 'card' | 'inst' | 'rec';
  refId: string;
  title: string;
  group?: string; // aynı kişiye/yere toplu ödenen taksitler (ör. "Arkadaş Kartı")
  date: string;
  amount: number; // bu ay için toplam (ödenen + kalan)
  paid: number;
  done: boolean;
  estimated?: boolean; // ekstresi henüz kesilmemiş kart: tahmini asgari
  full?: number; // kartta ekstrenin ödenmemiş tamamı
  min?: number; // kartta kalan asgari
  payFull?: boolean; // bu ay kartın tamamı ödenecek diye seçildi
  note?: string;
}

export interface MonthPlan {
  month: string;
  incomes: PlanIncome[];
  items: PlanItem[];
  income: number;
  incomePending: number;
  due: number;
  duePending: number;
  living: number;
  livingSpent: number;
  saved: number;
  extras: { date: string; amount: number }[]; // listede olmayan borç ödemeleri ve birikim, günüyle
  otherPaid: number; // plansız ama borç sayılan ödemeler (vadesiz borçlar)
  free: number;
  // Gün gün gidişatta paranın en çok eksiye düştüğü an (yoksa null)
  shortage: { date: string; amount: number } | null;
}

const round = (n: number) => Math.round(n * 100) / 100;
const tl = (t: Pick<Transaction, 'amount' | 'currency'>) => convertCurrency(t.amount, t.currency, 'TRY');
const sum = <T,>(list: T[], f: (x: T) => number) => round(list.reduce((s, x) => s + f(x), 0));

export const dayInMonth = (month: string, day: number) => {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(Math.min(day, new Date(y, m, 0).getDate())).padStart(2, '0')}`;
};
const monthsBetween = (a: string, b: string) => {
  const [ay, am] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  return (by - ay) * 12 + (bm - am);
};
const maxKey = (a: string, b: string) => (a > b ? a : b);

export const cardLabel = (c: Pick<CreditCardAccount, 'bank' | 'name'>) =>
  c.name.toLocaleLowerCase('tr-TR').includes(c.bank.toLocaleLowerCase('tr-TR')) ? c.name : `${c.bank} ${c.name}`.trim();

// Düzenli kalemin o ayki tutarı (ör. birkaç ay indirimli kira)
export const recurringAmount = (r: RecurringItem, month: string) => r.overrides?.[month] ?? r.amount;

// Ayın son iki gününde artık sonraki ay planlanır (ay sonu maaşı da sonraki aya sayılır)
export function defaultPlanMonth(today = new Date()): string {
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const key = monthKeyOf(today);
  return last - today.getDate() < 2 ? shiftMonthKey(key, 1) : key;
}

// Ayın son iki gününde girilen kaydın sayılacağı ay (Plan'ın gösterdiği ay); diğer günlerde boş
export function entryMonth(date: string, today = new Date()): string | undefined {
  const own = date.slice(0, 7);
  if (own !== monthKeyOf(today)) return undefined;
  const plan = defaultPlanMonth(new Date(`${date}T12:00:00`));
  return plan === own ? undefined : plan;
}

// Bir ödeme işaretlenince hangi aya yazılır: bu ayın ödenmemişi varsa ona, yoksa planlanan aya
export function payMonthFor(data: Omit<PlanData, 'livingBudget'>, key: string, today = new Date()): string {
  const now = monthKeyOf(today);
  const first = defaultPlanMonth(today);
  if (first === now) return now;
  const open = buildMonthPlan({ ...data, livingBudget: 0 }, now, today).items.some((i) => i.key === key && !i.done);
  return open ? now : first;
}

const isFlexible = (i: InstallmentDebt) => !!i.flexible;
export const flexibleDebts = (data: Pick<PlanData, 'installments'>) =>
  data.installments.filter((i) => isFlexible(i) && (i.remainingInstallments ?? 1) > 0).sort((a, b) => a.monthlyAmount - b.monthlyAmount);

function installmentItem(i: InstallmentDebt, month: string, today: Date, txs: Transaction[]): PlanItem | null {
  const base = {
    key: `inst-${i.id}`,
    kind: 'inst' as const,
    refId: i.id,
    title: i.title,
    group: i.creditor,
    date: dayInMonth(month, i.paymentDayOfMonth)
  };
  const tx = txs.find((t) => t.installmentInfo?.installmentId === i.id && budgetMonthOf(t) === month);
  if (tx) return { ...base, amount: tl(tx), paid: tl(tx), done: true, note: tx.installmentInfo?.total ? `${tx.installmentInfo.current}/${tx.installmentInfo.total}` : undefined };
  const current = monthKeyOf(today);
  if (month < current) return null;
  if (i.schedule) {
    // Günü geçmiş ödenmemiş dönem içinde bulunulan aya taşınır
    const s = i.schedule.find((x) => !x.paid && (x.date.slice(0, 7) === month || (month === current && x.date.slice(0, 7) < current)));
    if (!s) return null;
    return { ...base, amount: s.amount, paid: 0, done: false, note: `${s.period}/${i.schedule.length}` };
  }
  const start = i.startDate.slice(0, 7);
  const paidCount = i.paidInstallments ?? 0;
  const paidNow = txs.some((t) => t.installmentInfo?.installmentId === i.id && budgetMonthOf(t) === current);
  let next = maxKey(start, paidNow ? shiftMonthKey(current, 1) : current);
  if (i.totalInstallments) next = maxKey(next, shiftMonthKey(start, paidCount));
  const index = monthsBetween(next, month);
  if (index < 0) return null;
  if (i.totalInstallments && index >= (i.remainingInstallments ?? i.totalInstallments - paidCount)) return null;
  return {
    ...base,
    amount: i.monthlyAmount,
    paid: 0,
    done: false,
    note: i.totalInstallments ? `${paidCount + index + 1}/${i.totalInstallments}` : undefined
  };
}

// Kartın verilen ayda son ödeme günü gelen ekstresi (tamamı seçilmeyen aylarda asgari ödendiği varsayılır)
function cardItem(c: CreditCardAccount, month: string, today: Date, txs: Transaction[], fullCards: PlanData['fullCards']): PlanItem | null {
  const cutKeyFor = (m: string) => (c.dueDay > c.statementDay ? m : shiftMonthKey(m, -1));
  const dueMonthOf = (k: string) => (c.dueDay > c.statementDay ? k : shiftMonthKey(k, 1));
  const isFull = (m: string) => !!fullCards?.[m]?.includes(c.id);
  const paid = sum(txs.filter((t) => t.paidCardId === c.id && budgetMonthOf(t) === month), tl);
  const base = { key: `card-${c.id}`, kind: 'card' as const, refId: c.id, title: cardLabel(c), date: dayInMonth(month, c.dueDay), paid };
  const last = c.statementKey ?? lastStatementKey(c, today);
  const target = cutKeyFor(month);
  if (target < last) return paid > 0 ? { ...base, amount: paid, done: true } : null;
  if (target === last) {
    const min = minimumPaymentOf(c);
    if (paid === 0 && statementDebtOf(c) <= 0) return null;
    // Asgarisi zaten ödenmiş (ya da dönemi kapanmış) ve bu ay ödeme yoksa listede yer tutmasın
    const payFull = isFull(month);
    if (min === 0 && paid === 0 && !payFull) return null;
    const full = Math.max(0, statementDebtOf(c));
    const pay = payFull ? full : min;
    return { ...base, amount: round(paid + pay), done: pay === 0, full, min, payFull };
  }
  // Gelecek ekstreler: borç + o ay gelecek taksitler + kalan borcun yaklaşık faizi
  const todayKey = `${monthKeyOf(today)}-${String(today.getDate()).padStart(2, '0')}`;
  const stillDue = dayInMonth(dueMonthOf(last), c.dueDay) >= todayKey;
  const lastDue = dueMonthOf(last);
  let pay = isFull(lastDue) && lastDue >= monthKeyOf(today) ? Math.max(0, statementDebtOf(c)) : stillDue ? minimumPaymentOf(c) : 0;
  let carried = Math.max(0, statementDebtOf(c) - pay);
  let debt = Math.max(0, c.currentDebt - pay);
  let statement = debt;
  for (let k = shiftMonthKey(last, 1); k <= target; k = shiftMonthKey(k, 1)) {
    const extra = (c.installmentSchedule ?? []).filter((s) => s.month === k).reduce((s, x) => s + x.amount, 0);
    statement = debt + extra + carried * ASSUMED_CARD_RATE;
    pay = isFull(dueMonthOf(k)) ? statement : statement * minimumRateOf(c);
    carried = debt = statement - pay;
  }
  if (statement < 1 && paid === 0) return null;
  return { ...base, amount: round(paid + pay), done: false, estimated: true, full: round(statement), min: round(statement * minimumRateOf(c)), payFull: isFull(month) };
}

function recurringItemOf(r: RecurringItem, month: string, today: Date, txs: Transaction[]): PlanItem | null {
  const tx = txs.find((t) => t.id.startsWith(`rec-${r.id}-`) && budgetMonthOf(t) === month);
  const base = { key: `rec-${r.id}`, kind: 'rec' as const, refId: r.id, title: r.title, date: dayInMonth(month, r.dayOfMonth) };
  if (tx) return { ...base, amount: tl(tx), paid: tl(tx), done: true };
  if (!r.active || month < monthKeyOf(today) || r.skipMonths?.includes(month)) return null;
  return { ...base, amount: recurringAmount(r, month), paid: 0, done: false };
}

function incomesOf(data: PlanData, month: string, today: Date): PlanIncome[] {
  const got = data.transactions.filter((t) => t.type === 'income' && budgetMonthOf(t) === month);
  const list: PlanIncome[] = got.map((t) => ({ id: t.id, title: t.description, amount: tl(t), date: t.date, received: true }));
  if (month < monthKeyOf(today)) return list;
  const manual = got.filter((t) => !t.id.startsWith('rec-'));
  for (const r of data.recurring) {
    if (r.type !== 'income' || !r.active || r.skipMonths?.includes(month)) continue;
    if (got.some((t) => t.id.startsWith(`rec-${r.id}-`))) continue;
    const amount = recurringAmount(r, month);
    // Elle girilmiş aynı maaş ikinci kez beklenmez
    const same = manual.findIndex((t) => Math.abs(tl(t) - amount) <= Math.max(1, amount * 0.02));
    if (same >= 0) {
      manual.splice(same, 1);
      continue;
    }
    const payMonth = r.countForNextMonth ? shiftMonthKey(month, -1) : month;
    list.push({ id: `rec-${r.id}`, title: r.title, amount, date: dayInMonth(payMonth, r.dayOfMonth), received: false });
  }
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

export function buildMonthPlan(data: PlanData, month: string, today = new Date()): MonthPlan {
  const txs = data.transactions;
  const inMonth = txs.filter((t) => budgetMonthOf(t) === month);
  const incomes = incomesOf(data, month, today);
  const items = [
    ...data.recurring.filter((r) => r.type === 'expense' && r.paymentMethod !== 'Kredi Kartı').map((r) => recurringItemOf(r, month, today, txs)),
    ...data.installments.filter((i) => !isFlexible(i)).map((i) => installmentItem(i, month, today, txs)),
    ...data.creditCards.map((c) => cardItem(c, month, today, txs, data.fullCards))
  ]
    .filter((x): x is PlanItem => !!x)
    .sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);

  const income = sum(incomes, (i) => i.amount);
  const due = sum(items, (i) => i.amount);
  const saved = sum(inMonth.filter((t) => t.type === 'saving'), tl);

  // Listede karşılığı olan ödemeler dışındaki nakit çıkışı: borç ödemesi ya da yaşam gideri
  const listed = (t: Transaction) =>
    (t.paidCardId && items.some((i) => i.key === `card-${t.paidCardId}`)) ||
    (t.installmentInfo?.installmentId && items.some((i) => i.key === `inst-${t.installmentInfo!.installmentId}`)) ||
    items.some((i) => i.kind === 'rec' && t.id.startsWith(`${i.key}-`));
  const rest = inMonth.filter((t) => t.type === 'expense' && !listed(t));
  const isDebt = (t: Transaction) => isCardPayment(t) || !!t.installmentInfo?.installmentId || (t.id.startsWith('rec-') && isCashExpense(t));
  const otherPaid = sum(rest.filter(isDebt), tl);
  const livingSpent = sum(rest.filter((t) => !isDebt(t)), tl);
  const living = month < monthKeyOf(today) ? livingSpent : Math.max(data.livingBudget, livingSpent);

  // Gün sırasıyla: gelirler gelir, ödemeler çıkar. Aynı gün gelen para önce sayılır.
  const flow = [
    ...incomes.map((i) => ({ date: i.date, v: i.amount })),
    ...items.map((i) => ({ date: i.date, v: -i.amount }))
  ].sort((a, b) => a.date.localeCompare(b.date) || b.v - a.v);
  let running = -otherPaid;
  let shortage: MonthPlan['shortage'] = null;
  for (const f of flow) {
    running += f.v;
    if (running < -1 && (!shortage || -running > shortage.amount)) shortage = { date: f.date, amount: round(-running) };
  }

  return {
    month,
    incomes,
    items,
    income,
    incomePending: sum(incomes.filter((i) => !i.received), (i) => i.amount),
    due,
    duePending: sum(items, (i) => (i.done ? 0 : i.amount - i.paid)),
    living,
    livingSpent,
    saved,
    otherPaid,
    extras: [...rest.filter(isDebt), ...inMonth.filter((t) => t.type === 'saving')].map((t) => ({ date: t.date, amount: tl(t) })),
    free: round(income - due - otherPaid - living - saved),
    shortage
  };
}

// Bir maaştan sonraki maaşa kadar olan dönem. Yalnızca kart önerisinde nakit açığını bulmak için kullanılır;
// ekrandaki "hangi maaştan ne ödenir" dağılımı salaryPlan'dadır.
export interface PayPeriod {
  start: string;
  end: string; // dönemin son günü (sonraki maaştan bir gün önce)
  incomes: PlanIncome[];
  items: PlanItem[];
  carried: number; // önceki maaştan kalan (eksiyse önceki dönemin açığı)
  income: number;
  due: number;
  living: number; // yaşam bütçesinin gün sayısına düşen payı
  extra: number; // listede olmayan borç ödemesi ve birikim
  left: number;
}

const prevDay = (d: string) => {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() - 1);
  return x.toISOString().slice(0, 10);
};

// Ayı maaş günlerine böler: her ödeme, gününden önce gelen son maaştan çıkar; kalan sonraki maaşa devreder.
// Son dönemin kalanı, ayın "boşta kalan"ına eşittir.
export function payPeriods(plan: MonthPlan): PayPeriod[] {
  const from = `${plan.month}-01`;
  const to = dayInMonth(plan.month, 31);
  // Önceki ayın sonunda yatan maaş ayın 1'inden başlar. Küçük gelirler (iade vb.) yeni dönem açmaz.
  const clamp = (d: string) => (d < from ? from : d > to ? to : d);
  const starts = [...new Set(plan.incomes.filter((i) => i.amount > 0 && i.amount >= plan.income * 0.1).map((i) => clamp(i.date)))].sort();
  if (!starts.length) return [];
  // İlk maaştan önce ödeme varsa o günler ayrı gösterilir
  const early = plan.items.some((i) => clamp(i.date) < starts[0]);
  const bounds = early ? [from, ...starts] : starts;
  const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;
  const total = days(starts[0], to);
  let carried = 0;
  let livingLeft = plan.living;
  return bounds.map((start, n) => {
    const lastOne = n === bounds.length - 1;
    const end = lastOne ? to : prevDay(bounds[n + 1]);
    const has = (d: string) => (n === 0 || clamp(d) >= start) && clamp(d) <= end;
    const incomes = plan.incomes.filter((i) => has(i.date));
    const items = plan.items.filter((i) => has(i.date));
    const income = sum(incomes, (i) => i.amount);
    const due = sum(items, (i) => i.amount);
    const extra = sum(plan.extras.filter((x) => has(x.date)), (x) => x.amount);
    const living = lastOne ? round(livingLeft) : start < starts[0] ? 0 : round((plan.living * days(start, end)) / total);
    livingLeft -= living;
    const left = round(carried + income - due - living - extra);
    const period = { start, end, incomes, items, carried, income, due, living, extra, left };
    carried = left;
    return period;
  });
}

// Bir ödemenin bir maaştan çıkan parçası
export interface SalaryPart {
  item: PlanItem;
  amount: number;
  late: boolean; // ödemenin günü bu maaştan önce
}

export interface SalaryShare {
  id: string;
  title: string;
  date: string;
  received: boolean;
  amount: number;
  parts: SalaryPart[];
  left: number; // bütün ödemelerden sonra bu maaştan kalan
}

// Ödemeler tarih sırasıyla önce ilk maaştan, o bitince sonrakinden çıkar; araya denk gelen ödeme bölünür.
// Ödenmişler de paylarını korur ki işaretledikçe dağılım değişmesin.
export function salaryPlan(plan: MonthPlan): { salaries: SalaryShare[]; uncovered: SalaryPart[] } {
  const from = `${plan.month}-01`;
  const start = (d: string) => (d < from ? from : d);
  const salaries: SalaryShare[] = [];
  let small = 0; // ilk maaştan önce gelen küçük gelirler
  for (const i of [...plan.incomes].sort((a, b) => start(a.date).localeCompare(start(b.date)) || b.amount - a.amount)) {
    if (i.amount <= 0) continue;
    // Küçük gelirler (iade vb.) ayrı maaş sayılmaz, bir önceki maaşa eklenir
    if (i.amount < plan.income * 0.1) {
      if (salaries.length) salaries[salaries.length - 1].amount = round(salaries[salaries.length - 1].amount + i.amount);
      else small += i.amount;
      continue;
    }
    salaries.push({ id: i.id, title: i.title, date: start(i.date), received: i.received, amount: round(i.amount + small), parts: [], left: 0 });
    small = 0;
  }
  for (const s of salaries) s.left = s.amount;
  const uncovered: SalaryPart[] = [];
  let n = 0;
  for (const item of plan.items) {
    let need = item.amount;
    while (need >= 0.01 && n < salaries.length) {
      const s = salaries[n];
      const amount = round(Math.min(need, s.left));
      if (amount > 0) s.parts.push({ item, amount, late: s.date > item.date });
      s.left = round(s.left - amount);
      need = round(need - amount);
      if (s.left < 0.01) n++;
    }
    if (need >= 0.01) uncovered.push({ item, amount: need, late: true });
  }
  return { salaries, uncovered };
}

export interface Advice {
  id: string;
  tone: 'good' | 'warn' | 'bad' | 'info';
  title: string;
  text: string;
  action?: { kind: 'payFlexible'; id: string } | { kind: 'payCard'; id: string; amount: number } | { kind: 'save'; amount: number } | { kind: 'setLiving' };
}

const floor500 = (n: number) => Math.max(0, Math.floor(n / 500) * 500);
const money = (n: number) => formatCurrency(Math.round(n), 'TRY');

// Asgari yerine ekstrenin tamamı ödenirse ne kadar daha gider
const extraOf = (i: PlanItem) => round((i.full ?? 0) - (i.min ?? 0));
// Tamamını önermek için boşta kalan, gereken ek paranın en az bu katı olmalı (pay kalsın diye)
const FULL_MARGIN = 1.5;

export interface CardOption {
  ids: string[]; // tamamı ödenecek kartlar; diğerleri asgari
  pay: number; // bu ay kartlara daha ödenecek toplam
  free: number; // bu seçimle ay sonunda kalan
  interest: number; // asgari ödenen kartlarda kalan borca yaklaşık aylık faiz
  shortage: MonthPlan['shortage'];
  gap: number; // maaş dönemlerindeki en büyük açık (yoksa 0)
}

// Seçim yapılınca ayın kartları: daha önce tamamı ödenip biten kart listede kalır, geçmiş aylar atılır
export function chooseFullCards(data: Pick<PlanData, 'fullCards'>, month: string, open: string[], ids: string[], today = new Date()): Record<string, string[]> {
  const now = monthKeyOf(today);
  const kept = (data.fullCards?.[month] ?? []).filter((id) => !open.includes(id));
  const rest = Object.entries(data.fullCards ?? {}).filter(([m]) => m >= now && m !== month);
  return Object.fromEntries([...rest, [month, [...kept, ...ids]]]);
}

// Kartları ödeme seçenekleri: hepsi asgari, en az ek para isteyen 1, 2, … kart tam. Son ek: kullanıcının kendi seçimi
export function cardOptions(data: PlanData, month: string, today = new Date()) {
  const all = data.creditCards.map((c) => c.id);
  const cards = buildMonthPlan({ ...data, fullCards: { ...data.fullCards, [month]: all } }, month, today)
    .items.filter((i) => i.kind === 'card' && !i.done && extraOf(i) >= 1)
    .sort((a, b) => extraOf(a) - extraOf(b));
  const open = cards.map((i) => i.refId);
  const optionOf = (ids: string[]): CardOption => {
    const p = buildMonthPlan({ ...data, fullCards: chooseFullCards(data, month, open, ids, today) }, month, today);
    return {
      ids,
      pay: sum(p.items, (i) => (i.kind === 'card' ? i.amount - i.paid : 0)),
      free: p.free,
      interest: sum(cards, (i) => (ids.includes(i.refId) ? 0 : extraOf(i) * ASSUMED_CARD_RATE)),
      shortage: p.shortage,
      gap: Math.max(0, ...payPeriods(p).map((x) => -x.left))
    };
  };
  const options = [...open.keys(), open.length].map((n) => optionOf(open.slice(0, n)));
  const selected = optionOf(open.filter((id) => data.fullCards?.[month]?.includes(id)));
  // Yaşam bütçesi bilinmeden öneri yapılmaz. Bir maaşı sonraki maaş gelmeden eksiye düşüren seçenek önerilmez.
  const base = options[0];
  const fits = (o: CardOption) => base.free >= (base.free - o.free) * FULL_MARGIN && (o.shortage?.amount ?? 0) <= (base.shortage?.amount ?? 0) && o.gap <= base.gap;
  const recommended = data.livingBudget ? [...options].reverse().find((o) => o === base || fits(o)) : undefined;
  return { cards, options, selected, recommended };
}

// Kurallar: önce açık kapatılır, sonra küçük borçlar, sonra kart borcu ve birikim
export function buildAdvice(data: PlanData, plan: MonthPlan, today = new Date()): Advice[] {
  const out: Advice[] = [];
  const cards = data.creditCards;
  if (plan.month < monthKeyOf(today)) return out;

  if (!data.livingBudget)
    out.push({
      id: 'living',
      tone: 'info',
      title: 'Yaşam bütçeni yaz',
      text: 'Market, yakıt ve faturaya ayda yaklaşık ne gidiyor? Bunu bilmeden kalan para olduğundan fazla görünür; öneriler de buna göre netleşir.',
      action: { kind: 'setLiving' }
    });

  if (plan.free < 0) {
    out.push({
      id: 'gap',
      tone: 'bad',
      title: `Bu ay ${money(-plan.free)} eksik`,
      text: 'Kartlarda yalnızca asgariyi öde, vadesiz borçları sonraki aya bırak ve yaşam bütçesinden kısmaya çalış.'
    });
  } else if (plan.shortage) {
    const d = plan.shortage.date;
    out.push({
      id: 'timing',
      tone: 'warn',
      title: `${Number(d.slice(8))}.${d.slice(5, 7)} günü ${money(plan.shortage.amount)} eksik kalabilir`,
      text: 'Ay toplamında para yetiyor ama o gün henüz bütün gelir gelmemiş oluyor. O güne kadar başka harcama yapma.'
    });
  }

  const cardItems = plan.items.filter((i) => i.kind === 'card' && !i.done && !i.payFull);
  // Birden çok kart önerilirse aynı para iki kez sayılmaz
  let room = plan.free;
  for (const i of [...cardItems].sort((a, b) => extraOf(a) - extraOf(b))) {
    const extra = extraOf(i);
    if (data.livingBudget && extra > 0 && room >= extra * FULL_MARGIN && !i.estimated) {
      room = round(room - extra);
      out.push({ id: `full-${i.refId}`, tone: 'good', title: `${i.title}: tamamını ödeyebilirsin`, text: `${money(i.full!)} ödersen bu karta faiz işlemez; sonrasında ${money(room)} kalır.`, action: { kind: 'payCard', id: i.refId, amount: i.full! } });
    }
  }
  const minimums = cardItems.filter((i) => !out.some((o) => o.id === `full-${i.refId}`));
  if (minimums.length)
    out.push({
      id: 'minimums',
      tone: 'warn',
      title: minimums.length === 1 ? `${minimums[0].title}: asgari öde` : 'Kartlarda önce asgariyi öde',
      text: `${minimums.map((i) => `${i.title} ${i.estimated ? '≈' : ''}${money(i.amount - i.paid)}`).join(' · ')}. Asgariyi geciktirmek gecikme faizi doğurur; kalan borca normal faiz işler.`
    });
  const over = cards.filter((c) => c.limit > 0 && availableLimitOf(c) < 0);
  for (const c of over)
    out.push({ id: `over-${c.id}`, tone: 'bad', title: `${cardLabel(c)} limiti aşılmış`, text: `${money(-availableLimitOf(c))} aşım var. Bankan bunu asgariye ekleyebilir; ödemeden önce ekstredeki asgari tutara bak ve bu kartı kullanma.` });

  // Yaşam bütçesi bilinmeden artan para dağıtılmaz
  if (data.livingBudget && plan.free > 0 && !out.some((o) => o.id.startsWith('full-'))) {
    const later = plan.incomePending > 0 ? 'Maaşlar yatınca ' : '';
    let left = plan.free;
    for (const d of flexibleDebts(data)) {
      if (d.monthlyAmount > left) continue;
      left -= d.monthlyAmount;
      out.push({ id: `flex-${d.id}`, tone: 'good', title: `${d.title} borcunu kapatabilirsin`, text: `${later}${money(d.monthlyAmount)} ödeyebilirsin; geriye ${money(left)} kalır.`, action: { kind: 'payFlexible', id: d.id } });
    }
    const target = cards.filter((c) => c.currentDebt > 0 && statementDebtOf(c) > 0 && !data.fullCards?.[plan.month]?.includes(c.id)).sort((a, b) => a.currentDebt - b.currentDebt)[0];
    const toCard = target ? Math.min(floor500(left * 0.75), target.currentDebt) : 0;
    const toSave = plan.saved > 0 ? 0 : floor500(left - toCard);
    if (target && toCard >= 500)
      out.push({ id: 'extra', tone: 'good', title: `${cardLabel(target)}: asgariye ek ${money(toCard)} öde`, text: 'En küçük borçlu kartı önce bitir: kapanınca onun asgarisi de cebinde kalır. Kart faizi çoğu zaman birikimin getirisinden yüksektir.', action: { kind: 'payCard', id: target.id, amount: toCard } });
    if (toSave >= 500)
      out.push({ id: 'save', tone: 'good', title: `Birikime ${money(toSave)} ayır`, text: `${later || 'Şimdi '}ayırırsan ay içinde erimez.`, action: { kind: 'save', amount: toSave } });
  }
  return out;
}

// Önümüzdeki aylar (tamamı seçilmeyen kartlarda asgari ödendiği varsayılır)
export function forecast(data: PlanData, from: string, count: number, today = new Date()): MonthPlan[] {
  return Array.from({ length: count }, (_, i) => buildMonthPlan(data, shiftMonthKey(from, i), today));
}
