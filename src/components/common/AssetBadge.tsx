import React from 'react';
import type { AssetKind } from '../../types/budget';

const GOLD = 'bg-amber-300 text-amber-950 ring-amber-500/50';
const LOOK: Record<AssetKind, { text: string; coin?: boolean; color: string }> = {
  has: { text: '24', color: 'bg-yellow-300 text-yellow-950 ring-yellow-600/50' },
  ayar22: { text: '22', color: GOLD },
  ayar18: { text: '18', color: 'bg-amber-200 text-amber-950 ring-amber-500/50' },
  ayar14: { text: '14', color: 'bg-orange-300 text-orange-950 ring-orange-500/50' },
  ceyrek: { text: '¼', coin: true, color: GOLD },
  yarim: { text: '½', coin: true, color: GOLD },
  tam: { text: '1', coin: true, color: GOLD },
  ata: { text: 'Ata', coin: true, color: GOLD },
  gremse: { text: '2½', coin: true, color: GOLD },
  ata5: { text: '5', coin: true, color: GOLD },
  gumus: { text: 'Ag', color: 'bg-slate-300 text-slate-900 ring-slate-500/50' },
  USD: { text: '$', coin: true, color: 'bg-emerald-600 text-white ring-white/40' },
  EUR: { text: '€', coin: true, color: 'bg-blue-600 text-white ring-white/40' },
  GBP: { text: '£', coin: true, color: 'bg-violet-600 text-white ring-white/40' },
  TRY: { text: '₺', coin: true, color: 'bg-red-600 text-white ring-white/40' }
};

// Varlık simgesi: gram altın külçe gibi köşeli (içinde ayarı), sikke ve döviz yuvarlak
export const AssetBadge: React.FC<{ kind: AssetKind }> = ({ kind }) => {
  const { text, coin, color } = LOOK[kind];
  return (
    <span className={`w-10 h-10 shrink-0 flex items-center justify-center font-extrabold ring-2 ring-inset ${coin ? 'rounded-full' : 'rounded-xl'} ${text.length > 2 ? 'text-xs' : 'text-base'} ${color}`} aria-hidden="true">
      {text}
    </span>
  );
};

// Kutunun zemini varlığın renginden açık bir ton
export const assetSurface = (kind: AssetKind) =>
  ({
    USD: 'bg-emerald-50 dark:bg-emerald-950/60',
    EUR: 'bg-blue-50 dark:bg-blue-950/60',
    GBP: 'bg-violet-50 dark:bg-violet-950/60',
    TRY: 'bg-red-50 dark:bg-red-950/50',
    gumus: 'bg-slate-100 dark:bg-slate-900',
    ayar14: 'bg-orange-50 dark:bg-orange-950/50'
  })[kind as string] ?? 'bg-amber-50 dark:bg-amber-950/50';
