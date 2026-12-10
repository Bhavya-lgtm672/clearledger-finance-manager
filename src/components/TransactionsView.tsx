import { useMemo, useState } from 'react';
import {
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  exportTransactionsCsv,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getMonthKey,
} from '../lib/analytics';
import {
  ALL_CATEGORIES,
  type CurrencyCode,
  type Transaction,
  type TransactionCategory,
} from '../types/finance';

interface TransactionsViewProps {
  transactions: Transaction[];
  availableMonths: string[];
  currency: CurrencyCode;
  initialCategoryFilter: TransactionCategory | 'All';
  onClearInitialCategory: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onOpenAddModal: () => void;
}

type SortKey = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export function TransactionsView({
  transactions,
  availableMonths,
  currency,
  initialCategoryFilter,
  onClearInitialCategory,
  onEditTransaction,
  onDeleteTransaction,
  onOpenAddModal,
}: TransactionsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState<TransactionCategory | 'All'>(
    initialCategoryFilter
  );
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('date_desc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Sync if user jumped from a category slice on Dashboard
  const activeCategory =
    initialCategoryFilter !== 'All' ? initialCategoryFilter : categoryFilter;

  const handleCategoryChange = (value: TransactionCategory | 'All') => {
    if (initialCategoryFilter !== 'All') {
      onClearInitialCategory();
    }
    setCategoryFilter(value);
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (activeCategory !== 'All' && tx.category !== activeCategory) return false;
        if (monthFilter !== 'all' && getMonthKey(tx.date) !== monthFilter) return false;
        if (q) {
          const hay = `${tx.title} ${tx.category} ${tx.notes} ${tx.paymentMethod}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'date_asc':
            return a.date.localeCompare(b.date);
          case 'amount_desc':
            return b.amount - a.amount;
          case 'amount_asc':
            return a.amount - b.amount;
          case 'date_desc':
          default:
            return b.date.localeCompare(a.date);
        }
      });
  }, [transactions, searchQuery, typeFilter, activeCategory, monthFilter, sortBy]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredTransactions]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'all' ||
    activeCategory !== 'All' ||
    monthFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    handleCategoryChange('All');
    setMonthFilter('all');
    setSortBy('date_desc');
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <section className="bg-white border border-[#DCE7F3] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Live Search */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant, category, payment method, or notes..."
              aria-label="Search transactions"
              className="w-full h-10 pl-10 pr-9 rounded-lg border border-[#DCE7F3] text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#38BDF8]/25"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#0B192C]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Segmented Type Filter */}
          <div className="flex items-center gap-1 p-1 bg-[#EDF4FB] rounded-lg shrink-0">
            {(['all', 'income', 'expense'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTypeFilter(mode)}
                className={`px-3 h-8 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap ${
                  typeFilter === mode
                    ? 'bg-[#0B192C] text-white'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                {mode === 'all' ? 'All' : mode === 'income' ? 'Income' : 'Expenses'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by category"
              value={activeCategory}
              onChange={(e) => handleCategoryChange(e.target.value as TransactionCategory | 'All')}
              className="h-9 px-3 rounded-lg border border-[#DCE7F3] bg-white text-xs font-medium text-[#0B192C] focus:outline-none focus:border-[#0284C7]"
            >
              <option value="All">All Categories</option>
              {ALL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#DCE7F3] bg-white text-xs font-medium text-[#0B192C] focus:outline-none focus:border-[#0284C7]"
            >
              <option value="all">All Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort transactions"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-9 px-3 rounded-lg border border-[#DCE7F3] bg-white text-xs font-medium text-[#0B192C] focus:outline-none focus:border-[#0284C7]"
            >
              <option value="date_desc">Sort: Newest first</option>
              <option value="date_asc">Sort: Oldest first</option>
              <option value="amount_desc">Sort: Highest amount</option>
              <option value="amount_asc">Sort: Lowest amount</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 px-3 text-xs font-medium text-[#0284C7] hover:text-[#0B192C] transition-colors whitespace-nowrap"
              >
                Clear filters
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => exportTransactionsCsv(filteredTransactions)}
            disabled={filteredTransactions.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#DCE7F3] text-xs font-medium text-[#0B192C] hover:bg-[#F6F9FC] transition-colors disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        {/* Filtered Summary Strip */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[#EDF4FB] text-xs text-slate-600">
          <span>
            Showing <strong className="font-mono tabular-nums text-[#0B192C]">{filteredTransactions.length}</strong>{' '}
            {filteredTransactions.length === 1 ? 'transaction' : 'transactions'}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-slate-300">
            |
          </span>
          <span>
            Income:{' '}
            <strong className="font-mono tabular-nums text-emerald-700">
              +{formatCurrency(summary.income, currency)}
            </strong>
          </span>
          <span>
            Expenses:{' '}
            <strong className="font-mono tabular-nums text-[#0B192C]">
              -{formatCurrency(summary.expense, currency)}
            </strong>
          </span>
          <span>
            Net:{' '}
            <strong
              className={`font-mono tabular-nums ${
                summary.net >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {summary.net >= 0 ? '+' : ''}
              {formatCurrency(summary.net, currency)}
            </strong>
          </span>
        </div>
      </section>

      {/* Ledger Table / Empty State */}
      <section className="bg-white border border-[#DCE7F3] rounded-xl overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <p className="text-base font-medium text-[#0B192C]">No matching transactions</p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {hasActiveFilters
                ? 'Adjust your search keywords or clear active filters to view your transaction history.'
                : 'Start tracking your income and expenses by logging your first transaction.'}
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-10 px-4 rounded-lg border border-[#DCE7F3] text-sm font-medium text-[#0B192C] hover:bg-[#F6F9FC] transition-colors whitespace-nowrap"
                >
                  Clear Filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAddModal}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#0B192C] text-sm font-medium text-white hover:bg-[#13294B] transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Transaction
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE7F3] bg-[#F6F9FC] text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-4">Transaction</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF4FB] text-sm">
                  {filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#F6F9FC] transition-colors">
                      <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="py-3.5 px-4 max-w-[300px]">
                        <p className="font-medium text-[#0B192C] truncate">{tx.title}</p>
                        {tx.notes && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">{tx.notes}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {tx.category}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {tx.paymentMethod}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          tx.type === 'income' ? 'text-emerald-700' : 'text-[#0B192C]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {confirmDeleteId === tx.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTransaction(tx.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 transition-colors"
                            >
                              Delete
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
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              aria-label={`Edit ${tx.title}`}
                              className="p-2 text-slate-400 hover:text-[#0284C7] rounded-lg hover:bg-white transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              aria-label={`Delete ${tx.title}`}
                              className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-white transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked List */}
            <div className="md:hidden divide-y divide-[#EDF4FB]">
              {filteredTransactions.map((tx) => (
                <div key={tx.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#0B192C] truncate">{tx.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {tx.category} · {tx.paymentMethod} ·{' '}
                        <span className="font-mono tabular-nums">{formatShortDate(tx.date)}</span>
                      </p>
                    </div>
                    <span
                      className={`font-mono tabular-nums text-sm font-semibold shrink-0 ${
                        tx.type === 'income' ? 'text-emerald-700' : 'text-[#0B192C]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </span>
                  </div>
                  {tx.notes && <p className="text-xs text-slate-500">{tx.notes}</p>}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {confirmDeleteId === tx.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTransaction(tx.id);
                            setConfirmDeleteId(null);
                          }}
                          className="h-9 px-3 text-xs font-medium text-white bg-red-600 rounded-lg"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-9 px-3 text-xs text-slate-600 border border-[#DCE7F3] rounded-lg"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="h-9 px-3 text-xs font-medium text-[#0B192C] border border-[#DCE7F3] rounded-lg"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          className="h-9 px-3 text-xs font-medium text-red-700 border border-red-200 rounded-lg"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
