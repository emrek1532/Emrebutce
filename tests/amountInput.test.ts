import { test } from 'node:test';
import assert from 'node:assert/strict';
import { amountToRaw, pressAmountKey, readAmount, showAmount } from '../src/utils/amountInput';

const type = (keys: string[]) => keys.reduce(pressAmountKey, '');

test('uygulama içi tuşlar: binlik ayraç, virgül, silme', () => {
  assert.equal(type(['1', '2', '3', '4', ',', '5', '0', '9']), '1234.50');
  assert.equal(showAmount('1234.50'), '1.234,50');
  assert.equal(showAmount('1234.'), '1.234,');
  assert.equal(type([',', '5']), '0.5');
  assert.equal(type(['0', '0', '7']), '7');
  assert.equal(type(['1', ',', ',', 'sil', 'sil']), '');
});

test('bilgisayar klavyesi ve yapıştırma', () => {
  assert.equal(readAmount('1.2345', '5'), '12345');
  assert.equal(readAmount('12.', '.'), '12.');
  assert.equal(readAmount('1.234,5', '5'), '1234.5');
  assert.equal(readAmount('1234.56', null), '1234.56');
  assert.equal(readAmount('1.500 ₺', null), '1500');
});

test('önerilen tutar kuruşa yuvarlanır', () => {
  assert.equal(amountToRaw(3596.822), '3596.82');
  assert.equal(amountToRaw(0), '');
});
