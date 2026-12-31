import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeNotice, getNotice, noticeDuration, notify } from '../src/utils/notice';

test('bildirim: kısa yazı kendiliğinden kapanır, düğmeli olan kapatılana kadar durur', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  notify('Güncelsin');
  t.mock.timers.tick(noticeDuration('Güncelsin') - 1);
  assert.equal(getNotice()?.text, 'Güncelsin');
  t.mock.timers.tick(1);
  assert.equal(getNotice(), null);
  // Önceki bildirimin süresi yenisini kapatmaz
  notify('Eski');
  notify('Yeni sürüm', { label: 'Güncelle', run: () => undefined });
  t.mock.timers.tick(60000);
  assert.equal(getNotice()?.text, 'Yeni sürüm');
  closeNotice();
  assert.equal(getNotice(), null);
});
