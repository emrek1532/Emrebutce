// Araçlarım: araca bağlanan giderler sıradan harcama kaydıdır, yalnızca hangi araca ve neye ait olduğu yazılıdır
import type { Transaction } from '../types/budget';
import { budgetMonthOf } from './budgetMonth';
import { convertCurrency } from './currencies';

const CAR = 'Sigorta & Araç';
const ROAD = 'Ulaşım & Motor';
export const VEHICLE_CATEGORIES = [CAR, ROAD];

export const VEHICLE_KINDS: { id: string; category: string; color: string }[] = [
  { id: 'Yakıt', category: ROAD, color: '#0ea5e9' },
  { id: 'Bakım', category: CAR, color: '#10b981' },
  { id: 'Tamir', category: CAR, color: '#f97316' },
  { id: 'Lastik', category: CAR, color: '#64748b' },
  { id: 'Trafik sigortası', category: CAR, color: '#6366f1' },
  { id: 'Kasko', category: CAR, color: '#8b5cf6' },
  { id: 'MTV', category: CAR, color: '#e11d48' },
  { id: 'Muayene', category: CAR, color: '#14b8a6' },
  { id: 'Otopark & HGS', category: ROAD, color: '#eab308' },
  { id: 'Yıkama', category: CAR, color: '#06b6d4' },
  { id: 'Ceza', category: CAR, color: '#991b1b' },
  { id: 'Diğer', category: CAR, color: '#a3a3a3' }
];
export const kindOf = (id?: string) => VEHICLE_KINDS.find((k) => k.id === id) ?? VEHICLE_KINDS[VEHICLE_KINDS.length - 1];
// Araç, genel bir kategoriden seçilince ilk önerilen tür
export const defaultKind = (category: string) => (category === ROAD ? 'Yakıt' : 'Bakım');

// Yıllık ödeme hazır seçenekleri: MTV Ocak ve Temmuz'da, muayene iki yılda bir
export const YEARLY_PRESETS: { kind: string; months?: number[]; everyYears?: number }[] = [
  { kind: 'Trafik sigortası' },
  { kind: 'Kasko' },
  { kind: 'MTV', months: [1, 7] },
  { kind: 'Muayene', everyYears: 2 },
  { kind: 'Bakım' }
];

export interface VehicleYear {
  total: number;
  byKind: { kind: string; amount: number }[];
  list: Transaction[];
}

// Aracın bir yıldaki giderleri (bütçe ayına göre); iadeler düşülür
export function vehicleYear(transactions: Transaction[], vehicleId: string, year: number): VehicleYear {
  const list = transactions
    .filter((t) => t.type === 'expense' && t.vehicleId === vehicleId && budgetMonthOf(t).startsWith(`${year}-`))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
  const map = new Map<string, number>();
  for (const t of list) {
    const k = kindOf(t.vehicleKind).id;
    map.set(k, (map.get(k) ?? 0) + convertCurrency(t.amount, t.currency, 'TRY'));
  }
  const byKind = [...map.entries()].map(([kind, amount]) => ({ kind, amount: Math.round(amount * 100) / 100 })).sort((a, b) => b.amount - a.amount);
  return { total: Math.round(byKind.reduce((s, k) => s + k.amount, 0) * 100) / 100, byKind, list };
}
