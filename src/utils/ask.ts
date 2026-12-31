// Evet/hayır soruları: tarayıcı kutusu yerine uygulamanın kendi penceresi. Cevap verilene kadar bekler.
import { useSyncExternalStore } from 'react';

export interface Question {
  text: string;
  yes: string; // onay düğmesinin yazısı
  danger: boolean; // silme ve geri dönüşü olmayan işler kırmızı görünür
}

let current: Question | null = null;
let resolve: ((ok: boolean) => void) | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

export function answer(ok: boolean) {
  const done = resolve;
  current = null;
  resolve = null;
  emit();
  done?.(ok);
}

export function ask(text: string, yes = 'Evet', danger = false): Promise<boolean> {
  // Açık soru varken yenisi gelirse eskisi "vazgeç" sayılır
  if (resolve) answer(false);
  current = { text, yes, danger };
  const result = new Promise<boolean>((r) => (resolve = r));
  emit();
  return result;
}

export const getQuestion = () => current;

export const useQuestion = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    getQuestion
  );
