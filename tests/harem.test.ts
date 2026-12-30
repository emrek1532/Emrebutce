import test from 'node:test';
import assert from 'node:assert/strict';
import { haremItems, readPacket } from '../src/utils/harem.ts';
import { truncgilPrices } from '../supabase/functions/cebim/truncgil.ts';
import { pickPrices } from '../src/utils/priceOrder.ts';

test('Harem paketleri: açılış, yoklama ve fiyat', () => {
  const data = {};
  assert.equal(readPacket('0{"sid":"a"}', data), '40');
  assert.equal(readPacket('2', data), '3');
  assert.equal(readPacket(`42${JSON.stringify(['price_changed', { data: { ALTIN: { alis: '100.5', satis: '110' } } }])}`, data), null);
  assert.equal(haremItems(data).has, 100.5);
  assert.equal(haremItems(data).ayar22, null);
  assert.throws(() => readPacket('44{"message":"yok"}', data));
});

test('fiyat sırası: bugünkü Harem, Truncgil, eski Harem', () => {
  const now = new Date('2030-01-02T12:00:00');
  const at = (d: string) => new Date(d).toISOString();
  const harem = (d: string) => ({ source: 'Harem' as const, updatedAt: at(d), items: { ayar22: 100, ceyrek: null } });
  const trunc = { source: 'Truncgil' as const, updatedAt: at('2030-01-02T11:59:00'), items: { ayar22: 90, ceyrek: 300 } };
  assert.deepEqual(pickPrices(harem('2030-01-02T09:00:00'), trunc, undefined, now)?.items, { ayar22: 100, ceyrek: 300 });
  assert.equal(pickPrices(harem('2030-01-01T09:00:00'), trunc, undefined, now)?.source, 'Truncgil');
  assert.equal(pickPrices(harem('2030-01-01T09:00:00'), null, undefined, now)?.source, 'Harem');
  const manual = { updatedAt: at('2030-01-02T10:00:00'), items: { ayar22: 120 } };
  assert.equal(pickPrices(harem('2030-01-02T09:00:00'), trunc, manual, now)?.items.ayar22, 120);
  assert.equal(pickPrices(harem('2030-01-02T11:00:00'), trunc, manual, now)?.items.ayar22, 100);
  assert.equal(pickPrices(null, null), null);
});

test('Truncgil listesinden alış fiyatı ve Türkiye saati okunur', () => {
  const r = truncgilPrices({ Update_Date: '2030-01-01 22:07:02', YIA: { Buying: 100, Selling: 110 }, USD: { Buying: 5 } });
  assert.equal(r.items.ayar22, 100);
  assert.equal(r.items.EUR, null);
  assert.equal(r.updatedAt, '2030-01-01T19:07:02.000Z');
  assert.throws(() => truncgilPrices({}));
});
