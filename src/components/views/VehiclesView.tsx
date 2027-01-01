import React, { useMemo, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import type { Transaction, Vehicle } from '../../types/budget';
import { ask } from '../../utils/ask';
import { notify } from '../../utils/notice';
import { budgetMonthOf } from '../../utils/budgetMonth';
import { convertCurrency, formatCurrency } from '../../utils/currencies';
import { txTone } from '../../utils/txStyle';
import { kindOf, vehicleYear } from '../../utils/vehicles';
import { YearlyPayments } from '../common/YearlyPayments';
import { AddTransactionModal } from '../modals/AddTransactionModal';
import { inputClass, labelClass, ModalFooter, ModalShell } from '../modals/DebtModals';
import { Bike, Car, ChevronLeft, ChevronRight, Fuel, Gauge, Pencil, Plus, Wrench } from 'lucide-react';

const money = (v: number) => formatCurrency(Math.round(v), 'TRY');
const QUICK = [
  { kind: 'Yakıt', label: 'Yakıt', icon: Fuel, color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300' },
  { kind: 'Tamir', label: 'Tamir', icon: Wrench, color: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300' },
  { kind: 'Bakım', label: 'Bakım', icon: Gauge, color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' },
  { kind: 'Diğer', label: 'Başka', icon: Plus, color: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' }
];

const VehicleModal: React.FC<{ vehicle: Vehicle | null; onClose: () => void; onSaved: () => void }> = ({ vehicle, onClose, onSaved }) => {
  const { familyMembers, saveVehicle, deleteVehicle } = useBudget();
  const [name, setName] = useState(vehicle?.name ?? '');
  const [plate, setPlate] = useState(vehicle?.plate ?? '');
  const [kind, setKind] = useState<Vehicle['kind']>(vehicle?.kind ?? 'car');
  const [member, setMember] = useState(vehicle?.member ?? 'Ortak');
  const members = Array.from(new Set([...familyMembers.map((m) => m.name), 'Ortak', member]));
  return (
    <ModalShell title={vehicle ? 'Aracı düzenle' : 'Araç ekle'} onClose={onClose}>
      <form
        className="p-5 overflow-y-auto space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return notify('Araca bir ad ver (ör. Egea).');
          saveVehicle({ id: vehicle?.id, name: name.trim(), plate: plate.trim().toLocaleUpperCase('tr-TR') || undefined, kind, member });
          onSaved();
        }}
      >
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Araç türü">
          {([['car', 'Araba', Car], ['motor', 'Motosiklet', Bike]] as const).map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`h-12 rounded-2xl flex items-center justify-center gap-2 font-semibold ${kind === k ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
            >
              <Icon className="w-5 h-5" /> {label}
            </button>
          ))}
        </div>
        <label className="block">
          <span className={labelClass}>Ad *</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn: Egea, eşimin arabası" required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Plaka (isteğe bağlı)</span>
            <input className={inputClass} value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="34 ABC 123" />
          </label>
          <label className="block">
            <span className={labelClass}>Kimin</span>
            <select className={inputClass} value={member} onChange={(e) => setMember(e.target.value)}>
              {members.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        </div>
        <ModalFooter
          submitLabel={vehicle ? 'Kaydet' : 'Ekle'}
          onDelete={
            vehicle
              ? async () => {
                  if (!(await ask(`"${vehicle.name}" silinsin mi?\nGirdiğin giderler Harcamalar'da, yıllık ödemeler Fatura & taksit'te kalır.`, 'Sil', true))) return;
                  deleteVehicle(vehicle.id);
                  onClose();
                }
              : undefined
          }
        />
      </form>
    </ModalShell>
  );
};

// Araçlarım: araç başına yıllık toplam, neye gittiği, sıradaki yıllık ödemeler ve gider listesi
export const VehiclesView: React.FC = () => {
  const { vehicles, transactions } = useBudget();
  const [picked, setPicked] = useState<string | null>(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [modal, setModal] = useState<{ vehicle: Vehicle | null } | null>(null);
  const [adding, setAdding] = useState<Partial<Transaction> | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [all, setAll] = useState(false);
  const vehicle = vehicles.find((v) => v.id === picked) ?? vehicles[0];
  const data = useMemo(() => vehicleYear(transactions, vehicle?.id ?? '', year), [transactions, vehicle?.id, year]);
  // Yıl içinde geçen ay sayısına bölünür (geçmiş yılda 12)
  const now = new Date();
  const months = year === now.getFullYear() ? now.getMonth() + 1 : 12;
  const modalEl = modal && <VehicleModal vehicle={modal.vehicle} onClose={() => setModal(null)} onSaved={() => setModal(null)} />;

  if (!vehicle)
    return (
      <div className="rounded-3xl bg-white dark:bg-neutral-900 p-6 text-center space-y-3">
        <Car className="w-10 h-10 mx-auto text-sky-600" />
        <h2 className="text-lg font-bold">Aracın sana ne kadara mal oluyor?</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-sm mx-auto">Aracını ekle; yakıt, bakım, tamir, sigorta ve MTV tek yerde toplansın, sırada ne olduğunu gör.</p>
        <button type="button" onClick={() => setModal({ vehicle: null })} className="h-12 px-6 rounded-2xl bg-lime-300 text-sky-950 font-bold">
          Araç ekle
        </button>
        {modalEl}
      </div>
    );

  const max = Math.max(1, ...data.byKind.map((k) => k.amount));
  const list = all ? data.list : data.list.slice(0, 8);
  const round = 'w-10 h-10 rounded-full flex items-center justify-center text-white/90 disabled:opacity-30';
  return (
    <div className="stagger space-y-4 max-w-2xl mx-auto">
      {vehicles.length > 1 && (
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="Araçlar">
        {vehicles.map((v) => {
          const Icon = v.kind === 'motor' ? Bike : Car;
          return (
            <button
              key={v.id}
              type="button"
              aria-pressed={v.id === vehicle.id}
              onClick={() => {
                setPicked(v.id);
                setAll(false);
              }}
              className={`shrink-0 h-11 px-4 rounded-full flex items-center gap-2 text-sm font-semibold ${v.id === vehicle.id ? 'bg-sky-700 text-white' : 'bg-white dark:bg-neutral-900'}`}
            >
              <Icon className="w-4 h-4" /> {v.name}
            </button>
          );
        })}
      </div>
      )}

      <section className="hero rounded-3xl text-white p-5" aria-label={`${vehicle.name} yıllık gider`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-bold truncate">{vehicle.name}</h2>
            <p className="text-sm text-sky-100">{[vehicle.plate, vehicle.member].filter(Boolean).join(' · ')}</p>
          </div>
          <button type="button" onClick={() => setModal({ vehicle })} aria-label={`${vehicle.name}: düzenle`} className="w-11 h-11 -mt-1 -mr-1 rounded-full bg-white/15 flex items-center justify-center">
            <Pencil className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-4 flex items-end justify-between gap-2">
          <div>
            <p className="text-3xl font-bold tracking-tight tabular-nums">{money(data.total)}</p>
            <p className="text-sm text-sky-100 tabular-nums">ayda ortalama {money(data.total / months)}</p>
          </div>
          <div className="flex items-center font-bold">
            <button type="button" onClick={() => setYear(year - 1)} aria-label="Önceki yıl" className={round}>
              <ChevronLeft className="w-5 h-5" />
            </button>
            {year}
            <button type="button" onClick={() => setYear(year + 1)} disabled={year >= now.getFullYear()} aria-label="Sonraki yıl" className={round}>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Tek dokunuşla gider: türü seç, tutarı yaz */}
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Gider ekle">
        {QUICK.map(({ kind, label, icon: Icon, color }) => (
          <button
            key={kind}
            type="button"
            aria-label={`${label} gideri ekle`}
            onClick={() => setAdding({ type: 'expense', vehicleId: vehicle.id, vehicleKind: kind })}
            className="rounded-3xl bg-white dark:bg-neutral-900 py-3.5 flex flex-col items-center gap-2 text-sm font-semibold active:scale-95 transition-transform"
          >
            <span className={`w-11 h-11 rounded-2xl flex items-center justify-center ${color}`}>
              <Icon className="w-5.5 h-5.5" />
            </span>
            {label}
          </button>
        ))}
      </div>

      <YearlyPayments vehicleId={vehicle.id} preset={{ vehicleId: vehicle.id, category: 'Sigorta & Araç', member: vehicle.member }} />

      <section className="space-y-3">
        <h3 className="text-lg font-bold">{year} giderleri</h3>
        {data.list.length === 0 ? (
          <p className="p-4 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-sm text-neutral-500 text-center">
            Bu yıl gider yok. Daha önce girdiğin bir harcamayı bağlamak için Harcamalar’da ona dokun, araç kategorisini ve aracı seç.
          </p>
        ) : (
          <ul className="rounded-3xl bg-white dark:bg-neutral-900 px-5 divide-y divide-neutral-100 dark:divide-neutral-800">
            {list.map((t) => {
              const tone = txTone(t);
              return (
                <li key={t.id}>
                  <button type="button" onClick={() => setEditing(t)} className="w-full py-3 flex items-center gap-3 text-left">
                    <span className="w-2.5 h-2.5 shrink-0 rounded-full" style={{ backgroundColor: kindOf(t.vehicleKind).color }} />
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold truncate">{t.description}</span>
                      <span className="block text-xs text-neutral-500">
                        {t.date.split('-').reverse().join('.')} · {kindOf(t.vehicleKind).id} · {t.paymentMethod}
                        {budgetMonthOf(t) !== t.date.slice(0, 7) ? ' · sonraki ayın bütçesi' : ''}
                      </span>
                    </span>
                    <b className={`tabular-nums whitespace-nowrap ${t.refund ? tone.text : ''}`}>
                      {t.refund ? '+' : ''}
                      {formatCurrency(Math.abs(convertCurrency(t.amount, t.currency, 'TRY')), 'TRY')}
                    </b>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {data.list.length > 8 && (
          <button type="button" onClick={() => setAll(!all)} className="w-full min-h-11 text-sm font-semibold text-sky-700 dark:text-sky-300">
            {all ? 'Daha az göster' : `Tümünü göster (${data.list.length})`}
          </button>
        )}
      </section>

      {data.byKind.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-neutral-900 p-5 space-y-3">
          <h3 className="font-bold">Nereye gitti?</h3>
          <ul className="space-y-2.5">
            {data.byKind.map((k) => (
              <li key={k.kind} className="text-sm">
                <div className="flex justify-between gap-3">
                  <span>{k.kind}</span>
                  <b className="tabular-nums">{money(k.amount)}</b>
                </div>
                <div className="mt-1 h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(0, (k.amount / max) * 100)}%`, backgroundColor: kindOf(k.kind).color }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button type="button" onClick={() => setModal({ vehicle: null })} className="w-full min-h-11 flex items-center justify-center gap-1.5 text-sm font-semibold text-sky-700 dark:text-sky-300">
        <Plus className="w-4 h-4" /> Başka araç ekle
      </button>

      {modalEl}
      <AddTransactionModal isOpen={!!adding || !!editing} prefill={adding} editTransaction={editing} onClose={() => { setAdding(null); setEditing(null); }} />
    </div>
  );
};
