import React, { useEffect, useRef } from 'react';
import { answer, useQuestion } from '../../utils/ask';

// Alttan açılan onay penceresi; dışına dokunmak ya da Esc "vazgeç" demektir
export const AskDialog: React.FC = () => {
  const q = useQuestion();
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!q) return;
    const before = document.activeElement as HTMLElement | null;
    cancel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      answer(false);
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      before?.focus?.();
    };
  }, [q]);
  if (!q) return null;
  return (
    <div className="overlay z-[85] bg-black/50 flex items-end sm:items-center justify-center" onClick={() => answer(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-describedby="ask-text"
        aria-label="Onay"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-full overflow-y-auto bg-white dark:bg-neutral-900 rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-5 text-neutral-900 dark:text-neutral-100"
      >
        <p id="ask-text" className="text-base font-semibold leading-snug whitespace-pre-line">{q.text}</p>
        <div className="grid grid-cols-2 gap-2">
          <button ref={cancel} type="button" onClick={() => answer(false)} className="h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-800 font-semibold">
            Vazgeç
          </button>
          <button type="button" onClick={() => answer(true)} className={`h-12 rounded-2xl font-bold ${q.danger ? 'bg-rose-600 text-white' : 'bg-lime-300 text-sky-950'}`}>
            {q.yes}
          </button>
        </div>
      </div>
    </div>
  );
};
