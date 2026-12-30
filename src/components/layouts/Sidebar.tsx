import React from 'react';
import { useBudget } from '../../context/BudgetContext';
import { ActiveTab } from '../../types/budget';
import { TABS, useActiveTab } from '../../utils/activeTab';
import { PalettePicker } from '../common/PalettePicker';
import { APP_VERSION } from '../../version';
import { applyUpdate, fetchLiveVersion } from '../../utils/appUpdate';
import { ArrowLeftRight, BarChart3, CreditCard, Home, Landmark, PiggyBank, ShieldCheck, Smartphone, Wallet, BookOpen } from 'lucide-react';

const ICONS: Record<ActiveTab, React.ElementType> = {
  overview: Home,
  transactions: ArrowLeftRight,
  reports: BarChart3,
  cards: CreditCard,
  installments: Landmark,
  goals: PiggyBank,
  guide: BookOpen
};

// Tablet ve bilgisayarda sol menü (tablette yalnızca simgeler)
export const Sidebar: React.FC<{ onOpenSync: () => void; onOpenShare: () => void }> = ({ onOpenSync, onOpenShare }) => {
  const { syncConfig } = useBudget();
  const [activeTab, setActiveTab] = useActiveTab();
  const item = (active: boolean) =>
    `w-full flex items-center justify-center xl:justify-start gap-3 px-3 py-3 rounded-xl text-sm font-semibold transition-colors ${
      active
        ? 'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-white'
        : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
    }`;
  const syncColor = syncConfig.status === 'error' ? 'text-rose-500' : syncConfig.status === 'syncing' ? 'text-amber-500 animate-pulse' : 'text-emerald-600';

  return (
    <aside className="sticky top-0 h-screen overflow-y-auto shrink-0 w-[4.75rem] xl:w-60 flex flex-col bg-white dark:bg-neutral-900 border-r border-neutral-200 dark:border-neutral-800 px-2.5 xl:px-4 py-5">
      <button type="button" onClick={() => setActiveTab('overview')} className="flex flex-col items-center gap-2 mb-8">
        <div className="w-12 h-12 xl:w-16 xl:h-16 rounded-2xl bg-sky-600 text-white flex items-center justify-center">
          <Wallet className="w-6 h-6 xl:w-8 xl:h-8" />
        </div>
        <span className="hidden xl:block text-2xl font-extrabold tracking-tight">Cebim</span>
      </button>

      <nav className="space-y-1">
        {TABS.map((t) => {
          const Icon = ICONS[t.id];
          return (
            <button key={t.id} type="button" title={t.label} onClick={() => setActiveTab(t.id)} className={item(activeTab === t.id)}>
              <Icon className="w-5 h-5 shrink-0" />
              <span className="hidden xl:inline">{t.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="my-5 border-t border-neutral-200 dark:border-neutral-800" />

      <div className="space-y-1.5">
        <button type="button" title="Eşitleme ve Yedek" onClick={onOpenSync} className={item(false)}>
          <ShieldCheck className={`w-5 h-5 shrink-0 ${syncColor}`} />
          <span className="hidden xl:inline">
            {syncConfig.status === 'error' ? 'Eşitlenemedi' : syncConfig.status === 'syncing' ? 'Eşitleniyor…' : 'Eşitleme & Yedek'}
          </span>
        </button>
        <button type="button" title="Kullanım Kılavuzu" onClick={() => setActiveTab('guide')} className={item(activeTab === 'guide')}>
          <BookOpen className="w-5 h-5 shrink-0" />
          <span className="hidden xl:inline">Kullanım Kılavuzu</span>
        </button>
        <button type="button" title="Telefona bağla" onClick={onOpenShare} className={item(false)}>
          <Smartphone className="w-5 h-5 shrink-0" />
          <span className="hidden xl:inline">Telefona bağla</span>
        </button>
      </div>

      <PalettePicker className="mt-4 justify-center" />

      <button
        type="button"
        onClick={async () => {
          const live = await fetchLiveVersion();
          if (live && live !== APP_VERSION) {
            if (confirm(`Yeni sürüm hazır: v${live}. Şimdi güncellensin mi?`)) applyUpdate();
          } else if (live) alert(`Güncelsin: v${APP_VERSION}`);
          else if (confirm('Sürüm kontrol edilemedi. Önbelleği temizleyip yeniden yüklensin mi?')) applyUpdate();
        }}
        className="mt-auto pt-3 text-center text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
        title="Güncellemeleri denetle"
      >
        <span className="hidden xl:inline">Cebim </span>v{APP_VERSION}
      </button>
    </aside>
  );
};
