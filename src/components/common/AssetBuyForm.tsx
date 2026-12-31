import React, { useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import type { AssetKind, Transaction } from '../../types/budget';
import { ASSET_LABELS } from '../../utils/assetPrices';
import { holdingFor } from '../../utils/assetBuy';
import { amountToRaw, showAmount } from '../../utils/amountInput';
import { rememberMember } from '../../utils/quickEntry';
import { AmountField, AmountKeys } from './AmountPad';

const KINDS: AssetKind[] = ['EUR', 'USD', 'TRY', 'ayar22', 'ceyrek', 'yarim', 'tam', 'ata', 'has', 'ayar14', 'ayar18', 'gremse', 'ata5', 'GBP', 'gumus'];

interface Props {
  edit?: Transaction | null; // assetBuy taşıyan kayıt
  date: string;
  setDate: (d: string) => void;
  member: string;
  setMember: (m: string) => void;
  budgetMonth?: string;
  monthPicker: React.ReactNode;
  onSaved: () => void;
}

// + → Birikim: "200 € aldım, 11.000 ₺ ödedim" tek kayıtta. TL seçilirse yalnızca para ayrılır.
export const AssetBuyForm: React.FC<Props> = ({ edit, date, setDate, member, setMember, budgetMonth, monthPicker, onSaved }) => {
  const { assets, saveAsset, addTransaction, updateTransaction, savingsGoals, familyMembers } = useBudget();
  // Elde olanlar başa gelir; en son dokunulan seçili açılır
  const [recent] = useState(() => [...assets].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((a) => a.kind));
  const kinds = KINDS.filter((k) => !edit || k !== 'TRY').sort((a, b) => Number(recent.includes(b)) - Number(recent.includes(a)));
  const [kind, setKind] = useState<AssetKind>(edit?.assetBuy?.kind ?? recent[0] ?? 'EUR');
  const [qty, setQty] = useState(amountToRaw(edit?.assetBuy?.amount ?? 0));
  const [paid, setPaid] = useState(amountToRaw(edit?.amount ?? 0));
  const [owned, setOwned] = useState(false); // zaten elimdeydi / hediye: bütçeden düşmez
  const [goalId, setGoalId] = useState('');
  const [active, setActive] = useState<'qty' | 'paid'>('qty');

  const isTL = kind === 'TRY';
  const { label, unit } = ASSET_LABELS[kind];
  const what = `${showAmount(qty)} ${unit === 'gr' || unit === 'adet' ? `${unit} ${label.toLocaleLowerCase('tr-TR')}` : unit}`;
  const showQty = !isTL;
  const showPaid = isTL || !owned;
  const field = showQty && showPaid ? active : showQty ? 'qty' : 'paid';
  const ready = (!showQty || Number(qty) > 0) && (!showPaid || Number(paid) > 0);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    const amount = Number(isTL ? paid : qty);
    const existing = holdingFor(assets, kind, member);
    rememberMember(member);
    if (owned) {
      saveAsset({ id: existing?.id, kind, member, amount: Math.round(((existing?.amount ?? 0) + amount) * 1e4) / 1e4 });
      return onSaved();
    }
    const common = { type: 'saving' as const, amount: Number(paid), currency: 'TRY' as const, member, date, budgetMonth, paymentMethod: 'Havale/EFT' as const };
    if (isTL) {
      const goal = savingsGoals.find((g) => g.id === goalId);
      addTransaction({ ...common, category: 'Birikim', description: goal ? `${goal.title} birikimi` : 'Birikim', goalId: goal?.id });
      return onSaved();
    }
    const old = edit?.assetBuy;
    const keep = old && old.kind === kind && edit.member === member;
    const buy = {
      ...common,
      category: ASSET_LABELS[kind].group === 'doviz' ? 'Döviz' : 'Altın',
      description: `${what} alındı`,
      turnedToAsset: true,
      assetBuy: { assetId: keep ? old.assetId : existing?.id ?? `asset-${Date.now()}`, kind, amount }
    };
    if (edit) updateTransaction({ ...edit, ...buy });
    else addTransaction(buy);
    onSaved();
  };

  const chip = (on: boolean) => `shrink-0 h-10 px-3.5 rounded-full text-sm font-semibold ${on ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`;
  const pill = 'h-10 min-w-0 px-3 rounded-full bg-neutral-100 dark:bg-neutral-800 font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500';
  const members = Array.from(new Set([...familyMembers.map((m) => m.name), 'Ortak', member]));

  return (
    <form onSubmit={save} className="px-4 pt-1 pb-3 overflow-y-auto space-y-2.5">
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4" role="group" aria-label="Ne aldın?">
        {kinds.map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>
            {k === 'TRY' ? 'TL ayır' : ASSET_LABELS[k].label}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        {showQty && (
          <AmountField
            value={qty}
            onChange={setQty}
            unit={unit}
            title={unit === 'gr' ? 'Kaç gram?' : unit === 'adet' ? 'Kaç adet?' : `Kaç ${label.toLocaleLowerCase('tr-TR')}?`}
            active={field === 'qty'}
            onFocus={() => setActive('qty')}
          />
        )}
        {showPaid && (
          <AmountField
            key={isTL ? 'tl' : 'paid'}
            value={paid}
            onChange={setPaid}
            title={isTL ? 'Kaç TL?' : 'Kaç TL ödedin?'}
            active={field === 'paid'}
            autoFocus={isTL}
            onFocus={() => setActive('paid')}
          />
        )}
      </div>
      {!edit && (
        <div className="flex gap-1.5" role="group" aria-label="Para nereden?">
          <button type="button" aria-pressed={!owned} onClick={() => setOwned(false)} className={`${chip(!owned)} flex-1`}>
            {isTL ? 'Şimdi ayırdım' : 'Şimdi aldım'}
          </button>
          <button type="button" aria-pressed={owned} onClick={() => setOwned(true)} className={`${chip(owned)} flex-1`}>
            Zaten vardı / hediye
          </button>
        </div>
      )}
      <p className="text-sm text-neutral-600 dark:text-neutral-400" aria-live="polite">
        {owned
          ? 'Yalnızca birikimine eklenir, bütçenden düşmez.'
          : isTL
            ? 'Bütçenden düşer, birikimine eklenir.'
            : ready
              ? `1 ${unit} = ${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(paid) / Number(qty))} ₺ · TL bütçenden düşer, aldığın birikimine eklenir.`
              : 'Ödediğin TL bütçenden düşer, aldığın birikimine eklenir.'}
      </p>
      <div className="flex items-center gap-1.5 text-sm">
        {!owned && <input type="date" aria-label="Tarih" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={`${pill} flex-1`} />}
        <select aria-label="Kimin" value={member} onChange={(e) => setMember(e.target.value)} className={`${pill} flex-1`}>
          {members.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>
      {isTL && !owned && savingsGoals.length > 0 && (
        <select aria-label="Hangi hedefe?" value={goalId} onChange={(e) => setGoalId(e.target.value)} className={`${pill} w-full text-sm`}>
          <option value="">Hedefe bağlı değil</option>
          {savingsGoals.map((g) => (
            <option key={g.id} value={g.id}>{g.title}</option>
          ))}
        </select>
      )}
      {!owned && monthPicker}
      <AmountKeys value={field === 'qty' ? qty : paid} onChange={field === 'qty' ? setQty : setPaid} />
      <button type="submit" disabled={!ready} className="w-full h-12 px-3 truncate text-base font-bold rounded-2xl bg-lime-300 text-sky-950 disabled:opacity-50">
        {!ready ? (showQty && !(Number(qty) > 0) ? 'Miktarı yaz' : showPaid && !isTL ? 'Ödediğin TL’yi yaz' : 'Tutarı yaz') : isTL ? `${showAmount(paid)} ₺ kaydet` : owned ? `${what} kaydet` : `${what} · ${showAmount(paid)} ₺ kaydet`}
      </button>
    </form>
  );
};
