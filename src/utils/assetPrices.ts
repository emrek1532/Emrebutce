// Birikim değerleme: Harem Altın alış fiyatları (cihaz Harem'den doğrudan ister). Harem vermediği sürece
// Truncgil alış fiyatı (sunucu işlevi "cebim" üzerinden) kullanılır; Harem gelince yerini alır.
import type { AssetKind } from '../types/budget';
import { SUPABASE_URL } from './cloudStore';
import { haremItems, readHarem } from './harem';
import { pickPrices, type PriceSnapshot } from './priceOrder';

export { pickPrices, type PriceSnapshot };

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

export type PriceSource = PriceSnapshot['source'];
const CACHE_KEYS: Record<PriceSource, string> = { Harem: 'cebim_harem_prices_v3', Truncgil: 'cebim_truncgil_prices_v1' };
const MAX_AGE_MS = 5 * 60 * 1000;

export function cachedPrices(source: PriceSource): PriceSnapshot | null {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEYS[source]) || 'null');
  } catch {
    return null;
  }
}

const load: Record<PriceSource, () => Promise<Pick<PriceSnapshot, 'updatedAt' | 'items'>>> = {
  Harem: async () => ({ items: haremItems(await readHarem()), updatedAt: new Date().toISOString() }),
  Truncgil: async () => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/cebim?action=prices`);
    if (!res.ok) throw new Error('Truncgil fiyatları alınamadı');
    return res.json();
  }
};

let haremFailedAt = 0;

export async function fetchPrices(source: PriceSource, force = false): Promise<PriceSnapshot> {
  const cached = cachedPrices(source);
  if (!force && cached?.fetchedAt && Date.now() - new Date(cached.fetchedAt).getTime() < MAX_AGE_MS) return cached;
  // Harem kabul etmediyse yarım saat yeniden zorlama; yenile düğmesi yine dener
  if (source === 'Harem' && !force && Date.now() - haremFailedAt < 30 * 60 * 1000) throw new Error('Harem fiyatları alınamadı');
  try {
    const { items, updatedAt } = await load[source]();
    const data: PriceSnapshot = { source, items, updatedAt, fetchedAt: new Date().toISOString() };
    try {
      localStorage.setItem(CACHE_KEYS[source], JSON.stringify(data));
    } catch {
      // önbelleğe yazılamazsa sorun değil
    }
    return data;
  } catch (err) {
    if (source === 'Harem') haremFailedAt = Date.now();
    throw err;
  }
}

// Birim fiyat (TL); TL için 1
export function unitPrice(kind: AssetKind, prices: PriceSnapshot | null): number | null {
  if (kind === 'TRY') return 1;
  return prices?.items?.[kind] ?? null;
}
