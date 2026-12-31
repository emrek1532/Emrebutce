// Parayla alınan altın/döviz: tek kayıtla hem TL bütçeden düşer hem varlığa eklenir
import type { AssetBuy, AssetHolding, AssetKind, Transaction } from '../types/budget';

type Buy = AssetBuy & { member: string };
const round = (n: number) => Math.round(n * 1e4) / 1e4;

// Aynı kişinin aynı türden notsuz varlığı varsa üstüne eklenir (notlu olan ayrı tutulur: "bilezik, kasada" gibi)
export function holdingFor(assets: AssetHolding[], kind: AssetKind, member: string): AssetHolding | undefined {
  return assets.find((a) => a.kind === kind && a.member === member && !a.note);
}

// Varlığa dokunan alış (birikim olmaktan çıkarıldıysa ya da "geri al" dendiyse yok)
export function buyOf(t: Transaction | undefined): Buy | undefined {
  return t?.assetBuy && t.type === 'saving' && t.turnedToAsset ? { ...t.assetBuy, member: t.member } : undefined;
}

// Kayıt eklenince/değişince/silinince varlık listesi: yeni alış eklenir, eskisi çıkarılır
export function moveAssetBuy(assets: AssetHolding[], before: Buy | undefined, after: Buy | undefined, now: string): AssetHolding[] {
  let list = assets;
  if (after) {
    const same = (a: AssetHolding) => a.id === after.assetId && a.kind === after.kind;
    list = list.some(same)
      ? list.map((a) => (same(a) ? { ...a, amount: round(a.amount + after.amount), updatedAt: now } : a))
      : [...list, { id: after.assetId, kind: after.kind, amount: after.amount, member: after.member, updatedAt: now }];
  }
  if (before) {
    list = list
      .map((a) => (a.id === before.assetId && a.kind === before.kind ? { ...a, amount: round(a.amount - before.amount), updatedAt: now } : a))
      .filter((a) => a.id !== before.assetId || a.kind !== before.kind || a.amount > 0);
  }
  return list;
}
