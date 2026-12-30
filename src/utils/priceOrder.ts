import type { AssetKind, ManualPrices } from '../types/budget';

export interface PriceSnapshot {
  source: 'Harem' | 'Truncgil';
  updatedAt: string;
  fetchedAt?: string;
  manual?: boolean;
  items: Partial<Record<AssetKind, number | null>>;
}

// Sıra: bugünün Harem fiyatı (canlı ya da elle, yenisi) → Truncgil → eski Harem fiyatı.
// Öndeki kaynakta olmayan tür sıradakinden tamamlanır.
export function pickPrices(harem: PriceSnapshot | null, truncgil: PriceSnapshot | null, manual?: ManualPrices, now = new Date()): PriceSnapshot | null {
  const typed: PriceSnapshot | null = manual ? { ...manual, source: 'Harem', manual: true } : null;
  const own = [harem, typed].filter((p): p is PriceSnapshot => !!p).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const isToday = (p: PriceSnapshot) => new Date(p.updatedAt).toDateString() === now.toDateString();
  const order = [...own.filter(isToday), ...(truncgil ? [truncgil] : []), ...own.filter((p) => !isToday(p))];
  if (order.length === 0) return null;
  const items: PriceSnapshot['items'] = {};
  for (const p of [...order].reverse()) for (const [k, v] of Object.entries(p.items)) if (v != null) items[k as AssetKind] = v;
  return { ...order[0], items };
}
