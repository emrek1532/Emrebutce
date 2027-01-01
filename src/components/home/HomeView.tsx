import React, { useMemo, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import type { ActiveTab } from '../../types/budget';
import { setActiveTab } from '../../utils/activeTab';
import { currentBalance, currentCash, setBalance, setCash } from '../../utils/bankBalance';
import { monthKeyOf } from '../../utils/budgetMonth';
import { lastStatementKey } from '../../utils/cardStatement';
import { formatCurrency } from '../../utils/currencies';
import { useDrill } from '../../utils/drill';
import { buildMonthPlan, MonthPlan, PlanItem } from '../../utils/monthPlan';
import { localToday } from '../../utils/quickEntry';
import { spendable } from '../../utils/spendable';
import { vehicleYear } from '../../utils/vehicles';
import { nextPayment } from '../../utils/yearly';
import { CountUp } from '../common/CountUp';
import { IconTile } from '../common/IconTile';
import { monthLabel } from '../common/MonthSwitcher';
import { useNetWorth } from '../common/NetWorthCard';
import { groupItems, openPlans, PayWhen, usePayments, usePlanData } from './usePayments';
import { SetupCard } from './SetupCard';
import { ArrowLeftRight, Banknote, BarChart3, CalendarCheck, Car, Check, ChevronDown, ChevronRight, CreditCard, Landmark, PiggyBank, ReceiptText } from 'lucide-react';

const signed = (v: number) => `${Math.round(v) < 0 ? '−' : ''}${formatCurrency(Math.abs(Math.round(v)), 'TRY')}`;
// Banka uygulamasındaki gibi kuruşuyla: 43.545,60 ₺
const kurus = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const exact = (v: number) => `${v <= -0.005 ? '−' : ''}${kurus.format(Math.abs(v))}\u00A0₺`;

// Ana sayfanın tek büyük rakamı; dokununca nasıl çıktığı ve elindeki para
const Hero: React.FC<{ plans: MonthPlan[]; setSheet: ReturnType<typeof usePayments>['setSheet'] }> = ({ plans, setSheet }) => {
  const { transactions, creditCards, planSettings, setPlanSettings } = useBudget();
  const [open, setOpen] = useState(false);
  const today = localToday();
  const s = useMemo(() => spendable({ balance: planSettings.balance, transactions, creditCards }, plans, today), [planSettings.balance, transactions, creditCards, plans, today]);
  const pocket = currentCash(planSettings.cash, transactions, today);
  const editBalance = () =>
    setSheet({
      title: 'Elindeki para',
      hint: 'Banka hesaplarındaki ve cebindeki paranın toplamını yaz; kart limitini ve birikimini katma. Sonraki gelir ve ödemeler kendiliğinden işlenir.',
      value: planSettings.balance ? currentBalance(planSettings.balance, transactions, today).value : 0,
      submit: 'Kaydet',
      allowZero: true,
      allowNegative: true,
      onSubmit: (v) => setPlanSettings({ ...planSettings, balance: setBalance(v, transactions, localToday()) })
    });
  const withdraw = () =>
    setSheet({
      title: 'Nakit çektim',
      hint: 'Bankadan çektiğin tutarı yaz. Bankadan cebine geçer; elindeki toplam para değişmez, gider sayılmaz.',
      value: 0,
      submit: 'Cebime ekle',
      onSubmit: (v) => setPlanSettings({ ...planSettings, cash: setCash(pocket + v, transactions, localToday()) })
    });
  const editCash = () =>
    setSheet({
      title: 'Cebimdeki nakit',
      hint: 'Şu an yanında olan parayı say ve yaz. Toplam değişmez, yalnızca cep ve banka payı düzelir.',
      value: Math.max(0, pocket),
      submit: 'Kaydet',
      allowZero: true,
      onSubmit: (v) => setPlanSettings({ ...planSettings, cash: setCash(v, transactions, localToday()) })
    });
  const rows = (
    s.hasBalance
      ? [['Elindeki para', s.cash], ['Gelecek gelir', s.income], ['Ödenecekler', -s.due], ['Kartla harcadığın', -s.card]]
      : [['Bu ayın geliri', s.cash], ['Ödenen, harcanan, ayrılan', -s.other], ['Ödenecekler', -s.due], ['Kartla harcadığın', -s.card]]
  ).filter(([, v], n) => n === 0 || Math.abs(v as number) >= 0.5) as [string, number][];
  const pill = 'min-h-11 px-4 rounded-full bg-white/15 text-sm font-semibold';
  return (
    <section className="hero rounded-3xl text-white p-5" aria-label="Harcayabileceğin para">
      <h2 className="text-sm text-sky-100">{s.value < 0 ? `${monthLabel(s.until).split(' ')[0]} sonuna kadar eksik kalan` : `${monthLabel(s.until).split(' ')[0]} sonuna kadar harcayabilirsin`}</h2>
      <p className={`mt-1 text-[2.75rem] leading-tight font-bold tracking-tight tabular-nums ${s.value < 0 ? 'text-rose-300' : ''}`}>
        <CountUp value={Math.abs(s.value)} format={(v) => formatCurrency(Math.round(v), 'TRY')} />
      </p>
      <p className="text-sm text-sky-100 tabular-nums">{s.value < 0 ? 'Ödenecekler elindekinden fazla' : `günde yaklaşık ${signed(s.perDay)}`}</p>
      {!s.hasBalance && (
        <button type="button" onClick={editBalance} className="mt-3 w-full min-h-12 px-4 rounded-2xl bg-lime-300 text-sky-950 font-bold">
          Elindeki parayı yaz, rakam tam olsun
        </button>
      )}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-2 -mb-2 w-full min-h-11 flex items-center justify-between gap-2 border-t border-white/15 text-left text-sm">
        <span className="tabular-nums">{s.hasBalance ? <>Elinde <b>{exact(s.cash)}</b> var</> : 'Nasıl hesaplandı?'}</span>
        <ChevronDown className={`w-5 h-5 text-sky-200 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="pt-2 space-y-4">
          <dl className="space-y-1.5 text-sm tabular-nums">
            {rows.map(([label, v]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-sky-100">{label}</dt>
                <dd className="font-semibold">{signed(v)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 pt-1.5 border-t border-white/15 font-bold">
              <dt>{s.value < 0 ? 'Eksik' : 'Harcayabilirsin'}</dt>
              <dd>{signed(s.value)}</dd>
            </div>
          </dl>
          {s.card > 0 && <p className="text-xs text-sky-100">Kartla harcadığının parası ekstre gelince ödensin diye şimdiden ayrılır.</p>}
          {s.hasBalance && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={planSettings.cash ? editCash : withdraw} aria-label={`Cebimdeki nakit ${exact(pocket)}: düzelt`} className="min-w-0 rounded-2xl bg-white/10 px-3 py-2.5 text-left">
                  <span className="flex items-center gap-1.5 text-xs text-sky-100"><Banknote className="w-4 h-4 text-lime-300" /> Cebimde</span>
                  <span className="block font-bold tabular-nums">{exact(pocket)}</span>
                </button>
                <div className="min-w-0 rounded-2xl bg-white/10 px-3 py-2.5">
                  <span className="flex items-center gap-1.5 text-xs text-sky-100"><Landmark className="w-4 h-4 text-lime-300" /> Bankada</span>
                  <span className="block font-bold tabular-nums">{exact(s.cash - pocket)}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pb-1">
                <button type="button" onClick={editBalance} className={pill}>Elindeki parayı düzelt</button>
                <button type="button" onClick={withdraw} className={pill}>Nakit çektim</button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};

const Box: React.FC<{ icon: React.ElementType; color: string; title: string; value?: string; hint?: string; alert?: boolean; wide?: boolean; onClick: () => void }> = ({ icon: Icon, color, title, value, hint, alert, wide, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`min-w-0 rounded-3xl bg-white dark:bg-neutral-900 p-4 text-left active:scale-[0.98] transition-transform ${wide ? 'col-span-2 md:col-span-1 flex items-center md:flex-col md:items-start gap-3 md:gap-0' : 'flex flex-col items-start'}`}
  >
    <span className={`w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center ${color}`} aria-hidden="true">
      <Icon className="w-5.5 h-5.5" />
    </span>
    <span className={`block min-w-0 ${wide ? 'flex-1 md:mt-3' : 'mt-3'}`}>
      <span className="block text-sm font-semibold text-neutral-700 dark:text-neutral-300">{title}</span>
      {value && <span className="block text-xl font-bold tracking-tight tabular-nums truncate">{value}</span>}
      {hint && <span className={`block text-xs leading-snug ${alert ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-neutral-500'}`}>{hint}</span>}
    </span>
    {wide && <ChevronRight className="w-5 h-5 text-neutral-400 md:hidden" />}
  </button>
);

// Ana sayfa: ne kadar harcayabilirim, sırada hangi ödeme var, her bölüme tek dokunuş
export const HomeView: React.FC = () => {
  const { transactions, recurring, creditCards, installments, vehicles, planSettings, setSelectedMonth } = useBudget();
  const data = usePlanData();
  const drill = useDrill();
  const pay = usePayments();
  const net = useNetWorth();
  const now = monthKeyOf(new Date());
  const plans = useMemo(() => openPlans(data), [data]);
  const plan = plans[plans.length - 1];
  const current = useMemo(() => plans.find((p) => p.month === now) ?? buildMonthPlan(data, now), [plans, data, now]);
  const empty = recurring.length + installments.length + creditCards.length === 0;

  const rows = plans.flatMap((p) => groupItems(p.items).map((r) => ({ ...r, plan: p }))).sort((a, b) => a.items[0].date.localeCompare(b.items[0].date));
  const tile = (i: PlanItem) => (
    <IconTile text={i.kind === 'inst' ? `${i.title} ${i.group ?? ''}` : i.title} bank={i.kind === 'card' ? creditCards.find((c) => c.id === i.refId)?.bank : undefined} />
  );

  const year = Number(now.slice(0, 4));
  const carTotal = vehicles.reduce((s, v) => s + vehicleYear(transactions, v.id, year).total, 0);
  const carNext = recurring
    .filter((r) => r.active && r.type === 'expense' && r.months?.length && vehicles.some((v) => v.id === r.vehicleId))
    .map((r) => ({ r, next: nextPayment(r, transactions) }))
    .filter((x) => x.next)
    .sort((a, b) => a.next!.date.localeCompare(b.next!.date))[0];
  const cardDebt = creditCards.reduce((s, c) => s + c.currentDebt, 0);
  const newStatements = creditCards.filter((c) => c.currentDebt > 0 && c.statementCheckedKey !== lastStatementKey(c)).length;
  const bills = plan.items.filter((i) => i.kind !== 'card' && !i.done).reduce((s, i) => s + i.amount, 0);
  const savings = net.savings + net.goals;
  const go = (t: ActiveTab) => () => setActiveTab(t);

  return (
    <div className="stagger space-y-5 max-w-2xl lg:max-w-5xl mx-auto w-full text-neutral-900 dark:text-neutral-100">
      {empty ? <SetupCard /> : <Hero plans={plans} setSheet={pay.setSheet} />}

      {!empty && (
        <section aria-label="Sıradaki ödemeler">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-bold">Sıradaki ödemeler</h2>
            <button type="button" onClick={go('plan')} className="min-h-11 pl-3 flex items-center text-sm font-semibold text-sky-700 dark:text-sky-300">
              {rows.length > 3 ? `Tümü (${rows.length})` : 'Aylık plan'} <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {rows.length === 0 ? (
            <p className="rounded-3xl bg-white dark:bg-neutral-900 p-5 flex items-center gap-2 font-semibold"><Check className="w-5 h-5 text-emerald-600" /> Bekleyen ödeme yok.</p>
          ) : (
            <ul className="rounded-3xl bg-white dark:bg-neutral-900 px-5 divide-y divide-neutral-100 dark:divide-neutral-800">
              {rows.slice(0, 3).map(({ key, items, plan: p }) => {
                const i = items[0];
                const title = items.length > 1 ? i.group! : i.title;
                return (
                  <li key={`${p.month}-${key}`} className="py-3 flex items-center gap-3">
                    {items.length > 1 ? <IconTile text={title} /> : tile(i)}
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold leading-snug">{title}</span>
                      <span className="block text-xs text-neutral-500">
                        <PayWhen date={i.date} flexible={i.flexible} />
                        {items.length > 1 ? ` · ${items.length} taksit` : i.kind === 'card' ? (i.payFull ? ' · tamamı' : i.custom ? ' · planladığın' : i.estimated ? ' · tahmini asgari' : ' · asgari') : i.kind === 'rec' ? ' · kendiliğinden işlenir' : ''}
                      </span>
                    </span>
                    <b className="tabular-nums">{signed(items.reduce((s, x) => s + x.amount - x.paid, 0))}</b>
                    {i.kind !== 'rec' && (
                      <button type="button" aria-label={`${title} ödendi olarak işaretle`} onClick={() => pay.payRow(items, p)} className="shrink-0 -my-2 -mr-2 p-2">
                        <span className="block w-7 h-7 rounded-full border-2 border-neutral-300 dark:border-neutral-600" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <nav aria-label="Bölümler" className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Box
          icon={ArrowLeftRight} color="bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300" title="Harcamalar" value={signed(current.livingSpent)}
          hint={planSettings.livingBudget ? `bu ay, ${signed(planSettings.livingBudget)} bütçeden` : 'bu ay'} alert={!!planSettings.livingBudget && current.livingSpent > planSettings.livingBudget}
          onClick={() => {
            setSelectedMonth(now);
            drill();
          }}
        />
        <Box
          icon={Car} color="bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300" title="Araçlarım" value={vehicles.length ? signed(carTotal) : undefined}
          hint={!vehicles.length ? 'Yakıt, tamir, sigorta, MTV' : carNext ? `bu yıl · sırada ${carNext.r.vehicleKind ?? carNext.r.title}` : 'bu yıl'} onClick={go('vehicles')}
        />
        <Box
          icon={CreditCard} color="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" title="Kartlar" value={creditCards.length ? signed(cardDebt) : undefined}
          hint={!creditCards.length ? 'Kart ekle' : newStatements ? `${newStatements} yeni ekstre var` : 'toplam borç'} alert={newStatements > 0} onClick={go('cards')}
        />
        <Box icon={ReceiptText} color="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" title="Fatura & taksit" value={signed(bills)} hint="bu ay kalan" onClick={go('installments')} />
        <Box icon={PiggyBank} color="bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300" title="Birikim" value={savings >= 1 ? signed(savings) : undefined} hint="altın, döviz, hedefler" onClick={go('goals')} />
        <Box
          icon={CalendarCheck} color="bg-lime-200 text-lime-900 dark:bg-lime-950 dark:text-lime-300" title="Aylık plan"
          hint="hangi maaştan ne ödenecek, 12 ay" onClick={go('plan')}
        />
        <Box wide icon={BarChart3} color="bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" title="Raporlar" hint="Net durum, grafikler, kim ne harcadı" onClick={go('reports')} />
      </nav>
      {pay.sheet}
    </div>
  );
};
