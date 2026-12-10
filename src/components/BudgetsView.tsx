import { useState } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import {
  computeBudgetProgress,
  formatCurrency,
  formatMonthLabel,
} from '../lib/analytics';
import {
  SCHEMA_LIMITS,
  type Budget,
  type CurrencyCode,
  type ExpenseCategory,
  type Transaction,
} from '../types/finance';

interface BudgetsViewProps {
  transactions: Transaction[];
  budgets: Budget[];
  selectedMonth: string;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
  onUpdateBudget: (category: ExpenseCategory, limit: number) => Promise<void>;
  onUpdateSavingsGoal: (goal: number) => Promise<void>;
  onQuickAddExpense: (category: ExpenseCategory) => void;
}

export function BudgetsView({
  transactions,
  budgets,
  selectedMonth,
  currency,
  monthlySavingsGoal,
  onUpdateBudget,
  onUpdateSavingsGoal,
  onQuickAddExpense,
}: BudgetsViewProps) {
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [limitDraft, setLimitDraft] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(monthlySavingsGoal));
  const [savingGoal, setSavingGoal] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const progressItems = computeBudgetProgress(transactions, budgets, selectedMonth);

  const totalBudget = progressItems.reduce((sum, item) => sum + item.limit, 0);
  const totalSpent = progressItems.reduce((sum, item) => sum + item.spent, 0);
  const totalRemaining = totalBudget - totalSpent;
  const overallPercent = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 1000) / 10 : 0;

  const startEditBudget = (category: ExpenseCategory, currentLimit: number) => {
    setEditingCategory(category);
    setLimitDraft(String(currentLimit));
    setFeedbackError(null);
  };

  const saveBudget = async (category: ExpenseCategory) => {
    const value = Number(limitDraft);
    if (!Number.isFinite(value) || value <= 0 || value > SCHEMA_LIMITS.MAX_BUDGET_LIMIT) {
      setFeedbackError('Enter a valid monthly budget greater than 0.');
      return;
    }
    setSavingCategory(true);
    setFeedbackError(null);
    try {
      await onUpdateBudget(category, value);
      setEditingCategory(null);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Unable to save budget.');
    } finally {
      setSavingCategory(false);
    }
  };

  const saveGoal = async () => {
    const value = Number(goalDraft);
    if (!Number.isFinite(value) || value < 0 || value > SCHEMA_LIMITS.MAX_SAVINGS_GOAL) {
      setFeedbackError('Enter a valid monthly savings goal.');
      return;
    }
    setSavingGoal(true);
    setFeedbackError(null);
    try {
      await onUpdateSavingsGoal(value);
      setEditingGoal(false);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Unable to save savings goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overall Monthly Budget Header */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#0B192C] text-white rounded-xl p-6 border border-[#13294B] flex flex-col justify-between space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#38BDF8]">
                Monthly Budget Allocation · {formatMonthLabel(selectedMonth)}
              </p>
              <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-white">
                {formatCurrency(totalSpent, currency)}{' '}
                <span className="text-base font-normal text-slate-300">
                  of {formatCurrency(totalBudget, currency)}
                </span>
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <p className="text-xs text-slate-400">
                {totalRemaining >= 0 ? 'Remaining' : 'Over total cap'}
              </p>
              <p
                className={`text-lg font-semibold mt-0.5 ${
                  totalRemaining >= 0 ? 'text-[#38BDF8]' : 'text-red-400'
                }`}
              >
                {formatCurrency(Math.abs(totalRemaining), currency)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Overall utilization across 6 categories</span>
              <span className="font-mono tabular-nums font-semibold text-white">
                {overallPercent}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  overallPercent >= 100
                    ? 'bg-red-500'
                    : overallPercent >= 80
                      ? 'bg-amber-400'
                      : 'bg-[#38BDF8]'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, overallPercent))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Monthly Savings Target Card */}
        <div className="lg:col-span-4 bg-white border border-[#DCE7F3] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <p className="text-sm font-semibold text-[#0B192C]">Monthly Savings Target</p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Used to measure your monthly savings progress on the dashboard and AI insights.
            </p>
          </div>

          <div className="mt-5">
            {editingGoal ? (
              <div className="space-y-2.5">
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(e.target.value)}
                  aria-label="Monthly savings target"
                  className="w-full h-10 px-3 rounded-lg border border-[#0284C7] font-mono tabular-nums text-sm text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingGoal}
                    onClick={saveGoal}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0B192C] text-xs font-medium text-white hover:bg-[#13294B] transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save Goal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGoal(false);
                      setGoalDraft(String(monthlySavingsGoal));
                    }}
                    className="h-9 px-3 rounded-lg border border-[#DCE7F3] text-xs text-slate-600 hover:bg-[#F6F9FC]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-end justify-between gap-3">
                <p className="font-mono tabular-nums text-2xl font-semibold text-[#0B192C]">
                  {formatCurrency(monthlySavingsGoal, currency)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setGoalDraft(String(monthlySavingsGoal));
                    setEditingGoal(true);
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#DCE7F3] text-xs font-medium text-[#0B192C] hover:bg-[#F6F9FC] transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Goal
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {feedbackError && (
        <div
          role="alert"
          className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3"
        >
          {feedbackError}
        </div>
      )}

      {/* 6 Category Budget Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {progressItems.map((item) => {
          const isEditing = editingCategory === item.category;
          const barColor =
            item.status === 'Over budget'
              ? 'bg-red-600'
              : item.status === 'Approaching limit'
                ? 'bg-amber-500'
                : 'bg-[#0284C7]';

          const statusTextClass =
            item.status === 'Over budget'
              ? 'text-red-700'
              : item.status === 'Approaching limit'
                ? 'text-amber-700'
                : 'text-emerald-700';

          return (
            <div
              key={item.category}
              className="bg-white border border-[#DCE7F3] rounded-xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <h3 className="text-base font-semibold text-[#0B192C]">{item.category}</h3>
                  </div>
                  <p className={`text-xs font-medium mt-1 ${statusTextClass}`}>
                    {item.status} · <span className="font-mono tabular-nums">{item.percentUsed}%</span> used
                  </p>
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditBudget(item.category, item.limit)}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#DCE7F3] text-xs font-medium text-slate-700 hover:bg-[#F6F9FC] transition-colors whitespace-nowrap"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit Limit
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickAddExpense(item.category)}
                      aria-label={`Add ${item.category} expense`}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#EDF4FB] text-xs font-medium text-[#0B192C] hover:bg-[#DCE7F3] transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Log
                    </button>
                  </div>
                )}
              </div>

              {isEditing ? (
                <div className="flex items-center gap-2 pt-1">
                  <div className="flex-1">
                    <label htmlFor={`budget-${item.category}`} className="sr-only">
                      Monthly limit for {item.category}
                    </label>
                    <input
                      id={`budget-${item.category}`}
                      type="number"
                      min="1"
                      step="10"
                      value={limitDraft}
                      onChange={(e) => setLimitDraft(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#0284C7] font-mono tabular-nums text-sm text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={savingCategory}
                    onClick={() => saveBudget(item.category)}
                    className="inline-flex items-center gap-1 h-10 px-3.5 rounded-lg bg-[#0B192C] text-xs font-medium text-white hover:bg-[#13294B] transition-colors whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    aria-label="Cancel budget edit"
                    className="h-10 px-2.5 rounded-lg border border-[#DCE7F3] text-slate-500 hover:text-[#0B192C]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="h-2.5 w-full rounded-full bg-[#EDF4FB] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, item.percentUsed))}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-600">
                      Spent{' '}
                      <strong className="text-[#0B192C]">
                        {formatCurrency(item.spent, currency)}
                      </strong>{' '}
                      / {formatCurrency(item.limit, currency)}
                    </span>
                    <span
                      className={
                        item.remaining >= 0 ? 'text-slate-600' : 'text-red-700 font-semibold'
                      }
                    >
                      {item.remaining >= 0
                        ? `${formatCurrency(item.remaining, currency)} left`
                        : `${formatCurrency(Math.abs(item.remaining), currency)} over`}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
