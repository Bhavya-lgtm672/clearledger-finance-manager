import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createCompactCloudSeed,
  createSampleTransactions,
  DEFAULT_BUDGETS,
  DEFAULT_PREFERENCES,
} from '../data/sampleData';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase';
import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  SCHEMA_LIMITS,
  type Budget,
  type CurrencyCode,
  type ExpenseCategory,
  type Transaction,
  type TransactionInput,
  type UserPreferences,
} from '../types/finance';

const STORAGE_KEYS = {
  transactions: 'clearledger_v1_transactions',
  budgets: 'clearledger_v1_budgets',
  preferences: 'clearledger_v1_preferences',
};

function loadLocal<T>(key: string, fallback: () => T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function saveLocal<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in private browsing
  }
}

function sanitizeTransactionInput(input: TransactionInput): TransactionInput {
  const title = input.title.trim().slice(0, SCHEMA_LIMITS.TITLE_MAX);
  const notes = (input.notes ?? '').trim().slice(0, SCHEMA_LIMITS.NOTES_MAX);
  const amount = Math.round(Number(input.amount) * 100) / 100;

  if (!title) {
    throw new Error('Please enter a title for this transaction.');
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > SCHEMA_LIMITS.MAX_AMOUNT) {
    throw new Error('Amount must be a positive number up to 10,000,000.');
  }
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(input.date)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }
  if (!ALL_CATEGORIES.includes(input.category)) {
    throw new Error('Please select a valid category.');
  }
  if (!PAYMENT_METHODS.includes(input.paymentMethod)) {
    throw new Error('Please select a valid payment method.');
  }

  return {
    title,
    amount,
    type: input.type === 'income' ? 'income' : 'expense',
    category: input.category,
    date: input.date,
    paymentMethod: input.paymentMethod,
    notes,
  };
}

function createDocumentId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function useFinanceStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSeedingCloud, setIsSeedingCloud] = useState(false);

  const [localTransactions, setLocalTransactions] = useState<Transaction[]>(() =>
    loadLocal(STORAGE_KEYS.transactions, createSampleTransactions)
  );
  const [localBudgets, setLocalBudgets] = useState<Budget[]>(() =>
    loadLocal(STORAGE_KEYS.budgets, () => DEFAULT_BUDGETS)
  );
  const [localPreferences, setLocalPreferences] = useState<UserPreferences>(() =>
    loadLocal(STORAGE_KEYS.preferences, () => DEFAULT_PREFERENCES)
  );

  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudBudgets, setCloudBudgets] = useState<Budget[]>(DEFAULT_BUDGETS);
  const [cloudPreferences, setCloudPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [cloudProfileReady, setCloudProfileReady] = useState(false);

  // Persist local guest mode changes
  useEffect(() => {
    saveLocal(STORAGE_KEYS.transactions, localTransactions);
  }, [localTransactions]);

  useEffect(() => {
    saveLocal(STORAGE_KEYS.budgets, localBudgets);
  }, [localBudgets]);

  useEffect(() => {
    saveLocal(STORAGE_KEYS.preferences, localPreferences);
  }, [localPreferences]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudTransactions([]);
        setCloudBudgets(DEFAULT_BUDGETS);
        setCloudProfileReady(false);
        setCloudLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  // Ensure parent /users/{uid} doc exists for Master Gate rules, then attach live listeners
  useEffect(() => {
    if (!authReady || !uid || !user) return;

    let active = true;
    let unsubTx: (() => void) | undefined;
    let unsubBudgets: (() => void) | undefined;

    const initCloudSync = async () => {
      setCloudLoading(true);
      setSyncError(null);
      const userDocPath = `users/${uid}`;

      try {
        const userRef = doc(db, 'users', uid);
        const existingSnap = await getDoc(userRef);

        if (!existingSnap.exists()) {
          const cleanName = (user.displayName || 'ClearLedger Member')
            .trim()
            .slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
          await setDoc(userRef, {
            userId: uid,
            displayName: cleanName || 'ClearLedger Member',
            currency: localPreferences.currency,
            monthlySavingsGoal: localPreferences.monthlySavingsGoal,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (active) {
            setCloudPreferences({
              displayName: cleanName || 'ClearLedger Member',
              currency: localPreferences.currency,
              monthlySavingsGoal: localPreferences.monthlySavingsGoal,
            });
          }
        } else {
          const data = existingSnap.data();
          if (active) {
            setCloudPreferences({
              displayName:
                typeof data.displayName === 'string'
                  ? data.displayName
                  : user.displayName || 'ClearLedger Member',
              currency: (data.currency as CurrencyCode) || 'USD',
              monthlySavingsGoal:
                typeof data.monthlySavingsGoal === 'number' ? data.monthlySavingsGoal : 1800,
            });
          }
        }

        if (!active) return;
        setCloudProfileReady(true);

        const txPath = `users/${uid}/transactions`;
        const txQuery = query(
          collection(db, 'users', uid, 'transactions'),
          where('userId', '==', uid),
          limit(200)
        );
        unsubTx = onSnapshot(
          txQuery,
          (snapshot) => {
            const list: Transaction[] = snapshot.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId ?? uid),
                title: String(data.title ?? ''),
                amount: Number(data.amount ?? 0),
                type: data.type === 'income' ? 'income' : 'expense',
                category: data.category,
                date: String(data.date ?? ''),
                paymentMethod: data.paymentMethod ?? 'Card',
                notes: String(data.notes ?? ''),
              };
            });
            list.sort((a, b) => b.date.localeCompare(a.date));
            setCloudTransactions(list);
            setCloudLoading(false);
          },
          (error) => {
            setCloudLoading(false);
            setSyncError('Unable to sync transactions from cloud.');
            handleFirestoreError(error, OperationType.LIST, txPath);
          }
        );

        const budgetPath = `users/${uid}/budgets`;
        const budgetQuery = query(
          collection(db, 'users', uid, 'budgets'),
          where('userId', '==', uid),
          limit(20)
        );
        unsubBudgets = onSnapshot(
          budgetQuery,
          (snapshot) => {
            if (snapshot.empty) {
              setCloudBudgets(DEFAULT_BUDGETS);
              return;
            }
            const byCategory = new Map<ExpenseCategory, Budget>();
            for (const def of DEFAULT_BUDGETS) {
              byCategory.set(def.category, def);
            }
            for (const d of snapshot.docs) {
              const data = d.data();
              const cat = data.category as ExpenseCategory;
              if (EXPENSE_CATEGORIES.includes(cat)) {
                byCategory.set(cat, {
                  id: d.id,
                  category: cat,
                  limit: Number(data.limit ?? 300),
                });
              }
            }
            setCloudBudgets(EXPENSE_CATEGORIES.map((cat) => byCategory.get(cat)!));
          },
          (error) => {
            setSyncError('Unable to sync budgets from cloud.');
            handleFirestoreError(error, OperationType.LIST, budgetPath);
          }
        );
      } catch (error) {
        if (!active) return;
        setCloudLoading(false);
        setSyncError('Cloud profile initialization failed.');
        handleFirestoreError(error, OperationType.WRITE, userDocPath);
      }
    };

    void initCloudSync();

    return () => {
      active = false;
      unsubTx?.();
      unsubBudgets?.();
    };
  }, [authReady, uid, user]);

  const isCloudMode = Boolean(uid);
  const transactions = isCloudMode ? cloudTransactions : localTransactions;
  const budgets = isCloudMode ? cloudBudgets : localBudgets;
  const preferences = isCloudMode ? cloudPreferences : localPreferences;

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in was canceled.';
      if (!msg.includes('popup-closed-by-user')) {
        setSyncError('Unable to sign in with Google. Please allow popups and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const addTransaction = useCallback(
    async (rawInput: TransactionInput) => {
      const input = sanitizeTransactionInput(rawInput);
      const id = createDocumentId('tx');

      if (!uid) {
        setLocalTransactions((prev) => [{ id, ...input }, ...prev]);
        return;
      }

      const txPath = `users/${uid}/transactions/${id}`;
      try {
        await setDoc(doc(db, 'users', uid, 'transactions', id), {
          userId: uid,
          ...input,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, txPath);
      }
    },
    [uid]
  );

  const updateTransaction = useCallback(
    async (id: string, rawInput: TransactionInput) => {
      const input = sanitizeTransactionInput(rawInput);

      if (!uid) {
        setLocalTransactions((prev) =>
          prev.map((tx) => (tx.id === id ? { ...tx, ...input } : tx))
        );
        return;
      }

      const txPath = `users/${uid}/transactions/${id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'transactions', id), {
          ...input,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, txPath);
      }
    },
    [uid]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (!uid) {
        setLocalTransactions((prev) => prev.filter((tx) => tx.id !== id));
        return;
      }

      const txPath = `users/${uid}/transactions/${id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'transactions', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, txPath);
      }
    },
    [uid]
  );

  const upsertBudget = useCallback(
    async (category: ExpenseCategory, rawLimit: number) => {
      const cleanLimit = Math.round(Number(rawLimit) * 100) / 100;
      if (
        !Number.isFinite(cleanLimit) ||
        cleanLimit <= 0 ||
        cleanLimit > SCHEMA_LIMITS.MAX_BUDGET_LIMIT
      ) {
        throw new Error('Budget limit must be a positive number up to 1,000,000.');
      }

      const budgetId = `budget_${category.toLowerCase()}`;

      if (!uid) {
        setLocalBudgets((prev) =>
          prev.map((b) => (b.category === category ? { ...b, limit: cleanLimit } : b))
        );
        return;
      }

      const budgetPath = `users/${uid}/budgets/${budgetId}`;
      const ref = doc(db, 'users', uid, 'budgets', budgetId);
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            limit: cleanLimit,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            userId: uid,
            category,
            limit: cleanLimit,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, budgetPath);
      }
    },
    [uid]
  );

  const updatePreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      const next: UserPreferences = {
        ...preferences,
        ...partial,
      };
      next.displayName =
        next.displayName.trim().slice(0, SCHEMA_LIMITS.DISPLAY_NAME_MAX) || 'ClearLedger Member';
      next.monthlySavingsGoal = Math.max(
        0,
        Math.min(SCHEMA_LIMITS.MAX_SAVINGS_GOAL, Math.round(Number(next.monthlySavingsGoal) || 0))
      );

      if (!uid) {
        setLocalPreferences(next);
        return;
      }

      const userPath = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName: next.displayName,
          currency: next.currency,
          monthlySavingsGoal: next.monthlySavingsGoal,
          updatedAt: serverTimestamp(),
        });
        setCloudPreferences(next);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userPath);
      }
    },
    [uid, preferences]
  );

  // Explicit user-triggered starter seed for new cloud accounts (<= 10 transactions + 6 budgets)
  const seedCloudWithSampleData = useCallback(async () => {
    if (!uid || !cloudProfileReady || isSeedingCloud) return;
    setIsSeedingCloud(true);
    setSyncError(null);
    const batchPath = `users/${uid}/transactions`;
    try {
      const batch = writeBatch(db);
      const starterTransactions = createCompactCloudSeed();
      for (const tx of starterTransactions) {
        const ref = doc(db, 'users', uid, 'transactions', tx.id);
        batch.set(ref, {
          userId: uid,
          title: tx.title,
          amount: tx.amount,
          type: tx.type,
          category: tx.category,
          date: tx.date,
          paymentMethod: tx.paymentMethod,
          notes: tx.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const b of DEFAULT_BUDGETS) {
        const ref = doc(db, 'users', uid, 'budgets', b.id);
        batch.set(ref, {
          userId: uid,
          category: b.category,
          limit: b.limit,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      setSyncError('Failed to load starter sample data to cloud.');
      handleFirestoreError(error, OperationType.WRITE, batchPath);
    } finally {
      setIsSeedingCloud(false);
    }
  }, [uid, cloudProfileReady, isSeedingCloud]);

  const resetLocalSampleData = useCallback(() => {
    setLocalTransactions(createSampleTransactions());
    setLocalBudgets(DEFAULT_BUDGETS);
    setLocalPreferences(DEFAULT_PREFERENCES);
  }, []);

  return {
    user,
    authReady,
    authBusy,
    isCloudMode,
    cloudLoading,
    syncError,
    isSeedingCloud,
    transactions,
    budgets,
    preferences,
    signIn: handleSignIn,
    signOut: handleSignOut,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    updatePreferences,
    seedCloudWithSampleData,
    resetLocalSampleData,
  };
}
