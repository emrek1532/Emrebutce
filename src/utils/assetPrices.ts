// Birikim değerleme: Harem Altın alış fiyatları. Cihaz Harem'den doğrudan ister (5 dk önbellek);
// Harem vermezse kullanıcının Harem sitesinden bakıp yazdığı fiyatlar kullanılır.
import type { AssetKind, ManualPrices } from '../types/budget';
import { haremItems, readHarem } from './harem';

export interface PriceSnapshot {
  updatedAt: string;
  manual?: boolean;
  items: Partial<Record<AssetKind, number | null>>;
}

export const ASSET_LABELS: Record<AssetKind, { label: string; unit: string; group: 'altin' | 'doviz' | 'tl' }> = {
  has: { label: 'Has altın (24 ayar)', unit: 'gr', group: 'altin' },
  ayar22: { label: '22 ayar altın', unit: 'gr', group: 'altin' },
  ayar18: { label: '18 ayar altın', unit: 'gr', group: 'altin' },
  ayar14: { label: '14 ayar altın', unit: 'gr', group: 'altin' },
  ceyrek: { label: 'Çeyrek altın', unit: 'adet', group: 'altin' },
  yarim: { label: 'Yarım altın', unit: 'adet', group: 'altin' },
  tam: { label: 'Tam altın', unit: 'adet', group: 'altin' },
  ata: { label: 'Ata altın', unit: 'adet', group: 'altin' },
  gremse: { label: 'Gremse altın', unit: 'adet', group: 'altin' },
  ata5: { label: 'Beşli ata', unit: 'adet', group: 'altin' },
  gumus: { label: 'Gümüş', unit: 'gr', group: 'altin' },
  USD: { label: 'Dolar', unit: '$', group: 'doviz' },
  EUR: { label: 'Euro', unit: '€', group: 'doviz' },
  GBP: { label: 'Sterlin', unit: '£', group: 'doviz' },
  TRY: { label: 'Türk lirası', unit: '₺', group: 'tl' }
};

const CACHE_KEY = 'cebim_harem_prices_v2';
const MAX_AGE_MS = 5 * 60 * 1000;

export function cachedPrices(): PriceSnapshot | null {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  } catch {
    return null;
  }
}

let failedAt = 0;

export async function fetchPrices(force = false): Promise<PriceSnapshot> {
  const cached = cachedPrices();
  if (!force && cached && Date.now() - new Date(cached.updatedAt).getTime() < MAX_AGE_MS) return cached;
  // Harem kabul etmediyse her ekran açılışında yeniden zorlama; yenile düğmesi yine dener
  if (!force && Date.now() - failedAt < 60 * 60 * 1000) throw new Error('Harem fiyatları alınamadı');
  try {
    const data: PriceSnapshot = { updatedAt: new Date().toISOString(), items: haremItems(await readHarem()) };
    failedAt = 0;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      // önbelleğe yazılamazsa sorun değil
    }
    return data;
  } catch (err) {
    failedAt = Date.now();
    throw err;
  }
}

// Canlı ve elle yazılan Harem fiyatından yenisi geçerli; onda olmayan tür eskisinden tamamlanır
export function pickPrices(live: PriceSnapshot | null, manual?: ManualPrices): PriceSnapshot | null {
  if (!manual) return live;
  const typed: PriceSnapshot = { ...manual, manual: true };
  if (!live) return typed;
  const [fresh, old] = typed.updatedAt > live.updatedAt ? [typed, live] : [live, typed];
  const known = Object.fromEntries(Object.entries(fresh.items).filter(([, v]) => v != null));
  return { ...fresh, items: { ...old.items, ...known } };
}

// Birim fiyat (TL); TL için 1
export function unitPrice(kind: AssetKind, prices: PriceSnapshot | null): number | null {
  if (kind === 'TRY') return 1;
  return prices?.items?.[kind] ?? null;
}
