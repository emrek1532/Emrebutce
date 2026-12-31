import test from 'node:test';
import assert from 'node:assert/strict';
import { currentBalance, setBalance } from '../src/utils/bankBalance';
import type { Transaction } from '../src/types/budget';

const tx = (type: Transaction['type'], amount: number, date: string, o: Partial<Transaction> = {}): Transaction => ({
  id: `${type}${amount}${date}`, type, amount, currency: 'TRY', category: 'x', member: 'A', date, description: 'x', paymentMethod: 'Havale/EFT', createdAt: '', ...o
});

test('güncel bakiye: gelir artırır; gider, taksit, kart ödemesi ve birikim azaltır; kartla alışveriş dokunmaz', () => {
  const b = setBalance(10000, [], '2030-05-10');
  const txs = [
    tx('income', 5000, '2030-05-11'),
    tx('expense', 1000, '2030-05-11', { paymentMethod: 'Nakit' }),
    tx('expense', 700, '2030-05-12', { paymentMethod: 'Kredi Kartı' }),
    tx('expense', 2000, '2030-05-12', { paidCardId: 'c' }),
    tx('expense', 300, '2030-05-12', { paymentMethod: 'Kredi Kartı', installmentInfo: { current: 1, total: 2, installmentId: 'i' } }),
    tx('saving', 500, '2030-05-12')
  ];
  assert.deepEqual(currentBalance(b, txs, '2030-05-12'), { value: 11200, change: 1200 });
});

test('güncel bakiye: önceden girilenler, eski ve ileri tarihli kayıtlar ikinci kez sayılmaz', () => {
  const before = [tx('income', 9000, '2030-05-10'), tx('expense', 400, '2030-05-10'), tx('expense', 800, '2030-05-20')];
  const b = setBalance(-1500, before, '2030-05-10');
  assert.equal(currentBalance(b, before, '2030-05-10').value, -1500);
  const later = [...before, tx('expense', 100, '2030-05-10', { id: 'n' }), tx('expense', 50, '2030-05-02')];
  assert.equal(currentBalance(b, later, '2030-05-10').value, -1600);
  assert.equal(currentBalance(b, later, '2030-05-20').value, -2400);
  // O gün girilmiş yanlış kayıt silinince bakiye geri döner
  assert.equal(currentBalance(b, before.filter((t) => t.amount !== 400), '2030-05-10').value, -1100);
});
