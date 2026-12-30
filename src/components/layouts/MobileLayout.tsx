import React, { Suspense, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { Transaction } from '../../types/budget';
import { FilterBar } from '../common/FilterBar';
import { TransactionTable } from '../common/TransactionTable';
import { OverviewPanel } from '../common/OverviewPanel';
import { useActiveTab } from '../../utils/activeTab';
import { setSimpleMode, useSimpleMode } from '../../utils/viewMode';
import { APP_VERSION } from '../../version';
import { applyUpdate, fetchLiveVersion } from '../../utils/appUpdate';
import { TxHeader } from '../common/TxHeader';
import { AddTransactionModal } from '../modals/AddTransactionModal';
import { Plus, ShieldCheck, Bell, Sun, Moon, Smartphone, Wallet, Home, ArrowLeftRight, BarChart3, CreditCard, Landmark, PiggyBank, LayoutGrid, X, ChevronRight, BookOpen, Feather } from 'lucide-react';
import { ActiveTab } from '../../types/budget';

import { ChartsPanel, GoalsView, GuideView, InstallmentsView } from './lazyViews';

interface Props {
  onOpenSync: () => void;
  onOpenNotifications: () => void;
  onOpenShare: () => void;
}

export const MobileLayout: React.FC<Props> = ({
  onOpenSync,
  onOpenNotifications,
  onOpenShare
}) => {
  const { darkMode, toggleDarkMode, filteredTransactions, notifications, syncConfig } = useBudget();

  const [activeTab, setActiveTab] = useActiveTab();
  const [isAddTxOpen, setIsAddTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [moreOpen, setMoreOpen] = useState(false);
  const go = (t: ActiveTab) => {
    setActiveTab(t);
    setMoreOpen(false);
    window.scrollTo({ top: 0 });
  };
  // Alt menü: sık kullanılan sekmeler; Birikim ve ayarlar "Diğer"de
  const simple = useSimpleMode();
  type NavItem = { id: ActiveTab; label: string; icon: React.ElementType };
  const FULL_NAV: NavItem[] = [
    { id: 'overview', label: 'Özet', icon: Home },
    { id: 'transactions', label: 'İşlemler', icon: ArrowLeftRight },
    { id: 'reports', label: 'Raporlar', icon: BarChart3 },
    { id: 'cards', label: 'Kartlar', icon: CreditCard },
    { id: 'installments', label: 'Borçlar', icon: Landmark }
  ];
  // Sade görünüm: Plan · Borçlar (kartlar + taksitler) · Birikim · Diğer
  const isPayments = activeTab === 'cards' || activeTab === 'installments';
  const NAV: NavItem[] = simple
    ? [{ ...FULL_NAV[0], label: 'Plan' }, { id: activeTab === 'installments' ? 'installments' : 'cards', label: 'Borçlar', icon: CreditCard }, { id: 'goals', label: 'Birikim', icon: PiggyBank }]
    : FULL_NAV;
  const ADD = { id: 'add' as const, label: 'Ekle', icon: Plus };
  const MORE = { id: 'more' as const, label: 'Diğer', icon: LayoutGrid };
  const addTx = () => {
    setMoreOpen(false);
    setEditingTx(null);
    setIsAddTxOpen(true);
  };
  const inMore = !NAV.some((n) => n.id === activeTab);
  const syncText = syncConfig.status === 'error' ? 'Eşitlenemedi' : syncConfig.status === 'syncing' ? 'Eşitleniyor…' : 'Eşitlendi';
  const moreItem = 'w-full flex items-center gap-3 px-4 py-3.5 text-sm font-semibold text-neutral-800 dark:text-neutral-200 active:bg-neutral-100 dark:active:bg-neutral-800';

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col">
      {/* Üst çubuk: ad, sürüm, bildirim. Sayfayla birlikte kayar, ekranda yer tutmaz */}
      <header className="px-4 h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center justify-between">
        <button type="button" className="flex items-center gap-2 py-2" onClick={() => go('overview')}>
          <span className="w-8 h-8 rounded-xl bg-sky-900 text-lime-300 flex items-center justify-center">
            <Wallet className="w-4 h-4" />
          </span>
          <span className="text-lg font-extrabold tracking-tight">Cebim</span>
          <span className="text-xs text-neutral-500" title="Uygulama sürümü">
            v{APP_VERSION}
          </span>
        </button>
        <button type="button" onClick={onOpenNotifications} className="relative w-11 h-11 -mr-2 flex items-center justify-center text-neutral-600 dark:text-neutral-300" title="Bildirimler">
          <Bell className="w-5 h-5" />
          {notifications.length > 0 && (
            <span className="absolute top-1 right-1 min-w-4.5 h-4.5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
              {notifications.length}
            </span>
          )}
        </button>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 px-3 pt-1 pb-[calc(9rem+env(safe-area-inset-bottom))] space-y-4 max-w-2xl mx-auto w-full sm:px-5">
          <Suspense fallback={<div className="h-40 rounded-3xl bg-neutral-100 dark:bg-neutral-900" aria-busy="true" />}>

        {activeTab === 'overview' && (
          <OverviewPanel onEditTx={(tx) => { setEditingTx(tx); setIsAddTxOpen(true); }} />
        )}

        {/* TAB 2: TRANSACTIONS */}
        {activeTab === 'transactions' && (
          <div className="space-y-4">
            <TxHeader />
            <FilterBar />
            <TransactionTable
              transactions={filteredTransactions}
              onEdit={(tx) => {
                setEditingTx(tx);
                setIsAddTxOpen(true);
              }}
              compact={true}
            />
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-4">
            <TxHeader />
            <ChartsPanel />
          </div>
        )}


        {/* TAB 4: GOALS */}
        {activeTab === 'goals' && <GoalsView />}
        {activeTab === 'guide' && <GuideView />}

        {simple && isPayments && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-neutral-200/70 dark:bg-neutral-800">
            {([['cards', 'Kartlar'], ['installments', 'Taksit & Faturalar']] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                className={`py-2.5 text-sm font-semibold rounded-xl ${
                  activeTab === id ? 'bg-white dark:bg-neutral-900 text-sky-700 dark:text-sky-300 shadow-sm' : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* TAB: INSTALLMENTS & DEBTS */}
        {activeTab === 'installments' && (
          <div className="space-y-6">
            <InstallmentsView section="debts" />
            <InstallmentsView section="recurring" />
          </div>
        )}
        {activeTab === 'cards' && <InstallmentsView section="cards" />}

        </Suspense>
        </main>

      {/* Detaylı görünümde yüzen ekleme düğmesi; sade görünümde menünün ortasında */}
      {!simple && !moreOpen && (
        <button
          type="button"
          onClick={addTx}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-40 w-14 h-14 rounded-full bg-lime-300 text-sky-950 shadow-lg shadow-sky-950/20 flex items-center justify-center active:scale-95 transition-transform"
          title="Yeni İşlem Ekle"
        >
          <Plus className="w-6 h-6" strokeWidth={2.5} />
        </button>
      )}

      {/* Alt menü */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800 pb-[max(env(safe-area-inset-bottom),0.25rem)]">
        <div className={`max-w-lg mx-auto grid ${simple ? 'grid-cols-5' : 'grid-cols-6'} px-1`}>
          {(simple ? [...NAV.slice(0, 2), ADD, ...NAV.slice(2), MORE] : [...NAV, MORE]).map((n) => {
            if (n.id === 'add')
              return (
                <button key="add" type="button" onClick={addTx} title="Yeni İşlem Ekle" aria-label="Yeni işlem ekle" className="flex items-center justify-center min-h-16 active:scale-95 transition-transform">
                  <span className="w-13 h-13 rounded-full bg-lime-300 text-sky-950 flex items-center justify-center">
                    <Plus className="w-6 h-6" strokeWidth={2.5} />
                  </span>
                </button>
              );
            const active = n.id === 'more' ? inMore || moreOpen : activeTab === n.id && !moreOpen;
            const Icon = n.icon;
            return (
              <button
                key={n.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => (n.id === 'more' ? setMoreOpen(!moreOpen) : go(n.id as ActiveTab))}
                className={`min-h-16 flex flex-col items-center justify-center gap-1 ${simple ? 'text-xs' : 'text-[10px]'} font-semibold ${
                  active ? 'text-sky-700 dark:text-lime-300' : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                <Icon className="w-5.5 h-5.5" strokeWidth={active ? 2.5 : 2} />
                {n.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Diğer menüsü */}
      {moreOpen && (
        <div className="fixed inset-0 z-30 bg-black/40" onClick={() => setMoreOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] mx-auto max-w-lg rounded-t-3xl bg-white dark:bg-neutral-900 shadow-2xl overflow-y-auto max-h-[calc(100dvh-8rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Diğer</span>
              <button type="button" onClick={() => setMoreOpen(false)} className="p-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800" title="Kapat">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {simple &&
                FULL_NAV.filter((n) => n.id === 'transactions' || n.id === 'reports').map((n) => (
                  <button key={n.id} type="button" className={moreItem} onClick={() => go(n.id)}>
                    <n.icon className="w-5 h-5 text-sky-600" /> <span className="flex-1 text-left">{n.id === 'transactions' ? 'Tüm İşlemler' : n.label}</span>
                    <ChevronRight className="w-4 h-4 text-neutral-400" />
                  </button>
                ))}
              {!simple && (
              <button type="button" className={moreItem} onClick={() => go('goals')}>
                <PiggyBank className="w-5 h-5 text-amber-500" /> <span className="flex-1 text-left">Birikim & Hedefler</span>
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </button>
              )}
              <button type="button" className={moreItem} onClick={() => go('guide')}>
                <BookOpen className="w-5 h-5 text-indigo-500" /> <span className="flex-1 text-left">Kullanım Kılavuzu</span>
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </button>
              <button type="button" className={moreItem} onClick={() => { setMoreOpen(false); onOpenShare(); }}>
                <Smartphone className="w-5 h-5 text-sky-600" /> <span className="flex-1 text-left">Linki Paylaş / telefona bağla</span>
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </button>
              <button type="button" className={moreItem} onClick={() => { setMoreOpen(false); onOpenSync(); }}>
                <ShieldCheck className={`w-5 h-5 ${syncConfig.status === 'error' ? 'text-rose-500' : 'text-sky-600'}`} />
                <span className="flex-1 text-left">Eşitleme & Yedek</span>
                <span className={`text-xs font-medium ${syncConfig.status === 'error' ? 'text-rose-500' : 'text-neutral-400'}`}>{syncText}</span>
              </button>
              <button type="button" role="switch" aria-checked={simple} className={moreItem} onClick={() => setSimpleMode(!simple)}>
                <Feather className="w-5 h-5 text-emerald-600" />
                <span className="flex-1 text-left">Sade görünüm</span>
                <span className={`w-10 h-6 rounded-full p-0.5 transition-colors ${simple ? 'bg-sky-600' : 'bg-neutral-300'}`}>
                  <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${simple ? 'translate-x-4' : ''}`} />
                </span>
              </button>
              <button type="button" className={moreItem} onClick={toggleDarkMode}>
                {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-indigo-500" />}
                <span className="flex-1 text-left">{darkMode ? 'Aydınlık mod' : 'Karanlık mod'}</span>
                <span className={`w-10 h-6 rounded-full p-0.5 transition-colors ${darkMode ? 'bg-sky-600' : 'bg-neutral-300'}`}>
                  <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${darkMode ? 'translate-x-4' : ''}`} />
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={async () => {
                const live = await fetchLiveVersion();
                if (live && live !== APP_VERSION) {
                  if (confirm(`Yeni sürüm hazır: v${live}. Şimdi güncellensin mi?`)) applyUpdate();
                } else if (live) {
                  alert(`Güncelsin: v${APP_VERSION}`);
                } else if (confirm('Sürüm kontrol edilemedi. Önbelleği temizleyip yeniden yüklensin mi?')) applyUpdate();
              }}
              className="w-full py-3 text-center text-[11px] text-neutral-400"
            >
              Cebim v{APP_VERSION} · <span className="text-sky-600 font-semibold">Güncellemeleri denetle</span>
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <AddTransactionModal isOpen={isAddTxOpen} onClose={() => setIsAddTxOpen(false)} editTransaction={editingTx} />
    </div>
  );
};
