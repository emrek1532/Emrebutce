import React, { useState } from 'react';
import { APP_VERSION } from '../../version';
import { applyUpdate, fetchLiveVersion } from '../../utils/appUpdate';

// Sürüm numarası: dokununca yayındaki sürüme bakar, yenisi varsa sorup günceller
export const VersionButton: React.FC<{ className: string; children: React.ReactNode }> = ({ className, children }) => {
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    const live = await fetchLiveVersion();
    setBusy(false);
    if (live && live !== APP_VERSION) {
      if (confirm(`Yeni sürüm hazır: v${live}. Şimdi güncellensin mi?`)) applyUpdate();
    } else if (live) alert(`Güncelsin: v${APP_VERSION}`);
    else if (confirm('Sürüm kontrol edilemedi. Önbelleği temizleyip yeniden yüklensin mi?')) applyUpdate();
  };
  return (
    <button type="button" disabled={busy} onClick={check} title="Güncellemeleri denetle" aria-label={`Sürüm ${APP_VERSION}, güncellemeleri denetle`} className={className}>
      {busy ? 'Bakılıyor…' : children}
    </button>
  );
};
