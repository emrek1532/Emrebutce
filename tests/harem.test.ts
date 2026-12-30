import test from 'node:test';
import assert from 'node:assert/strict';
import { haremItems, readPacket } from '../src/utils/harem.ts';
import { pickPrices } from '../src/utils/assetPrices.ts';

test('Harem paketleri: açılış, yoklama ve fiyat', () => {
  const data = {};
  assert.equal(readPacket('0{"sid":"a"}', data), '40');
  assert.equal(readPacket('2', data), '3');
  assert.equal(readPacket(`42${JSON.stringify(['price_changed', { data: { ALTIN: { alis: '100.5', satis: '110' } } }])}`, data), null);
  assert.equal(haremItems(data).has, 100.5);
  assert.equal(haremItems(data).ayar22, null);
  assert.throws(() => readPacket('44{"message":"yok"}', data));
});

test('canlı ve elle yazılan fiyattan yenisi geçerli, eksik tür diğerinden gelir', () => {
  const live = { updatedAt: '2030-01-01T10:00:00Z', items: { ayar22: 100, EUR: 5, ceyrek: null } };
  const manual = { updatedAt: '2030-01-02T10:00:00Z', items: { ayar22: 120, ceyrek: 300 } };
  assert.deepEqual(pickPrices(live, manual)?.items, { ayar22: 120, EUR: 5, ceyrek: 300 });
  assert.deepEqual(pickPrices({ ...live, updatedAt: '2030-01-03T10:00:00Z' }, manual)?.items, { ayar22: 100, EUR: 5, ceyrek: 300 });
  assert.equal(pickPrices(null, manual)?.manual, true);
  assert.equal(pickPrices(live), live);
});
