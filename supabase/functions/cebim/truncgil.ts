// Truncgil (herkese açık fiyat servisi) → uygulamadaki türler, hepsi alış. Harem gelene kadar kullanılır.
const CODES = {
  has: 'HAS', ayar22: 'YIA', ayar18: '18AYARALTIN', ayar14: '14AYARALTIN', ceyrek: 'CEYREKALTIN', yarim: 'YARIMALTIN', tam: 'TAMALTIN',
  ata: 'ATAALTIN', gremse: 'GREMSEALTIN', ata5: 'BESLIALTIN', gumus: 'GUMUS', USD: 'USD', EUR: 'EUR', GBP: 'GBP'
};

export function truncgilPrices(d: Record<string, any>) {
  const items = Object.fromEntries(
    Object.entries(CODES).map(([kind, code]) => {
      const n = Number(d?.[code]?.Buying);
      return [kind, Number.isFinite(n) && n > 0 ? n : null];
    })
  );
  if (!items.ayar22 || !items.USD) throw new Error('Truncgil fiyatları eksik geldi');
  // "2030-01-01 22:07:02" Türkiye saatidir
  const time = new Date(`${String(d.Update_Date ?? '').replace(' ', 'T')}+03:00`);
  return { updatedAt: (Number.isNaN(time.getTime()) ? new Date() : time).toISOString(), items };
}
