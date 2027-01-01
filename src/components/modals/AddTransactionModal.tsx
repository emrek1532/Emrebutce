import { notify } from '../../utils/notice';
import React, { useEffect, useRef, useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { Currency, PaymentMethod, Transaction, TransactionType } from '../../types/budget';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SAVING_CATEGORIES } from '../../data/initialData';
import { X, ArrowDownCircle, ArrowUpCircle, Mic, Square, PiggyBank, MessageSquareText, Car } from 'lucide-react';
import { parseBankSms } from '../../utils/smsParser';
import { guessExpenseCategory } from '../../utils/voiceTransaction';
import { categoriesByUse, lastMember, localToday, rememberMember } from '../../utils/quickEntry';
import { AmountField, AmountKeys } from '../common/AmountPad';
import { AssetBuyForm } from '../common/AssetBuyForm';
import { useActiveTab } from '../../utils/activeTab';
import { PayPicker } from '../common/PayPicker';
import { entryMonth } from '../../utils/monthPlan';
import { monthLabel } from '../common/MonthSwitcher';
import { defaultKind, kindOf, VEHICLE_CATEGORIES, VEHICLE_KINDS } from '../../utils/vehicles';
import { showAmount } from '../../utils/amountInput';
import { learnedCategory } from '../../utils/categoryMemory';
import { isVoiceSupported, listenOnce, parseVoiceTransaction, VoiceSession } from '../../utils/voiceTransaction';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editTransaction?: Transaction | null;
  // Pencere açılır açılmaz dinlemeye başla (mikrofon kısayolu)
  startWithVoice?: boolean;
  // Paylaşılan SMS gibi dışarıdan gelen hazır alanlar (yeni işlemde)
  prefill?: Partial<Pick<Transaction, 'type' | 'amount' | 'description' | 'date' | 'paymentMethod' | 'cardId' | 'refund' | 'vehicleId' | 'vehicleKind'>> | null;
}

const numAmountPreview = (text: string, n: number) => {
  const s = text.trim();
  const v = s.includes(',') ? Number(s.replace(/\./g, '').replace(',', '.')) : Number(s);
  return v > 0 ? (v / n).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) : '…';
};

export const AddTransactionModal: React.FC<Props> = ({
  isOpen,
  onClose,
  editTransaction,
  startWithVoice,
  prefill
}) => {
  const { vehicles, addTransaction, updateTransaction, familyMembers, savingsGoals, creditCards, transactions, setSelectedMonth, currency: activeCurrency } = useBudget();
  // Yeni işlem kısa formla açılır; "Detay" tüm alanları gösterir
  const [details, setDetails] = useState(false);
  // Altın/döviz alışı düzenlenirken de miktar ve ödenen TL birlikte sorulur
  const buyEdit = editTransaction?.type === 'saving' && editTransaction.assetBuy && editTransaction.turnedToAsset ? editTransaction : null;
  const quick = !details && !editTransaction;
  const [activeTab] = useActiveTab();
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [smsNote, setSmsNote] = useState<string | null>(null);

  const [type, setType] = useState<TransactionType>(editTransaction?.type || 'expense');
  const [amount, setAmount] = useState<string>(editTransaction ? String(Math.abs(editTransaction.amount)) : '');
  // İade: tutar artı yazılır, kayda eksi geçer (harcama ve kart borcu azalır)
  const [refund, setRefund] = useState(false);
  const [vehicleId, setVehicleId] = useState('');
  const [vehicleKind, setVehicleKind] = useState('');
  const [currency, setCurrency] = useState<Currency>(editTransaction?.currency || activeCurrency);
  const [category, setCategory] = useState<string>(
    editTransaction?.category || (type === 'expense' ? 'Diğer Harcamalar' : INCOME_CATEGORIES[0])
  );
  const [member, setMember] = useState<string>(
    editTransaction?.member || (familyMembers[0]?.name || 'Ortak')
  );
  const [date, setDate] = useState<string>(
    editTransaction?.date || localToday()
  );
  const [description, setDescription] = useState<string>(editTransaction?.description || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editTransaction?.paymentMethod || 'Kredi Kartı'
  );
  const [isRecurring, setIsRecurring] = useState<boolean>(editTransaction?.isRecurring || false);
  const [goalId, setGoalId] = useState<string>(editTransaction?.goalId || '');
  const [cardId, setCardId] = useState<string>(editTransaction?.cardId || '');
  // Kartla taksitli alışveriş: tutar TOPLAM fiyattır (banka da limitten tamamını düşer); ekstrede gelen aylık taksitler bununla eşleşir
  const [cardInstallments, setCardInstallments] = useState(1);

  const categoriesFor = (t: TransactionType) =>
    t === 'income' ? INCOME_CATEGORIES : t === 'saving' ? SAVING_CATEGORIES : EXPENSE_CATEGORIES;
  // Varsayılan kategori: giderde "Diğer Harcamalar" (listenin ilki "Konut & Kira" fark edilmeden seçili kalıyordu);
  // açıklama yazılınca uygun kategori kendiliğinden önerilir
  const defaultCategory = (t: TransactionType) => (t === 'expense' ? 'Diğer Harcamalar' : categoriesFor(t)[0]);

  // Pencere her açıldığında alanları düzenlenen işleme (ya da boş forma) göre doldur
  useEffect(() => {
    if (!isOpen) return;
    // Birikim sekmesindeyken + doğrudan birikimle açılır
    const t = editTransaction?.type || (activeTab === 'goals' && !startWithVoice && !prefill ? 'saving' : 'expense');
    setType(t);
    setAmount(editTransaction ? String(Math.abs(editTransaction.amount)) : '');
    setRefund(!!editTransaction?.refund);
    setVehicleId(editTransaction?.vehicleId ?? '');
    setVehicleKind(editTransaction?.vehicleKind ?? '');
    setCurrency(editTransaction?.currency || activeCurrency);
    setCategory(editTransaction?.category || defaultCategory(t));
    setMember(editTransaction?.member || lastMember(familyMembers.map((m) => m.name)) || familyMembers[0]?.name || 'Ortak');
    setDetails(!!prefill && !prefill.refund && !prefill.vehicleId);
    setDate(editTransaction?.date || localToday());
    setDescription(editTransaction?.description || '');
    setPaymentMethod(editTransaction?.paymentMethod || (creditCards.length === 0 ? 'Nakit' : 'Kredi Kartı'));
    setIsRecurring(editTransaction?.isRecurring || false);
    setGoalId(editTransaction?.goalId || '');
    // Yeni harcamada en son kartla girilen harcamanın kartı seçili gelir (yoksa ilk kart)
    const lastCardId = [...transactions]
      .filter((t) => t.cardId && creditCards.some((c) => c.id === t.cardId))
      .sort((a, b) => (b.createdAt ?? b.date).localeCompare(a.createdAt ?? a.date))[0]?.cardId;
    setCardId(editTransaction ? editTransaction.cardId || '' : lastCardId || creditCards[0]?.id || '');
    setMonthChoice(null);
    setCategoryTouched(!!editTransaction);
    setCardInstallments(editTransaction?.installmentInfo && !editTransaction.installmentInfo.installmentId ? editTransaction.installmentInfo.total : 1);
    setSmsOpen(false);
    setSmsText('');
    setSmsNote(null);
    if (!editTransaction && prefill) applyDraft(prefill);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editTransaction, prefill]);

  // Açıklamaya göre geçmişten kategori öner (kullanıcı kategoriyi elle seçmediyse)
  const suggestCategory = (desc: string, t: TransactionType) => {
    const learned = learnedCategory(desc, transactions, t, categoriesFor(t));
    if (learned) setCategory(learned);
    // Geçmişte yoksa açıklamadaki kelimelerden tahmin (ör. "mont" → Giyim, "benzin" → Ulaşım)
    else if (t === 'expense' && desc.trim()) {
      const guess = guessExpenseCategory(desc);
      if (EXPENSE_CATEGORIES.includes(guess)) setCategory(guess);
    }
  };

  const applyDraft = (d: NonNullable<Props['prefill']>) => {
    const t = d.type || 'expense';
    setType(t);
    setCategory(defaultCategory(t));
    setCategoryTouched(false);
    if (d.amount != null) setAmount(String(d.amount));
    if (d.date) setDate(d.date);
    if (d.description) {
      setDescription(d.description);
      suggestCategory(d.description, t);
    }
    if (d.paymentMethod) setPaymentMethod(d.paymentMethod);
    if (d.cardId) setCardId(d.cardId);
    if (d.refund) setRefund(true);
    if (d.vehicleId) pickVehicle(d.vehicleId, d.vehicleKind);
  };

  const pickVehicle = (id: string, kind = '') => {
    const k = kindOf(kind || defaultKind(category)).id;
    setVehicleId(id);
    if (!id) return;
    setVehicleKind(k);
    setCategory(kindOf(k).category);
    setCategoryTouched(true);
  };

  const fillFromSms = (text: string) => {
    const d = parseBankSms(text, creditCards);
    applyDraft({
      type: d.type,
      amount: d.amount ?? undefined,
      description: d.description,
      date: d.date,
      paymentMethod: d.type === 'expense' ? (d.isCard ? 'Kredi Kartı' : 'Havale/EFT') : undefined,
      cardId: d.cardId
    });
    setSmsNote(d.amount === null ? 'Tutar bulunamadı, elle girin.' : 'SMS okundu — kontrol edip kaydedin.');
    setSmsOpen(false);
  };

  const selectType = (t: TransactionType) => {
    setType(t);
    setCategory(defaultCategory(t));
  };

  // Hangi ayın bütçesi: ayın son iki gününde Plan sonraki ayı gösterir, kayıt da oraya yazılır (değiştirilebilir)
  const [monthChoice, setMonthChoice] = useState<string | null>(null);
  const dateMonth = date.slice(0, 7);
  const kept = editTransaction && editTransaction.date.slice(0, 7) === dateMonth ? editTransaction.budgetMonth : undefined;
  const otherMonth = kept && kept !== dateMonth ? kept : entryMonth(date);
  const fallbackMonth = editTransaction ? kept ?? dateMonth : otherMonth ?? dateMonth;
  const budgetKey = monthChoice && (monthChoice === dateMonth || monthChoice === otherMonth) ? monthChoice : fallbackMonth;
  const monthPicker = otherMonth ? (
    <div className="flex items-center gap-1.5 text-sm" role="group" aria-label="Hangi ayın bütçesi">
      <span className="flex-1 text-neutral-600 dark:text-neutral-400">Hangi ayın bütçesi?</span>
      {[dateMonth, otherMonth].map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={budgetKey === m}
          onClick={() => setMonthChoice(m)}
          className={`h-10 px-4 rounded-full font-semibold ${budgetKey === m ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
        >
          {monthLabel(m).split(' ')[0]}
        </button>
      ))}
    </div>
  ) : null;

  const [isListening, setIsListening] = useState(false);
  const [voiceText, setVoiceText] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const voiceSessionRef = useRef<VoiceSession | null>(null);

  const startVoice = () => {
    if (isListening) {
      voiceSessionRef.current?.stop();
      return;
    }
    setVoiceError(null);
    setVoiceText(null);
    setIsListening(true);
    voiceSessionRef.current = listenOnce(
      (text) => {
        setVoiceText(text);
        const draft = parseVoiceTransaction(text, familyMembers.map((m) => m.name));
        setType(draft.type);
        setCategory(draft.category);
        if (draft.amount !== null) setAmount(String(draft.amount));
        if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
        if (draft.member) setMember(draft.member);
        setDate(draft.date);
        setDescription(draft.description);
        if (draft.amount === null) setVoiceError('Tutar anlaşılamadı, lütfen tutarı elle girin.');
      },
      (message) => setVoiceError(message),
      () => setIsListening(false)
    );
  };

  useEffect(() => {
    if (isOpen && startWithVoice && !editTransaction) startVoice();
    if (!isOpen) {
      voiceSessionRef.current?.stop();
      setVoiceText(null);
      setVoiceError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, startWithVoice]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      notify('Lütfen geçerli bir tutar giriniz.');
      return;
    }

    // Açıklama yazılmadıysa kategori adı kullanılır
    const vehicle = type === 'expense' ? vehicles.find((v) => v.id === vehicleId) : undefined;
    const isRefund = type === 'expense' && refund;
    const text = description.trim() || `${vehicle ? `${vehicle.name} · ${vehicleKind}` : category}${isRefund ? ' iadesi' : ''}`;
    // Silinmiş araca ait eski kaydın bağı düzenlerken kopmaz
    const extra = {
      refund: isRefund || undefined,
      vehicleId: type === 'expense' && vehicleId ? vehicleId : undefined,
      vehicleKind: type === 'expense' && vehicleId ? vehicleKind : undefined
    };

    if (editTransaction) {
      updateTransaction({
        ...editTransaction,
        type,
        ...extra,
        amount: isRefund ? -numAmount : numAmount,
        currency,
        category,
        member,
        date,
        description: text,
        budgetMonth: budgetKey !== dateMonth ? budgetKey : undefined,
        paymentMethod: type === 'expense' ? paymentMethod : 'Havale/EFT',
        isRecurring,
        goalId: type === 'saving' && goalId ? goalId : undefined,
        cardId: type === 'expense' && paymentMethod === 'Kredi Kartı' && cardId ? cardId : undefined,
        installmentInfo:
          type === 'expense' && !isRefund && paymentMethod === 'Kredi Kartı' && cardInstallments > 1
            ? { current: 1, total: cardInstallments }
            : editTransaction?.installmentInfo?.installmentId
            ? editTransaction.installmentInfo
            : undefined
      });
    } else {
      rememberMember(member);
      // Harcamalar listesi kaydın yazıldığı ayı göstersin
      setSelectedMonth(budgetKey);
      addTransaction({
        type,
        ...extra,
        amount: isRefund ? -numAmount : numAmount,
        currency,
        category,
        member,
        date,
        description: text,
        budgetMonth: budgetKey !== dateMonth ? budgetKey : undefined,
        paymentMethod: type === 'expense' ? paymentMethod : 'Havale/EFT',
        isRecurring,
        goalId: type === 'saving' && goalId ? goalId : undefined,
        cardId: type === 'expense' && paymentMethod === 'Kredi Kartı' && cardId ? cardId : undefined,
        installmentInfo:
          type === 'expense' && !isRefund && paymentMethod === 'Kredi Kartı' && cardInstallments > 1
            ? { current: 1, total: cardInstallments }
            : undefined
      });
    }

    onClose();
  };

  const currentCategoryList = categoriesFor(type);
  const sortedCategories = categoriesByUse(currentCategoryList, transactions, type);
  const chip = (on: boolean) => `shrink-0 h-10 px-3.5 rounded-full text-sm font-semibold ${on ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`;
  // Araç kategorilerinde hangi araç ve ne gideri olduğu da sorulur (tekrar dokununca bağ kalkar)
  const vehiclePicker = type === 'expense' && vehicles.length > 0 && (vehicleId || VEHICLE_CATEGORIES.includes(category)) ? (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4" role="group" aria-label="Hangi araç?">
        <Car className="w-5 h-5 shrink-0 text-sky-700 dark:text-sky-300" aria-hidden="true" />
        {vehicles.map((v) => (
          <button key={v.id} type="button" aria-pressed={vehicleId === v.id} onClick={() => pickVehicle(vehicleId === v.id ? '' : v.id, vehicleKind)} className={chip(vehicleId === v.id)}>
            {v.name}
          </button>
        ))}
      </div>
      {vehicleId && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4" role="group" aria-label="Ne gideri?">
          {VEHICLE_KINDS.map((k) => (
            <button key={k.id} type="button" aria-pressed={vehicleKind === k.id} onClick={() => pickVehicle(vehicleId, k.id)} className={chip(vehicleKind === k.id)}>
              {k.id}
            </button>
          ))}
        </div>
      )}
    </div>
  ) : null;
  const refundToggle = type === 'expense' ? (
    <button
      type="button"
      aria-pressed={refund}
      onClick={() => setRefund(!refund)}
      className={`h-10 px-3.5 rounded-full text-sm font-semibold ${refund ? 'bg-emerald-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
    >
      İade
    </button>
  ) : null;
  const pill = 'h-10 min-w-0 px-3 rounded-full bg-neutral-100 dark:bg-neutral-800 font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500';

  return (
    <div className="overlay z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 pb-[env(safe-area-inset-bottom)] sm:p-4 animate-in fade-in duration-200">
      <div role="dialog" aria-label={editTransaction ? 'İşlemi düzenle' : 'Yeni işlem'} className="w-full sm:max-w-lg bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-full flex flex-col">
        <div className="flex items-center gap-2 px-4 pt-3 pb-2">
          {quick ? (
            <div className="flex-1 flex gap-1" role="group" aria-label="Tür">
              {([['expense', 'Harcama'], ['income', 'Gelir'], ['saving', 'Birikim']] as const).map(([t, label]) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={type === t}
                  onClick={() => selectType(t)}
                  className={`h-10 px-3 rounded-full font-bold ${type === t ? 'bg-sky-900 text-white' : 'text-neutral-600 dark:text-neutral-400'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <h3 className="flex-1 text-lg font-bold">{editTransaction ? 'İşlemi düzenle' : 'Yeni işlem'}</h3>
          )}
          {quick && isVoiceSupported() && (
            <button
              type="button"
              title="Sesle doldur"
              aria-label="Sesle doldur"
              onClick={() => {
                setDetails(true);
                startVoice();
              }}
              className="w-10 h-10 rounded-full flex items-center justify-center text-sky-700 dark:text-sky-300"
            >
              <Mic className="w-5 h-5" />
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Kapat" className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {buyEdit || (quick && type === 'saving') ? (
          <AssetBuyForm
            key={buyEdit?.id ?? 'new'}
            edit={buyEdit}
            date={date}
            setDate={setDate}
            member={member}
            setMember={setMember}
            budgetMonth={budgetKey !== dateMonth ? budgetKey : undefined}
            monthPicker={monthPicker}
            onSaved={() => {
              if (!buyEdit) setSelectedMonth(budgetKey);
              onClose();
            }}
          />
        ) : (
        <form onSubmit={handleSubmit} className={`px-4 pt-1 pb-3 overflow-y-auto ${quick ? 'space-y-2.5' : 'space-y-4'}`}>
          {quick ? (
          <>
            <AmountField value={amount} onChange={setAmount} />
            {type === 'expense' && (
              <PayPicker
                cards={creditCards}
                method={paymentMethod}
                cardId={cardId}
                onPick={(m, id) => {
                  setPaymentMethod(m);
                  setCardId(id);
                }}
              />
            )}
            {!(type === 'expense' && vehicleId) && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4" role="group" aria-label="Kategori">
              {sortedCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={category === cat}
                  onClick={() => {
                    setCategory(cat);
                    setCategoryTouched(true);
                  }}
                  className={`shrink-0 h-10 px-3.5 rounded-full text-sm font-semibold ${category === cat ? 'bg-sky-700 text-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
            )}
            {vehiclePicker}
            <input
              type="text"
              aria-label="Açıklama"
              placeholder="Not: ne için? (isteğe bağlı)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={(e) => !categoryTouched && suggestCategory(e.target.value, type)}
              className={`${pill} w-full px-4 text-sm font-normal`}
            />
            <div className="flex items-center gap-1.5 text-sm">
              <input type="date" aria-label="Tarih" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={`${pill} flex-1`} />
              {refundToggle}
              {type === 'expense' && !refund && paymentMethod === 'Kredi Kartı' ? (
                <select aria-label="Taksit" value={cardInstallments} onChange={(e) => setCardInstallments(Number(e.target.value))} className={pill}>
                  <option value={1}>Peşin</option>
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((n) => (
                    <option key={n} value={n}>
                      {n} taksit
                    </option>
                  ))}
                </select>
              ) : null}
              <button type="button" onClick={() => setDetails(true)} className="h-10 px-2 font-semibold text-sky-700 dark:text-sky-300">
                Detay
              </button>
            </div>
            {monthPicker}
            <AmountKeys value={amount} onChange={setAmount} />
            <button type="submit" disabled={!(Number(amount) > 0)} className="w-full h-12 text-base font-bold rounded-2xl bg-lime-300 text-sky-950 disabled:opacity-50">
              {Number(amount) > 0 ? `${showAmount(amount)} ₺ ${type === 'expense' && refund ? 'iadeyi ' : ''}kaydet` : 'Tutarı yaz'}
            </button>
          </>
          ) : (
          <>
          {/* Banka SMS'inden doldur */}
          {!editTransaction && (
            <div className="space-y-2">
              {!smsOpen ? (
                <button
                  type="button"
                  onClick={() => setSmsOpen(true)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-xl border border-dashed border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300"
                >
                  <MessageSquareText className="w-4 h-4" /> Banka SMS'inden doldur
                </button>
              ) : (
                <div className="space-y-2">
                  <textarea
                    autoFocus
                    rows={3}
                    value={smsText}
                    onChange={(e) => setSmsText(e.target.value)}
                    placeholder="Bankadan gelen harcama SMS'ini buraya yapıştırın"
                    className="w-full px-3 py-2.5 text-sm rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                  />
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setSmsOpen(false)} className="flex-1 py-2 text-xs font-semibold rounded-lg border border-neutral-300 dark:border-neutral-700">
                      Vazgeç
                    </button>
                    <button type="button" disabled={!smsText.trim()} onClick={() => fillFromSms(smsText)} className="flex-1 py-2 text-xs font-semibold rounded-lg bg-sky-600 text-white disabled:opacity-50">
                      Doldur
                    </button>
                  </div>
                </div>
              )}
              {smsNote && <p className="text-[11px] text-center text-sky-700 dark:text-sky-300">{smsNote}</p>}
            </div>
          )}

          {/* Sesli giriş */}
          {isVoiceSupported() && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={startVoice}
                className={`w-full flex items-center justify-center gap-2 py-3 text-sm font-semibold rounded-xl transition-colors ${
                  isListening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800'
                }`}
              >
                {isListening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{isListening ? 'Dinliyorum… (durdurmak için dokunun)' : 'Sesle Doldur'}</span>
              </button>
              {!voiceText && !voiceError && !isListening && (
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 text-center">
                  Örn: "Markette 250 lira harcadım", "Maaş yattı 45 bin lira", "Dün benzine 2 bin lira nakit"
                </p>
              )}
              {voiceText && (
                <p className="text-[11px] text-neutral-600 dark:text-neutral-300 text-center">
                  Duyulan: <strong>"{voiceText}"</strong> — kontrol edip kaydedin.
                </p>
              )}
              {voiceError && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 text-center">{voiceError}</p>
              )}
            </div>
          )}

          {/* Tür: Gider / Gelir / Birikim */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-100 dark:bg-neutral-800/80 rounded-xl">
            {([
              ['expense', 'Gider', ArrowDownCircle, 'bg-rose-500'],
              ['income', 'Gelir', ArrowUpCircle, 'bg-sky-600'],
              ['saving', 'Birikim', PiggyBank, 'bg-amber-500']
            ] as const).map(([t, label, Icon, active]) => (
              <button
                key={t}
                type="button"
                onClick={() => selectType(t)}
                className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold rounded-lg transition-all ${
                  type === t
                    ? `${active} text-white shadow-xs`
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {type === 'saving' && (
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Hangi hedefe? (isteğe bağlı)
              </label>
              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">Genel birikim (hedefe bağlı değil)</option>
                {savingsGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Amount & Currency */}
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Tutar *
              </label>
              <input
                type="number"
                step="any"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-base font-mono font-semibold rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Para Birimi
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                className="w-full px-3 py-2.5 text-sm font-semibold rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="TRY">₺ TRY</option>
                <option value="USD">$ USD</option>
                <option value="EUR">€ EUR</option>
                <option value="GBP">£ GBP</option>
              </select>
            </div>
          </div>

          {monthPicker}

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Açıklama (boş bırakılabilir)
            </label>
            <input
              type="text"
              placeholder="Örn: Haftalık market alışverişi, Kira vb."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={(e) => !categoryTouched && !editTransaction && suggestCategory(e.target.value, type)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          {/* Category & Member */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setCategoryTouched(true);
                }}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {currentCategoryList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Aile Üyesi
              </label>
              <select
                value={member}
                onChange={(e) => setMember(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {familyMembers.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {vehiclePicker}

          {/* Date & Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                İşlem Tarihi
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

          </div>

          {type === 'expense' && !editTransaction && /kart.*(borc|borç|ödeme|odeme)|ekstre/i.test(description) && (
            <p className="text-[11px] rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 p-2">
              Kart borcunu ödediysen buradan değil, <b>Ana sayfadaki sıradaki ödemelerden</b> ya da <b>Kartlar</b>'dan gir. Böylece kartın borcu da düşer ve harcama iki
              kez sayılmaz.
            </p>
          )}

          {type === 'expense' && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{refund ? 'Para nereye iade edildi? (kart seçersen borcu azalır)' : 'Neyle ödedin? (kart seçersen borcu o karta eklenir)'}</p>
                {refundToggle}
              </div>
              <PayPicker
                cards={creditCards}
                method={paymentMethod}
                cardId={cardId}
                onPick={(m, id) => {
                  setPaymentMethod(m);
                  setCardId(id);
                }}
              />
            </div>
          )}

          {type === 'expense' && !refund && paymentMethod === 'Kredi Kartı' && creditCards.length > 0 && (
            <div>
              <div className="mt-2 flex items-center gap-2">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Taksit</label>
                <select
                  value={cardInstallments}
                  onChange={(e) => setCardInstallments(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                >
                  <option value={1}>Peşin</option>
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24].map((n) => (
                    <option key={n} value={n}>
                      {n} taksit
                    </option>
                  ))}
                </select>
              </div>
              {cardInstallments > 1 && (
                <p className="mt-1 text-[11px] text-neutral-500">
                  Tutara <b>toplam fiyatı</b> yazın (aylık taksiti değil). Banka da limitten tamamını düşer; aylık{' '}
                  {numAmountPreview(amount, cardInstallments)} ₺ ekstrelere gelir, ekstre yüklenince tekrar eklenmez.
                </p>
              )}
            </div>
          )}

          <div className="sticky -bottom-3 -mx-4 px-4 pt-3 pb-3 bg-white dark:bg-neutral-900 border-t border-neutral-100 dark:border-neutral-800">
            <button type="submit" className="w-full h-12 text-base font-bold rounded-2xl bg-lime-300 text-sky-950">
              {editTransaction ? 'Değişiklikleri kaydet' : 'Kaydet'}
            </button>
          </div>
          </>
          )}
        </form>
        )}
      </div>
    </div>
  );
};
