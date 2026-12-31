import React, { useState } from 'react';
import { CreditCardAccount } from '../../types/budget';
import { cardLabel, PlanItem } from '../../utils/monthPlan';
import { availableLimitOf } from '../../utils/cardStatement';
import { bankColor } from '../common/IconTile';

const PEEK = 4; // arkadaki kartın görünen kısmı (rem)
const FRONT = 12.5; // öndeki kartın boyu (rem)

// Cüzdan: kartlar üst üste durur, dokunulan öne gelir; öndekine dokununca ödeme ve ayrıntı açılır
export const CardWallet: React.FC<{
  cards: CreditCardAccount[];
  items: PlanItem[];
  money: (v: number) => string;
  dayText: (date: string) => string;
  onOpen: (id: string) => void;
}> = ({ cards, items, money, dayText, onOpen }) => {
  const itemOf = (id: string) => items.find((i) => i.key === `card-${id}`);
  // Başta öndeki: ödemesi en yakın olan kart (items gün sırasındadır)
  const due = items.find((i) => i.kind === 'card' && !i.done && cards.some((c) => c.id === i.refId))?.refId;
  const [picked, setPicked] = useState<string | null>(null);
  const front = cards.find((c) => c.id === picked)?.id ?? due ?? cards[cards.length - 1].id;
  const order = [...cards.filter((c) => c.id !== front), ...cards.filter((c) => c.id === front)].map((c) => c.id);
  return (
    <div className="relative" style={{ height: `${(cards.length - 1) * PEEK + FRONT}rem` }}>
      {cards.map((card) => {
        const pos = order.indexOf(card.id);
        const isFront = card.id === front;
        const item = itemOf(card.id);
        const left = availableLimitOf(card);
        const usage = card.limit > 0 ? Math.min(100, Math.max(0, ((card.limit - left) / card.limit) * 100)) : 0;
        const min = item && !item.done ? `${item.estimated ? '≈ ' : ''}${money(item.amount - item.paid)}` : '';
        const label = item?.payFull ? 'tamamı' : item?.custom ? 'planın' : 'asgari';
        const Label = item?.payFull ? 'Tamamı' : item?.custom ? 'Planın' : 'Asgari';
        return (
          <button
            key={card.id}
            type="button"
            aria-label={isFront ? `${cardLabel(card)}: öde ve ayrıntı` : `${cardLabel(card)}: öne getir`}
            onClick={() => (isFront ? onOpen(card.id) : setPicked(card.id))}
            className={`wallet-card absolute inset-x-0 rounded-3xl px-5 py-4 text-left text-white flex flex-col ${bankColor(card.bank)}`}
            style={{ top: `${pos * PEEK}rem`, height: `${FRONT}rem`, zIndex: pos + 1 }}
          >
            <span className="flex justify-between gap-3 font-bold leading-tight">
              <span className="truncate">{cardLabel(card)}</span>
              <span className="tabular-nums whitespace-nowrap">{money(card.currentDebt)}</span>
            </span>
            <span className="mt-0.5 flex justify-between gap-3 text-xs text-white/85 tabular-nums">
              <span className="truncate">{card.member}</span>
              <span className="whitespace-nowrap">{isFront ? 'toplam borç' : min ? `${label} ${min} · ${dayText(item!.date)}` : item?.done ? `${label} ödendi ✓` : 'bu ay ödeme yok'}</span>
            </span>
            {card.limit > 0 && (
              <span className="block mt-5 w-full">
                <span className="block h-1.5 rounded-full bg-white/25 overflow-hidden">
                  <span className={`block h-full rounded-full ${usage >= 90 ? 'bg-rose-300' : 'bg-white'}`} style={{ width: `${usage}%` }} />
                </span>
                <span className="block mt-1.5 text-xs text-white/90 tabular-nums">{left < 0 ? `limit ${money(-left)} aşıldı` : `kalan limit ${money(left)}`}</span>
              </span>
            )}
            <span className="mt-auto flex items-end justify-between gap-3">
              <span>
                <span className="block text-xs text-white/85">{min ? `${Label}, son gün ${dayText(item!.date)}` : 'Bu ay'}</span>
                <span className="block text-xl font-bold tracking-tight tabular-nums">{min || (item?.done ? `${Label} ödendi ✓` : 'Ödeme yok')}</span>
              </span>
              <span className="px-5 h-10 flex items-center rounded-full bg-lime-300 text-sky-950 text-sm font-bold">{card.currentDebt > 0 ? 'Öde' : 'Ayrıntı'}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
};
