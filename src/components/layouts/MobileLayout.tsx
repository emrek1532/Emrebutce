import { PalettePicker } from '../common/PalettePicker';
import React, { Suspense, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { Transaction } from '../../types/budget';
import { FilterBar } from '../common/FilterBar';
import { TransactionTable } from '../common/TransactionTable';
import { HomeView } from '../home/HomeView';
import { AskBox } from '../common/AskBox';
import { useDrill } from '../../utils/drill';
import { tabLabel, useActiveTab } from '../../utils/activeTab';
import { APP_VERSION } from '../../version';
import { VersionButton } from '../common/VersionButton';
import { NetWorthCard } from '../common/NetWorthCard';
import { useLockOn } from '../../utils/appLock';
import { TxHeader } from '../common/TxHeader';
import { AddTransactionModal } from '../modals/AddTransactionModal';
import { Bell, BookOpen, ChevronLeft, ChevronRight, Home, LockKeyhole, Moon, Plus, Search, Settings, ShieldCheck, Smartphone, Sun, X } from 'lucide-react';
import { ActiveTab } from '../../types/budget';

import { ChartsPanel, GoalsView, GuideView, InstallmentsView, PlanHome, VehiclesView } from './lazyViews';

interface Props {
  onOpenSync: () => void;
  onOpenNotifications: () => void;
  onOpenShare: () => void;
  onOpenLock: () => void;
}

export const MobileLayout: React.FC<Props> = ({
  onOpenSync,
  onOpenNotifications,
  onOpenShare,
  onOpenLock
}) => {
  const { darkMode, toggleDarkMode, filteredTransactions, notifications, syncConfig } = useBudget();

  const [activeTab, setActiveTab] = useActiveTab();
  const [isAddTxOpen, setIsAddTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const locked = useLockOn();
  const drill = useDrill();
  const { setFilterDateRange } = useBudget();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const isHome = activeTab === 'overview';
  const go = (t: ActiveTab) => {
    setSettingsOpen(false);
    setAskOpen(false);
    setActiveTab(t);
  };
  const syncText = syncConfig.status === 'error' ? 'Eşitlenemedi' : syncConfig.status === 'syncing' ? 'Eşitleniyor…' : 'Eşitlendi';
  const navItem = (on: boolean) => `min-h-17 flex flex-col items-center justify-center gap-1 text-xs font-semibold ${on ? 'text-sky-700 dark:text-lime-300' : 'text-neutral-500 dark:text-neutral-400'}`;
  const moreItem = 'w-full flex items-center gap-3 px-4 py-3.5 font-semibold text-neutral-800 dark:text-neutral-200 active:bg-neutral-100 dark:active:bg-neutral-800';

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col">
      {/* Üst çubuk: ana sayfada ad ve sürüm, diğer sayfalarda geri ve sayfa adı; sağda bildirim ve ayarlar */}
      <header className="px-4 h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] flex items-center">
        {isHome ? (
          <>
            <h1 className="text-xl font-extrabold tracking-tight pl-1">Cebim</h1>
            <VersionButton className="min-w-11 h-11 px-2 text-xs text-neutral-500 text-left">v{APP_VERSION}</VersionButton>
          </>
        ) : (
          <button type="button" onClick={() => go('overview')} aria-label="Ana sayfaya dön" className="min-w-0 h-11 -ml-2 pr-3 flex items-center gap-1">
            <ChevronLeft className="w-7 h-7 shrink-0" />
            <span className="text-xl font-extrabold tracking-tight truncate">{tabLabel(activeTab)}</span>
          </button>
        )}
        <button type="button" onClick={onOpenNotifications} className="relative w-11 h-11 ml-auto flex items-center justify-center text-neutral-600 dark:text-neutral-300" title="Bildirimler">
          <Bell className="w-5.5 h-5.5" />
          {notifications.length > 0 && (
            <span className="absolute top-1 right-1 min-w-4.5 h-4.5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
              {notifications.length}
            </span>
          )}
        </button>
        <button type="button" onClick={() => setSettingsOpen(true)} className="relative w-11 h-11 -mr-2 flex items-center justify-center text-neutral-600 dark:text-neutral-300" title="Ayarlar">
          <Settings className="w-5.5 h-5.5" />
          {syncConfig.status === 'error' && <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-rose-600" aria-label="Eşitlenemedi" />}
        </button>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 px-3 pt-1 pb-[calc(9rem+env(safe-area-inset-bottom))] space-y-4 max-w-2xl mx-auto w-full sm:px-5">
          <Suspense fallback={<div className="h-40 rounded-3xl bg-neutral-100 dark:bg-neutral-900" aria-busy="true" />}>

        {isHome && <HomeView />}
        {activeTab === 'plan' && <PlanHome />}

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
            <NetWorthCard />
            <TxHeader />
            <ChartsPanel />
          </div>
        )}


        {/* TAB 4: GOALS */}
        {activeTab === 'goals' && <GoalsView />}
        {activeTab === 'vehicles' && <VehiclesView />}
        {activeTab === 'guide' && <GuideView />}

        {/* TAB: INSTALLMENTS & DEBTS */}
        {activeTab === 'installments' && (
          <div className="space-y-6">
            <InstallmentsView section="debts" />
            <InstallmentsView section="recurring" />
            <InstallmentsView section="outlook" />
          </div>
        )}
        {activeTab === 'cards' && <InstallmentsView section="cards" />}

        </Suspense>
        </main>

      {/* Alt çubuk: ana sayfa, ekle, ara. Bölümler ana sayfadaki kutulardadır */}
      <nav className="hide-on-keyboard fixed bottom-0 inset-x-0 z-40 pb-[env(safe-area-inset-bottom)] bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800">
        <div className="grid grid-cols-3 max-w-lg mx-auto">
          <button type="button" aria-current={isHome ? 'page' : undefined} onClick={() => (isHome ? window.scrollTo({ top: 0, behavior: 'smooth' }) : go('overview'))} className={navItem(isHome)}>
            <Home className="w-6 h-6" /> Ana sayfa
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setIsAddTxOpen(true);
            }}
            title="Yeni İşlem Ekle"
            aria-label="Yeni işlem ekle"
            className="flex items-center justify-center min-h-17 active:scale-95 transition-transform"
          >
            <span className="w-14 h-14 rounded-full bg-lime-300 text-sky-950 flex items-center justify-center">
              <Plus className="w-7 h-7" strokeWidth={2.5} />
            </span>
          </button>
          <button type="button" onClick={() => setAskOpen(true)} className={navItem(false)}>
            <Search className="w-6 h-6" /> Ara / sor
          </button>
        </div>
      </nav>

      {askOpen && (
        <div className="overlay z-50 bg-black/40 p-3 pt-[calc(0.75rem+env(safe-area-inset-top))]" onClick={() => setAskOpen(false)}>
          <div role="dialog" aria-label="Ara ya da sor" className="max-w-lg mx-auto max-h-full overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <AskBox
              onSearch={(query) => {
                setAskOpen(false);
                drill({ query });
                setFilterDateRange('all');
              }}
            />
          </div>
        </div>
      )}

      {/* Ayarlar */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={() => setSettingsOpen(false)}>
          <div
            role="dialog"
            aria-label="Ayarlar"
            className="rise w-full max-w-lg rounded-t-3xl bg-white dark:bg-neutral-900 shadow-2xl overflow-y-auto max-h-[85dvh] pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-2">
              <h2 className="text-lg font-bold">Ayarlar</h2>
              <button type="button" onClick={() => setSettingsOpen(false)} className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center" title="Kapat">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-4 py-1 flex items-center justify-between gap-3">
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">Renk</span>
              <PalettePicker className="-mr-1.5" />
            </div>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              <button type="button" className={moreItem} onClick={() => go('guide')}>
                <BookOpen className="w-5 h-5 text-sky-600" /> <span className="flex-1 text-left">Kullanım kılavuzu</span>
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </button>
              <button type="button" className={moreItem} onClick={() => { setSettingsOpen(false); onOpenShare(); }}>
                <Smartphone className="w-5 h-5 text-sky-600" /> <span className="flex-1 text-left">Linki Paylaş / telefona bağla</span>
                <ChevronRight className="w-4 h-4 text-neutral-400" />
              </button>
              <button type="button" className={moreItem} onClick={() => { setSettingsOpen(false); onOpenSync(); }}>
                <ShieldCheck className={`w-5 h-5 ${syncConfig.status === 'error' ? 'text-rose-500' : 'text-sky-600'}`} />
                <span className="flex-1 text-left">Eşitleme & Yedek</span>
                <span className={`text-xs font-medium ${syncConfig.status === 'error' ? 'text-rose-500' : 'text-neutral-400'}`}>{syncText}</span>
              </button>
              <button type="button" className={moreItem} onClick={() => { setSettingsOpen(false); onOpenLock(); }}>
                <LockKeyhole className="w-5 h-5 text-sky-600" />
                <span className="flex-1 text-left">Uygulama kilidi</span>
                <span className="text-xs font-medium text-neutral-400">{locked ? 'Kurulu' : 'Yok'}</span>
              </button>
              <button type="button" className={moreItem} onClick={toggleDarkMode}>
                {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-sky-600" />}
                <span className="flex-1 text-left">{darkMode ? 'Aydınlık mod' : 'Karanlık mod'}</span>
                <span className={`w-10 h-6 rounded-full p-0.5 transition-colors ${darkMode ? 'bg-sky-600' : 'bg-neutral-300'}`}>
                  <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${darkMode ? 'translate-x-4' : ''}`} />
                </span>
              </button>
            </div>
            <VersionButton className="w-full py-3 text-center text-[11px] text-neutral-400">
              Cebim v{APP_VERSION} · <span className="text-sky-600 font-semibold">Güncellemeleri denetle</span>
            </VersionButton>
          </div>
        </div>
      )}

      {/* Modals */}
      <AddTransactionModal isOpen={isAddTxOpen} onClose={() => setIsAddTxOpen(false)} editTransaction={editingTx} />
    </div>
  );
};
