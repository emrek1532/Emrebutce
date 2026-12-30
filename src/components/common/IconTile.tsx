import React from 'react';
import { Bike, Building2, Car, CreditCard, Gem, HandCoins, House, Landmark, Receipt, Users, Wallet, Wrench } from 'lucide-react';

// Banka rengi (kart yüzeyi ve simge kutusu)
export const bankColor = (bank: string) => {
  const b = bank.toLocaleLowerCase('tr-TR');
  if (b.includes('garanti')) return 'bg-emerald-700';
  if (b.includes('deniz')) return 'bg-blue-700';
  if (b.includes('yapı') || b.includes('yapi') || b.includes('world')) return 'bg-indigo-900';
  if (b.includes('iş') || b.includes('is bank') || b.includes('maximum')) return 'bg-blue-950';
  if (b.includes('akbank') || b.includes('axess') || b.includes('ziraat') || b.includes('halk')) return 'bg-red-800';
  if (b.includes('qnb') || b.includes('finans') || b.includes('enpara')) return 'bg-violet-800';
  if (b.includes('vakıf') || b.includes('vakif')) return 'bg-amber-800';
  return 'bg-neutral-700';
};

const RULES: [RegExp, React.ElementType, string][] = [
  [/maaş|gelir/, Wallet, 'bg-lime-200 text-lime-900 dark:bg-lime-900 dark:text-lime-200'],
  [/kira|konut/, House, 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'],
  [/eminevim|fuzul|ev\b|balkon/, Building2, 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300'],
  [/kuyum|altın/, Gem, 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300'],
  [/usta|elektrik|tamir/, Wrench, 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300'],
  [/motor|noter|mtv/, Bike, 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'],
  [/araba|araç|kasko|sigorta/, Car, 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'],
  [/arkadaş|elden/, Users, 'bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300'],
  [/kredi|yapılandırma|banka/, Landmark, 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'],
  [/borç/, HandCoins, 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300']
];

// Satır başındaki renkli simge: adından ne olduğu tahmin edilir, okumadan ayırt edilsin diye
export const IconTile: React.FC<{ text: string; bank?: string }> = ({ text, bank }) => {
  const t = text.toLocaleLowerCase('tr-TR');
  const [, Icon, color] = bank ? [null, CreditCard, `${bankColor(bank)} text-white`] : (RULES.find(([r]) => r.test(t)) ?? [null, Receipt, 'bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300']);
  return (
    <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${color}`} aria-hidden="true">
      <Icon className="w-5 h-5" />
    </span>
  );
};
