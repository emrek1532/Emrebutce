import React from 'react';
import { Banknote, Check, CreditCard, Landmark } from 'lucide-react';
import { CreditCardAccount, PaymentMethod } from '../../types/budget';
import { availableLimitOf } from '../../utils/cardStatement';
import { cardLabel } from '../../utils/monthPlan';
import { formatCurrency } from '../../utils/currencies';
import { bankColor } from './IconTile';

interface Props {
  cards: CreditCardAccount[];
  method: PaymentMethod;
  cardId: string;
  onPick: (method: PaymentMethod, cardId: string) => void;
}

// "Neyle ödedin?": bütün kartlar + nakit + banka aynı anda görünür, tek dokunuşla seçilir
export const PayPicker: React.FC<Props> = ({ cards, method, cardId, onPick }) => {
  const isCard = method === 'Kredi Kartı';
  const known = cards.some((c) => c.id === cardId);
  const sameBank = (c: CreditCardAccount) => cards.filter((x) => x.bank === c.bank).length > 1;
  const item = (key: string, on: boolean, title: string, sub: string, color: string, Icon: React.ElementType, pick: () => void) => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      aria-label={`${title}${sub ? `, ${sub}` : ''}`}
      onClick={pick}
      className={`min-w-0 h-13 px-1 rounded-xl flex items-center gap-1 text-left border-2 ${
        on ? 'border-sky-600 dark:border-lime-300 bg-sky-50 dark:bg-sky-900' : 'border-transparent bg-neutral-100 dark:bg-neutral-800'
      }`}
    >
      <span className={`w-5 h-5 shrink-0 rounded-md text-white flex items-center justify-center ${color}`}>
        {on ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <Icon className="w-3.5 h-3.5" />}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] tracking-tight font-semibold leading-tight truncate">{title}</span>
        {sub && <span className="block text-xs text-neutral-600 dark:text-neutral-400 leading-tight truncate tabular-nums">{sub}</span>}
      </span>
    </button>
  );
  return (
    <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Neyle ödedin?">
      {cards.map((c) => {
        const left = availableLimitOf(c);
        return item(c.id, isCard && cardId === c.id, sameBank(c) ? cardLabel(c) : c.bank, c.limit > 0 ? (left < 1 ? 'limit dolu' : formatCurrency(Math.floor(left), 'TRY')) : '', bankColor(c.bank), CreditCard, () =>
          onPick('Kredi Kartı', c.id)
        );
      })}
      {/* Kartı kayıtlı olmayan (ya da kartı belirtilmemiş eski) harcama */}
      {(cards.length === 0 || (isCard && !known)) && item('kart', isCard, 'Kredi kartı', cards.length ? 'belirtilmemiş' : '', 'bg-neutral-600', CreditCard, () => onPick('Kredi Kartı', ''))}
      {item('nakit', method === 'Nakit', 'Nakit', '', 'bg-lime-700', Banknote, () => onPick('Nakit', cardId))}
      {item('banka', method === 'Banka Kartı' || method === 'Havale/EFT', 'Banka', '', 'bg-sky-700', Landmark, () => onPick('Banka Kartı', cardId))}
    </div>
  );
};
