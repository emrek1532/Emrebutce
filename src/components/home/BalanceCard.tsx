import React, { useState } from 'react';
import type { BankBalance, Transaction } from '../../types/budget';
import type { MonthPlan } from '../../utils/monthPlan';
import { currentBalance, currentCash } from '../../utils/bankBalance';
import { localToday } from '../../utils/quickEntry';
import { Banknote, ChevronDown, Landmark, Wallet } from 'lucide-react';

// Banka uygulamasındaki gibi hep kuruşuyla: 43.545,60 ₺
const kurus = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (v: number) => `${v <= -0.005 ? '−' : ''}${kurus.format(Math.abs(v))}\u00A0₺`;
const plus = (v: number) => (v >= 0.005 ? `+${money(v)}` : money(v));

// Hesaptaki gerçek para ve bekleyen gelir/ödemelerden sonra ne kalacağı
export const BalanceCard: React.FC<{
  balance?: BankBalance;
  transactions: Transaction[];
  pending: MonthPlan[]; // bekleyen kalemleri sayılacak aylar (bu ay ve planlanan ay)
  onEdit: () => void;
  cash?: BankBalance;
  onWithdraw: () => void;
  onEditCash: () => void;
}> = ({ balance, transactions, pending, onEdit, cash, onWithdraw, onEditCash }) => {
  const [open, setOpen] = useState(false);
  const box = 'order-1 rounded-3xl bg-white dark:bg-neutral-900 p-5';
  if (!balance)
    return (
      <section className={`${box} flex items-center gap-3`} aria-label="Güncel bakiye">
        <Wallet className="w-6 h-6 shrink-0 text-sky-600" />
        <span className="flex-1 min-w-0">
          <h2 className="font-bold">Güncel bakiye</h2>
          <span className="block text-sm text-neutral-500">Hesaplarında şu an ne kadar var? Bir kez yaz, gerisini Cebim takip etsin.</span>
        </span>
        <button type="button" onClick={onEdit} className="shrink-0 px-4 min-h-11 rounded-full bg-lime-300 text-sky-950 text-sm font-bold">
          Yaz
        </button>
      </section>
    );

  const { value, change } = currentBalance(balance, transactions, localToday());
  const sum = (f: (m: MonthPlan) => number) => pending.reduce((s, m) => s + f(m), 0);
  const income = sum((m) => m.incomePending);
  const due = sum((m) => m.duePending);
  const living = sum((m) => Math.max(0, m.living - m.livingSpent));
  const after = value + income - due - living;
  const row = (label: string, v: number, bold = false) => (
    <div className={`flex justify-between gap-3 ${bold ? 'font-bold' : ''}`}>
      <dt className={bold ? '' : 'text-neutral-500'}>{label}</dt>
      <dd className={bold && v <= -0.005 ? 'text-rose-600 dark:text-rose-400' : ''}>{money(v)}</dd>
    </div>
  );
  const pocket = currentCash(cash, transactions, localToday());
  const [lira, cents] = money(value).split(',');
  return (
    <section className={box} aria-label="Güncel bakiye">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <span className="min-w-0">
          <h2 className="text-sm font-semibold text-neutral-500">Güncel bakiye</h2>
          <span className={`block text-3xl font-bold tracking-tight tabular-nums ${value <= -0.005 ? 'text-rose-600 dark:text-rose-400' : ''}`}>
            {lira}
            <span className="text-xl">,{cents}</span>
          </span>
        </span>
        <span className="shrink-0 flex gap-1.5">
        <button type="button" onClick={onWithdraw} className="px-3.5 min-h-11 rounded-full bg-neutral-100 dark:bg-neutral-800 text-sm font-semibold">
          Nakit çektim
        </button>
        <button type="button" onClick={onEdit} className="px-3.5 min-h-11 rounded-full bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-100 text-sm font-semibold">
          Düzelt
        </button>
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={cash ? onEditCash : onWithdraw} aria-label={`Cebimdeki nakit ${money(pocket)}: düzelt`} className="min-w-0 rounded-2xl bg-lime-50 dark:bg-lime-950/40 px-3 py-2.5 text-left">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400">
            <Banknote className="w-4 h-4 text-lime-700 dark:text-lime-400" /> Cebimde
          </span>
          <span className={`block font-bold tabular-nums ${pocket <= -0.005 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{money(pocket)}</span>
        </button>
        <div className="min-w-0 rounded-2xl bg-sky-50 dark:bg-sky-950/40 px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400">
            <Landmark className="w-4 h-4 text-sky-700 dark:text-sky-400" /> Bankada
          </span>
          <span className="block font-bold tabular-nums">{money(value - pocket)}</span>
        </div>
      </div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-2 w-full min-h-11 flex items-center gap-2 text-left text-sm border-t border-neutral-100 dark:border-neutral-800">
        <span className="flex-1 text-neutral-500">Gelir gelip ödemeler çıkınca</span>
        <b className={`tabular-nums ${after <= -0.005 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{money(after)}</b>
        <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <span className="block text-xs text-neutral-500 tabular-nums">
            {Number(balance.date.slice(8))}.{balance.date.slice(5, 7)} günü {money(balance.amount)} yazdın{Math.abs(change) >= 0.005 ? ` · sonrası ${plus(change)}` : ''}
          </span>
        <dl className="mt-2 text-sm space-y-1 tabular-nums">
          {row('Güncel bakiye', value)}
          {row('Gelecek gelir', income)}
          {row('Bekleyen ödemeler', -due)}
          {living > 0 && row('Yaşam bütçesinden kalan', -living)}
          {row('Hesabında kalacak', after, true)}
        </dl>
        </>
      )}
    </section>
  );
};
