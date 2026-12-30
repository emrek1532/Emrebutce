import test from 'node:test';
import assert from 'node:assert/strict';
import { categoriesByUse, enteredCardSpending, localToday } from '../src/utils/quickEntry';

test('hızlı giriş: kategoriler kullanım sıklığına göre sıralanır', () => {
  const tx = (type: 'expense' | 'income', category: string) => ({ type, category });
  const used = [tx('expense', 'C'), tx('expense', 'C'), tx('expense', 'B'), tx('income', 'A')];
  assert.deepEqual(categoriesByUse(['A', 'B', 'C', 'D'], used, 'expense'), ['C', 'B', 'A', 'D']);
});

test('hızlı giriş: tarih gece yarısından sonra da yerel gündür', () => {
  assert.equal(localToday(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
});

test('ekstre: aynı kartla elle girilen tek çekim zaten var sayılır, başka kart ve nakit sayılmaz', () => {
  const tx = (id: string, extra: object) => ({ id, type: 'expense' as const, currency: 'TRY' as const, date: '2026-01-05', amount: 100, ...extra });
  const map = enteredCardSpending(
    [tx('t-1', { cardId: 'c1' }), tx('stmt-x', {}), tx('t-2', { cardId: 'c2' }), tx('t-3', {}), tx('t-4', { cardId: 'c1', amount: 600, installmentInfo: { current: 1, total: 6 } })],
    'c1'
  );
  assert.deepEqual([...map], [['2026-01-05|100.00', 2]]);
});
