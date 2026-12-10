import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  SCHEMA_LIMITS,
  type CurrencyCode,
  type ExpenseCategory,
  type PaymentMethod,
  type Transaction,
  type TransactionCategory,
  type TransactionInput,
  type TransactionType,
} from '../types/finance';

interface TransactionModalProps {
  open: boolean;
  editingTransaction: Transaction | null;
  defaultCategory?: ExpenseCategory | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSubmit: (input: TransactionInput, editingId?: string) => Promise<void>;
}

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function TransactionModal({
  open,
  editingTransaction,
  defaultCategory,
  currency,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<TransactionCategory>('Food');
  const [date, setDate] = useState(getTodayIso());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setTitle(editingTransaction.title);
      setAmount(String(editingTransaction.amount));
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setPaymentMethod(editingTransaction.paymentMethod);
      setNotes(editingTransaction.notes ?? '');
    } else {
      setType('expense');
      setTitle('');
      setAmount('');
      setCategory(defaultCategory ?? 'Food');
      setDate(getTodayIso());
      setPaymentMethod('Card');
      setNotes('');
    }
    setError(null);
    setSubmitting(false);
  }, [open, editingTransaction, defaultCategory]);

  if (!open) return null;

  const availableCategories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const list = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.includes(category as never)) {
      setCategory(list[0]);
    }
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!title.trim()) {
      setError('Enter a transaction title or merchant name.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (parsedAmount > SCHEMA_LIMITS.MAX_AMOUNT) {
      setError('Amount exceeds the maximum allowed limit.');
      return;
    }
    if (!SCHEMA_LIMITS.DATE_PATTERN.test(date)) {
      setError('Select a valid date.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          title: title.trim(),
          amount: Math.round(parsedAmount * 100) / 100,
          type,
          category,
          date,
          paymentMethod,
          notes: notes.trim(),
        },
        editingTransaction?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071220]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#DCE7F3] rounded-xl overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DCE7F3]">
          <h2 id="tx-modal-title" className="text-lg font-semibold text-[#0B192C]">
            {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-slate-500 hover:text-[#0B192C] rounded-lg hover:bg-[#F6F9FC] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-6 space-y-5">
          {/* Type Segmented Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#EDF4FB] rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`h-10 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-[#0B192C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`h-10 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                type === 'income'
                  ? 'bg-[#0B192C] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="tx-title" className="block text-sm font-medium text-[#0B192C] mb-1.5">
                Title / Merchant
              </label>
              <input
                id="tx-title"
                type="text"
                required
                maxLength={SCHEMA_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={type === 'income' ? 'e.g. Monthly Salary' : 'e.g. Whole Foods Market'}
                className="w-full h-11 px-3.5 rounded-lg border border-[#DCE7F3] text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#38BDF8]/25"
              />
            </div>

            <div>
              <label htmlFor="tx-amount" className="block text-sm font-medium text-[#0B192C] mb-1.5">
                Amount ({currency})
              </label>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={SCHEMA_LIMITS.MAX_AMOUNT}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-11 px-3.5 rounded-lg border border-[#DCE7F3] font-mono tabular-nums text-sm text-[#0B192C] placeholder:text-slate-400 focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#38BDF8]/25"
              />
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-sm font-medium text-[#0B192C] mb-1.5">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#DCE7F3] font-mono tabular-nums text-sm text-[#0B192C] focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#38BDF8]/25"
              />
            </div>

            <div>
              <label
                htmlFor="tx-category"
                className="block text-sm font-medium text-[#0B192C] mb-1.5"
              >
                Category
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="w-full h-11 px-3 rounded-lg border border-[#DCE7F3] bg-white text-sm text-[#0B192C] focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#38BDF8]/25"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-method"
                className="block text-sm font-medium text-[#0B192C] mb-1.5"
              >
                Payment Method
              </label>
              <select
                id="tx-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full h-11 px-3 rounded-lg border border-[#DCE7F3] bg-white text-sm text-[#0B192C] focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#38BDF8]/25"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="tx-notes" className="text-sm font-medium text-[#0B192C]">
                  Notes (optional)
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {notes.length}/{SCHEMA_LIMITS.NOTES_MAX}
                </span>
              </div>
              <textarea
                id="tx-notes"
                rows={2}
                maxLength={SCHEMA_LIMITS.NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add context such as project name, invoice, or shared expense details"
                className="w-full p-3 rounded-lg border border-[#DCE7F3] text-sm text-[#0B192C] placeholder:text-slate-400 resize-none focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#38BDF8]/25"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#EDF4FB]">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-[#DCE7F3] text-sm font-medium text-slate-700 hover:bg-[#F6F9FC] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-lg bg-[#0B192C] text-sm font-medium text-white hover:bg-[#13294B] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {submitting
                ? 'Saving...'
                : editingTransaction
                  ? 'Save Changes'
                  : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
