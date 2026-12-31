// Uygulama içi bildirim: tarayıcının "web sitesinin mesajı" kutusu yerine üstte kısa şerit gösterir
import { useSyncExternalStore } from 'react';

export interface Notice {
  text: string;
  action?: { label: string; run: () => void };
}

let current: Notice | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const set = (n: Notice | null) => {
  current = n;
  listeners.forEach((f) => f());
};

// Uzun yazı daha uzun kalır; düğmeli şerit kapatılana kadar durur
export const noticeDuration = (text: string) => Math.min(12000, Math.max(3500, text.length * 70));

export function notify(text: string, action?: Notice['action']) {
  clearTimeout(timer);
  set({ text, action });
  if (!action) timer = setTimeout(() => set(null), noticeDuration(text));
}

export function closeNotice() {
  clearTimeout(timer);
  set(null);
}

export const getNotice = () => current;

export const useNotice = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    getNotice
  );
