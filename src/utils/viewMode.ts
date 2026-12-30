// Sade / detaylı görünüm seçimi: yalnızca bu cihazda saklanır, verileri etkilemez. Varsayılan sade.
import { useSyncExternalStore } from 'react';

const KEY = 'cebim_view_mode';
const listeners = new Set<() => void>();

const read = () => {
  try {
    return localStorage.getItem(KEY) !== 'detailed';
  } catch {
    return true;
  }
};
let simple = read();

export function setSimpleMode(on: boolean) {
  simple = on;
  try {
    localStorage.setItem(KEY, on ? 'simple' : 'detailed');
  } catch {
    // saklanamazsa seçim bu oturum için geçerli kalır
  }
  listeners.forEach((l) => l());
}

export function useSimpleMode(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => simple
  );
}
