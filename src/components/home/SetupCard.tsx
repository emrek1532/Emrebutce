import React from 'react';
import { useBudget } from '../../context/BudgetContext';
import { setActiveTab } from '../../utils/activeTab';

// Hiç maaş, borç ve kart yokken ana sayfada ve aylık planda görünen kurulum kutusu
export const SetupCard: React.FC = () => {
  const { importVaultBackup } = useBudget();
  return (
    <div className="rounded-3xl bg-white dark:bg-neutral-900 p-5 space-y-3 text-neutral-900 dark:text-neutral-100">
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
            if (file) await importVaultBackup(file);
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
};
