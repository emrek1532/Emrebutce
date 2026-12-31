import { ask } from '../../utils/ask';
import React, { useMemo, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { Advice, buildAdvice, buildMonthPlan, defaultPlanMonth, flexibleDebts, forecast, PlanItem, SalaryPart, salaryPlan } from '../../utils/monthPlan';
import { budgetMonthOf, monthKeyOf } from '../../utils/budgetMonth';
import { formatCurrency } from '../../utils/currencies';
import { localToday } from '../../utils/quickEntry';
import { setActiveTab } from '../../utils/activeTab';
import { useDrill } from '../../utils/drill';
import { amountToRaw } from '../../utils/amountInput';
import { AmountField, AmountKeys } from '../common/AmountPad';
import { IconTile } from '../common/IconTile';
import { CountUp } from '../common/CountUp';
import { BalanceCard } from './BalanceCard';
import { currentBalance, currentCash, setBalance, setCash } from '../../utils/bankBalance';
import { CardPayPlan } from './CardPayPlan';
import { PayPlanner } from './PayPlanner';
import { MoneyBar } from './MoneyBar';
import { celebrate } from '../../utils/celebrate';
import { monthLabel } from '../common/MonthSwitcher';
import { Check, ChevronDown, CircleAlert, CircleCheck, Info, Pencil, TriangleAlert, X } from 'lucide-react';

const money = (v: number) => formatCurrency(Math.round(v), 'TRY');
const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const compact = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v) >= 1000 ? `${Math.round(Math.abs(v) / 1000)}b` : Math.round(Math.abs(v))}`;
const cardBox = 'rounded-3xl bg-white dark:bg-neutral-900 p-5';

interface SheetState {
  title: string;
  hint?: string;
  value: number;
  options?: { label: string; value: number }[];
  submit: string;
  allowZero?: boolean;
  allowNegative?: boolean; // eksi hesap (KMH) yazılabilir
  onSubmit: (v: number) => void;
}

// Tek tutar soran alttan açılan pencere (kart ödemesi, birikim, yaşam bütçesi)
const AmountSheet: React.FC<{ state: SheetState; onClose: () => void }> = ({ state, onClose }) => {
  const [raw, setRaw] = useState(amountToRaw(state.allowNegative ? Math.abs(state.value) : state.value));
  // İlk tuş önerilen tutarı siler, sonrakiler ekler
  const [fresh, setFresh] = useState(true);
  const [minus, setMinus] = useState(!!state.allowNegative && state.value < 0);
  const value = Number(raw || 0) * (minus ? -1 : 1);
  const ok = value > 0 || !!state.allowZero;
  const set = (v: string) => {
    setRaw(v);
    setFresh(false);
  };
  return (
    <div className="overlay z-50 bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label={state.title}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          state.onSubmit(value);
          onClose();
        }}
        className="w-full sm:max-w-md max-h-full overflow-y-auto bg-white dark:bg-neutral-900 rounded-t-3xl sm:rounded-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3 text-neutral-900 dark:text-neutral-100"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold">{state.title}</h3>
          <button type="button" onClick={onClose} aria-label="Kapat" className="p-2 -m-1 rounded-full text-neutral-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        {state.hint && <p className="text-sm text-neutral-600 dark:text-neutral-400">{state.hint}</p>}
        {state.options && (
          <div className="flex flex-wrap gap-2">
            {state.options.map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={value === o.value}
                onClick={() => {
                  setRaw(amountToRaw(o.value));
                  setFresh(true);
                }}
                className={`px-4 h-11 rounded-full text-sm font-semibold ${value === o.value ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
              >
                {o.label} · {money(o.value)}
              </button>
            ))}
          </div>
        )}
        <AmountField value={raw} onChange={set} />
        {state.allowNegative && (
          <label className="min-h-11 flex items-center gap-2.5 text-sm font-semibold">
            <input type="checkbox" checked={minus} onChange={(e) => setMinus(e.target.checked)} className="w-5 h-5 accent-sky-700" />
            Hesabım ekside{minus && value !== 0 ? ` (−${money(-value)})` : ''}
          </label>
        )}
        <AmountKeys value={fresh ? '' : raw} onChange={set} />
        <button type="submit" disabled={!ok} className="w-full h-12 rounded-2xl bg-lime-300 text-sky-950 font-bold disabled:opacity-50">
          {state.submit}
        </button>
      </form>
    </div>
  );
};

const TONES: Record<Advice['tone'], { icon: React.ElementType; color: string }> = {
  good: { icon: CircleCheck, color: 'text-emerald-600 dark:text-emerald-400' },
  warn: { icon: TriangleAlert, color: 'text-amber-600 dark:text-amber-400' },
  bad: { icon: CircleAlert, color: 'text-rose-600 dark:text-rose-400' },
  info: { icon: Info, color: 'text-sky-600 dark:text-sky-400' }
};

// Ana ekran: bu ay para yetiyor mu, ne yapmalı, sırada hangi ödeme var
export const PlanHome: React.FC = () => {
  const b = useBudget();
  const { transactions, recurring, installments, creditCards, planSettings, setPlanSettings, setSelectedMonth } = b;
  const drill = useDrill();
  const first = defaultPlanMonth();
  const [month, setMonth] = useState(first);
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  // null: henüz dokunulmadı, ilk öneri açık durur
  const [openAdvice, setOpenAdvice] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  // Açılışta yalnızca kalan para ve sıradaki ödemeler; gerisi dokununca açılır
  const [showDetail, setShowDetail] = useState(false);
  const [showAdvice, setShowAdvice] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [showParts, setShowParts] = useState(false); // ödemelerin türlere dağılımı
  const [showSalaries, setShowSalaries] = useState(false); // hangi ödeme hangi maaştan
  // Açılıp kapatılan maaşlar; dokunulmadıysa ödenecek kalemi olan her maaş açıktır
  const [salaryOpen, setSalaryOpen] = useState<Record<string, boolean>>({});
  const [showFlex, setShowFlex] = useState(false);
  const [sheet, setSheet] = useState<SheetState | null>(null);

  const data = useMemo(
    () => ({ transactions, recurring, installments, creditCards, livingBudget: planSettings.livingBudget, fullCards: planSettings.fullCards, myPlan: planSettings.myPlan }),
    [transactions, recurring, installments, creditCards, planSettings.livingBudget, planSettings.fullCards, planSettings.myPlan]
  );
  const months = useMemo(() => {
    const now = monthKeyOf(new Date());
    const list = forecast(data, first, 12);
    // Ay sonunda sonraki aya geçilir; bu ayın ödenmemiş kalemi varsa o da görünür
    const current = first === now ? null : buildMonthPlan(data, now);
    return current && current.duePending > 0 ? [current, ...list] : list;
  }, [data, first]);
  const plan = months.find((m) => m.month === month) ?? buildMonthPlan(data, month);
  // Bu ayın planına alınan günsüz borçlar ödemeler listesindedir
  const flex = flexibleDebts(data).filter((d) => !plan.items.some((i) => i.key === `inst-${d.id}`));
  const [planning, setPlanning] = useState(false);
  // Yalnızca içinde bulunulan ve planlanan ay işaretlenebilir; sonrası öngörüdür
  const payable = month <= first;
  // Gelecek aylarda yalnızca uyarılar: borç kapatma/birikim önerisi planlanan ay içindir
  const advice = useMemo(() => buildAdvice(data, plan).filter((a) => payable || a.id === 'gap' || a.id === 'timing'), [data, plan, payable]);
  const empty = recurring.length + installments.length + creditCards.length === 0;

  const editLiving = () =>
    setSheet({
      title: 'Aylık yaşam bütçesi',
      hint: 'Market, yakıt, elektrik, su, telefon, dışarıda yemek… Bir ayda yaklaşık ne gidiyorsa onu yaz. Sonra değiştirebilirsin.',
      value: planSettings.livingBudget,
      submit: 'Kaydet',
      allowZero: true,
      onSubmit: (v) => setPlanSettings({ ...planSettings, livingBudget: v })
    });
  const editBalance = () =>
    setSheet({
      title: 'Güncel bakiye',
      hint: 'Banka hesaplarındaki ve cebindeki paranın toplamını yaz; kart limitini ve birikimini katma. Sonraki gelir ve ödemeler kendiliğinden işlenir.',
      value: planSettings.balance ? currentBalance(planSettings.balance, transactions, localToday()).value : 0,
      submit: 'Kaydet',
      allowZero: true,
      allowNegative: true,
      onSubmit: (v) => setPlanSettings({ ...planSettings, balance: setBalance(v, transactions, localToday()) })
    });
  const pocket = currentCash(planSettings.cash, transactions, localToday());
  const withdraw = () =>
    setSheet({
      title: 'Nakit çektim',
      hint: 'Bankadan çektiğin tutarı yaz. Bankadan cebine geçer; güncel bakiyen değişmez, gider sayılmaz.',
      value: 0,
      submit: 'Cebime ekle',
      onSubmit: (v) => setPlanSettings({ ...planSettings, cash: setCash(pocket + v, transactions, localToday()) })
    });
  const editCash = () =>
    setSheet({
      title: 'Cebimdeki nakit',
      hint: 'Şu an yanında olan parayı say ve yaz. Güncel bakiyen değişmez, yalnızca cep ve banka payı düzelir.',
      value: Math.max(0, pocket),
      submit: 'Kaydet',
      allowZero: true,
      onSubmit: (v) => setPlanSettings({ ...planSettings, cash: setCash(v, transactions, localToday()) })
    });
  const payCard = (id: string, suggested?: number) => {
    const c = creditCards.find((x) => x.id === id);
    const item = plan.items.find((i) => i.key === `card-${id}`);
    if (!c) return;
    const min = item?.min ?? 0;
    const full = item?.full ?? c.currentDebt;
    setSheet({
      title: `${item?.title ?? `${c.bank} ${c.name}`} ödemesi`,
      hint: item?.estimated
        ? 'Bu ayın ekstresi henüz kesilmedi, tutarlar tahmindir. Bankadaki gerçek tutarı yaz.'
        : 'Bankadan ödediğin tutarı yaz; kartın borcu düşer.',
      value: suggested ?? (item && !item.done ? Math.max(0, item.amount - item.paid) : 0),
      options: [...(min > 0 ? [{ label: 'Asgari', value: Math.round(min * 100) / 100 }] : []), ...(full > min ? [{ label: 'Tamamı', value: full }] : [])],
      submit: 'Ödedim',
      onSubmit: (v) => {
        b.payCardDebt(id, v, true, month);
        celebrate();
      }
    });
  };
  const save = (amount: number) =>
    setSheet({
      title: 'Birikime ayır',
      hint: 'Altın, döviz ya da hesap: ayırdığın tutarı yaz. Bu ayın harcanabilir parasından düşer, Birikim sekmesinde görünür; oradan silebilirsin.',
      value: amount,
      submit: 'Ayırdım',
      onSubmit: (v) =>
        b.addTransaction({
          type: 'saving', amount: v, currency: 'TRY', category: 'Birikim', member: b.familyMembers[0]?.name || 'Ortak', date: localToday(),
          budgetMonth: month !== monthKeyOf(new Date()) ? month : undefined, description: 'Aylık birikim', paymentMethod: 'Havale/EFT'
        })
    });
  const payFlexible = async (id: string) => {
    const d = installments.find((i) => i.id === id);
    if (d && (await ask(`${d.title}: ${money(d.monthlyAmount)} ödendi olarak işaretlensin mi?`, 'Ödendi'))) markPaid([id]);
  };
  const markPaid = (ids: string[]) => {
    ids.forEach((id) => b.markInstallmentPaid(id, undefined, month));
    celebrate();
  };
  const act = (a: NonNullable<Advice['action']>) => {
    if (a.kind === 'setLiving') editLiving();
    else if (a.kind === 'payCard') payCard(a.id, a.amount);
    else if (a.kind === 'save') save(a.amount);
    else payFlexible(a.id);
  };
  const actionLabel = (a: NonNullable<Advice['action']>) => ({ setLiving: 'Bütçeyi yaz', payCard: 'Ödedim', save: 'Ayır', payFlexible: 'Ödedim' })[a.kind];

  const toggle = async (i: PlanItem) => {
    if (i.kind === 'card') return payCard(i.refId);
    if (i.kind === 'rec') return;
    if (!i.done) return markPaid([i.refId]);
    const tx = transactions.find((t) => t.installmentInfo?.installmentId === i.refId && budgetMonthOf(t) === month);
    if (tx && (await ask(`${i.title} ödemesi geri alınsın mı?`, 'Geri al', true))) b.deleteTransaction(tx.id);
  };

  // Aynı yere aynı gün ödenen taksitler tek satırda toplanır
  const rows = useMemo(() => {
    const map = new Map<string, PlanItem[]>();
    for (const i of plan.items) {
      if (i.done) continue;
      const k = i.kind === 'inst' && i.group ? `${i.group}|${i.date}` : i.key;
      map.set(k, [...(map.get(k) ?? []), i]);
    }
    return [...map.entries()].map(([key, items]) => ({ key, items }));
  }, [plan.items]);

  // Günü belli olmayan borcu bir maaşa yazar ya da aydan çıkarır (null)
  const pickSalary = (key: string, salaryId: string | null) => {
    const mine = planSettings.myPlan?.[month] ?? { salary: {} };
    const salary = { ...mine.salary };
    if (salaryId) salary[key] = salaryId;
    else delete salary[key];
    const myPlan = { ...planSettings.myPlan, [month]: { ...mine, salary } };
    if (Object.keys(salary).length === 0) delete myPlan[month];
    setPlanSettings({ ...planSettings, myPlan });
  };

  const circle = (done: boolean, label: string, onClick: () => void, auto = false) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={done}
      disabled={!payable || auto}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="shrink-0 -my-2 -mr-2 p-2 disabled:opacity-40"
    >
      <span className={`w-7 h-7 rounded-full border-2 flex items-center justify-center ${done ? 'bg-sky-600 border-sky-600 text-white' : 'border-neutral-300 dark:border-neutral-600'}`}>
        {done && <Check className="w-4 h-4" strokeWidth={3} />}
      </span>
    </button>
  );
  const sub = (i: PlanItem) =>
    [
      i.note,
      i.kind === 'card' ? (i.payFull ? (i.done ? 'tamamı ödendi' : i.estimated ? 'tahmini, tamamı' : 'ekstrenin tamamı') : i.custom ? (i.done ? 'planladığın ödendi' : 'planladığın tutar') : i.done ? 'asgari ödendi' : i.estimated ? 'tahmini asgari' : `asgari · ekstre ${money(i.full ?? 0)}`) : null,
      i.kind === 'rec' && !i.done ? 'kendiliğinden işlenir' : null
    ]
      .filter(Boolean)
      .join(' · ');
  // Yaklaşan ve geçen günler yazıyla: "bugün", "yarın", "2 gün geçti"
  const when = (d: string, flexible = false) => {
    const left = Math.round((new Date(`${d}T00:00:00`).getTime() - new Date(`${localToday()}T00:00:00`).getTime()) / 86400000);
    if (flexible) return <span>günü belli değil</span>;
    const date = `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
    const text = left < 0 ? `${-left} gün geçti` : left === 0 ? 'bugün' : left === 1 ? 'yarın' : left <= 7 ? `${date}, ${left} gün` : date;
    return <b className={`font-semibold ${left <= 1 ? 'text-rose-600 dark:text-rose-400' : 'text-neutral-700 dark:text-neutral-300'}`}>{text}</b>;
  };
  const tile = (i: PlanItem) => (
    <IconTile text={i.kind === 'inst' ? `${i.title} ${installments.find((d) => d.id === i.refId)?.creditor ?? ''}` : i.title} bank={i.kind === 'card' ? creditCards.find((c) => c.id === i.refId)?.bank : undefined} />
  );
  // share: ödemenin yalnızca bir kısmı bu maaştan çıkıyorsa o kısım
  const line = (i: PlanItem, nested = false, share?: SalaryPart) => (
    <li key={i.key} className="flex items-center gap-3 py-3">
      {nested ? <span className="w-10 shrink-0" /> : tile(i)}
      <span className="flex-1 min-w-0">
        <span className="block font-semibold leading-snug">{i.title}</span>
        <span className="block text-xs text-neutral-500">
          {!nested && !i.done && when(i.date, i.flexible)}
          {!nested && !i.done && sub(i) ? ' · ' : ''}
          {sub(i)}
        </span>
        {share && share.amount < i.amount - 0.5 && <span className="block text-xs font-semibold text-sky-700 dark:text-sky-300">toplam {money(i.amount)}, bu kadarı bu maaştan</span>}
        {i.flexible && !i.done && payable && (
          <button type="button" onClick={() => pickSalary(i.key, null)} className="min-h-9 text-xs font-semibold text-sky-700 dark:text-sky-300">
            Bu aydan çıkar
          </button>
        )}
        {share?.late && <span className="block text-xs text-amber-700 dark:text-amber-400">son günü bu maaştan önce</span>}
      </span>
      <span className="font-bold tabular-nums">{money(share?.amount ?? i.amount)}</span>
      {circle(i.done, i.done ? `${i.title} ödendi, geri al` : `${i.title} ödendi olarak işaretle`, () => toggle(i), i.kind === 'rec')}
    </li>
  );

  if (empty)
    return (
      <div className={`${cardBox} max-w-2xl mx-auto space-y-3 text-neutral-900 dark:text-neutral-100`}>
        <h2 className="text-lg font-bold">Planını kuralım</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Maaşını, düzenli giderlerini, taksitlerini ve kartlarını bir kez gir. Cebim her ay paranın yetip yetmediğini, neyi ne kadar ödeyeceğini ve ne kadar
          ayırabileceğini söyler.
        </p>
        <label className="block w-full py-3.5 rounded-2xl bg-sky-600 text-white text-center font-bold cursor-pointer focus-within:ring-2 focus-within:ring-sky-300">
          Kurulum dosyamı yükle
          <input
            type="file"
            className="sr-only"
            onChange={async (e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              if (file) await b.importVaultBackup(file);
              input.value = '';
            }}
          />
        </label>
        <p className="text-xs text-neutral-500">Sana gönderilen "cebim-kurulum.json" dosyasını önce telefonuna indir, sonra buradan seç. Dosyan yoksa elle başla:</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setActiveTab('installments')} className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm font-semibold">Maaş ve borç ekle</button>
          <button type="button" onClick={() => setActiveTab('cards')} className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-sm font-semibold">Kart ekle</button>
        </div>
      </div>
    );

  const visible = showAll ? rows : rows.slice(0, 3);
  const rowSum = (items: PlanItem[]) => items.reduce((s, i) => s + i.amount, 0);
  const payRow = async (items: PlanItem[]) => {
    if (items.length === 1) return toggle(items[0]);
    if ((await ask(`${items[0].group}: ${items.length} taksit (${money(rowSum(items))}) ödendi olarak işaretlensin mi?`, 'Ödendi')))
      markPaid(items.map((i) => i.refId));
  };
  // Tek ödeme ya da aynı yere giden taksitlerin açılır satırı
  const payLine = ({ key, items, shares }: { key: string; items: PlanItem[]; shares?: SalaryPart[] }) => {
    const shareOf = (i: PlanItem) => shares?.find((p) => p.item.key === i.key);
    if (items.length === 1) return line(items[0], false, shareOf(items[0]));
    const openKey = shares ? `${key}|${shares[0].amount}` : key;
    const open = openGroups.includes(openKey);
    const total = shares ? shares.reduce((t, p) => t + p.amount, 0) : rowSum(items);
    return (
      <li key={key}>
        <div className="flex items-center gap-3 py-3">
          <IconTile text={items[0].group ?? ''} />
          <button type="button" aria-expanded={open} onClick={() => setOpenGroups(open ? openGroups.filter((k) => k !== openKey) : [...openGroups, openKey])} className="flex-1 min-w-0 flex items-center gap-3 text-left">
            <span className="flex-1 min-w-0">
              <span className="block font-semibold leading-snug">{items[0].group}</span>
              <span className="flex items-center gap-1 text-xs text-neutral-500">
                {when(items[0].date)} · {items.length} taksit <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
              </span>
              {total < rowSum(items) - 0.5 && <span className="block text-xs font-semibold text-sky-700 dark:text-sky-300">toplam {money(rowSum(items))}, bu kadarı bu maaştan</span>}
              {shares?.some((p) => p.late) && <span className="block text-xs text-amber-700 dark:text-amber-400">son günü bu maaştan önce</span>}
            </span>
            <span className="font-bold tabular-nums">{money(total)}</span>
          </button>
          {circle(false, `${items[0].group}: hepsini ödendi işaretle`, () => payRow(items))}
        </div>
        {open && <ul className="mb-2">{items.map((i) => line(i, true, shareOf(i)))}</ul>}
      </li>
    );
  };
  const done = plan.items.filter((i) => i.done);
  const { salaries, uncovered, manual } = salaryPlan(plan, planSettings.myPlan?.[month]);
  const signed = (v: number) => `${Math.round(v) < 0 ? '−' : ''}${money(Math.abs(v))}`;
  // Maaşın ödenmemiş parçaları; aynı yere aynı gün gidenler ana listedeki gibi toplanır
  const partRows = (list: SalaryPart[]) =>
    rows
      .map((r) => ({ key: r.key, shares: list.filter((p) => r.items.some((i) => i.key === p.item.key)) }))
      .filter((r) => r.shares.length > 0)
      .map((r) => ({ ...r, items: r.shares.map((p) => p.item) }));
  const sumRow = (label: string, v: number, bold = false) => (
    <div key={label} className={`flex justify-between gap-3 ${bold ? 'font-bold' : ''}`}>
      <dt className={bold ? '' : 'text-neutral-500'}>{label}</dt>
      <dd className={bold && v < 0 ? 'text-rose-600 dark:text-rose-400' : ''}>{signed(v)}</dd>
    </div>
  );
  // Bir maaş ve ondan çıkacak ödemeler
  const salaryBlock = (s: { id: string; title: string; info: string; parts: SalaryPart[]; left: number | null }) => {
    const list = partRows(s.parts);
    const open = salaryOpen[s.id] ?? list.length > 0;
    const paid = s.parts.reduce((t, p) => t + (p.item.done ? p.amount : 0), 0);
    const out = s.parts.reduce((t, p) => t + p.amount, 0);
    const kinds = (['inst', 'card', 'rec'] as const)
      .map((k) => ({ k, parts: s.parts.filter((p) => p.item.kind === k) }))
      .filter((g) => g.parts.length > 0);
    return (
      <li key={s.id} className="rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 px-4">
        <button type="button" aria-expanded={open} onClick={() => setSalaryOpen({ ...salaryOpen, [s.id]: !open })} className="w-full py-3 flex items-center gap-3 text-left">
          <span className="flex-1 min-w-0">
            <span className="block font-bold leading-snug">{s.title}</span>
            <span className="block text-xs text-neutral-500 tabular-nums">{s.info}</span>
            {kinds.length > 0 && (
              <span className="block text-xs text-neutral-500 tabular-nums">
                {kinds.map((g) => `${g.parts.length} ${{ inst: 'taksit', card: 'kart', rec: 'düzenli gider' }[g.k]}`).join(' · ')}
                {paid > 0 && ` · ${money(paid)} ödendi`}
              </span>
            )}
          </span>
          <span className="text-right">
            <span className="block text-xs text-neutral-500">{s.left === null ? (manual ? 'toplam' : 'eksik') : s.left <= -1 ? 'eksik' : s.left < 1 ? '' : 'kalır'}</span>
            <span className={`block font-bold tabular-nums ${(s.left === null && !manual) || (s.left !== null && s.left <= -1) ? 'text-rose-600 dark:text-rose-400' : s.left === null || s.left < 1 ? 'text-neutral-500' : 'text-emerald-700 dark:text-emerald-400'}`}>
              {s.left === null ? money(out) : s.left <= -1 ? money(-s.left) : s.left < 1 ? 'hepsi gider' : money(s.left)}
            </span>
          </span>
          <ChevronDown className={`w-4 h-4 shrink-0 text-neutral-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && (
          <div className="pb-3">
            {list.length > 0 ? (
              <ul className="divide-y divide-neutral-200 dark:divide-neutral-700">{list.map(payLine)}</ul>
            ) : (
              <p className="py-2 text-sm text-neutral-500">{s.parts.length > 0 ? 'Bu maaştan çıkacak ödemeler tamam.' : 'Bu maaşa ödeme kalmadı.'}</p>
            )}
            <dl className="mt-1 pt-2 border-t border-neutral-200 dark:border-neutral-700 text-sm space-y-1 tabular-nums">
              {kinds.map((g) => sumRow({ inst: 'Taksitler', card: 'Kartlar', rec: 'Düzenli giderler' }[g.k], -g.parts.reduce((t, p) => t + p.amount, 0)))}
              {s.left !== null && sumRow('Bu maaştan kalan', s.left, true)}
            </dl>
          </div>
        )}
      </li>
    );
  };
  const verdict = plan.free < 0 ? 'Para yetmiyor' : planSettings.livingBudget ? 'Para yetiyor' : 'Ödemelere yetiyor';
  const peak = Math.max(1, ...months.map((m) => Math.abs(m.free)));
  const kindSum = (k: PlanItem['kind']) => plan.items.reduce((s, i) => s + (i.kind === k ? i.amount : 0), 0);
  const payParts = [
    { label: 'Taksitler', value: kindSum('inst') },
    { label: 'Kartlar', value: kindSum('card') },
    { label: 'Düzenli giderler', value: kindSum('rec') },
    { label: 'Diğer borçlar', value: plan.otherPaid }
  ].filter((x) => x.value > 0);
  // Çubuğun parçaları; toplamları gelire eşittir (para yetmiyorsa giderlerin toplamına)
  const groups: { label: string; value: number; color: string; tap?: () => void }[] = [
    { label: 'Ödemeler', value: payParts.reduce((t, x) => t + x.value, 0), color: '#38bdf8', tap: () => setShowParts(!showParts) },
    { label: 'Yaşam', value: plan.living, color: '#fbbf24', tap: payable ? editLiving : undefined },
    { label: 'Birikim', value: plan.saved, color: '#f472b6', tap: payable ? () => (plan.saved > 0 ? setActiveTab('goals') : save(0)) : undefined }
  ];
  const donePct = plan.items.length ? (done.length / plan.items.length) * 100 : 0;

  return (
    <div className="max-w-2xl lg:max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-5 items-start text-neutral-900 dark:text-neutral-100">
      <div className="stagger contents lg:grid lg:gap-5 min-w-0">
      <BalanceCard balance={planSettings.balance} transactions={transactions} pending={months.filter((m) => m.month <= first)} onEdit={editBalance} cash={planSettings.cash} onWithdraw={withdraw} onEditCash={editCash} />
      {/* Ayın cevabı: kalan para, çubuk + 12 ay */}
      <section className="hero order-1 rounded-3xl text-white overflow-hidden">
        <div className="px-5 pt-5">
          <p className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-sky-100">{monthLabel(month)}</span>
            <span className={`px-3 py-1 rounded-full font-semibold ${plan.free < 0 ? 'bg-rose-300 text-rose-950' : 'bg-lime-300 text-sky-950'}`}>{verdict}</span>
          </p>
          <p className="mt-3 text-sm text-sky-100">{plan.free < 0 ? 'Eksik kalıyor' : 'Sana kalan'}</p>
          <p className={`text-4xl font-bold tracking-tight tabular-nums ${plan.free < 0 ? 'text-rose-300' : ''}`}>
            <CountUp value={plan.free} format={(v) => `${Math.round(v) < 0 ? '−' : ''}${money(Math.abs(v))}`} />
          </p>
          <p className="text-sm text-sky-100 tabular-nums">
            {money(plan.income)} gelirden, {planSettings.livingBudget ? 'her şey çıktıktan sonra' : 'ödemelerden sonra; market ve yakıt bundan'}
          </p>
          <MoneyBar parts={[...groups, { label: 'Kalan', value: plan.free, color: 'var(--color-lime-300)' }]} />
          <ul className="mt-2 divide-y divide-white/10">
            {groups.map((g) => (
              <li key={g.label}>
                <button
                  type="button"
                  disabled={!g.tap}
                  onClick={g.tap}
                  aria-expanded={g.label === 'Ödemeler' ? showParts : undefined}
                  aria-label={g.label === 'Ödemeler' ? undefined : g.label === 'Birikim' && g.value > 0 ? 'Birikimi gör' : `${g.label} tutarını gir`}
                  className="w-full min-h-11 flex items-center gap-2.5 text-left text-sm"
                >
                  <i className="w-2.5 h-2.5 shrink-0 rounded-full" style={{ background: g.color }} />
                  <span className="flex-1">{g.label}</span>
                  <b className="text-base tabular-nums">{g.value > 0 ? money(g.value) : g.label === 'Yaşam' ? 'Tutar yaz' : g.label === 'Birikim' ? 'Ayır' : money(0)}</b>
                  {g.label === 'Ödemeler' ? (
                    <ChevronDown className={`w-4 h-4 text-sky-200 transition-transform ${showParts ? 'rotate-180' : ''}`} />
                  ) : g.tap ? (
                    <Pencil className="w-4 h-4 p-px text-sky-200" />
                  ) : (
                    <span className="w-4" />
                  )}
                </button>
                {g.label === 'Ödemeler' && showParts && (
                  <dl className="pl-5 pr-6 pb-3 space-y-1 text-sm text-sky-100 tabular-nums">
                    {payParts.map((x) => (
                      <div key={x.label} className="flex justify-between gap-3">
                        <dt>{x.label}</dt>
                        <dd>{money(x.value)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            ))}
          </ul>
          <div className="pb-2 flex justify-center text-sm">
            <button type="button" aria-expanded={showDetail} onClick={() => setShowDetail(!showDetail)} className="min-h-11 flex items-center gap-1 font-semibold text-sky-200">
              {showDetail ? '12 ayı kapat' : '12 ayı gör'} <ChevronDown className={`w-4 h-4 transition-transform ${showDetail ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {showDetail && (
        <div className="flex gap-1 overflow-x-auto no-scrollbar px-3 pb-4" role="tablist" aria-label="Aylar">
          {months.map((m) => {
            const active = m.month === month;
            return (
              <button
                key={m.month}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${monthLabel(m.month)}: ${m.free < 0 ? 'eksik' : 'boşta'} ${money(Math.abs(m.free))}`}
                onClick={() => setMonth(m.month)}
                className={`flex-1 min-w-12 rounded-2xl pt-2 pb-2 flex flex-col items-center gap-1 ${active ? 'bg-white/10' : ''}`}
              >
                <span className="h-14 w-full flex items-end justify-center">
                  <span
                    className={`w-6 rounded-md bar-grow ${m.free < 0 ? 'bg-rose-500' : active ? 'bg-lime-300' : 'bg-sky-500'}`}
                    style={{ height: `${Math.max(8, (Math.abs(m.free) / peak) * 100)}%` }}
                  />
                </span>
                <span className={`text-xs tabular-nums ${m.free < 0 ? 'text-rose-300 font-semibold' : active ? 'font-semibold' : 'text-sky-200'}`}>{compact(m.free)}</span>
                <span className={`text-xs ${active ? 'font-bold' : 'text-sky-200'}`}>{MONTHS[Number(m.month.slice(5)) - 1]}</span>
              </button>
            );
          })}
        </div>

        )}
      </section>

      {advice.length > 0 && (
        <section className={`${cardBox} pb-2 order-3`}>
          <h2 className="font-bold">Ne yapmalısın?</h2>
          <ul className="mt-1 divide-y divide-neutral-100 dark:divide-neutral-800">
            {(showAdvice ? advice : advice.slice(0, 1)).map((a, n) => {
              const { icon: Icon, color } = TONES[a.tone];
              const open = openAdvice === null ? false : openAdvice === a.id;
              return (
                <li key={a.id} className="py-1.5">
                  <div className="flex items-center gap-3">
                    <button type="button" aria-expanded={open} onClick={() => setOpenAdvice(open ? '' : a.id)} className="flex-1 min-w-0 min-h-11 flex items-center gap-3 text-left">
                      <Icon className={`w-5 h-5 shrink-0 ${color}`} />
                      <span className="flex-1 min-w-0 font-semibold leading-snug">{a.title}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 text-neutral-400 ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {a.action && (payable || a.action.kind === 'setLiving') && (
                      <button type="button" onClick={() => act(a.action!)} className="shrink-0 px-4 min-h-11 rounded-full bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-100 text-sm font-semibold">
                        {actionLabel(a.action)}
                      </button>
                    )}
                  </div>
                  {open && <p className="pl-8 pt-0.5 pb-2 text-sm text-neutral-600 dark:text-neutral-400">{a.text}</p>}
                </li>
              );
            })}
          </ul>
          {advice.length > 1 && (
            <button type="button" aria-expanded={showAdvice} onClick={() => setShowAdvice(!showAdvice)} className="min-h-11 text-sm font-semibold text-sky-700 dark:text-sky-300">
              {showAdvice ? 'Daha az göster' : `${advice.length - 1} öneri daha`}
            </button>
          )}
        </section>
      )}

      </div>
      <div className="stagger contents lg:grid lg:gap-5 min-w-0">
      {plan.living > 0 && month === monthKeyOf(new Date()) && (
        <button
          type="button"
          onClick={() => {
            setSelectedMonth(month);
            drill({ type: 'expense' });
          }}
          className={`${cardBox} order-4 w-full text-left`}
        >
          <span className="flex justify-between">
            <b>Yaşam bütçesi</b>
            <span className="tabular-nums">
              {money(plan.livingSpent)} / {money(plan.living)}
            </span>
          </span>
          <span className="block mt-2.5 h-3 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
            <span className={`block h-full rounded-full ${plan.livingSpent > planSettings.livingBudget ? 'bg-rose-500' : 'bg-sky-600'}`} style={{ width: `${Math.min(100, (plan.livingSpent / plan.living) * 100)}%` }} />
          </span>
          <span className="block mt-2 text-sm text-neutral-500">Harcamaları gör</span>
        </button>
      )}

      <section className={`${cardBox} order-2`} aria-label="Ödemeler">
        <div className="flex items-center justify-between gap-3">
          <span>
            <h2 className="text-lg font-bold">Ödemeler</h2>
            <span className="block text-sm text-neutral-500 dark:text-neutral-400 tabular-nums">{plan.duePending > 0 ? `kalan ${money(plan.duePending)}` : 'hepsi tamam'}</span>
          </span>
          {salaries.length > 0 && month >= monthKeyOf(new Date()) && (
            <button type="button" onClick={() => setPlanning(true)} className="shrink-0 px-4 min-h-11 rounded-full bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-100 text-sm font-semibold">
              {manual ? 'Planımı düzenle' : 'Kendim planla'}
            </button>
          )}
        </div>
        {done.length > 0 && (
          <div className="mt-3 h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden" aria-hidden="true">
            <div className="h-full rounded-full bg-sky-600 transition-[width] duration-700" style={{ width: `${donePct}%` }} />
          </div>
        )}
        {!payable && <p className="mt-1 text-xs text-neutral-500">Öngörü: tamamını seçmediğin kartlarda asgari ödeyeceğin ve yeni borç yapmayacağın varsayıldı.</p>}
        {/* Önce sıradaki ödemeler; istenirse maaşlara dağılımı */}
        <ul className="mt-1 divide-y divide-neutral-100 dark:divide-neutral-800">{!showSalaries && visible.map((r) => payLine(r))}</ul>
        {showSalaries && salaries.length > 0 && (
          <>
            <ul className="mt-3 space-y-2">
              {salaries.map((x) =>
                salaryBlock({ ...x, info: `${Number(x.date.slice(8))} ${MONTHS[Number(x.date.slice(5, 7)) - 1]} · ${money(x.amount)} ${x.received ? 'geldi' : 'bekleniyor'}` })
              )}
              {uncovered.length > 0 && salaryBlock({ id: 'uncovered', title: manual ? 'Planına almadıkların' : 'Maaşların yetmediği', info: manual ? 'hangi maaştan ödeneceğini seçmedin' : 'bu ödemelere para kalmıyor', parts: uncovered, left: null })}
            </ul>
            <dl className="mt-3 px-4 text-sm space-y-1 tabular-nums">
              {sumRow('Bütün ödemelerden sonra', plan.income - plan.due)}
              {plan.living > 0 && sumRow('Yaşam bütçesi', -plan.living)}
              {plan.otherPaid + plan.saved > 0 && sumRow('Diğer borç ve birikim', -(plan.otherPaid + plan.saved))}
              {sumRow(plan.free < 0 ? 'Eksik' : 'Sana kalan', plan.free, true)}
            </dl>
          </>
        )}
        {!showSalaries && rows.length > 3 && (
          <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)} className="w-full min-h-11 text-sm font-semibold text-sky-700 dark:text-sky-300">
            {showAll ? 'Daha az göster' : `Tümünü göster (${rows.length - 3} ödeme daha)`}
          </button>
        )}
        {salaries.length > 0 && rows.length > 0 && (
          <button type="button" aria-expanded={showSalaries} onClick={() => setShowSalaries(!showSalaries)} className="w-full min-h-11 text-sm font-semibold text-sky-700 dark:text-sky-300">
            {showSalaries ? 'Sade listeye dön' : 'Hangi maaştan ödenecek?'}
          </button>
        )}
        {plan.items.length === 0 && <p className="py-3 text-sm text-neutral-500">Bu ay ödeme görünmüyor.</p>}
        {done.length > 0 && (
          <>
            <button
              type="button"
              aria-expanded={showDone}
              onClick={() => setShowDone(!showDone)}
              className="mt-1 w-full min-h-11 px-4 rounded-2xl bg-sky-50 dark:bg-neutral-800 text-sky-800 dark:text-sky-200 flex items-center gap-2 text-sm font-semibold"
            >
              <Check className="w-4 h-4" strokeWidth={3} />
              <span className="flex-1 text-left">
                {done.length} ödendi · {money(done.reduce((s, i) => s + i.amount, 0))}
              </span>
              <ChevronDown className={`w-4 h-4 ${showDone ? 'rotate-180' : ''}`} />
            </button>
            {showDone && <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">{done.map((i) => line(i))}</ul>}
          </>
        )}
      </section>

      {plan.month >= monthKeyOf(new Date()) && (
        <CardPayPlan data={data} month={month} onChange={(fullCards) => {
            // Buradan yapılan seçim, planda elle yazılan kart tutarlarının yerine geçer
            const mine = planSettings.myPlan?.[month];
            setPlanSettings({ ...planSettings, fullCards, ...(mine?.cards ? { myPlan: { ...planSettings.myPlan, [month]: { salary: mine.salary } } } : {}) });
          }} />
      )}

      {flex.length > 0 && payable && (
        <section className={`${cardBox} order-5`}>
          <button type="button" aria-expanded={showFlex} onClick={() => setShowFlex(!showFlex)} className="w-full flex items-center gap-3 text-left">
            <span className="flex-1">
              <span className="block font-bold">Günü belli olmayan borçlar</span>
              <span className="block text-sm text-neutral-500 tabular-nums">
                {flex.length} borç · {money(flex.reduce((s, i) => s + i.monthlyAmount, 0))} · hesaba dahil değil
              </span>
            </span>
            <ChevronDown className={`w-5 h-5 text-neutral-400 ${showFlex ? 'rotate-180' : ''}`} />
          </button>
          {showFlex && (
          <ul className="mt-2 divide-y divide-neutral-100 dark:divide-neutral-800">
            {flex.map((d) => (
              <li key={d.id} className="py-3">
                <div className="flex items-center gap-3">
                <IconTile text={`${d.title} ${d.creditor} borç`} />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold">{d.title}</span>
                  {d.notes && <span className="block text-xs text-neutral-500">{d.notes}</span>}
                </span>
                <span className="font-bold tabular-nums">{money(d.monthlyAmount)}</span>
                {circle(false, `${d.title} ödendi olarak işaretle`, () => payFlexible(d.id))}
                </div>
                {salaries.length > 0 && (
                  <div className="mt-2 pl-[3.25rem] flex flex-wrap items-center gap-2">
                    <span className="w-full text-xs text-neutral-500">Bu ay ödeyeceksen hangi maaştan düşsün?</span>
                    {salaries.map((s) => {
                      const after = s.left - d.monthlyAmount;
                      return (
                        <button key={s.id} type="button" onClick={() => pickSalary(`inst-${d.id}`, s.id)} className="min-h-11 px-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-left text-xs">
                          <span className="block font-semibold">{s.title}</span>
                          {manual && <span className={`block tabular-nums ${after < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-neutral-500'}`}>{after < 0 ? `${money(-after)} eksik kalır` : `${money(after)} kalır`}</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ul>
          )}
        </section>
      )}

      </div>

      {planning && (
        <PayPlanner data={data} plan={plan} onClose={() => setPlanning(false)} onSave={(v) => { setPlanSettings({ ...planSettings, ...v }); setShowSalaries(true); }} />
      )}
      {sheet && <AmountSheet state={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
};
