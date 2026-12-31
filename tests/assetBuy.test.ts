import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buyOf, holdingFor, moveAssetBuy } from '../src/utils/assetBuy';

// Bütün rakamlar uydurmadır
const held = (x: object = {}) => ({ id: 'a1', kind: 'EUR', amount: 100, member: 'A', updatedAt: '', ...x }) as any;
const buy = (x: object = {}) => ({ assetId: 'a1', kind: 'EUR', amount: 50, member: 'A', ...x }) as any;

test('alınan döviz aynı kişinin varlığına eklenir, kayıt silinince geri düşer', () => {
  const after = moveAssetBuy([held()], undefined, buy(), 'n');
  assert.equal(after[0].amount, 150);
  assert.equal(moveAssetBuy(after, buy(), undefined, 'n')[0].amount, 100);
});

test('ilk alışta varlık oluşur, silinince kalkar', () => {
  const after = moveAssetBuy([], undefined, buy(), 'n');
  assert.deepEqual(after.map((a) => [a.id, a.kind, a.amount, a.member]), [['a1', 'EUR', 50, 'A']]);
  assert.deepEqual(moveAssetBuy(after, buy(), undefined, 'n'), []);
});

test('miktar ya da tür düzeltilince eski alış geri alınır, yenisi eklenir', () => {
  assert.equal(moveAssetBuy([held()], buy(), buy({ amount: 70 }), 'n')[0].amount, 120);
  const moved = moveAssetBuy([held({ amount: 50 })], buy(), buy({ assetId: 'a2', kind: 'USD' }), 'n');
  assert.deepEqual(moved.map((a) => [a.id, a.kind, a.amount]), [['a2', 'USD', 50]]);
});

test('notlu varlığa ve başkasının varlığına eklenmez', () => {
  assert.equal(holdingFor([held({ note: 'kasada' }), held({ member: 'B' })], 'EUR', 'A'), undefined);
});

test('birikim olmaktan çıkarılan ya da geri alınan kayıt varlığa sayılmaz', () => {
  const t = { type: 'saving', member: 'A', turnedToAsset: true, assetBuy: { assetId: 'a1', kind: 'EUR', amount: 50 } } as any;
  assert.equal(buyOf(t)?.amount, 50);
  assert.equal(buyOf({ ...t, turnedToAsset: false }), undefined);
  assert.equal(buyOf({ ...t, type: 'expense' }), undefined);
});
