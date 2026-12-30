// Hızlı harcama girişi için küçük yardımcılar
import type { Transaction, TransactionType } from '../types/budget';

const LAST_MEMBER = 'cebim_last_member';

// Yerel tarih (toISOString UTC verdiği için gece 00-03 arası bir önceki günü yazıyordu)
export const localToday = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

// Kategoriler en çok kullanılandan aza doğru; hiç kullanılmayanlar listedeki sırasıyla sonda
export function categoriesByUse(all: string[], transactions: Pick<Transaction, 'type' | 'category'>[], type: TransactionType): string[] {
  const count = new Map<string, number>();
  for (const t of transactions) if (t.type === type) count.set(t.category, (count.get(t.category) ?? 0) + 1);
  return [...all].sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0));
}

// Bu telefonda en son seçilen kişi (eşlerin telefonunda kendi adları seçili gelsin diye)
export function lastMember(names: string[]): string | null {
  try {
    const saved = localStorage.getItem(LAST_MEMBER);
    return saved && names.includes(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function rememberMember(name: string) {
  try {
    localStorage.setItem(LAST_MEMBER, name);
  } catch {
    // önemli değil
  }
}

// Ekstre yüklerken "zaten var" sayılacak kayıtlar: ekstreden gelenler + bu kartla elle girilen tek çekimler.
// Anahtar "tarih|tutar", değer adet (aynı gün aynı tutarlı iki harcama ayrı ayrı sayılır).
export function enteredCardSpending(
  transactions: Pick<Transaction, 'id' | 'type' | 'date' | 'amount' | 'currency' | 'cardId' | 'installmentInfo'>[],
  cardId?: string
): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of transactions) {
    const manual = !!cardId && t.type === 'expense' && t.currency === 'TRY' && t.cardId === cardId && !t.installmentInfo;
    if (!t.id.startsWith('stmt-') && !manual) continue;
    const k = `${t.date}|${t.amount.toFixed(2)}`;
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return map;
}
