import { ask } from '../../utils/ask';
import { notify } from '../../utils/notice';
import React, { useEffect, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { lastStatementKey } from '../../utils/cardStatement';
import { CARRY_DEFAULT_FROM_DAY } from '../../utils/budgetMonth';
import { CreditCardAccount, InstallmentDebt, PaymentMethod, RecurringItem, TransactionType } from '../../types/budget';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../../data/initialData';
import { skipPassed } from '../../utils/yearly';
import { kindOf, VEHICLE_KINDS, YEARLY_PRESETS } from '../../utils/vehicles';
import { X } from 'lucide-react';

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

export const inputClass =
  'w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-sky-500';
export const labelClass = 'block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1';

export const ModalShell: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({
  title,
  onClose,
  children
}) => (
  <div className="overlay z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 pb-[env(safe-area-inset-bottom)] sm:p-4">
    <div className="w-full sm:max-w-lg bg-white dark:bg-neutral-900 rounded-t-2xl sm:rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden max-h-full flex flex-col">
      <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800">
        <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

export const ModalFooter: React.FC<{ submitLabel: string; onDelete?: () => void }> = ({ submitLabel, onDelete }) => (
  <div className="sticky -bottom-5 -mx-5 px-5 pt-3 pb-4 flex gap-2 bg-white dark:bg-neutral-900 border-t border-neutral-100 dark:border-neutral-800">
    {onDelete && (
      <button type="button" onClick={onDelete} className="h-12 px-5 font-semibold rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">
        Sil
      </button>
    )}
    <button type="submit" className="flex-1 h-12 font-bold rounded-2xl bg-lime-300 text-sky-950">
      {submitLabel}
    </button>
  </div>
);

// "1.500,50", "1.500", "1500.5" ve "1500" biçimlerini okur
const toNumber = (v: string) => {
  const s = v.trim().replace(/\s/g, '');
  if (s.includes(',')) return Number(s.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  return Number(s);
};
const clampDay = (v: string) => Math.min(31, Math.max(1, Math.round(Number(v) || 1)));

// --- Kredi kartı ---

interface CardModalProps {
  isOpen: boolean;
  onClose: () => void;
  editCard?: CreditCardAccount | null;
}

export const CreditCardModal: React.FC<CardModalProps> = ({ isOpen, onClose, editCard }) => {
  const { deleteCreditCard, addCreditCard, updateCreditCard, familyMembers } = useBudget();
  const [bank, setBank] = useState('');
  const [name, setName] = useState('');
  const [member, setMember] = useState('');
  const [limit, setLimit] = useState('');
  const [currentDebt, setCurrentDebt] = useState('');
  const [statementDebt, setStatementDebt] = useState('');
  const [statementDay, setStatementDay] = useState('1');
  const [dueDay, setDueDay] = useState('10');
  const [notes, setNotes] = useState('');
  // Bankanın gösterdiği kullanılabilir limit (isteğe bağlı): girilirse uygulama birebir eşitlenir
  const [available, setAvailable] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setAvailable('');
    setBank(editCard?.bank ?? '');
    setName(editCard?.name ?? '');
    setMember(editCard?.member ?? familyMembers[0]?.name ?? 'Ortak');
    setLimit(editCard ? String(editCard.limit) : '');
    setCurrentDebt(editCard ? String(editCard.currentDebt) : '');
    setStatementDebt(editCard ? String(editCard.statementDebt ?? editCard.currentDebt) : '');
    setStatementDay(String(editCard?.statementDay ?? 1));
    setDueDay(String(editCard?.dueDay ?? 10));
    setNotes(editCard?.notes ?? '');
  }, [isOpen, editCard, familyMembers]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const card = {
      bank: bank.trim(),
      name: name.trim() || bank.trim(),
      member,
      limit: toNumber(limit) || 0,
      currentDebt: toNumber(currentDebt) || 0,
      // Boş bırakılırsa ekstre borcu güncel borç kabul edilir
      statementDebt: statementDebt.trim() ? Math.min(toNumber(statementDebt) || 0, toNumber(currentDebt) || 0) : toNumber(currentDebt) || 0,
      statementKey: editCard?.statementKey ?? lastStatementKey({ statementDay: clampDay(statementDay) }),
      statementTotal: undefined as number | undefined,
      statementDay: clampDay(statementDay),
      dueDay: clampDay(dueDay),
      notes: notes.trim() || undefined
    };
    if (!card.bank) {
      notify('Lütfen bankayı yazın.');
      return;
    }
    // Ekstre borcu elle değiştiyse asgari hesabı yeni tutardan başlar
    card.statementTotal =
      editCard && editCard.statementDebt === card.statementDebt ? editCard.statementTotal ?? card.statementDebt : card.statementDebt;
    const sameStatement = !!editCard && editCard.statementDebt === card.statementDebt;
    // Bankadaki kullanılabilir limit girildiyse aradaki fark henüz ekstreye girmemiş taksitlerdir
    // Eksi çıkabilir: uygulama bankadan fazla düşmüşse fark geri eklenir (kalan limit her durumda bankayla aynı olur)
    const futureInstallments = available.trim()
      ? Math.round((card.limit - card.currentDebt - toNumber(available)) * 100) / 100
      : editCard?.futureInstallments;
    if (editCard) updateCreditCard({ ...editCard, ...card, futureInstallments, statementMinimum: sameStatement ? editCard.statementMinimum : undefined });
    else addCreditCard(card);
    onClose();
  };

  return (
    <ModalShell title={editCard ? 'Kartı Düzenle' : 'Kredi Kartı Ekle'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Banka *</label>
            <input className={inputClass} value={bank} onChange={(e) => setBank(e.target.value)} placeholder="Örn: İş Bankası" required />
          </div>
          <div>
            <label className={labelClass}>Kart adı</label>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn: Maximum" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Kart limiti (₺)</label>
            <input className={inputClass} inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="0" />
          </div>
          <div>
            <label className={labelClass}>Güncel toplam borç (₺)</label>
            <input className={inputClass} inputMode="decimal" value={currentDebt} onChange={(e) => setCurrentDebt(e.target.value)} placeholder="0" />
          </div>
        </div>
        <div>
          <label className={labelClass}>Bankadaki kullanılabilir limit (₺) — isteğe bağlı</label>
          <input className={inputClass} inputMode="text" value={available} onChange={(e) => setAvailable(e.target.value)} placeholder="ör. 4.121,05 (eksi ise -681,37)" />
          <p className="text-[11px] text-neutral-500 mt-1">
            Banka uygulamasındaki tutarı yazarsanız kalan limit birebir eşitlenir (aradaki fark gelmemiş taksit sayılır).
            {editCard?.futureInstallments
              ? editCard.futureInstallments > 0
                ? ` Şu an kayıtlı gelmemiş taksit: ${editCard.futureInstallments.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺.`
                : ` Şu an kayıtlı banka farkı: +${(-editCard.futureInstallments).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺.`
              : ''}
          </p>
        </div>
        <div>
          <label className={labelClass}>Son ekstre borcu (₺) — son ödeme gününe kadar ödenecek</label>
          <input className={inputClass} inputMode="decimal" value={statementDebt} onChange={(e) => setStatementDebt(e.target.value)} placeholder="Boşsa güncel borç" />
          <p className="mt-1 text-[11px] text-neutral-500">Kesim günü gelince güncel borç kendiliğinden yeni ekstre borcu olur.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Ekstre kesim günü</label>
            <input className={inputClass} type="number" min={1} max={31} value={statementDay} onChange={(e) => setStatementDay(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Son ödeme günü</label>
            <input className={inputClass} type="number" min={1} max={31} value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Kart sahibi</label>
          <select className={inputClass} value={member} onChange={(e) => setMember(e.target.value)}>
            {familyMembers.map((m) => (
              <option key={m.id} value={m.name}>
                {m.name}
              </option>
            ))}
            <option value="Ortak">Ortak</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Not</label>
          <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="İsteğe bağlı" />
        </div>
        <ModalFooter submitLabel={editCard ? 'Kaydet' : 'Kartı Ekle'} onDelete={editCard ? async () => (await ask(`"${editCard.bank + ' ' + editCard.name}" silinsin mi?`, 'Sil', true)) && (deleteCreditCard(editCard.id), onClose()) : undefined} />
      </form>
    </ModalShell>
  );
};

// --- Taksit / kredi ---

function addMonths(isoDate: string, months: number, day: number): string {
  const [y, m] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`;
}

function firstOfThisMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

interface InstallmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  editInstallment?: InstallmentDebt | null;
}

export const InstallmentModal: React.FC<InstallmentModalProps> = ({ isOpen, onClose, editInstallment }) => {
  const { deleteInstallment, addInstallment, updateInstallment, familyMembers, creditCards } = useBudget();
  const [title, setTitle] = useState('');
  const [creditor, setCreditor] = useState('');
  const [member, setMember] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [totalInstallments, setTotalInstallments] = useState('');
  const [paidInstallments, setPaidInstallments] = useState('0');
  const [paymentDay, setPaymentDay] = useState('10');
  const [startDate, setStartDate] = useState(firstOfThisMonth());
  const [notes, setNotes] = useState('');
  const [rate, setRate] = useState('');
  const [flexible, setFlexible] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(editInstallment?.title ?? '');
    setFlexible(!!editInstallment?.flexible);
    setRate(editInstallment?.monthlyInterestRate ? String(editInstallment.monthlyInterestRate).replace('.', ',') : '');
    setCreditor(editInstallment?.creditor ?? '');
    setMember(editInstallment?.member ?? familyMembers[0]?.name ?? 'Ortak');
    setMonthlyAmount(editInstallment ? String(editInstallment.monthlyAmount) : '');
    setTotalInstallments(editInstallment?.totalInstallments ? String(editInstallment.totalInstallments) : '');
    setPaidInstallments(String(editInstallment?.paidInstallments ?? 0));
    setPaymentDay(String(editInstallment?.paymentDayOfMonth ?? 10));
    setStartDate(editInstallment?.startDate ?? firstOfThisMonth());
    setNotes(editInstallment?.notes ?? '');
  }, [isOpen, editInstallment, familyMembers]);

  if (!isOpen) return null;

  const creditorOptions = Array.from(
    new Set(creditCards.map((c) => (c.name && c.name !== c.bank ? `${c.bank} ${c.name}` : c.bank)))
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = toNumber(monthlyAmount);
    if (!title.trim() || (!(amount > 0) && !editInstallment?.schedule)) {
      notify('Lütfen ad ve geçerli bir aylık tutar girin.');
      return;
    }
    const total = flexible ? 1 : Math.max(0, Math.round(Number(totalInstallments) || 0)) || undefined;
    const paid = Math.max(0, Math.round(Number(paidInstallments) || 0));
    const day = clampDay(paymentDay);
    const inst: Omit<InstallmentDebt, 'id'> = {
      title: title.trim(),
      creditor: creditor.trim() || 'Diğer',
      member,
      monthlyAmount: amount,
      totalInstallments: total,
      paidInstallments: total ? Math.min(paid, total) : paid,
      remainingInstallments: total ? Math.max(0, total - paid) : undefined,
      paymentDayOfMonth: day,
      startDate,
      endDate: total ? addMonths(startDate, total - 1, day) : '',
      category: 'Borç & Kredi',
      notes: notes.trim() || undefined,
      flexible: flexible || undefined,
      monthlyInterestRate: toNumber(rate) > 0 ? toNumber(rate) : undefined
    };
    if (editInstallment?.schedule) {
      // Değişken ödeme planında tutarlar ve dönemler plandan gelir; yalnızca bilgileri güncelle
      updateInstallment({
        ...editInstallment,
        title: inst.title,
        creditor: inst.creditor,
        member: inst.member,
        paymentDayOfMonth: inst.paymentDayOfMonth,
        notes: inst.notes,
        monthlyInterestRate: inst.monthlyInterestRate
      });
    } else if (editInstallment) updateInstallment({ ...editInstallment, ...inst });
    else addInstallment(inst);
    onClose();
  };

  return (
    <ModalShell title={editInstallment ? 'Taksiti Düzenle' : 'Taksit / Kredi Ekle'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
        <div>
          <label className={labelClass}>Ne için? *</label>
          <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn: Buzdolabı, İhtiyaç kredisi" required />
        </div>
        {!editInstallment?.schedule && (
          <label className="flex items-start gap-2 text-xs text-neutral-700 dark:text-neutral-300">
            <input type="checkbox" checked={flexible} onChange={(e) => setFlexible(e.target.checked)} className="mt-0.5" />
            <span>
              Belirli günü yok, tek seferde ödenecek (ör. ustaya borç). Tutara borcun tamamını yaz; paran artınca Plan ekranı ödemeni önerir.
            </span>
          </label>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Kart / Banka</label>
            <input
              className={inputClass}
              list="installment-creditors"
              value={creditor}
              onChange={(e) => setCreditor(e.target.value)}
              placeholder="Örn: İş Bankası"
            />
            <datalist id="installment-creditors">
              {creditorOptions.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={labelClass}>Aylık tutar (₺) *</label>
            <input className={inputClass} inputMode="decimal" value={monthlyAmount} onChange={(e) => setMonthlyAmount(e.target.value)} placeholder="0" required />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Toplam taksit</label>
            <input className={inputClass} type="number" min={0} value={totalInstallments} onChange={(e) => setTotalInstallments(e.target.value)} placeholder="12" />
          </div>
          <div>
            <label className={labelClass}>Ödenen</label>
            <input className={inputClass} type="number" min={0} value={paidInstallments} onChange={(e) => setPaidInstallments(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Ödeme günü</label>
            <input className={inputClass} type="number" min={1} max={31} value={paymentDay} onChange={(e) => setPaymentDay(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Aylık faiz oranı (%) — biliyorsanız, ör. 3,49</label>
          <input className={inputClass} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Boş bırakılabilir" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>İlk taksit ayı</label>
            <input className={inputClass} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className={labelClass}>Kimin</label>
            <select className={inputClass} value={member} onChange={(e) => setMember(e.target.value)}>
              {familyMembers.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
              <option value="Ortak">Ortak</option>
            </select>
          </div>
        </div>
        <div>
          <label className={labelClass}>Not</label>
          <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="İsteğe bağlı" />
        </div>
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
          Toplam taksit boş bırakılırsa süresiz (her ay devam eden) ödeme olarak kaydedilir.
        </p>
        <ModalFooter submitLabel={editInstallment ? 'Kaydet' : 'Taksiti Ekle'} onDelete={editInstallment ? async () => (await ask(`"${editInstallment.title}" silinsin mi?`, 'Sil', true)) && (deleteInstallment(editInstallment.id), onClose()) : undefined} />
      </form>
    </ModalShell>
  );
};

// --- Düzenli gelir / gider ---

interface RecurringModalProps {
  isOpen: boolean;
  onClose: () => void;
  editItem?: RecurringItem | null;
  // Yeni kalemde hazır gelen alanlar (ör. araç sayfasından yıllık sigorta)
  preset?: Partial<RecurringItem>;
}

export const RecurringModal: React.FC<RecurringModalProps> = ({ isOpen, onClose, editItem, preset }) => {
  const { vehicles, deleteRecurring, addRecurring, updateRecurring, familyMembers, creditCards } = useBudget();
  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [member, setMember] = useState('');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Havale/EFT');
  const [active, setActive] = useState(true);
  const [cardId, setCardId] = useState('');
  const [countForNextMonth, setCountForNextMonth] = useState(false);
  const [yearly, setYearly] = useState(false);
  const [months, setMonths] = useState<number[]>([]);
  const [everyYears, setEveryYears] = useState(1);
  const [firstYear, setFirstYear] = useState(new Date().getFullYear());
  const [vehicleId, setVehicleId] = useState('');
  const [vehicleKind, setVehicleKind] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setType(editItem?.type ?? 'expense');
    setTitle(editItem?.title ?? '');
    setAmount(editItem ? String(editItem.amount) : '');
    setCategory(editItem?.category ?? EXPENSE_CATEGORIES[0]);
    setMember(editItem?.member ?? familyMembers[0]?.name ?? 'Ortak');
    setDayOfMonth(String(editItem?.dayOfMonth ?? 1));
    setPaymentMethod(editItem?.paymentMethod ?? 'Havale/EFT');
    setActive(editItem?.active ?? true);
    setCardId(editItem?.cardId ?? '');
    setCountForNextMonth(editItem?.countForNextMonth ?? false);
    const from = editItem ?? preset;
    setYearly(!!from?.months);
    setMonths(from?.months ?? []);
    setEveryYears(from?.everyYears ?? 1);
    setFirstYear(from?.firstYear ?? new Date().getFullYear());
    setVehicleId(from?.vehicleId ?? '');
    setVehicleKind(from?.vehicleKind ?? '');
    if (!editItem && preset?.category) setCategory(preset.category);
    if (!editItem && preset?.member) setMember(preset.member);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editItem, familyMembers]);

  if (!isOpen) return null;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = toNumber(amount);
    if (!title.trim() || !(value > 0)) {
      notify('Lütfen ad ve geçerli bir tutar girin.');
      return;
    }
    const isYear = type === 'expense' && yearly;
    if (isYear && months.length === 0) {
      notify('Hangi ayda ödendiğini seç.');
      return;
    }
    const vehicle = type === 'expense' ? vehicleId : '';
    const item = {
      title: title.trim(),
      type,
      months: isYear ? [...months].sort((a, b) => a - b) : undefined,
      everyYears: isYear && everyYears > 1 ? everyYears : undefined,
      firstYear: isYear && everyYears > 1 ? firstYear : undefined,
      vehicleId: vehicle || undefined,
      vehicleKind: vehicle ? kindOf(vehicleKind).id : undefined,
      amount: value,
      category,
      member,
      dayOfMonth: clampDay(dayOfMonth),
      paymentMethod,
      active,
      cardId: type === 'expense' && paymentMethod === 'Kredi Kartı' && cardId ? cardId : undefined,
      countForNextMonth: type === 'income' ? countForNextMonth : undefined
    };
    const merged = { ...editItem, ...item };
    const full = { ...merged, skipMonths: skipPassed(merged, editItem) };
    if (editItem) updateRecurring({ ...full, id: editItem.id });
    else addRecurring(full);
    onClose();
  };

  const chip = (on: boolean) => `h-10 px-3.5 rounded-full text-sm font-semibold ${on ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`;
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  // Araç ödemesi türüne dokununca ad, kategori ve bilinen aylar (MTV) dolar
  const pickKind = (p: (typeof YEARLY_PRESETS)[number]) => {
    setVehicleKind(p.kind);
    setTitle(vehicle ? `${vehicle.name} ${p.kind}` : p.kind);
    setCategory(kindOf(p.kind).category);
    setMonths(p.months ?? (months.length > 1 ? [] : months));
    setEveryYears(p.everyYears ?? 1);
  };

  return (
    <ModalShell title={editItem ? 'Düzenli Kalemi Düzenle' : vehicle ? `${vehicle.name}: yıllık ödeme` : 'Düzenli Gelir / Gider Ekle'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
        {!editItem && preset?.vehicleId && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ne ödemesi?">
            {YEARLY_PRESETS.map((p) => (
              <button key={p.kind} type="button" aria-pressed={vehicleKind === p.kind} onClick={() => pickKind(p)} className={chip(vehicleKind === p.kind)}>
                {p.kind}
              </button>
            ))}
          </div>
        )}
        <div className={`${!editItem && preset?.vehicleId ? 'hidden' : 'grid'} grid-cols-2 gap-2 p-1 bg-neutral-100 dark:bg-neutral-800/80 rounded-xl`}>
          {(['expense', 'income'] as TransactionType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                setCategory(t === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
              }}
              className={`py-2 text-xs font-semibold rounded-lg ${
                type === t ? (t === 'income' ? 'bg-sky-600 text-white' : 'bg-rose-500 text-white') : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {t === 'income' ? 'Gelir (Maaş vb.)' : 'Gider (Kira vb.)'}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Ad *</label>
            <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn: Maaş, Kira" required />
          </div>
          <div>
            <label className={labelClass}>Tutar (₺) *</label>
            <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" required />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Kategori</label>
            <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>{type === 'expense' && yearly ? 'Ayın kaçı?' : 'Her ayın kaçı?'}</label>
            <input
              className={inputClass}
              type="number"
              min={1}
              max={31}
              value={dayOfMonth}
              onChange={(e) => {
                setDayOfMonth(e.target.value);
                if (!editItem && type === 'income') setCountForNextMonth(Number(e.target.value) >= CARRY_DEFAULT_FROM_DAY);
              }}
            />
          </div>
        </div>
        {type === 'expense' && (
          <div className="space-y-2">
            <div className="flex gap-1.5" role="group" aria-label="Ne sıklıkla?">
              {([[false, 'Her ay'], [true, 'Yılda bir / birkaç kez']] as const).map(([v, label]) => (
                <button key={label} type="button" aria-pressed={yearly === v} onClick={() => setYearly(v)} className={chip(yearly === v)}>
                  {label}
                </button>
              ))}
            </div>
            {yearly && (
              <>
                <p className={labelClass}>Hangi ayda? (birden çok seçebilirsin)</p>
                <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Hangi ayda?">
                  {MONTHS.map((m, i) => {
                    const on = months.includes(i + 1);
                    return (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setMonths(on ? months.filter((x) => x !== i + 1) : [...months, i + 1])}
                        className={`h-10 rounded-xl text-sm font-semibold ${on ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Kaç yılda bir?</label>
                    <select className={inputClass} value={everyYears} onChange={(e) => setEveryYears(Number(e.target.value))}>
                      <option value={1}>Her yıl</option>
                      <option value={2}>2 yılda bir</option>
                      <option value={3}>3 yılda bir</option>
                    </select>
                  </div>
                  {everyYears > 1 && (
                    <div>
                      <label className={labelClass}>Sıradaki hangi yıl?</label>
                      <select className={inputClass} value={firstYear} onChange={(e) => setFirstYear(Number(e.target.value))}>
                        {Array.from(new Set([firstYear, ...[0, 1, 2, 3].map((n) => new Date().getFullYear() + n)])).sort().map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </>
            )}
            {vehicles.length > 0 && (editItem || !preset?.vehicleId) && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Araç gideri mi?</label>
                  <select className={inputClass} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                    <option value="">Hayır</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                {vehicleId && (
                  <div>
                    <label className={labelClass}>Ne gideri?</label>
                    <select
                      className={inputClass}
                      value={kindOf(vehicleKind).id}
                      onChange={(e) => {
                        setVehicleKind(e.target.value);
                        setCategory(kindOf(e.target.value).category);
                      }}
                    >
                      {VEHICLE_KINDS.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.id}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        {type === 'income' && (
          <label className="flex items-start gap-2 text-xs text-neutral-700 dark:text-neutral-300">
            <input type="checkbox" className="mt-0.5" checked={countForNextMonth} onChange={(e) => setCountForNextMonth(e.target.checked)} />
            <span>
              <b>Sonraki ayın bütçesine say</b> — ay sonunda yatan maaş için (ör. 30 Ekim'de yatan maaş Kasım bütçesine girer).
            </span>
          </label>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Kimin</label>
            <select className={inputClass} value={member} onChange={(e) => setMember(e.target.value)}>
              {familyMembers.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
              <option value="Ortak">Ortak</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Ödeme yöntemi</label>
            <select className={inputClass} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
              {(['Havale/EFT', 'Nakit', 'Kredi Kartı', 'Banka Kartı'] as PaymentMethod[]).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
        {type === 'expense' && paymentMethod === 'Kredi Kartı' && creditCards.length > 0 && (
          <div>
            <label className={labelClass}>Hangi kart? (her ay borcuna eklenir)</label>
            <select className={inputClass} value={cardId} onChange={(e) => setCardId(e.target.value)}>
              <option value="">Kart belirtme</option>
              {creditCards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.bank} {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="w-4 h-4" />
          Aktif (günü gelince kendiliğinden işlem olarak eklensin)
        </label>
        <ModalFooter submitLabel={editItem ? 'Kaydet' : 'Ekle'} onDelete={editItem ? async () => (await ask(`"${editItem.title}" silinsin mi?`, 'Sil', true)) && (deleteRecurring(editItem.id), onClose()) : undefined} />
      </form>
    </ModalShell>
  );
};
