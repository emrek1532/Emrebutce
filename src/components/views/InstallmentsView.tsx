import React, { useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { CreditCardAccount, InstallmentDebt, RecurringItem } from '../../types/budget';
import { formatCurrency, convertCurrency } from '../../utils/currencies';
import { CreditCardModal, InstallmentModal, RecurringModal } from '../modals/DebtModals';
import { StatementImportModal } from '../modals/StatementImportModal';
import { CardDetailSheet } from './CardDetailSheet';
import { DebtPlanner } from './DebtPlanner';
import { SubscriptionsCard } from '../common/SubscriptionsCard';
import { DebtPayoffChart } from '../charts/DebtPayoffChart';
import { buildMonthPlan, cardLabel, defaultPlanMonth, recurringAmount } from '../../utils/monthPlan';
import { bankColor, IconTile } from '../common/IconTile';
import { budgetMonthOf, monthKeyOf } from '../../utils/budgetMonth';
import { availableLimitOf, lastStatementKey } from '../../utils/cardStatement';
import { Check, ChevronDown, FileText, Plus } from 'lucide-react';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

// Bugünden sonraki ilk "ayın N'si" ve kalan gün
function nextDayOfMonth(day: number): { date: Date; daysLeft: number } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const build = (y: number, m: number) => {
    const last = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(day, last));
  };
  let date = build(today.getFullYear(), today.getMonth());
  if (date < today) date = build(today.getFullYear(), today.getMonth() + 1);
  return { date, daysLeft: Math.round((date.getTime() - today.getTime()) / 86400000) };
}

function formatShortDate(d: Date) {
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

// Değişken planda (ör. Eminevim) toplam dönem sayısı plandan, tutar sıradaki dönemden gelir
function totalOf(inst: InstallmentDebt) {
  return inst.schedule ? inst.schedule.length : inst.totalInstallments;
}

function currentAmount(inst: InstallmentDebt) {
  return inst.schedule ? inst.schedule.find((s) => !s.paid)?.amount ?? 0 : inst.monthlyAmount;
}

function isActive(inst: InstallmentDebt) {
  return totalOf(inst) ? (inst.remainingInstallments ?? 0) > 0 : true;
}

// Sıra: günü yaklaşan önce, sonra günü belli olmayan, en sonda bitenler
const debtOrder = (i: InstallmentDebt) => (!isActive(i) ? 100 : i.flexible ? 50 : i.paymentDayOfMonth || 1);

export type InstallmentsSection = 'cards' | 'debts' | 'recurring';

export const InstallmentsView: React.FC<{ section?: InstallmentsSection }> = ({ section = 'debts' }) => {
  const {
    installments,
    creditCards,
    currency,
    markInstallmentPaid,
    undoInstallmentPayment,
    isInstallmentPaidThisMonth,
    updateCreditCard,
    recurring,
    transactions
  } = useBudget();
  const [recModal, setRecModal] = useState<{ open: boolean; item: RecurringItem | null }>({ open: false, item: null });
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [cardModal, setCardModal] = useState<{ open: boolean; card: CreditCardAccount | null }>({ open: false, card: null });
  const [statementOpen, setStatementOpen] = useState(false);
  const [statementCard, setStatementCard] = useState<string | undefined>();
  // Dokunulan kartın detay penceresi
  const [detailCardId, setDetailCardId] = useState<string | null>(null);
  const detailCard = creditCards.find((c) => c.id === detailCardId) ?? null;
  const [openGroups, setOpenGroups] = useState<string[]>([]);
  const [instModal, setInstModal] = useState<{ open: boolean; inst: InstallmentDebt | null }>({ open: false, inst: null });

  const money = (tryAmount: number) => formatCurrency(convertCurrency(tryAmount, 'TRY', currency), currency);

  const activeInstallments = installments.filter(isActive);
  const monthlyLoad = activeInstallments.filter((i) => !i.flexible).reduce((sum, i) => sum + currentAmount(i), 0);
  // Kira, abonelik gibi her ay tekrarlayan giderler (taksitler hariç)
  const monthlyFixed = recurring.filter((r) => r.active && r.type === 'expense').reduce((sum, r) => sum + r.amount, 0);
  // Bu ay henüz ödenmemiş olanlar: "Bu ayı öde" denmemiş taksitler + günü gelmemiş (işlemi oluşmamış) düzenli giderler
  const thisMonth = monthKeyOf(new Date());
  const loadLeft = activeInstallments.filter((i) => !i.flexible && !isInstallmentPaidThisMonth(i.id)).reduce((sum, i) => sum + currentAmount(i), 0);
  const fixedLeft = recurring
    .filter((r) => r.active && r.type === 'expense' && !r.skipMonths?.includes(thisMonth) && !transactions.some((t) => t.id === `rec-${r.id}-${thisMonth}`))
    .reduce((sum, r) => sum + r.amount, 0);
  const totalCardDebt = creditCards.reduce((sum, c) => sum + c.currentDebt, 0);
  const totalCardLimit = creditCards.reduce((sum, c) => sum + c.limit, 0);
  // Limit girilmiş kartların kullanılabilir limiti (gelecek taksitler düşülür, eksi olabilir)
  const totalAvailable = creditCards.filter((c) => c.limit > 0).reduce((sum, c) => sum + availableLimitOf(c), 0);

  const usedPct = totalCardLimit > 0 ? Math.round(((totalCardLimit - totalAvailable) / totalCardLimit) * 100) : 0;
  // Kart satırındaki asgari/son gün Plan ekranıyla aynı hesaptan gelir
  const planMonth = defaultPlanMonth();
  const planItems = buildMonthPlan({ transactions, recurring, installments, creditCards, livingBudget: 0 }, planMonth).items;

  // Aynı kişiye aynı gün ödenen, süren taksitler tek satırda toplanır
  const debtGroups = [...installments]
    .sort((a, b) => debtOrder(a) - debtOrder(b))
    .reduce<InstallmentDebt[][]>((list, inst) => {
      const same = isActive(inst) && !inst.flexible && list.find((g) => isActive(g[0]) && !g[0].flexible && g[0].creditor === inst.creditor && g[0].paymentDayOfMonth === inst.paymentDayOfMonth);
      if (same) same.push(inst);
      else list.push([inst]);
      return list;
    }, []);
  const debtRow = (inst: InstallmentDebt) => {
    const active = isActive(inst);
    const paid = inst.paidInstallments ?? 0;
    const count = totalOf(inst);
    // Biten borcun son ödemesi hangi aya yazılmış olursa olsun geri alınabilir
    const paidNow = isInstallmentPaidThisMonth(inst.id) || (!active && transactions.some((t) => t.installmentInfo?.installmentId === inst.id));
    const first = inst.startDate ? new Date(`${inst.startDate}T00:00:00`) : null;
    const due = nextDayOfMonth(inst.paymentDayOfMonth || 1).date;
    const next = first && first > due ? first : due;
    return (
      <li key={inst.id} className={`py-3.5 flex items-center gap-3 ${active ? '' : 'opacity-60'}`}>
        <button type="button" onClick={() => setInstModal({ open: true, inst })} aria-label={`${inst.title}: düzenle`} className="flex-1 min-w-0 flex items-center gap-3 text-left">
          <IconTile text={`${inst.title} ${inst.creditor}`} />
          <span className="flex-1 min-w-0">
            <span className="flex justify-between gap-3">
              <span className="font-semibold leading-snug">{inst.title}</span>
              <span className="font-bold tabular-nums whitespace-nowrap">{money(currentAmount(inst))}</span>
            </span>
            <span className="block text-xs text-neutral-500">
              {!active ? 'bitti' : inst.flexible ? 'günü yok, para artınca öde' : [count ? `${inst.remainingInstallments} taksit kaldı` : 'süresiz', formatShortDate(next)].join(' · ')}
            </span>
            {count && !inst.flexible ? (
              <span className="mt-1.5 block h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                <span className="block h-full rounded-full bg-sky-600" style={{ width: `${Math.min(100, (paid / count) * 100)}%` }} />
              </span>
            ) : null}
          </span>
        </button>
        {(active || paidNow) && (
          <button
            type="button"
            aria-pressed={paidNow}
            aria-label={paidNow ? `${inst.title}: ödendi, geri al` : `${inst.title}: bu ayı ödendi işaretle`}
            onClick={() => (paidNow ? confirm(`${inst.title} ödemesi geri alınsın mı?`) && undoInstallmentPayment(inst.id) : markInstallmentPaid(inst.id))}
            className="shrink-0 -my-2 -mr-2 p-2"
          >
            <span className={`w-7 h-7 rounded-full border-2 flex items-center justify-center ${paidNow ? 'bg-sky-600 border-sky-600 text-white' : 'border-neutral-300 dark:border-neutral-600'}`}>
              {paidNow && <Check className="w-4 h-4" strokeWidth={3} />}
            </span>
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      {section === 'debts' && (
        <div className="rounded-3xl bg-sky-100 dark:bg-sky-900 text-sky-950 dark:text-white p-5">
          <p className="text-sm text-sky-800 dark:text-sky-100">Bu ay kalan taksit ve düzenli gider</p>
          <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">{money(Math.round(loadLeft + fixedLeft))}</p>
          <p className="mt-2 flex justify-between gap-2 text-sm text-sky-800 dark:text-sky-100 tabular-nums">
            <span>taksit {money(Math.round(loadLeft))}</span>
            <span>düzenli gider {money(Math.round(fixedLeft))}</span>
          </p>
        </div>
      )}

      {section === 'cards' && creditCards.length > 0 && (
        <div className="rounded-3xl bg-sky-100 dark:bg-sky-900 text-sky-950 dark:text-white p-5">
          <p className="text-sm text-sky-800 dark:text-sky-100">Toplam kart borcu</p>
          <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">{money(Math.round(totalCardDebt))}</p>
          {totalCardLimit > 0 && (
            <>
              <div className="mt-4 h-2.5 rounded-full bg-white dark:bg-white/15 overflow-hidden">
                <div className={`h-full rounded-full ${usedPct >= 90 ? 'bg-rose-500' : 'bg-sky-600 dark:bg-sky-300'}`} style={{ width: `${Math.min(100, usedPct)}%` }} />
              </div>
              <p className="mt-2 flex justify-between text-sm text-sky-800 dark:text-sky-100 tabular-nums">
                <span>Limitin %{usedPct} dolu</span>
                <span>kalan {money(Math.round(totalAvailable))}</span>
              </p>
            </>
          )}
        </div>
      )}

      {section === 'cards' &&
        creditCards
          .filter((c) => c.currentDebt > 0 && c.statementCheckedKey !== lastStatementKey(c))
          .map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs">
              <span className="text-amber-800 dark:text-amber-300">
                <b>{c.name.toLocaleLowerCase('tr-TR').includes(c.bank.toLocaleLowerCase('tr-TR')) ? c.name : `${c.bank} ${c.name}`}</b>: yeni ekstre kesildi (her ayın {c.statementDay}. günü). PDF'ini yükleyince borç ve harcamalar güncellenir.
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  onClick={() => updateCreditCard({ ...c, statementCheckedKey: lastStatementKey(c) })}
                  className="px-2.5 py-1.5 rounded-lg text-amber-800 dark:text-amber-300 font-semibold"
                >
                  Gerek yok
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatementCard(c.id);
                    setStatementOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-semibold"
                >
                  Yükle
                </button>
              </span>
            </div>
          ))}

      {section === 'recurring' && <SubscriptionsCard />}

      {/* Düzenli gelir & giderler */}
      {section === 'recurring' && (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            Düzenli Gelir & Giderler
          </h3>
          <button
            type="button"
            onClick={() => setRecModal({ open: true, item: null })}
            className="flex items-center gap-1.5 h-10 px-4 text-sm font-semibold rounded-full bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-100"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ekle</span>
          </button>
        </div>
        {recurring.length === 0 ? (
          <p className="p-4 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-xs text-neutral-500 text-center">
            Maaş, kira gibi her ay tekrarlayan kalemleri ekleyin; günü gelince kendiliğinden işlem olarak kaydedilir.
          </p>
        ) : (
          <div className="rounded-3xl bg-white dark:bg-neutral-900 overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800">
            {recurring.map((r) => {
              const carry = r.type === 'income' && r.countForNextMonth;
              const posted = transactions.some((t) => t.id.startsWith(`rec-${r.id}-`) && budgetMonthOf(t) === monthKey);
              const skipped = r.skipMonths?.includes(monthKey);
              return (
                <div
                  key={r.id}
                  onClick={() => setRecModal({ open: true, item: r })}
                  title="Düzenlemek için dokun"
                  className={`px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/50 ${r.active ? '' : 'opacity-50'}`}
                >
                  <IconTile text={r.type === 'income' ? 'maaş' : r.title} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-neutral-900 dark:text-neutral-100 truncate">{r.title}</div>
                    <div className="text-xs text-neutral-500">
                      Her ayın {r.dayOfMonth}'i{carry ? ' · sonraki aya sayılır' : ''} · {r.member} ·{' '}
                      {!r.active
                        ? 'Pasif'
                        : posted
                          ? 'Bu ayın bütçesinde ✓'
                          : skipped
                            ? 'Bu ay atlandı'
                            : `${r.dayOfMonth}'inde eklenecek`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`font-bold tabular-nums ${r.type === 'income' ? 'text-sky-700 dark:text-lime-300' : ''}`}>
                      {r.type === 'income' ? '+' : '-'}
                      {money(recurringAmount(r, monthKey))}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Kredi kartları */}
      {section === 'cards' && (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
            Kartlarım
          </h3>
          <button
            type="button"
            onClick={() => setCardModal({ open: true, card: null })}
            className="flex items-center gap-1.5 h-10 px-4 text-sm font-semibold rounded-full bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-100"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Kart Ekle</span>
          </button>
        </div>

        {creditCards.length === 0 ? (
          <p className="p-4 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-xs text-neutral-500 text-center">
            Henüz kart eklenmedi. "Kart Ekle" ile bankayı, limiti, güncel borcu ve son ödeme gününü girin.
          </p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {creditCards.map((card) => {
              const left = availableLimitOf(card);
              const usage = card.limit > 0 ? Math.min(100, ((card.limit - left) / card.limit) * 100) : 0;
              const item = planItems.find((i) => i.key === `card-${card.id}`);
              const whole = (v: number) => money(Math.round(v));
              return (
                <button key={card.id} type="button" onClick={() => setDetailCardId(card.id)} className={`rounded-3xl p-4 text-left text-white flex flex-col ${bankColor(card.bank)}`}>
                  <span className="text-sm font-bold leading-tight">{cardLabel(card)}</span>
                  <span className="text-xs text-white/80">{card.member}</span>
                  <span className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums">{whole(card.currentDebt)}</span>
                  {card.limit > 0 && (
                    <>
                      <span className="mt-2 h-1.5 rounded-full bg-white/25 overflow-hidden">
                        <span className={`block h-full rounded-full ${usage >= 90 ? 'bg-rose-300' : 'bg-white'}`} style={{ width: `${usage}%` }} />
                      </span>
                      <span className="mt-1.5 text-xs text-white/90 tabular-nums">{left < 0 ? `limit ${whole(-left)} aşıldı` : `kalan limit ${whole(left)}`}</span>
                    </>
                  )}
                  <span className="mt-3 pt-2.5 w-full border-t border-white/20 text-sm leading-snug tabular-nums">
                    {!item ? (
                      'Bu ay ödeme yok'
                    ) : item.done ? (
                      'Asgari ödendi ✓'
                    ) : (
                      <>
                        <b className="block">Asgari {item.estimated ? '≈ ' : ''}{whole(item.amount - item.paid)}</b>
                        <span className="text-xs text-white/90">son gün {formatShortDate(new Date(`${item.date}T00:00:00`))}</span>
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
      )}

      {section === 'cards' && (
        <button
          type="button"
          onClick={() => {
            setStatementCard(undefined);
            setStatementOpen(true);
          }}
          className="w-full flex items-center justify-center gap-2 h-12 rounded-2xl bg-sky-100 dark:bg-sky-900 font-semibold text-sky-800 dark:text-sky-100"
        >
          <FileText className="w-4 h-4" /> Ekstre PDF'i yükle
        </button>
      )}

      {/* Taksitler */}
      {section === 'debts' && (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Taksitler & Krediler</h3>
          <button
            type="button"
            onClick={() => setInstModal({ open: true, inst: null })}
            className="flex items-center gap-1.5 h-10 px-4 text-sm font-semibold rounded-full bg-sky-100 dark:bg-sky-900 text-sky-800 dark:text-sky-100"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Taksit Ekle</span>
          </button>
        </div>

        {installments.length === 0 ? (
          <p className="p-4 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-xs text-neutral-500 text-center">
            Henüz taksit eklenmedi. Taksitli alışverişlerinizi, kredilerinizi ve yapılandırmalarınızı "Taksit Ekle" ile girin.
          </p>
        ) : (
          <ul className="rounded-3xl bg-white dark:bg-neutral-900 px-5 divide-y divide-neutral-100 dark:divide-neutral-800">
            {debtGroups.map((items) => {
              if (items.length === 1) return debtRow(items[0]);
              const name = items[0].creditor;
              const open = openGroups.includes(name);
              return (
                <li key={name}>
                  <button type="button" aria-expanded={open} onClick={() => setOpenGroups(open ? openGroups.filter((g) => g !== name) : [...openGroups, name])} className="w-full py-3.5 flex items-center gap-3 text-left">
                    <IconTile text={name} />
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold leading-snug">{name}</span>
                      <span className="block text-xs text-neutral-500">{items.length} taksit · her ayın {items[0].paymentDayOfMonth}'i</span>
                    </span>
                    <span className="font-bold tabular-nums">{money(Math.round(items.reduce((sum, i) => sum + currentAmount(i), 0)))}</span>
                    <ChevronDown className={`w-5 h-5 text-neutral-400 ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && <ul className="mb-2 pl-3 border-l-2 border-sky-200 dark:border-sky-800 divide-y divide-neutral-100 dark:divide-neutral-800">{items.map(debtRow)}</ul>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      )}

      {/* Bitiş takvimi */}
      {section === 'debts' && <DebtPayoffChart />}
      {section === 'debts' && <DebtPlanner />}

      {detailCard && (
        <CardDetailSheet
          card={detailCard}
          color={bankColor(detailCard.bank)}
          onClose={() => setDetailCardId(null)}
          onEdit={() => {
            setDetailCardId(null);
            setCardModal({ open: true, card: detailCard });
          }}
          onStatement={() => {
            setDetailCardId(null);
            setStatementCard(detailCard.id);
            setStatementOpen(true);
          }}
        />
      )}
      <CreditCardModal isOpen={cardModal.open} editCard={cardModal.card} onClose={() => setCardModal({ open: false, card: null })} />
      <RecurringModal isOpen={recModal.open} editItem={recModal.item} onClose={() => setRecModal({ open: false, item: null })} />
      <InstallmentModal isOpen={instModal.open} editInstallment={instModal.inst} onClose={() => setInstModal({ open: false, inst: null })} />
      {statementOpen && <StatementImportModal initialCardId={statementCard} onClose={() => setStatementOpen(false)} />}
    </div>
  );
};
