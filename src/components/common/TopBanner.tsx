import React from 'react';
import { applyUpdate, useUpdateAvailable } from '../../utils/appUpdate';
import { closeNotice, Notice, useNotice } from '../../utils/notice';
import { X } from 'lucide-react';

// Üstteki şerit: bildirimler ve yeni sürüm haberi
export const TopBanner: React.FC = () => {
  const notice = useNotice();
  const live = useUpdateAvailable();
  const shown: Notice | null = notice ?? (live ? { text: `Yeni sürüm hazır: v${live}`, action: { label: 'Güncelle', run: applyUpdate } } : null);
  return (
    <div role="status" aria-live="polite" className="fixed top-[calc(0.5rem+env(safe-area-inset-top))] inset-x-2 z-[90] mx-auto max-w-md pointer-events-none">
      {shown && (
        <div key={shown.text} className="banner-in pointer-events-auto flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-2xl bg-neutral-900 text-white shadow-2xl ring-1 ring-white/15">
          <span className="flex-1 py-1.5 text-sm whitespace-pre-line">{shown.text}</span>
          {shown.action && (
            <button
              type="button"
              onClick={() => {
                closeNotice();
                shown.action!.run();
              }}
              className="shrink-0 px-4 min-h-10 rounded-full bg-lime-300 text-sky-950 text-sm font-bold"
            >
              {shown.action.label}
            </button>
          )}
          {notice && (
            <button type="button" onClick={closeNotice} aria-label="Bildirimi kapat" className="shrink-0 w-10 h-10 flex items-center justify-center text-white/70">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
