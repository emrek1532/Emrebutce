// Açık sayfa ekran düzeninden bağımsız tutulur: cihaz çevrilip düzen (telefon/tablet) değişince korunur.
// Ana sayfadan açılan sayfa tarayıcı geçmişine yazılır ki telefonun geri tuşu uygulamadan çıkmak yerine ana sayfaya dönsün.
import { useSyncExternalStore } from 'react';
import type { ActiveTab } from '../types/budget';

export const TABS: { id: ActiveTab; label: string }[] = [
  { id: 'overview', label: 'Ana sayfa' },
  { id: 'transactions', label: 'Harcamalar' },
  { id: 'vehicles', label: 'Araçlarım' },
  { id: 'cards', label: 'Kartlar' },
  { id: 'installments', label: 'Fatura & taksit' },
  { id: 'goals', label: 'Birikim' },
  { id: 'plan', label: 'Aylık plan' },
  { id: 'reports', label: 'Raporlar' }
];
export const tabLabel = (id: ActiveTab) => (id === 'guide' ? 'Kullanım kılavuzu' : TABS.find((t) => t.id === id)?.label ?? '');

const web = typeof window !== 'undefined' && !!window.history?.pushState;
const stored = (): ActiveTab | undefined => {
  const tab = web ? window.history.state?.tab : undefined;
  return tab === 'guide' || TABS.some((t) => t.id === tab) ? tab : undefined;
};

let current: ActiveTab = stored() ?? 'overview';
const listeners = new Set<() => void>();

function show(tab: ActiveTab) {
  if (tab === current) return;
  current = tab;
  window.scrollTo?.({ top: 0 });
  listeners.forEach((l) => l());
}
if (web) window.addEventListener('popstate', () => show(stored() ?? 'overview'));

export function setActiveTab(tab: ActiveTab) {
  if (tab === current) return;
  if (web) {
    if (tab === 'overview') {
      if (stored()) window.history.back();
    } else if (stored()) window.history.replaceState({ tab }, '');
    else window.history.pushState({ tab }, '');
  }
  show(tab);
}

export function useActiveTab(): [ActiveTab, (t: ActiveTab) => void] {
  const tab = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current
  );
  return [tab, setActiveTab];
}
