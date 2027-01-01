import React, { useEffect, useMemo } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { cachedPrices, fetchPrices, pickPrices } from '../../utils/assetPrices';
import { formatCurrency } from '../../utils/currencies';
import { netChange, netWorth } from '../../utils/netWorth';
import { localToday } from '../../utils/quickEntry';
import { setActiveTab } from '../../utils/activeTab';
import type { ActiveTab } from '../../types/budget';
import { ArrowDownRight, ArrowUpRight, ChevronRight } from 'lucide-react';

const money = (v: number) => `${v < 0 ? '−' : ''}${formatCurrency(Math.round(Math.abs(v)), 'TRY')}`;

export function useNetWorth() {
  const { planSettings, transactions, assets, savingsGoals, creditCards, installments, assetHistory } = useBudget();
  return useMemo(
    () =>
      netWorth(
        { balance: planSettings.balance, transactions, assets, savingsGoals, creditCards, installments },
        pickPrices(cachedPrices('Harem'), cachedPrices('Truncgil'), planSettings.manualPrices),
        localToday()
      ),
    // assetHistory: yeni fiyat gelince günlük kayıt değişir, burası da tazelenir
    [planSettings.balance, planSettings.manualPrices, transactions, assets, savingsGoals, creditCards, installments, assetHistory]
  );
}

// Günde bir kez net durumu kaydeder ki gelecek ay "geçen aya göre" karşılaştırılabilsin
export function useNetSnapshot() {
  const { recordNet, netHistory, planSettings, transactions, assets, savingsGoals, creditCards, installments } = useBudget();
  const done = netHistory.some((s) => s.day === localToday() && s.hasBalance === !!planSettings.balance);
  const empty = transactions.length + creditCards.length + installments.length + assets.length === 0;
  useEffect(() => {
    if (done || empty) return;
    // Açılışta önce buluttaki güncel veri gelsin
    const timer = setTimeout(async () => {
      if (assets.some((a) => a.kind !== 'TRY')) await fetchPrices('Truncgil').catch(() => undefined);
      const prices = pickPrices(cachedPrices('Harem'), cachedPrices('Truncgil'), planSettings.manualPrices);
      const n = netWorth({ balance: planSettings.balance, transactions, assets, savingsGoals, creditCards, installments }, prices, localToday());
      if (!n.missingPrice) recordNet(n.net, n.hasBalance);
    }, 10_000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, empty, transactions, assets, savingsGoals, creditCards, installments, planSettings]);
}

// "Toplamda neredeyim?": para + birikim − borçlar, geçen aya göre değişim
export const NetWorthCard: React.FC = () => {
  const { netHistory } = useBudget();
  const n = useNetWorth();
  const change = n.missingPrice ? null : netChange(netHistory, n, localToday());
  const rows: [string, number, ActiveTab][] = [
    ['Elindeki para', n.cash, 'overview'],
    ['Birikim', n.savings, 'goals'],
    ['Hedeflerde biriken', n.goals, 'goals'],
    ['Kart borçları', -n.cards, 'cards'],
    ['Kalan taksit ve krediler', -n.debts, 'installments']
  ];
  const shown = rows.filter(([, v]) => Math.abs(v) >= 1);
  if (shown.length === 0) return null;
  return (
    <section aria-label="Net durum" className="rounded-3xl overflow-hidden bg-white dark:bg-neutral-900 lg:grid lg:grid-cols-2">
      <div className="hero text-white p-5">
        <h2 className="text-sm text-sky-100">Net durum</h2>
        <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{money(n.net)}</p>
        {change !== null ? (
          <p className="mt-2 flex items-center gap-1.5 text-sm">
            {change >= 0 ? <ArrowUpRight className="w-4 h-4 text-lime-300" /> : <ArrowDownRight className="w-4 h-4 text-rose-300" />}
            {Math.abs(change) < 1 ? 'Geçen ayla aynı' : `Geçen aya göre ${money(Math.abs(change))} daha ${change > 0 ? 'iyi' : 'kötü'}`}
          </p>
        ) : (
          <p className="mt-2 text-sm text-sky-100">Bütün paran ve birikimin, eksi bütün borçların</p>
        )}
      </div>
      <div className="px-5 py-2">
        <ul className="divide-y divide-neutral-100 dark:divide-neutral-800 text-sm">
          {shown.map(([label, v, tab]) => (
            <li key={label}>
              <button type="button" onClick={() => setActiveTab(tab)} className="w-full min-h-11 flex items-center gap-2 text-left">
                <span className="flex-1 text-neutral-600 dark:text-neutral-400">{label}</span>
                <b className={`tabular-nums ${v < 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{money(v)}</b>
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </button>
            </li>
          ))}
        </ul>
        {(!n.hasBalance || n.missingPrice) && (
          <p className="py-2 text-xs text-amber-700 dark:text-amber-400">
            {!n.hasBalance && 'Ana sayfada elindeki parayı yazarsan hesabındaki para da sayılır. '}
            {n.missingPrice && 'Bazı altın/döviz fiyatları alınamadı; Birikim sekmesini açınca tamamlanır.'}
          </p>
        )}
      </div>
    </section>
  );
};
