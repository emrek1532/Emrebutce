import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addNetSnapshot, netChange, netWorth } from '../src/utils/netWorth';
import { moveSpending, refundParts } from '../src/utils/cardMoves';
import { currentBalance } from '../src/utils/bankBalance';
import { monthTotals } from '../src/utils/monthStats';
import { mergeVault } from '../src/utils/vaultMerge';
import { checkPin, lockOn, removeLock, setPin, waitAfter, waitLeft } from '../src/utils/appLock';

// Bütün rakamlar uydurmadır
const tx = (x: object = {}) => ({ id: 't', type: 'expense', amount: 100, currency: 'TRY', category: 'Giyim', member: 'A', date: '2030-05-03', description: 'x', paymentMethod: 'Kredi Kartı', cardId: 'c', createdAt: '', ...x }) as any;
const card = (x: object = {}) => ({ id: 'c', bank: 'B', name: 'K', member: 'A', limit: 10000, currentDebt: 1200, statementDebt: 500, statementDay: 1, dueDay: 10, ...x }) as any;

test('net durum: para + birikim + hedef − kart − taksit; hiçbir para iki kez sayılmaz', () => {
  const n = netWorth(
    {
      balance: { amount: 10000, date: '2030-05-01', inn: 0, out: 0 },
      transactions: [
        tx({ type: 'saving', amount: 1000, cardId: undefined }), // ayrılan TL
        tx({ type: 'saving', amount: 2000, cardId: undefined, goalId: 'h' }), // hedefin içinde
        tx({ type: 'saving', amount: 3000, cardId: undefined, turnedToAsset: true }) // varlığa döndü
      ],
      assets: [{ id: 'a', kind: 'EUR', amount: 50, member: 'A', updatedAt: '' }],
      savingsGoals: [{ id: 'h', title: 'Tatil', currentAmount: 2000, targetAmount: 9000, currency: 'TRY' } as any],
      creditCards: [card({ futureInstallments: 300 }), card({ id: 'd', currentDebt: 100, futureInstallments: -50 })],
      installments: [{ id: 'l', monthlyAmount: 500, totalInstallments: 6, remainingInstallments: 3 } as any]
    },
    { source: 'Harem', updatedAt: '', items: { EUR: 60 } },
    '2030-05-10'
  );
  assert.deepEqual([n.cash, n.savings, n.goals, n.cards, n.debts], [4000, 4000, 2000, 1600, 1500]);
  assert.equal(n.net, 6900);
});

test('net durum kaydı ayda bir satırdır, günde bir kez yenilenir; geçen ayla karşılaştırılır', () => {
  let h = addNetSnapshot([], '2030-04-02', 100, true);
  assert.equal(addNetSnapshot(h, '2030-04-02', 999, true), h);
  h = addNetSnapshot(h, '2030-04-28', 200, true);
  h = addNetSnapshot(h, '2030-05-01', 250, true);
  assert.deepEqual(h.map((s) => [s.id, s.net]), [['2030-04', 200], ['2030-05', 250]]);
  assert.equal(netChange(h, { net: 500, hasBalance: true }, '2030-05-09'), 300);
  assert.equal(netChange(h, { net: 500, hasBalance: false }, '2030-05-09'), null);
  assert.equal(netChange(h, { net: 500, hasBalance: true }, '2030-07-09'), null);
});

test('karta iade borcu düşürür, silinince kart eski haline döner', () => {
  for (const amount of [300, 900, 5000]) {
    const t = tx({ amount: -amount, refund: true, paidParts: refundParts(card(), amount) });
    const after = moveSpending(card(), undefined, t);
    assert.equal(after.currentDebt, Math.max(0, 1200 - amount));
    const back = moveSpending(after, t, undefined);
    assert.deepEqual([back.currentDebt, back.statementDebt], [1200, 500], String(amount));
  }
});

test('iade: kartta kart harcamasını, nakitte gideri azaltır ve bakiyeyi artırır', () => {
  assert.equal(monthTotals([tx(), tx({ amount: -40, refund: true })], '2030-05').card, 60);
  const cash = tx({ amount: -40, refund: true, paymentMethod: 'Nakit', cardId: undefined });
  assert.equal(monthTotals([cash], '2030-05').expense, -40);
  assert.equal(currentBalance({ amount: 1000, date: '2030-05-01', inn: 0, out: 0 }, [cash], '2030-05-10').value, 1040);
});

test('eski sürümün göndermediği araçlar birleştirmede silinmez', () => {
  const empty = { version: 2, updatedAt: '', transactions: [], categoryLimits: [], savingsGoals: [], familyMembers: [], currency: 'TRY' } as any;
  const v = [{ id: 'a', name: 'Araba' }];
  assert.deepEqual(mergeVault({ ...empty, vehicles: v }, { ...empty, vehicles: v }, empty).vehicles, v);
  assert.deepEqual(mergeVault({ ...empty, vehicles: v }, { ...empty, vehicles: [] }, { ...empty, vehicles: v }).vehicles, []);
});

test('kilit: doğru şifre açar, 5 yanlıştan sonra doğru şifre de bekletilir', async () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
  await setPin('1234');
  assert.equal(lockOn(), true);
  assert.ok(![...store.values()].join().includes('1234'));
  assert.equal(await checkPin('1234'), true);
  for (let i = 0; i < 5; i++) assert.equal(await checkPin('0000'), false);
  assert.ok(waitLeft() > 0);
  assert.equal(await checkPin('1234'), false);
  assert.deepEqual([waitAfter(4), waitAfter(5), waitAfter(6), waitAfter(50)], [0, 30000, 60000, 3600000]);
  removeLock();
  assert.equal(lockOn(), false);
});
