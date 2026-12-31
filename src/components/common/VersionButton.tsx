import { notify } from '../../utils/notice';
import React, { useState } from 'react';
import { APP_VERSION } from '../../version';
import { applyUpdate, fetchLiveVersion } from '../../utils/appUpdate';

// Sürüm numarası: dokununca yayındaki sürüme bakar, sonucu üstteki şeritte gösterir
export const VersionButton: React.FC<{ className: string; children: React.ReactNode }> = ({ className, children }) => {
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    const live = await fetchLiveVersion();
    setBusy(false);
    if (live && live !== APP_VERSION) {
      notify(`Yeni sürüm hazır: v${live}`, { label: 'Güncelle', run: applyUpdate });
    } else if (live) notify(`Güncelsin: v${APP_VERSION}`);
    else notify('Sürüm kontrol edilemedi. İnternetini kontrol et.', { label: 'Yeniden yükle', run: applyUpdate });
  };
  return (
    <button type="button" disabled={busy} onClick={check} title="Güncellemeleri denetle" aria-label={`Sürüm ${APP_VERSION}, güncellemeleri denetle`} className={className}>
      {busy ? 'Bakılıyor…' : children}
    </button>
  );
};
