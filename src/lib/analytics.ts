import {
  CATEGORY_COLORS,
  EXPENSE_CATEGORIES,
  type Budget,
  type CurrencyCode,
  type ExpenseCategory,
  type Transaction,
} from '../types/finance';

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: Math.abs(amount) >= 1000 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      notation: Math.abs(amount) >= 10_000 ? 'compact' : 'standard',
      maximumFractionDigits: Math.abs(amount) >= 10_000 ? 1 : 0,
    }).format(amount);
  } catch {
    return `$${Math.round(amount)}`;
  }
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string, short = false): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthKey;
  const date = new Date(year, month, 1);
  return date.toLocaleDateString('en-US', {
    month: short ? 'short' : 'long',
    year: short ? '2-digit' : 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getAvailableMonths(transactions: Transaction[]): string[] {
  const set = new Set<string>([getCurrentMonthKey()]);
  for (const tx of transactions) {
    if (tx.date && tx.date.length >= 7) {
      set.add(getMonthKey(tx.date));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const prev = new Date(y, m - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

export interface MonthlyKPIs {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlySavings: number;
  savingsRate: number;
  incomeDeltaPercent: number | null;
  expenseDeltaPercent: number | null;
  incomeCount: number;
  expenseCount: number;
  avgDailySpend: number;
}

export function computeMonthlyKPIs(
  transactions: Transaction[],
  selectedMonth: string
): MonthlyKPIs {
  let totalBalance = 0;
  let monthlyIncome = 0;
  let monthlyExpenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  let prevIncome = 0;
  let prevExpenses = 0;
  const prevMonth = getPreviousMonthKey(selectedMonth);

  for (const tx of transactions) {
    if (tx.type === 'income') {
      totalBalance += tx.amount;
    } else {
      totalBalance -= tx.amount;
    }

    const mKey = getMonthKey(tx.date);
    if (mKey === selectedMonth) {
      if (tx.type === 'income') {
        monthlyIncome += tx.amount;
        incomeCount += 1;
      } else {
        monthlyExpenses += tx.amount;
        expenseCount += 1;
      }
    } else if (mKey === prevMonth) {
      if (tx.type === 'income') {
        prevIncome += tx.amount;
      } else {
        prevExpenses += tx.amount;
      }
    }
  }

  const monthlySavings = monthlyIncome - monthlyExpenses;
  const savingsRate = monthlyIncome > 0 ? (monthlySavings / monthlyIncome) * 100 : 0;

  const incomeDeltaPercent =
    prevIncome > 0 ? ((monthlyIncome - prevIncome) / prevIncome) * 100 : null;
  const expenseDeltaPercent =
    prevExpenses > 0 ? ((monthlyExpenses - prevExpenses) / prevExpenses) * 100 : null;

  const now = new Date();
  const isCurrent = selectedMonth === getCurrentMonthKey();
  const [y, m] = selectedMonth.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const elapsedDays = isCurrent ? Math.max(1, now.getDate()) : Math.max(1, daysInMonth);
  const avgDailySpend = monthlyExpenses / elapsedDays;

  return {
    totalBalance,
    monthlyIncome,
    monthlyExpenses,
    monthlySavings,
    savingsRate,
    incomeDeltaPercent,
    expenseDeltaPercent,
    incomeCount,
    expenseCount,
    avgDailySpend,
  };
}

export interface MonthlyTrendPoint {
  monthKey: string;
  month: string;
  income: number;
  expenses: number;
  savings: number;
}

export function computeMonthlyTrend(
  transactions: Transaction[],
  anchorMonth: string,
  count = 6
): MonthlyTrendPoint[] {
  const [y, m] = anchorMonth.split('-').map(Number);
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  const buckets = new Map<string, { income: number; expenses: number }>();
  for (const key of keys) {
    buckets.set(key, { income: 0, expenses: 0 });
  }

  for (const tx of transactions) {
    const key = getMonthKey(tx.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (tx.type === 'income') bucket.income += tx.amount;
    else bucket.expenses += tx.amount;
  }

  return keys.map((key) => {
    const b = buckets.get(key) ?? { income: 0, expenses: 0 };
    return {
      monthKey: key,
      month: formatMonthLabel(key, true),
      income: Math.round(b.income * 100) / 100,
      expenses: Math.round(b.expenses * 100) / 100,
      savings: Math.round((b.income - b.expenses) * 100) / 100,
    };
  });
}

export interface CategorySpendItem {
  category: ExpenseCategory;
  spent: number;
  sharePercent: number;
  count: number;
  color: string;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  selectedMonth: string
): CategorySpendItem[] {
  const totals = new Map<ExpenseCategory, { spent: number; count: number }>();
  for (const cat of EXPENSE_CATEGORIES) {
    totals.set(cat, { spent: 0, count: 0 });
  }

  let totalSpent = 0;
  for (const tx of transactions) {
    if (tx.type !== 'expense' || getMonthKey(tx.date) !== selectedMonth) continue;
    const cat = EXPENSE_CATEGORIES.includes(tx.category as ExpenseCategory)
      ? (tx.category as ExpenseCategory)
      : 'Bills';
    const entry = totals.get(cat);
    if (entry) {
      entry.spent += tx.amount;
      entry.count += 1;
      totalSpent += tx.amount;
    }
  }

  return EXPENSE_CATEGORIES.map((category) => {
    const entry = totals.get(category) ?? { spent: 0, count: 0 };
    return {
      category,
      spent: Math.round(entry.spent * 100) / 100,
      sharePercent: totalSpent > 0 ? Math.round((entry.spent / totalSpent) * 1000) / 10 : 0,
      count: entry.count,
      color: CATEGORY_COLORS[category],
    };
  }).sort((a, b) => b.spent - a.spent);
}

export interface BudgetProgressItem {
  id: string;
  category: ExpenseCategory;
  limit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: 'On track' | 'Approaching limit' | 'Over budget';
  color: string;
}

export function computeBudgetProgress(
  transactions: Transaction[],
  budgets: Budget[],
  selectedMonth: string
): BudgetProgressItem[] {
  const spendMap = new Map<ExpenseCategory, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || getMonthKey(tx.date) !== selectedMonth) continue;
    const cat = tx.category as ExpenseCategory;
    spendMap.set(cat, (spendMap.get(cat) ?? 0) + tx.amount);
  }

  return EXPENSE_CATEGORIES.map((category) => {
    const budget = budgets.find((b) => b.category === category);
    const limit = budget?.limit ?? 300;
    const spent = Math.round((spendMap.get(category) ?? 0) * 100) / 100;
    const remaining = Math.round((limit - spent) * 100) / 100;
    const percentUsed = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0;

    let status: BudgetProgressItem['status'] = 'On track';
    if (percentUsed >= 100) status = 'Over budget';
    else if (percentUsed >= 80) status = 'Approaching limit';

    return {
      id: budget?.id ?? `budget_${category.toLowerCase()}`,
      category,
      limit,
      spent,
      remaining,
      percentUsed,
      status,
      color: CATEGORY_COLORS[category],
    };
  });
}

export interface HabitDiagnostic {
  id: string;
  label: string;
  metric: string;
  summary: string;
  tone: 'positive' | 'warning' | 'neutral';
}

export function computeSpendingDiagnostics(
  transactions: Transaction[],
  budgets: Budget[],
  selectedMonth: string,
  currency: CurrencyCode,
  monthlySavingsGoal: number
): HabitDiagnostic[] {
  const kpis = computeMonthlyKPIs(transactions, selectedMonth);
  const breakdown = computeCategoryBreakdown(transactions, selectedMonth);
  const progress = computeBudgetProgress(transactions, budgets, selectedMonth);

  const diagnostics: HabitDiagnostic[] = [];

  // 1. Savings Rate vs Goal
  const goalDiff = kpis.monthlySavings - monthlySavingsGoal;
  diagnostics.push({
    id: 'savings_health',
    label: 'Savings Rate',
    metric: `${kpis.savingsRate.toFixed(1)}% of income`,
    summary:
      kpis.monthlyIncome === 0
        ? 'Log your income for this month to measure savings velocity against your goal.'
        : goalDiff >= 0
          ? `You are ${formatCurrency(goalDiff, currency)} ahead of your ${formatCurrency(monthlySavingsGoal, currency)} monthly savings target.`
          : `You need ${formatCurrency(Math.abs(goalDiff), currency)} more in net savings to reach your ${formatCurrency(monthlySavingsGoal, currency)} monthly target.`,
    tone: kpis.savingsRate >= 20 ? 'positive' : kpis.monthlyIncome > 0 ? 'warning' : 'neutral',
  });

  // 2. Dominant Spending Category
  const topCat = breakdown[0];
  if (topCat && topCat.spent > 0) {
    const discretionaryTop = breakdown.find((c) => c.category !== 'Bills' && c.spent > 0);
    diagnostics.push({
      id: 'top_category',
      label: 'Primary Outflow',
      metric: `${topCat.category} (${topCat.sharePercent}%)`,
      summary: discretionaryTop
        ? `${topCat.category} accounts for ${formatCurrency(topCat.spent, currency)} this month. Among discretionary categories, ${discretionaryTop.category} leads at ${formatCurrency(discretionaryTop.spent, currency)}.`
        : `${topCat.category} accounts for ${formatCurrency(topCat.spent, currency)} across ${topCat.count} transaction(s).`,
      tone: topCat.sharePercent > 55 ? 'warning' : 'neutral',
    });
  }

  // 3. Budget Adherence
  const overBudget = progress.filter((b) => b.status === 'Over budget');
  const approaching = progress.filter((b) => b.status === 'Approaching limit');
  diagnostics.push({
    id: 'budget_guard',
    label: 'Budget Pacing',
    metric:
      overBudget.length > 0
        ? `${overBudget.length} over limit`
        : approaching.length > 0
          ? `${approaching.length} nearing cap`
          : 'All 6 on track',
    summary:
      overBudget.length > 0
        ? `${overBudget.map((b) => b.category).join(', ')} exceeded monthly caps by ${formatCurrency(
            overBudget.reduce((sum, b) => sum + Math.abs(b.remaining), 0),
            currency
          )}.`
        : approaching.length > 0
          ? `${approaching.map((b) => `${b.category} (${b.percentUsed}%)`).join(', ')} are above 80% utilization.`
          : 'Every tracked category is comfortably below 80% of its monthly cap.',
    tone: overBudget.length > 0 ? 'warning' : 'positive',
  });

  // 4. Weekend vs Weekday Spending Habit
  let weekendSpend = 0;
  let weekendCount = 0;
  let weekdaySpend = 0;
  let weekdayCount = 0;

  for (const tx of transactions) {
    if (tx.type !== 'expense' || getMonthKey(tx.date) !== selectedMonth || tx.category === 'Bills') {
      continue;
    }
    const [y, m, d] = tx.date.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendSpend += tx.amount;
      weekendCount += 1;
    } else {
      weekdaySpend += tx.amount;
      weekdayCount += 1;
    }
  }

  const avgWeekend = weekendCount > 0 ? weekendSpend / weekendCount : 0;
  const avgWeekday = weekdayCount > 0 ? weekdaySpend / weekdayCount : 0;
  diagnostics.push({
    id: 'cadence',
    label: 'Discretionary Cadence',
    metric: `${formatCurrency(kpis.avgDailySpend, currency)}/day avg`,
    summary:
      weekendCount > 0 && weekdayCount > 0
        ? avgWeekend > avgWeekday
          ? `Non-bill purchases average ${formatCurrency(avgWeekend, currency)} on weekends versus ${formatCurrency(avgWeekday, currency)} on weekdays.`
          : `Weekday discretionary purchases average ${formatCurrency(avgWeekday, currency)}, higher than your ${formatCurrency(avgWeekend, currency)} weekend average.`
        : 'Add more dated transactions across weekdays and weekends to reveal timing habits.',
    tone: 'neutral',
  });

  return diagnostics;
}

export function buildFinancialSnapshot(
  transactions: Transaction[],
  budgets: Budget[],
  selectedMonth: string,
  currency: CurrencyCode,
  monthlySavingsGoal: number
) {
  const kpis = computeMonthlyKPIs(transactions, selectedMonth);
  const categoryBreakdown = computeCategoryBreakdown(transactions, selectedMonth);
  const budgetProgress = computeBudgetProgress(transactions, budgets, selectedMonth);
  const monthlyTrend = computeMonthlyTrend(transactions, selectedMonth, 6);

  const topExpenses = transactions
    .filter((tx) => tx.type === 'expense' && getMonthKey(tx.date) === selectedMonth)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6)
    .map((tx) => ({
      title: tx.title,
      category: tx.category,
      amount: tx.amount,
      date: tx.date,
    }));

  return {
    currency,
    periodLabel: formatMonthLabel(selectedMonth),
    summary: {
      totalBalance: Math.round(kpis.totalBalance * 100) / 100,
      monthlyIncome: Math.round(kpis.monthlyIncome * 100) / 100,
      monthlyExpenses: Math.round(kpis.monthlyExpenses * 100) / 100,
      monthlySavings: Math.round(kpis.monthlySavings * 100) / 100,
      savingsRate: Math.round(kpis.savingsRate * 10) / 10,
      monthlySavingsGoal,
    },
    categoryBreakdown: categoryBreakdown.map((c) => ({
      category: c.category,
      spent: c.spent,
      sharePercent: c.sharePercent,
    })),
    budgetStatus: budgetProgress.map((b) => ({
      category: b.category,
      spent: b.spent,
      limit: b.limit,
      percentUsed: b.percentUsed,
    })),
    monthlyTrend: monthlyTrend.map((m) => ({
      month: m.month,
      income: m.income,
      expenses: m.expenses,
      savings: m.savings,
    })),
    topExpenses,
  };
}

export function exportTransactionsCsv(transactions: Transaction[]): void {
  const header = ['Date', 'Title', 'Type', 'Category', 'Amount', 'Payment Method', 'Notes'];
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const rows = transactions.map((tx) => [
    tx.date,
    escapeCsv(tx.title),
    tx.type,
    tx.category,
    tx.type === 'income' ? tx.amount.toFixed(2) : (-tx.amount).toFixed(2),
    escapeCsv(tx.paymentMethod),
    escapeCsv(tx.notes ?? ''),
  ]);

  const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `clearledger-transactions-${getCurrentMonthKey()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
