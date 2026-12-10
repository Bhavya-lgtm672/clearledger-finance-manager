import { useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeBudgetProgress,
  computeCategoryBreakdown,
  computeMonthlyKPIs,
  computeMonthlyTrend,
  formatCompactCurrency,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getMonthKey,
} from '../lib/analytics';
import type {
  Budget,
  CurrencyCode,
  ExpenseCategory,
  NavSection,
  Transaction,
} from '../types/finance';

interface DashboardViewProps {
  transactions: Transaction[];
  budgets: Budget[];
  selectedMonth: string;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
  onNavigate: (nav: NavSection) => void;
  onFilterByCategory: (cat: ExpenseCategory) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onOpenAddModal: () => void;
}

export function DashboardView({
  transactions,
  budgets,
  selectedMonth,
  currency,
  monthlySavingsGoal,
  onNavigate,
  onFilterByCategory,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAddModal,
}: DashboardViewProps) {
  const [chartMode, setChartMode] = useState<'bar' | 'area'>('bar');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const kpis = computeMonthlyKPIs(transactions, selectedMonth);
  const trend = computeMonthlyTrend(transactions, selectedMonth, 6);
  const categoryBreakdown = computeCategoryBreakdown(transactions, selectedMonth);
  const budgetProgress = computeBudgetProgress(transactions, budgets, selectedMonth);

  const monthTotalSpent = categoryBreakdown.reduce((sum, c) => sum + c.spent, 0);
  const activePieData = categoryBreakdown.filter((c) => c.spent > 0);

  const recentTransactions = transactions
    .filter((tx) => getMonthKey(tx.date) === selectedMonth)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  const savingsGoalPct =
    monthlySavingsGoal > 0
      ? Math.max(0, Math.min(100, Math.round((kpis.monthlySavings / monthlySavingsGoal) * 100)))
      : 0;

  return (
    <div className="space-y-6">
      {/* Row 1: 4-Column Financial Summary KPI Grid */}
      <section aria-label="Financial summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Focal Anchor Card: Total Balance in Deep Navy */}
        <div className="bg-[#0B192C] text-white rounded-xl p-5 border border-[#13294B] flex flex-col justify-between min-h-[144px]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">Total Balance</span>
            <span className="text-xs text-[#38BDF8] font-medium">All accounts</span>
          </div>
          <div className="mt-3">
            <p className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-tight text-white">
              {formatCurrency(kpis.totalBalance, currency)}
            </p>
            <p className="mt-1.5 text-xs text-slate-300 font-mono tabular-nums">
              {kpis.monthlySavings >= 0 ? '+' : ''}
              {formatCurrency(kpis.monthlySavings, currency)} net in {formatMonthLabel(selectedMonth, true)}
            </p>
          </div>
        </div>

        {/* Total Income */}
        <div className="bg-white rounded-xl p-5 border border-[#DCE7F3] flex flex-col justify-between min-h-[144px]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Total Income</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="mt-3">
            <p className="font-mono tabular-nums text-2xl sm:text-[26px] font-semibold tracking-tight text-[#0B192C]">
              {formatCurrency(kpis.monthlyIncome, currency)}
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
              {kpis.incomeDeltaPercent !== null ? (
                <span
                  className={`font-mono tabular-nums font-medium ${
                    kpis.incomeDeltaPercent >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {kpis.incomeDeltaPercent >= 0 ? '+' : ''}
                  {kpis.incomeDeltaPercent.toFixed(1)}% vs prev mo
                </span>
              ) : (
                <span>Current period</span>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{kpis.incomeCount} entries</span>
            </div>
          </div>
        </div>

        {/* Total Expenses */}
        <div className="bg-white rounded-xl p-5 border border-[#DCE7F3] flex flex-col justify-between min-h-[144px]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Total Expenses</span>
            <ArrowDownRight className="w-4 h-4 text-red-600 shrink-0" />
          </div>
          <div className="mt-3">
            <p className="font-mono tabular-nums text-2xl sm:text-[26px] font-semibold tracking-tight text-[#0B192C]">
              {formatCurrency(kpis.monthlyExpenses, currency)}
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
              {kpis.expenseDeltaPercent !== null ? (
                <span
                  className={`font-mono tabular-nums font-medium ${
                    kpis.expenseDeltaPercent <= 0 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {kpis.expenseDeltaPercent >= 0 ? '+' : ''}
                  {kpis.expenseDeltaPercent.toFixed(1)}% vs prev mo
                </span>
              ) : (
                <span>Current period</span>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(kpis.avgDailySpend, currency)}/day
              </span>
            </div>
          </div>
        </div>

        {/* Savings */}
        <div className="bg-white rounded-xl p-5 border border-[#DCE7F3] flex flex-col justify-between min-h-[144px]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Net Savings</span>
            <span className="text-xs font-mono tabular-nums font-medium text-[#0284C7]">
              {kpis.savingsRate.toFixed(1)}% rate
            </span>
          </div>
          <div className="mt-3">
            <p
              className={`font-mono tabular-nums text-2xl sm:text-[26px] font-semibold tracking-tight ${
                kpis.monthlySavings >= 0 ? 'text-[#0B192C]' : 'text-red-700'
              }`}
            >
              {formatCurrency(kpis.monthlySavings, currency)}
            </p>
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Goal {formatCompactCurrency(monthlySavingsGoal, currency)}</span>
                <span className="font-mono tabular-nums font-medium text-[#0B192C]">
                  {savingsGoalPct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#EDF4FB] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
                  style={{ width: `${savingsGoalPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Row 2: Interactive Charts (Income vs Expenses & Spending by Category) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Income vs Expenses Chart */}
        <div className="xl:col-span-7 bg-white border border-[#DCE7F3] rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0B192C]">Income vs. Expenses</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                6-month cashflow comparison ending {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#EDF4FB] rounded-lg">
              <button
                type="button"
                onClick={() => setChartMode('bar')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartMode === 'bar'
                    ? 'bg-white text-[#0B192C] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                Bar View
              </button>
              <button
                type="button"
                onClick={() => setChartMode('area')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartMode === 'area'
                    ? 'bg-white text-[#0B192C] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                Trend View
              </button>
            </div>
          </div>

          <div className="flex items-center gap-5 mb-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0B192C]" aria-hidden="true" />
              Income
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#38BDF8]" aria-hidden="true" />
              Expenses
            </span>
          </div>

          <div className="h-[280px] w-full flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'bar' ? (
                <BarChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2EAF4" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F6FC' }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const inc = Number(payload.find((p) => p.dataKey === 'income')?.value ?? 0);
                      const exp = Number(payload.find((p) => p.dataKey === 'expenses')?.value ?? 0);
                      return (
                        <div className="bg-[#0B192C] text-white rounded-lg px-3.5 py-2.5 shadow-lg text-xs space-y-1">
                          <p className="font-medium text-slate-200">{label}</p>
                          <p className="font-mono tabular-nums flex justify-between gap-4">
                            <span className="text-slate-300">Income</span>
                            <span>{formatCurrency(inc, currency)}</span>
                          </p>
                          <p className="font-mono tabular-nums flex justify-between gap-4">
                            <span className="text-[#38BDF8]">Expenses</span>
                            <span>{formatCurrency(exp, currency)}</span>
                          </p>
                          <p className="font-mono tabular-nums flex justify-between gap-4 pt-1 border-t border-white/15">
                            <span className="text-slate-300">Savings</span>
                            <span>{formatCurrency(inc - exp, currency)}</span>
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="income" fill="#0B192C" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="expenses" fill="#38BDF8" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              ) : (
                <AreaChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0B192C" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0B192C" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2EAF4" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const inc = Number(payload.find((p) => p.dataKey === 'income')?.value ?? 0);
                      const exp = Number(payload.find((p) => p.dataKey === 'expenses')?.value ?? 0);
                      return (
                        <div className="bg-[#0B192C] text-white rounded-lg px-3.5 py-2.5 shadow-lg text-xs space-y-1">
                          <p className="font-medium text-slate-200">{label}</p>
                          <p className="font-mono tabular-nums flex justify-between gap-4">
                            <span className="text-slate-300">Income</span>
                            <span>{formatCurrency(inc, currency)}</span>
                          </p>
                          <p className="font-mono tabular-nums flex justify-between gap-4">
                            <span className="text-[#38BDF8]">Expenses</span>
                            <span>{formatCurrency(exp, currency)}</span>
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="income"
                    stroke="#0B192C"
                    strokeWidth={2.2}
                    fill="url(#incomeGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    stroke="#0284C7"
                    strokeWidth={2.2}
                    fill="url(#expenseGrad)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Spending by Category Donut Chart */}
        <div className="xl:col-span-5 bg-white border border-[#DCE7F3] rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#0B192C]">Spending by Category</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any category to inspect matching transactions
            </p>
          </div>

          {activePieData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-3">
              <p className="text-sm text-slate-500">
                No expenses recorded for {formatMonthLabel(selectedMonth)}.
              </p>
              <button
                type="button"
                onClick={onOpenAddModal}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#13294B] transition-colors whitespace-nowrap"
              >
                Add First Expense
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="h-[190px] w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activePieData}
                      dataKey="spent"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={2}
                      stroke="none"
                      onClick={(_entry, index) => {
                        const clicked = activePieData[index];
                        if (clicked) {
                          onFilterByCategory(clicked.category);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {activePieData.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload as (typeof activePieData)[number];
                        return (
                          <div className="bg-[#0B192C] text-white rounded-lg px-3 py-2 shadow-lg text-xs">
                            <p className="font-medium">{item.category}</p>
                            <p className="font-mono tabular-nums text-[#38BDF8] mt-0.5">
                              {formatCurrency(item.spent, currency)} ({item.sharePercent}%)
                            </p>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[11px] text-slate-500">Total Spent</span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#0B192C]">
                    {formatCompactCurrency(monthTotalSpent, currency)}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-[#EDF4FB]">
                {categoryBreakdown.map((item) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => onFilterByCategory(item.category)}
                    className="w-full flex items-center justify-between py-2 px-1.5 text-left hover:bg-[#F6F9FC] rounded transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm text-[#0B192C] font-medium truncate">
                        {item.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums text-xs shrink-0">
                      <span className="text-slate-500 w-11 text-right">{item.sharePercent}%</span>
                      <span className="font-medium text-[#0B192C] w-20 text-right">
                        {formatCurrency(item.spent, currency)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Row 3: Recent Transactions & Monthly Budget Progress */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Recent Transactions */}
        <div className="xl:col-span-7 bg-white border border-[#DCE7F3] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0B192C]">Recent Transactions</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest activity in {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7] hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-3">
              <p className="text-sm text-slate-500">
                No transactions logged in {formatMonthLabel(selectedMonth)} yet.
              </p>
              <button
                type="button"
                onClick={onOpenAddModal}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0B192C] rounded-lg hover:bg-[#13294B] transition-colors"
              >
                Add Transaction
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EDF4FB] -mx-2">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3 px-2 hover:bg-[#F6F9FC] rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0B192C] truncate">{tx.title}</p>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 truncate">
                      <span>{tx.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatShortDate(tx.date)}</span>
                      <span aria-hidden="true" className="hidden sm:inline">
                        ·
                      </span>
                      <span className="hidden sm:inline">{tx.paymentMethod}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-mono tabular-nums text-sm font-semibold ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-[#0B192C]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </span>

                    {confirmDeleteId === tx.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTransaction(tx.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 transition-colors"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs text-slate-600 hover:text-[#0B192C]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label={`Edit ${tx.title}`}
                          className="p-1.5 text-slate-400 hover:text-[#0284C7] rounded hover:bg-white transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          aria-label={`Delete ${tx.title}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-white transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Monthly Budget Snapshot */}
        <div className="xl:col-span-5 bg-white border border-[#DCE7F3] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[#0B192C]">Monthly Budgets</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pacing for {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7] hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Manage budgets
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4 flex-1">
            {budgetProgress.map((item) => {
              const clampedWidth = Math.min(100, Math.max(0, item.percentUsed));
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
                    : 'text-slate-500';

              return (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-[#0B192C] truncate">{item.category}</span>
                      <span className={`text-xs ${statusTextClass} whitespace-nowrap`}>
                        {item.status}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-xs text-slate-600 shrink-0">
                      <span className="font-semibold text-[#0B192C]">
                        {formatCurrency(item.spent, currency)}
                      </span>
                      <span className="text-slate-400"> / {formatCurrency(item.limit, currency)}</span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EDF4FB] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${clampedWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
