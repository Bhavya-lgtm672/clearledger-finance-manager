import { useEffect, useMemo, useState } from 'react';
import { Calendar, Cloud, Database, Menu, Plus } from 'lucide-react';
import { BudgetsView } from './components/BudgetsView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InsightsView } from './components/InsightsView';
import { Sidebar } from './components/Sidebar';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { useFinanceStore } from './hooks/useFinanceStore';
import {
  formatMonthLabel,
  getAvailableMonths,
  getCurrentMonthKey,
} from './lib/analytics';
import type {
  ExpenseCategory,
  NavSection,
  Transaction,
  TransactionCategory,
  TransactionInput,
} from './types/finance';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  transactions: 'Transaction History',
  budgets: 'Monthly Budgets',
  insights: 'Financial Insights',
};

function FinanceWorkspace() {
  const {
    user,
    authBusy,
    isCloudMode,
    cloudLoading,
    syncError,
    isSeedingCloud,
    transactions,
    budgets,
    preferences,
    signIn,
    signOut,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    updatePreferences,
    seedCloudWithSampleData,
    resetLocalSampleData,
  } = useFinanceStore();

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalDefaultCategory, setModalDefaultCategory] = useState<ExpenseCategory | null>(null);
  const [jumpCategoryFilter, setJumpCategoryFilter] = useState<TransactionCategory | 'All'>('All');

  const availableMonths = useMemo(() => getAvailableMonths(transactions), [transactions]);

  useEffect(() => {
    if (!availableMonths.includes(selectedMonth) && availableMonths.length > 0) {
      setSelectedMonth(availableMonths[0]);
    }
  }, [availableMonths, selectedMonth]);

  const handleOpenAddModal = (defaultCat: ExpenseCategory | null = null) => {
    setEditingTx(null);
    setModalDefaultCategory(defaultCat);
    setModalOpen(true);
  };

  const handleOpenEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setModalDefaultCategory(null);
    setModalOpen(true);
  };

  const handleSaveTransaction = async (input: TransactionInput, editingId?: string) => {
    if (editingId) {
      await updateTransaction(editingId, input);
    } else {
      await addTransaction(input);
    }
  };

  const handleFilterByCategory = (category: ExpenseCategory) => {
    setJumpCategoryFilter(category);
    setActiveNav('transactions');
  };

  return (
    <div className="min-h-screen flex bg-[#F6F9FC] text-[#0B192C]">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={(nav) => {
          setActiveNav(nav);
          if (nav !== 'transactions') {
            setJumpCategoryFilter('All');
          }
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        currency={preferences.currency}
        onCurrencyChange={(currency) => void updatePreferences({ currency })}
        user={user}
        authBusy={authBusy}
        onSignIn={() => void signIn()}
        onSignOut={() => void signOut()}
        onResetSample={resetLocalSampleData}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Header (Single-row, clean 3-zone alignment) */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-[#DCE7F3] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 text-[#0B192C] hover:bg-[#EDF4FB] rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">ClearLedger</span>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300">
                /
              </span>
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#0B192C] truncate">
                {SECTION_TITLES[activeNav]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {activeNav !== 'transactions' && (
              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-slate-500 absolute left-3 pointer-events-none" />
                <select
                  aria-label="Select reporting month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-10 pl-8 pr-7 rounded-lg border border-[#DCE7F3] bg-white text-xs sm:text-sm font-medium text-[#0B192C] focus:outline-none focus:border-[#0284C7] whitespace-nowrap"
                >
                  {availableMonths.map((monthKey) => (
                    <option key={monthKey} value={monthKey}>
                      {formatMonthLabel(monthKey)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleOpenAddModal(null)}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 sm:px-4 rounded-lg bg-[#0B192C] text-xs sm:text-sm font-medium text-white hover:bg-[#13294B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Add Transaction</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {syncError && (
            <div
              role="alert"
              className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-3 text-sm"
            >
              {syncError}
            </div>
          )}

          {/* New Cloud Account Onboarding Banner (explicit user-triggered seed only) */}
          {isCloudMode && !cloudLoading && transactions.length === 0 && (
            <div className="bg-white border border-[#DCE7F3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Cloud className="w-5 h-5 text-[#0284C7] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#0B192C]">
                    Your cloud finance account is connected
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Add your own transactions or load a compact realistic starter dataset to see
                    charts and budgets populated right away.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isSeedingCloud}
                  onClick={() => void seedCloudWithSampleData()}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#DCE7F3] text-xs font-medium text-[#0B192C] hover:bg-[#F6F9FC] transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <Database className="w-3.5 h-3.5 text-[#0284C7]" />
                  {isSeedingCloud ? 'Loading...' : 'Load Sample Data'}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAddModal(null)}
                  className="h-9 px-3.5 rounded-lg bg-[#0B192C] text-xs font-medium text-white hover:bg-[#13294B] transition-colors whitespace-nowrap"
                >
                  Add First Entry
                </button>
              </div>
            </div>
          )}

          {cloudLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-36 rounded-xl bg-white border border-[#DCE7F3] p-5 space-y-4"
                >
                  <div className="h-3.5 w-24 bg-[#EDF4FB] rounded" />
                  <div className="h-7 w-36 bg-[#EDF4FB] rounded" />
                  <div className="h-3 w-28 bg-[#F6F9FC] rounded" />
                </div>
              ))}
            </div>
          ) : (
            <>
              {activeNav === 'dashboard' && (
                <DashboardView
                  transactions={transactions}
                  budgets={budgets}
                  selectedMonth={selectedMonth}
                  currency={preferences.currency}
                  monthlySavingsGoal={preferences.monthlySavingsGoal}
                  onNavigate={setActiveNav}
                  onFilterByCategory={handleFilterByCategory}
                  onEditTransaction={handleOpenEditModal}
                  onDeleteTransaction={(id) => void deleteTransaction(id)}
                  onOpenAddModal={() => handleOpenAddModal(null)}
                />
              )}

              {activeNav === 'transactions' && (
                <TransactionsView
                  transactions={transactions}
                  availableMonths={availableMonths}
                  currency={preferences.currency}
                  initialCategoryFilter={jumpCategoryFilter}
                  onClearInitialCategory={() => setJumpCategoryFilter('All')}
                  onEditTransaction={handleOpenEditModal}
                  onDeleteTransaction={(id) => void deleteTransaction(id)}
                  onOpenAddModal={() => handleOpenAddModal(null)}
                />
              )}

              {activeNav === 'budgets' && (
                <BudgetsView
                  transactions={transactions}
                  budgets={budgets}
                  selectedMonth={selectedMonth}
                  currency={preferences.currency}
                  monthlySavingsGoal={preferences.monthlySavingsGoal}
                  onUpdateBudget={upsertBudget}
                  onUpdateSavingsGoal={(goal) => updatePreferences({ monthlySavingsGoal: goal })}
                  onQuickAddExpense={(cat) => handleOpenAddModal(cat)}
                />
              )}

              {activeNav === 'insights' && (
                <InsightsView
                  transactions={transactions}
                  budgets={budgets}
                  selectedMonth={selectedMonth}
                  currency={preferences.currency}
                  monthlySavingsGoal={preferences.monthlySavingsGoal}
                />
              )}
            </>
          )}
        </main>
      </div>

      <TransactionModal
        open={modalOpen}
        editingTransaction={editingTx}
        defaultCategory={modalDefaultCategory}
        currency={preferences.currency}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
          setModalDefaultCategory(null);
        }}
        onSubmit={handleSaveTransaction}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceWorkspace />
    </ErrorBoundary>
  );
}
