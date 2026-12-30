import React, { useState } from 'react';
import { useBudget } from '../../context/BudgetContext';
import { Transaction } from '../../types/budget';
import { formatCurrency } from '../../utils/currencies';
import { BudgetPlanCard, useBudgetPlan } from '../common/BudgetPlanCard';
import { UpcomingPayments } from '../common/UpcomingPayments';
import { monthLabel } from '../common/MonthSwitcher';
import { MonthSelect } from './MonthSelect';
import { PlanSheet, RecentCard } from './HomeCards';
import { ChevronRight } from 'lucide-react';

const money = (v: number) => formatCurrency(v, 'TRY');

// Sade ana sayfa: tek büyük rakam, yaklaşan ödemeler, son birkaç işlem
export const SimpleHome: React.FC<{ onEditTx: (tx: Transaction) => void }> = ({ onEditTx }) => {
  const { selectedMonth } = useBudget();
  const { plan, isPast } = useBudgetPlan();
  const [open, setOpen] = useState(false);
  const over = plan.free < 0;

  return (
    <div className="space-y-3 sm:space-y-5 max-w-2xl mx-auto w-full">
      {/* Başka bir ay seçili kaldıysa bu aya dönülebilsin */}
      {isPast && (
        <div className="sm:hidden flex">
          <MonthSelect />
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`w-full text-left rounded-3xl p-6 text-white shadow-lg active:scale-[0.99] transition-transform bg-gradient-to-br ${
          over ? 'from-rose-600 to-rose-800' : 'from-[#07549c] via-[#086bb8] to-[#073d76]'
        }`}
      >
        <span className="flex items-center justify-between text-sm font-semibold text-white/85">
          {isPast ? `${monthLabel(selectedMonth)}: ${over ? 'eksik kalan' : 'artan'}` : over ? 'Bu ay açığın var' : 'Bu ay harcayabileceğin'}
          <ChevronRight className="w-4 h-4" />
        </span>
        <span className="block mt-2 text-4xl font-extrabold tracking-tight tabular-nums break-words">{money(Math.abs(plan.free))}</span>
        {!isPast && (
          <span className="block mt-2 text-sm text-white/85">
            {over ? 'Bekleyen ödemeler, elindeki ve gelecek paradan fazla.' : `Günde yaklaşık ${money(plan.daily)}`}
          </span>
        )}
        {!isPast && plan.cardPeriod > 0 && (
          <span className="block mt-3 pt-3 border-t border-white/20 text-xs text-white/85">
            Ayrıca kartla {money(plan.cardPeriod)} harcandı; bir sonraki ekstrede ödenecek.
          </span>
        )}
      </button>
      {!isPast && <UpcomingPayments />}
      <RecentCard onEditTx={onEditTx} limit={3} />
      {open && (
        <PlanSheet onClose={() => setOpen(false)}>
          <BudgetPlanCard defaultOpen />
        </PlanSheet>
      )}
    </div>
  );
};
