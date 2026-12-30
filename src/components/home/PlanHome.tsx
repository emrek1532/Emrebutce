import React, { useMemo, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { Advice, buildAdvice, buildMonthPlan, defaultPlanMonth, flexibleDebts, forecast, PlanItem } from '../../utils/monthPlan';
import { budgetMonthOf, monthKeyOf } from '../../utils/budgetMonth';
import { formatCurrency } from '../../utils/currencies';
import { localToday } from '../../utils/quickEntry';
import { setActiveTab } from '../../utils/activeTab';
import { useDrill } from '../../utils/drill';
import { amountToRaw } from '../../utils/amountInput';
import { AmountField, AmountKeys } from '../common/AmountPad';
import { IconTile } from '../common/IconTile';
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
  onSubmit: (v: number) => void;
}

// Tek tutar soran alttan açılan pencere (kart ödemesi, birikim, yaşam bütçesi)
const AmountSheet: React.FC<{ state: SheetState; onClose: () => void }> = ({ state, onClose }) => {
  const [raw, setRaw] = useState(amountToRaw(state.value));
  // İlk tuş önerilen tutarı siler, sonrakiler ekler
  const [fresh, setFresh] = useState(true);
  const value = Number(raw || 0);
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
  const [showFlex, setShowFlex] = useState(false);
  const [sheet, setSheet] = useState<SheetState | null>(null);

  const data = useMemo(
    () => ({ transactions, recurring, installments, creditCards, livingBudget: planSettings.livingBudget }),
    [transactions, recurring, installments, creditCards, planSettings.livingBudget]
  );
  const months = useMemo(() => {
    const now = monthKeyOf(new Date());
    const list = forecast(data, first, 12);
    // Ay sonunda sonraki aya geçilir; bu ayın ödenmemiş kalemi varsa o da görünür
    const current = first === now ? null : buildMonthPlan(data, now);
    return current && current.duePending > 0 ? [current, ...list] : list;
  }, [data, first]);
  const plan = months.find((m) => m.month === month) ?? buildMonthPlan(data, month);
  const flex = flexibleDebts(data);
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
  const payCard = (id: string, suggested?: number) => {
    const c = creditCards.find((x) => x.id === id);
    const item = plan.items.find((i) => i.key === `card-${id}`);
    if (!c) return;
    const min = item && !item.done ? Math.max(0, item.amount - item.paid) : 0;
    const full = item?.full ?? c.currentDebt;
    setSheet({
      title: `${item?.title ?? `${c.bank} ${c.name}`} ödemesi`,
      hint: item?.estimated
        ? 'Bu ayın ekstresi henüz kesilmedi, tutarlar tahmindir. Bankadaki gerçek tutarı yaz.'
        : 'Bankadan ödediğin tutarı yaz; kartın borcu düşer.',
      value: suggested ?? min,
      options: [...(min > 0 ? [{ label: 'Asgari', value: Math.round(min * 100) / 100 }] : []), ...(full > min ? [{ label: 'Tamamı', value: full }] : [])],
      submit: 'Ödedim',
      onSubmit: (v) => b.payCardDebt(id, v, true, month)
    });
  };
  const save = (amount: number) =>
    setSheet({
      title: 'Birikime ayır',
      hint: 'Altın, döviz ya da hesap: ayırdığın tutarı yaz. Bu ayın harcanabilir parasından düşer.',
      value: amount,
      submit: 'Ayırdım',
      onSubmit: (v) =>
        b.addTransaction({
          type: 'saving', amount: v, currency: 'TRY', category: 'Birikim', member: b.familyMembers[0]?.name || 'Ortak', date: localToday(),
          budgetMonth: month !== monthKeyOf(new Date()) ? month : undefined, description: 'Aylık birikim', paymentMethod: 'Havale/EFT'
        })
    });
  const payFlexible = (id: string) => {
    const d = installments.find((i) => i.id === id);
    if (d && confirm(`${d.title}: ${money(d.monthlyAmount)} ödendi olarak işaretlensin mi?`)) b.markInstallmentPaid(id, undefined, month);
  };
  const act = (a: NonNullable<Advice['action']>) => {
    if (a.kind === 'setLiving') editLiving();
    else if (a.kind === 'payCard') payCard(a.id, a.amount);
    else if (a.kind === 'save') save(a.amount);
    else payFlexible(a.id);
  };
  const actionLabel = (a: NonNullable<Advice['action']>) => ({ setLiving: 'Bütçeyi yaz', payCard: 'Ödedim', save: 'Ayır', payFlexible: 'Ödedim' })[a.kind];

  const toggle = (i: PlanItem) => {
    if (i.kind === 'card') return payCard(i.refId);
    if (i.kind === 'rec') return;
    if (!i.done) return b.markInstallmentPaid(i.refId, undefined, month);
    const tx = transactions.find((t) => t.installmentInfo?.installmentId === i.refId && budgetMonthOf(t) === month);
    if (tx && confirm(`${i.title} ödemesi geri alınsın mı?`)) b.deleteTransaction(tx.id);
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
      i.kind === 'card' ? (i.done ? 'asgari ödendi' : i.estimated ? 'tahmini asgari' : `asgari · ekstre ${money(i.full ?? 0)}`) : null,
      i.kind === 'rec' && !i.done ? 'kendiliğinden işlenir' : null
    ]
      .filter(Boolean)
      .join(' · ');
  // Yaklaşan ve geçen günler yazıyla: "bugün", "yarın", "2 gün geçti"
  const when = (d: string) => {
    const left = Math.round((new Date(`${d}T00:00:00`).getTime() - new Date(`${localToday()}T00:00:00`).getTime()) / 86400000);
    const date = `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
    const text = left < 0 ? `${-left} gün geçti` : left === 0 ? 'bugün' : left === 1 ? 'yarın' : left <= 7 ? `${date}, ${left} gün` : date;
    return <b className={`font-semibold ${left <= 1 ? 'text-rose-600 dark:text-rose-400' : 'text-neutral-700 dark:text-neutral-300'}`}>{text}</b>;
  };
  const tile = (i: PlanItem) => (
    <IconTile text={i.kind === 'inst' ? `${i.title} ${installments.find((d) => d.id === i.refId)?.creditor ?? ''}` : i.title} bank={i.kind === 'card' ? creditCards.find((c) => c.id === i.refId)?.bank : undefined} />
  );
  const line = (i: PlanItem, nested = false) => (
    <li key={i.key} className="flex items-center gap-3 py-3">
      {nested ? <span className="w-10 shrink-0" /> : tile(i)}
      <span className="flex-1 min-w-0">
        <span className="block font-semibold leading-snug">{i.title}</span>
        <span className="block text-xs text-neutral-500">
          {!nested && !i.done && when(i.date)}
          {!nested && !i.done && sub(i) ? ' · ' : ''}
          {sub(i)}
        </span>
      </span>
      <span className="font-bold tabular-nums">{money(i.amount)}</span>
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

  const [next, ...later] = rows;
  const visible = showAll ? later : later.slice(0, 3);
  const rowTitle = (items: PlanItem[]) => (items.length > 1 ? items[0].group : items[0].title);
  const rowSum = (items: PlanItem[]) => items.reduce((s, i) => s + i.amount, 0);
  const payRow = (items: PlanItem[]) => {
    if (items.length === 1) return toggle(items[0]);
    if (confirm(`${items[0].group}: ${items.length} taksit (${money(rowSum(items))}) ödendi olarak işaretlensin mi?`))
      items.forEach((i) => b.markInstallmentPaid(i.refId, undefined, month));
  };
  const done = plan.items.filter((i) => i.done);
  const verdict = plan.free < 0 ? 'Para yetmiyor' : planSettings.livingBudget ? 'Para yetiyor' : 'Ödemelere yetiyor';
  const peak = Math.max(1, ...months.map((m) => Math.abs(m.free)));
  const cells: { label: string; value: string; amount: number; dot?: string; tap?: () => void }[] = [
    { label: 'Gelir', value: money(plan.income), amount: 0 },
    { label: 'Ödemeler', value: money(plan.due + plan.otherPaid), amount: plan.due + plan.otherPaid, dot: 'bg-orange-400' },
    { label: 'Yaşam', value: plan.living ? money(plan.living) : 'Yaz', amount: plan.living, dot: 'bg-cyan-500', tap: editLiving },
    { label: 'Birikim', value: money(plan.saved), amount: plan.saved, dot: 'bg-violet-500', tap: () => save(0) }
  ];
  const total = Math.max(1, plan.income, plan.due + plan.otherPaid + plan.living + plan.saved);
  const donePct = plan.items.length ? (done.length / plan.items.length) * 100 : 0;

  return (
    <div className="max-w-2xl lg:max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-5 items-start text-neutral-900 dark:text-neutral-100">
      <div className="space-y-3 lg:space-y-5 min-w-0">
      {/* Ayın cevabı + 12 ay */}
      <section className="rounded-3xl bg-sky-100 dark:bg-sky-900 text-sky-950 dark:text-white overflow-hidden">
        <div className="px-5 pt-5">
          <p className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-sky-800 dark:text-sky-100">{monthLabel(month)}</span>
            <span className={`px-3 py-1 rounded-full font-semibold ${plan.free < 0 ? 'bg-rose-600 text-white' : 'bg-emerald-700 text-white'}`}>{verdict}</span>
          </p>
          <p className="mt-3 text-5xl font-extrabold tracking-tighter tabular-nums">{plan.free < 0 ? '−' : ''}{money(Math.abs(plan.free))}</p>
          <p className="mt-1 text-sm text-sky-800 dark:text-sky-100">
            {plan.free < 0
              ? 'eksik kalıyor'
              : planSettings.livingBudget
                ? 'her şeyden sonra boşta kalan'
                : 'market, yakıt ve fatura için kalan'}
          </p>
          <button type="button" aria-expanded={showDetail} onClick={() => setShowDetail(!showDetail)} className="mt-1 min-h-11 flex items-center gap-1 text-sm font-semibold text-sky-700 dark:text-sky-200">
            {showDetail ? 'Ayrıntıyı kapat' : 'Ayrıntı ve 12 ay'} <ChevronDown className={`w-4 h-4 ${showDetail ? 'rotate-180' : ''}`} />
          </button>
        </div>
        {!showDetail && <div className="h-3" />}

        {showDetail && (
        <>
        <div className="px-5">
          {/* Gelirin nereye gittiği */}
          <div className="mt-1 h-3 flex gap-0.5 rounded-full overflow-hidden bg-white dark:bg-white/10" aria-hidden="true">
            {cells.filter((c) => c.amount > 0).map((c) => (
              <span key={c.label} className={c.dot} style={{ width: `${(c.amount / total) * 100}%` }} />
            ))}
            {plan.free > 0 && <span className="bg-emerald-500" style={{ width: `${(plan.free / total) * 100}%` }} />}
          </div>
        </div>

        <div className="mt-4 flex gap-1 overflow-x-auto no-scrollbar px-3" role="tablist" aria-label="Aylar">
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
                className={`flex-1 min-w-12 rounded-2xl pt-2 pb-2 flex flex-col items-center gap-1 ${active ? 'bg-white dark:bg-white/10' : ''}`}
              >
                <span className="h-14 w-full flex items-end justify-center">
                  <span
                    className={`w-6 rounded-md ${m.free < 0 ? 'bg-rose-500' : active ? 'bg-sky-600 dark:bg-sky-300' : 'bg-sky-300 dark:bg-sky-600'}`}
                    style={{ height: `${Math.max(8, (Math.abs(m.free) / peak) * 100)}%` }}
                  />
                </span>
                <span className={`text-xs tabular-nums ${m.free < 0 ? 'text-rose-700 dark:text-rose-300 font-semibold' : active ? 'font-semibold' : 'text-sky-800 dark:text-sky-200'}`}>{compact(m.free)}</span>
                <span className={`text-xs ${active ? 'font-bold' : 'text-sky-800 dark:text-sky-200'}`}>{MONTHS[Number(m.month.slice(5)) - 1]}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {cells.map((c) => {
            const body = (
              <>
                <span className="flex items-center gap-1.5 text-xs text-sky-800 dark:text-sky-200">
                  {c.dot && <i className={`w-2 h-2 rounded-full ${c.dot}`} />}
                  {c.label}
                  {c.tap && <Pencil className="w-3 h-3" />}
                </span>
                <span className="block mt-0.5 text-lg font-bold tabular-nums">{c.value}</span>
              </>
            );
            return c.tap && payable ? (
              <button key={c.label} type="button" onClick={c.tap} aria-label={`${c.label} tutarını gir`} className="rounded-2xl bg-white dark:bg-white/10 px-4 py-3 text-left">
                {body}
              </button>
            ) : (
              <div key={c.label} className="rounded-2xl bg-white dark:bg-white/10 px-4 py-3">
                {body}
              </div>
            );
          })}
        </div>
        </>
        )}
      </section>

      {next && (
        <section className={cardBox} aria-label="Sıradaki ödeme">
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Sıradaki ödeme · {when(next.items[0].date)}</p>
          <div className="mt-2 flex items-center gap-3">
            {tile(next.items[0])}
            <span className="flex-1 min-w-0 font-semibold leading-snug">
              {rowTitle(next.items)}
              {next.items.length > 1 && <span className="block text-xs font-normal text-neutral-500">{next.items.length} taksit</span>}
            </span>
            <span className="text-2xl font-extrabold tracking-tight tabular-nums">{money(rowSum(next.items))}</span>
          </div>
          {next.items[0].kind === 'rec' ? (
            <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">Günü gelince kendiliğinden işlenir.</p>
          ) : (
            payable && (
              <button type="button" onClick={() => payRow(next.items)} className="mt-3 w-full h-12 rounded-2xl bg-lime-300 text-sky-950 font-bold">
                Ödedim
              </button>
            )
          )}
        </section>
      )}

      {advice.length > 0 && (
        <section className={`${cardBox} pb-2`}>
          <h2 className="text-lg font-bold">Ne yapmalısın?</h2>
          <ul className="mt-1 divide-y divide-neutral-100 dark:divide-neutral-800">
            {(showAdvice ? advice : advice.slice(0, 1)).map((a, n) => {
              const { icon: Icon, color } = TONES[a.tone];
              const open = openAdvice === null ? n === 0 : openAdvice === a.id;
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
      <div className="space-y-3 lg:space-y-5 min-w-0">
      {plan.living > 0 && month === monthKeyOf(new Date()) && (
        <button
          type="button"
          onClick={() => {
            setSelectedMonth(month);
            drill({ type: 'expense' });
          }}
          className={`${cardBox} w-full text-left`}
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

      <section className={cardBox}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold">{next ? 'Sonraki ödemeler' : 'Ödemeler'}</h2>
          <span className="text-sm text-neutral-500 tabular-nums">{plan.duePending > 0 ? `kalan ${money(plan.duePending)}` : 'hepsi tamam'}</span>
        </div>
        {done.length > 0 && (
          <div className="mt-2 h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden" aria-hidden="true">
            <div className="h-full rounded-full bg-sky-600" style={{ width: `${donePct}%` }} />
          </div>
        )}
        {!payable && <p className="mt-1 text-xs text-neutral-500">Öngörü: kartlarda yalnızca asgari ödeyeceğin ve yeni borç yapmayacağın varsayıldı.</p>}
        <ul className="mt-1 divide-y divide-neutral-100 dark:divide-neutral-800">
          {visible.map(({ key, items }) => {
            if (items.length === 1) return line(items[0]);
            const open = openGroups.includes(key);
            return (
              <li key={key}>
                <div className="flex items-center gap-3 py-3">
                  <IconTile text={items[0].group ?? ''} />
                  <button type="button" aria-expanded={open} onClick={() => setOpenGroups(open ? openGroups.filter((k) => k !== key) : [...openGroups, key])} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold leading-snug">{items[0].group}</span>
                      <span className="flex items-center gap-1 text-xs text-neutral-500">
                        {when(items[0].date)} · {items.length} taksit <ChevronDown className={`w-3.5 h-3.5 ${open ? 'rotate-180' : ''}`} />
                      </span>
                    </span>
                    <span className="font-bold tabular-nums">{money(rowSum(items))}</span>
                  </button>
                  {circle(false, `${items[0].group}: hepsini ödendi işaretle`, () => payRow(items))}
                </div>
                {open && <ul className="mb-2">{items.map((i) => line(i, true))}</ul>}
              </li>
            );
          })}
        </ul>
        {later.length > 3 && (
          <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)} className="w-full min-h-11 text-sm font-semibold text-sky-700 dark:text-sky-300">
            {showAll ? 'Daha az göster' : `Tümünü göster (${later.length - 3} ödeme daha)`}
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

      {flex.length > 0 && payable && (
        <section className={cardBox}>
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
              <li key={d.id} className="py-3 flex items-center gap-3">
                <IconTile text={`${d.title} ${d.creditor} borç`} />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold">{d.title}</span>
                  {d.notes && <span className="block text-xs text-neutral-500">{d.notes}</span>}
                </span>
                <span className="font-bold tabular-nums">{money(d.monthlyAmount)}</span>
                {circle(false, `${d.title} ödendi olarak işaretle`, () => payFlexible(d.id))}
              </li>
            ))}
          </ul>
          )}
        </section>
      )}

      </div>

      {sheet && <AmountSheet state={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
};
