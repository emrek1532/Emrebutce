import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, ask, getQuestion } from '../src/utils/ask';

test('onay sorusu: cevabı bekler; yeni soru gelirse eskisi vazgeçilmiş sayılır', async () => {
  const first = ask('Silinsin mi?', 'Sil', true);
  assert.equal(getQuestion()?.yes, 'Sil');
  const second = ask('Geri alınsın mı?');
  assert.equal(await first, false);
  assert.equal(getQuestion()?.text, 'Geri alınsın mı?');
  answer(true);
  assert.equal(await second, true);
  assert.equal(getQuestion(), null);
});
