export type TransactionType = 'income' | 'expense';

export type ExpenseCategory =
  | 'Food'
  | 'Shopping'
  | 'Travel'
  | 'Education'
  | 'Bills'
  | 'Entertainment';

export type IncomeCategory = 'Salary' | 'Freelance' | 'Investments' | 'Other';

export type TransactionCategory = ExpenseCategory | IncomeCategory;

export type PaymentMethod = 'Card' | 'Bank Transfer' | 'Cash' | 'Digital Wallet';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD';

export type NavSection = 'dashboard' | 'transactions' | 'budgets' | 'insights';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Food',
  'Shopping',
  'Travel',
  'Education',
  'Bills',
  'Entertainment',
];

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'Salary',
  'Freelance',
  'Investments',
  'Other',
];

export const ALL_CATEGORIES: TransactionCategory[] = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Card',
  'Bank Transfer',
  'Cash',
  'Digital Wallet',
];

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string }[] = [
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
  { code: 'CAD', symbol: 'C$', label: 'CAD (C$)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
];

// Synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  TITLE_MAX: 100,
  NOTES_MAX: 240,
  MAX_AMOUNT: 10_000_000,
  MAX_BUDGET_LIMIT: 1_000_000,
  MAX_SAVINGS_GOAL: 1_000_000,
  DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
} as const;

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  Food: '#0284C7',
  Shopping: '#38BDF8',
  Travel: '#1E3A5F',
  Education: '#0EA5E9',
  Bills: '#0B192C',
  Entertainment: '#60A5FA',
};

export interface Transaction {
  id: string;
  userId?: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  notes: string;
}

export interface TransactionInput {
  title: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  date: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

export interface Budget {
  id: string;
  category: ExpenseCategory;
  limit: number;
}

export interface UserPreferences {
  displayName: string;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
}

export interface AIInsightReport {
  headline: string;
  overview: string;
  highlights: Array<{
    title: string;
    detail: string;
    impact: string;
    kind: 'positive' | 'warning' | 'opportunity';
  }>;
  actionPlan: Array<{
    step: string;
    estimatedMonthlySavings: string;
  }>;
}
