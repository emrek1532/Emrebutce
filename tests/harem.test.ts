import test from 'node:test';
import assert from 'node:assert/strict';
import { readPacket, viaPolling } from '../supabase/functions/cebim/harem.ts';

const row = { alis: '10', satis: '11' };
const full = { ALTIN: row, AYAR14: row, AYAR22: row, CEYREK_YENI: row, USDTRY: row, EURTRY: row };

test('Harem paketleri: açılış, yoklama ve fiyat', () => {
  const data = {};
  assert.equal(readPacket('0{"sid":"a"}', data), '40');
  assert.equal(readPacket('2', data), '3');
  assert.equal(readPacket(`42${JSON.stringify(['price_changed', { data: { ALTIN: row } }])}`, data), null);
  assert.deepEqual(data, { ALTIN: row });
  assert.throws(() => readPacket('44{"message":"yok"}', data));
});

test('Harem fiyatları HTTP ile parça parça toplanır', async () => {
  const { ALTIN, ...rest } = full;
  const event = (d: object) => `42${JSON.stringify(['price_changed', { data: d }])}`;
  const replies = ['0{"sid":"abc"}', `40{"sid":"x"}\x1e${event({ ALTIN })}`, `2\x1e${event(rest)}`];
  const posts: string[] = [];
  const fake = async (url: any, init: any) => {
    if (init.method === 'POST') {
      assert.match(String(url), /sid=abc/);
      posts.push(init.body);
      return new Response('ok');
    }
    return new Response(replies.shift());
  };
  assert.deepEqual(await viaPolling(2000, fake as typeof fetch), full);
  assert.deepEqual(posts, ['40', '3']);
});
