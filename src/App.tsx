import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Edit3,
  LayoutDashboard,
  ListChecks,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INVESTMENT_CATEGORIES,
  MONTHLY_CHECKLIST_TASKS,
  type AssetBucket,
  type FinanceState,
  type Goal,
  type MonthlyForecast,
  type TransactionStatus,
  type TransactionType,
} from './types';
import { INITIAL_STATE } from './defaultData';
import {
  formatILS,
  formatMonthHebrew,
  getNextMonthName,
  shiftMonth,
} from './utils/format';
import {
  apiClearAll,
  apiCreateGoal,
  apiCreateTransaction,
  apiDeleteGoal,
  apiDeleteTransaction,
  apiResetDemo,
  apiSaveForecast,
  apiSaveNetWorth,
  apiToggleChecklistTask,
  apiUpdateGoal,
  apiUpdateTransactionStatus,
  fetchFinanceState,
} from './utils/api';
import { QuickAddModal } from './components/QuickAddModal';
import { ForecastModal } from './components/ForecastModal';
import { NetWorthModal } from './components/NetWorthModal';
import { GoalModal } from './components/GoalModal';
import { TransactionsView } from './components/TransactionsView';
import { CashFlowView } from './components/CashFlowView';
import { ChecklistModal } from './components/ChecklistModal';

const ALL_CATEGORIES = [
  ...EXPENSE_CATEGORIES,
  ...INCOME_CATEGORIES,
  ...INVESTMENT_CATEGORIES,
];

function getCategoryMeta(id: string) {
  return (
    ALL_CATEGORIES.find((c) => c.id === id) ?? {
      id,
      label: id,
      emoji: '•',
      color: '#64748b',
    }
  );
}

type ActiveTab = 'dashboard' | 'transactions' | 'cashflow';

export default function App() {
  const [state, setState] = useState<FinanceState>(INITIAL_STATE);
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState('2026-12');
  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');

  const [quickAddType, setQuickAddType] = useState<TransactionType | null>(null);
  const [showForecastModal, setShowForecastModal] = useState(false);
  const [showNetWorthModal, setShowNetWorthModal] = useState(false);
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [breakdownTab, setBreakdownTab] = useState<'expense' | 'income'>('expense');
  const [goalsViewMode, setGoalsViewMode] = useState<'bars' | 'chart'>('bars');
  const [editingGoal, setEditingGoal] = useState<Goal | 'new' | null>(null);

  useEffect(() => {
    fetchFinanceState()
      .then((data) => {
        setState(data);
        setLoaded(true);
      })
      .catch(() => {
        setLoaded(true);
      });
  }, []);

  // Transactions for the selected month
  const monthTransactions = useMemo(
    () =>
      state.transactions
        .filter((t) => t.month === selectedMonth)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.transactions, selectedMonth],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let investment = 0;
    let plannedIncome = 0;
    let plannedExpense = 0;
    let plannedInvestment = 0;
    for (const t of monthTransactions) {
      const isPlanned = t.status === 'planned';
      if (t.type === 'income') {
        if (isPlanned) plannedIncome += t.amount;
        else income += t.amount;
      } else if (t.type === 'expense') {
        if (isPlanned) plannedExpense += t.amount;
        else expense += t.amount;
      } else if (t.type === 'investment') {
        if (isPlanned) plannedInvestment += t.amount;
        else investment += t.amount;
      }
    }
    return {
      income,
      expense,
      investment,
      plannedIncome,
      plannedExpense,
      plannedInvestment,
      netSaved: income - expense,
    };
  }, [monthTransactions]);

  const manualForecast: MonthlyForecast = state.forecasts[selectedMonth] ?? {
    expectedIncome: 0,
    expectedExpense: 0,
    expectedInvestment: 0,
  };

  const forecast: MonthlyForecast = {
    expectedIncome:
      totals.plannedIncome > 0
        ? totals.income + totals.plannedIncome
        : manualForecast.expectedIncome,
    expectedExpense:
      totals.plannedExpense > 0
        ? totals.expense + totals.plannedExpense
        : manualForecast.expectedExpense,
    expectedInvestment:
      totals.plannedInvestment > 0
        ? totals.investment + totals.plannedInvestment
        : manualForecast.expectedInvestment,
  };

  // Breakdown helpers (actual transactions)
  const expenseBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of monthTransactions) {
      if (t.type === 'expense' && t.status !== 'planned') {
        map[t.category] = (map[t.category] ?? 0) + t.amount;
      }
    }
    return Object.entries(map)
      .map(([category, amount]) => ({
        category,
        amount,
        pct: totals.expense > 0 ? Math.round((amount / totals.expense) * 100) : 0,
        meta: getCategoryMeta(category),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthTransactions, totals.expense]);

  const incomeBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of monthTransactions) {
      if (t.type === 'income' && t.status !== 'planned') {
        map[t.category] = (map[t.category] ?? 0) + t.amount;
      }
    }
    return Object.entries(map)
      .map(([category, amount]) => ({
        category,
        amount,
        pct: totals.income > 0 ? Math.round((amount / totals.income) * 100) : 0,
        meta: getCategoryMeta(category),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthTransactions, totals.income]);

  // Net worth calculations
  const sortedSnapshots = useMemo(
    () => [...state.netWorthSnapshots].sort((a, b) => a.month.localeCompare(b.month)),
    [state.netWorthSnapshots],
  );

  const currentSnapshot = useMemo(() => {
    const exact = sortedSnapshots.find((s) => s.month === selectedMonth);
    if (exact) return exact;
    const before = [...sortedSnapshots].reverse().find((s) => s.month < selectedMonth);
    return before ?? sortedSnapshots[sortedSnapshots.length - 1];
  }, [sortedSnapshots, selectedMonth]);

  const currentNetWorth = useMemo(() => {
    if (!currentSnapshot) return 0;
    return state.assetBuckets.reduce(
      (sum, b) => sum + (currentSnapshot.balances[b.id] ?? 0),
      0,
    );
  }, [currentSnapshot, state.assetBuckets]);

  const prevNetWorth = useMemo(() => {
    if (!currentSnapshot) return null;
    const idx = sortedSnapshots.findIndex((s) => s.month === currentSnapshot.month);
    if (idx <= 0) return null;
    const prev = sortedSnapshots[idx - 1];
    return state.assetBuckets.reduce((sum, b) => sum + (prev.balances[b.id] ?? 0), 0);
  }, [currentSnapshot, sortedSnapshots, state.assetBuckets]);

  const netWorthDelta = prevNetWorth !== null ? currentNetWorth - prevNetWorth : null;

  const maxSnapshotTotal = useMemo(() => {
    let max = 1;
    for (const s of sortedSnapshots) {
      const total = state.assetBuckets.reduce((sum, b) => sum + (s.balances[b.id] ?? 0), 0);
      if (total > max) max = total;
    }
    return max;
  }, [sortedSnapshots, state.assetBuckets]);

  // Handlers
  const handleAddTransaction = async (entry: {
    type: TransactionType;
    status: TransactionStatus;
    amount: number;
    category: string;
    note?: string;
  }) => {
    const created = await apiCreateTransaction({
      month: selectedMonth,
      type: entry.type,
      status: entry.status,
      amount: entry.amount,
      category: entry.category,
      note: entry.note,
    });
    setState((prev) => ({
      ...prev,
      transactions: [created, ...prev.transactions],
    }));
  };

  const handleToggleTransactionStatus = async (
    id: string,
    nextStatus: TransactionStatus,
  ) => {
    await apiUpdateTransactionStatus(id, nextStatus);
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === id ? { ...t, status: nextStatus } : t,
      ),
    }));
  };

  const handleDeleteTransaction = async (id: string) => {
    await apiDeleteTransaction(id);
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  };

  const handleSaveForecast = async (nextForecast: MonthlyForecast) => {
    await apiSaveForecast(selectedMonth, nextForecast);
    setState((prev) => ({
      ...prev,
      forecasts: {
        ...prev.forecasts,
        [selectedMonth]: nextForecast,
      },
    }));
  };

  const handleSaveNetWorth = async (buckets: AssetBucket[], balances: Record<string, number>) => {
    await apiSaveNetWorth(selectedMonth, buckets, balances);
    setState((prev) => {
      const exists = prev.netWorthSnapshots.some((s) => s.month === selectedMonth);
      const nextSnapshots = exists
        ? prev.netWorthSnapshots.map((s) =>
            s.month === selectedMonth ? { month: selectedMonth, balances } : s,
          )
        : [...prev.netWorthSnapshots, { month: selectedMonth, balances }];
      return {
        ...prev,
        assetBuckets: buckets,
        netWorthSnapshots: nextSnapshots,
      };
    });
  };

  const handleSaveGoal = async (goalData: Omit<Goal, 'id'> & { id?: string }) => {
    if (goalData.id) {
      const updatedGoal: Goal = { ...goalData, id: goalData.id };
      await apiUpdateGoal(updatedGoal);
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === updatedGoal.id ? updatedGoal : g)),
      }));
    } else {
      const created = await apiCreateGoal(goalData);
      setState((prev) => ({
        ...prev,
        goals: [...prev.goals, created],
      }));
    }
  };

  const handleDeleteGoal = async (id: string) => {
    await apiDeleteGoal(id);
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  };

  const handleToggleChecklist = async (taskId: string) => {
    const currentList = state.checklist?.[selectedMonth] ?? [];
    const nextCompleted = !currentList.includes(taskId);
    await apiToggleChecklistTask(selectedMonth, taskId, nextCompleted);
    setState((prev) => {
      const prevList = prev.checklist?.[selectedMonth] ?? [];
      const nextList = nextCompleted
        ? [...new Set([...prevList, taskId])]
        : prevList.filter((id) => id !== taskId);
      return {
        ...prev,
        checklist: {
          ...(prev.checklist ?? {}),
          [selectedMonth]: nextList,
        },
      };
    });
  };

  const handleResetDemo = async () => {
    const next = await apiResetDemo();
    setState(next);
  };

  const handleClearAll = async () => {
    const next = await apiClearAll();
    setState(next);
  };

  const expenseRatio =
    forecast.expectedExpense > 0
      ? Math.min(100, Math.round((totals.expense / forecast.expectedExpense) * 100))
      : 0;
  const expenseOverBudget =
    forecast.expectedExpense > 0 && totals.expense > forecast.expectedExpense;

  const investRatio =
    forecast.expectedInvestment > 0
      ? Math.min(100, Math.round((totals.investment / forecast.expectedInvestment) * 100))
      : 0;

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        טוען את הנתונים שלך...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs sm:h-10 sm:w-10">
              <Wallet className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold text-slate-900 sm:text-xl">
                <span className="sm:hidden">המצפן שלי</span>
                <span className="hidden sm:inline">המצפן הפיננסי שלי</span>
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                הוצאות {formatMonthHebrew(selectedMonth).split(' ')[0]} מול הכנסות{' '}
                {formatMonthHebrew(selectedMonth).split(' ')[0]} (שנכנסות ב-10 ב
                {getNextMonthName(selectedMonth)})
              </p>
            </div>
          </div>

          {/* Month Switcher */}
          <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-0.5 sm:gap-1 sm:p-1">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              className="rounded-lg p-1 text-slate-600 hover:bg-white hover:shadow-xs sm:p-1.5"
              title="חודש קודם"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="min-w-20 text-center text-xs font-bold text-slate-800 sm:min-w-28 sm:text-sm">
              {formatMonthHebrew(selectedMonth)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              className="rounded-lg p-1 text-slate-600 hover:bg-white hover:shadow-xs sm:p-1.5"
              title="חודש הבא"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Action (Top-Left on Mobile & Desktop) */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => setQuickAddType('expense')}
              className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95 sm:gap-1.5 sm:px-4 sm:py-2.5 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="sm:hidden">הזנה</span>
              <span className="hidden sm:inline">הזנה מהירה</span>
            </button>
          </div>
        </div>

        {/* Sticky Navigation Tabs */}
        <div className="border-t border-slate-100 bg-white/95">
          <nav className="mx-auto grid max-w-6xl grid-cols-3 px-2 sm:flex sm:items-center sm:gap-1 sm:px-6">
            {(
              [
                ['dashboard', 'דשבורד', LayoutDashboard],
                ['transactions', 'תנועות', ArrowLeftRight],
                ['cashflow', 'תזרים', BarChart3],
              ] as const
            ).map(([tabKey, label, Icon]) => {
              const isActive = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`flex items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-xs font-semibold transition sm:justify-start sm:gap-2 sm:px-4 sm:text-sm ${
                    isActive
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                  {tabKey === 'transactions' && (
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 tabular-nums sm:px-2 sm:text-[11px]">
                      {monthTransactions.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-3 pt-4 sm:space-y-6 sm:px-6 sm:pt-6">
        {activeTab === 'dashboard' && (
          <>
            {/* Section 1: Monthly Forecast vs Actual */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800 sm:text-base">
              תמונת חודש {formatMonthHebrew(selectedMonth)}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowChecklistModal(true)}
                className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <ListChecks className="h-3.5 w-3.5" />
                <span>
                  משימות {(state.checklist?.[selectedMonth] ?? []).length}/{MONTHLY_CHECKLIST_TASKS.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowForecastModal(true)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" />
                תחזית
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {/* Income Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">הכנסות החודש</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <ArrowDownLeft className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatILS(totals.income)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                מתוך צפי של {formatILS(forecast.expectedIncome)}
              </div>
              <button
                type="button"
                onClick={() => setQuickAddType('income')}
                className="mt-4 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
              >
                + הוסף הכנסה
              </button>
            </div>

            {/* Expense Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">הוצאות החודש</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatILS(totals.expense)}
                </span>
                {forecast.expectedExpense > 0 && (
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      expenseOverBudget ? 'text-rose-600' : 'text-slate-500'
                    }`}
                  >
                    ({Math.round((totals.expense / forecast.expectedExpense) * 100)}%)
                  </span>
                )}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {forecast.expectedExpense > 0
                  ? expenseOverBudget
                    ? `חריגה של ${formatILS(totals.expense - forecast.expectedExpense)} מהצפי`
                    : `נשארו ${formatILS(forecast.expectedExpense - totals.expense)} עד צפי ההוצאות (${formatILS(forecast.expectedExpense)})`
                  : 'לחץ על "עדכון תחזית חודשית" להגדרת צפי'}
              </div>
              {forecast.expectedExpense > 0 && (
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      expenseOverBudget
                        ? 'bg-rose-500'
                        : expenseRatio > 80
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${expenseRatio}%` }}
                  />
                </div>
              )}
            </div>

            {/* Investments & Savings Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">העברות להשקעה וחיסכון</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <TrendingUp className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                {formatILS(totals.investment)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {forecast.expectedInvestment > 0
                  ? `יעד חודשי להשקעה: ${formatILS(forecast.expectedInvestment)} (${investRatio}%)`
                  : 'העברה להשקעות החודש'}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                <span className="text-slate-500">פלוס תזרימי החודש (הכנסות פחות הוצאות):</span>
                <span
                  className={`font-bold tabular-nums ${
                    totals.netSaved >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {totals.netSaved >= 0 ? '+' : ''}
                  {formatILS(totals.netSaved)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Compact Tabbed Breakdowns (Expenses / Income) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setBreakdownTab('expense')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  breakdownTab === 'expense'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                פילוח הוצאות
              </button>
              <button
                type="button"
                onClick={() => setBreakdownTab('income')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  breakdownTab === 'income'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                פילוח הכנסות
              </button>
            </div>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              סה״כ{' '}
              {formatILS(breakdownTab === 'expense' ? totals.expense : totals.income)}
            </span>
          </div>

          {(() => {
            const items = breakdownTab === 'expense' ? expenseBreakdown : incomeBreakdown;
            if (items.length === 0) {
              return (
                <div className="py-5 text-center text-xs text-slate-400">
                  {breakdownTab === 'expense'
                    ? 'עדיין אין הוצאות בפועל בחודש זה.'
                    : 'עדיין אין הכנסות בפועל בחודש זה.'}
                </div>
              );
            }
            return (
              <div className="grid gap-3 sm:grid-cols-2">
                {items.map((item) => (
                  <div key={item.category}>
                    <div className="mb-1 flex items-center justify-between text-xs sm:text-sm">
                      <span className="flex items-center gap-1.5 font-medium text-slate-700">
                        <span>{item.meta.emoji}</span>
                        <span>{item.meta.label}</span>
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatILS(item.amount)}{' '}
                        <span className="text-[11px] font-normal text-slate-400">
                          ({item.pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${item.pct}%`,
                          backgroundColor: item.meta.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </section>

        {/* Section 3: Net Worth & Goals */}
        <section className="grid gap-4 md:grid-cols-2">
          {/* Net Worth */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-800">ההון העצמי שלי</h3>
                <p className="text-xs text-slate-500">איפה הכסף יושב וכמה הוא גדל</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNetWorthModal(true)}
                className="flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Edit3 className="h-3.5 w-3.5" />
                עדכן יתרות
              </button>
            </div>

            <div className="mb-4 flex items-baseline gap-3">
              <span className="text-3xl font-extrabold text-slate-900 tabular-nums">
                {formatILS(currentNetWorth)}
              </span>
              {netWorthDelta !== null && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                    netWorthDelta >= 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {netWorthDelta >= 0 ? '+' : ''}
                  {formatILS(netWorthDelta)} מחודש קודם
                </span>
              )}
            </div>

            {/* Asset Buckets */}
            <div className="mb-5 grid grid-cols-2 gap-2.5">
              {state.assetBuckets.map((bucket) => {
                const val = currentSnapshot?.balances[bucket.id] ?? 0;
                const pct =
                  currentNetWorth > 0 ? Math.round((val / currentNetWorth) * 100) : 0;
                return (
                  <div
                    key={bucket.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                  >
                    <div className="mb-1 flex items-center gap-1.5 text-xs text-slate-600">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: bucket.color }}
                      />
                      <span className="truncate font-medium">{bucket.name}</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatILS(val)}
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">{pct}% מההון</div>
                  </div>
                );
              })}
            </div>

            {/* Monthly Net Worth Growth Bar Chart (shown when 2+ months exist) */}
            {sortedSnapshots.length > 1 && (
              <div>
                <div className="mb-2 text-xs font-medium text-slate-500">
                  צמיחה מחודש לחודש
                </div>
                <div className="flex h-28 items-end gap-3 rounded-xl bg-slate-50 p-3">
                  {sortedSnapshots.slice(-6).map((snap) => {
                    const total = state.assetBuckets.reduce(
                      (sum, b) => sum + (snap.balances[b.id] ?? 0),
                      0,
                    );
                    const heightPct = Math.max(12, Math.round((total / maxSnapshotTotal) * 100));
                    const isSelected = snap.month === selectedMonth;
                    return (
                      <div
                        key={snap.month}
                        className="flex flex-1 flex-col items-center justify-end gap-1"
                      >
                        <span className="text-[10px] font-semibold text-slate-600 tabular-nums">
                          {Math.round(total / 1000)}k
                        </span>
                        <div
                          className={`w-full max-w-10 rounded-t-lg transition-all ${
                            isSelected ? 'bg-indigo-600' : 'bg-indigo-300'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[10px] text-slate-500">
                          {formatMonthHebrew(snap.month).split(' ')[0]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Goals */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-indigo-600" />
                <div>
                  <h3 className="text-base font-bold text-slate-800">המטרות הכלכליות שלי</h3>
                  <p className="text-xs text-slate-500">התקדמות מול ההון העצמי הכולל</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {state.goals.length > 0 && (
                  <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setGoalsViewMode('bars')}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                        goalsViewMode === 'bars'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      פסי התקדמות
                    </button>
                    <button
                      type="button"
                      onClick={() => setGoalsViewMode('chart')}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                        goalsViewMode === 'chart'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      גרף צמיחה
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setEditingGoal('new')}
                  className="flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  מטרה חדשה
                </button>
              </div>
            </div>

            {state.goals.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                עדיין לא הגדרת מטרות. לחץ על &quot;מטרה חדשה&quot; כדי להוסיף יעד ראשון.
              </div>
            ) : goalsViewMode === 'chart' ? (
              (() => {
                const maxTarget = Math.max(
                  currentNetWorth,
                  ...state.goals.map((g) => g.targetAmount),
                  1,
                );
                const chartSnapshots =
                  sortedSnapshots.length > 0
                    ? sortedSnapshots.slice(-6)
                    : [{ month: selectedMonth, balances: {} }];
                return (
                  <div className="space-y-3">
                    <div className="relative flex h-44 items-end gap-3 rounded-xl bg-slate-50 px-3 pb-3 pt-6">
                      {/* Dashed Goal Target Lines */}
                      {state.goals.slice(0, 3).map((g, idx) => {
                        const bottomPct = Math.min(
                          95,
                          Math.round((g.targetAmount / maxTarget) * 100),
                        );
                        const colors = ['border-amber-500 text-amber-700', 'border-emerald-500 text-emerald-700', 'border-rose-400 text-rose-700'];
                        return (
                          <div
                            key={g.id}
                            className={`pointer-events-none absolute right-2 left-2 border-t-2 border-dashed ${colors[idx % colors.length]}`}
                            style={{ bottom: `calc(${bottomPct}% * 0.72 + 24px)` }}
                          >
                            <span className="inline-block -translate-y-4 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold shadow-2xs tabular-nums">
                              {g.title}: {formatILS(g.targetAmount)}
                            </span>
                          </div>
                        );
                      })}

                      {chartSnapshots.map((snap) => {
                        const total = state.assetBuckets.reduce(
                          (sum, b) => sum + ((snap.balances as Record<string, number>)[b.id] ?? 0),
                          0,
                        );
                        const heightPct = Math.max(6, Math.round((total / maxTarget) * 100));
                        const isSelected = snap.month === selectedMonth;
                        return (
                          <div
                            key={snap.month}
                            className="relative z-10 flex flex-1 flex-col items-center justify-end gap-1"
                          >
                            <span className="text-[10px] font-bold text-slate-700 tabular-nums">
                              {total >= 1000 ? `${Math.round(total / 1000)}k` : formatILS(total)}
                            </span>
                            <div
                              className={`w-full max-w-10 rounded-t-lg transition-all ${
                                isSelected ? 'bg-indigo-600' : 'bg-indigo-400'
                              }`}
                              style={{ height: `${Math.round(heightPct * 0.72)}%` }}
                            />
                            <span className="text-[10px] text-slate-500">
                              {formatMonthHebrew(snap.month).split(' ')[0]}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      הגרף מציג את צמיחת ההון העצמי שלך מחודש לחודש אל מול קווי היעד של המטרות.
                    </p>
                  </div>
                );
              })()
            ) : (
              <div className="space-y-3">
                {state.goals.map((goal) => {
                  const current = goal.linkedToTotalNetWorth
                    ? currentNetWorth
                    : goal.currentAmount;
                  const pct = Math.min(
                    100,
                    Math.round((current / Math.max(1, goal.targetAmount)) * 100),
                  );
                  let dateInfo: { label: string; monthlyNeeded?: number } | null = null;
                  if (goal.targetDate) {
                    const targetDt = new Date(`${goal.targetDate}T00:00:00`);
                    const now = new Date();
                    const monthsLeft =
                      (targetDt.getFullYear() - now.getFullYear()) * 12 +
                      (targetDt.getMonth() - now.getMonth());
                    const formatted = targetDt.toLocaleDateString('he-IL', {
                      month: 'short',
                      year: 'numeric',
                    });
                    const remaining = Math.max(0, goal.targetAmount - current);
                    dateInfo = {
                      label:
                        monthsLeft > 0
                          ? `יעד: ${formatted} (עוד ${monthsLeft} חודשים)`
                          : monthsLeft === 0
                            ? `יעד: ${formatted} (החודש)`
                            : `יעד: ${formatted}`,
                      monthlyNeeded:
                        monthsLeft > 0 && remaining > 0
                          ? Math.ceil(remaining / monthsLeft)
                          : undefined,
                    };
                  }
                  return (
                    <div
                      key={goal.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-800">{goal.title}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingGoal(goal)}
                            className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                            title="ערוך"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGoal(goal.id)}
                            className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600"
                            title="מחק"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {dateInfo && (
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                          <span>{dateInfo.label}</span>
                          {dateInfo.monthlyNeeded !== undefined && (
                            <span className="font-semibold text-indigo-600 tabular-nums">
                              קצב נדרש: {formatILS(dateInfo.monthlyNeeded)}/חודש
                            </span>
                          )}
                        </div>
                      )}
                      <div className="mb-2 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                        <span>
                          {formatILS(current)} מתוך {formatILS(goal.targetAmount)}
                        </span>
                        <span className="font-bold text-indigo-600">{pct}%</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
          </>
        )}

        {activeTab === 'transactions' && (
          <TransactionsView
            month={selectedMonth}
            transactions={monthTransactions}
            filterType={filterType}
            onFilterChange={setFilterType}
            onQuickAdd={(t) => setQuickAddType(t)}
            onToggleStatus={handleToggleTransactionStatus}
            onDelete={handleDeleteTransaction}
            getCategoryMeta={getCategoryMeta}
          />
        )}

        {activeTab === 'cashflow' && (
          <CashFlowView
            state={state}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            onEditForecast={() => setShowForecastModal(true)}
          />
        )}

        {/* Footer Controls */}
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-400">
          <span>כל הנתונים נשמרים מקומית בקובץ הפרויקט שלך.</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex items-center gap-1 hover:text-slate-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              טען נתוני דוגמה
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="hover:text-rose-600"
            >
              נקה הכל והתחל מאפס
            </button>
          </div>
        </footer>
      </main>

      {/* Modals */}
      {quickAddType && (
        <QuickAddModal
          month={selectedMonth}
          initialType={quickAddType}
          onClose={() => setQuickAddType(null)}
          onAdd={handleAddTransaction}
        />
      )}

      {showForecastModal && (
        <ForecastModal
          month={selectedMonth}
          initial={forecast}
          onClose={() => setShowForecastModal(false)}
          onSave={handleSaveForecast}
        />
      )}

      {showNetWorthModal && (
        <NetWorthModal
          month={selectedMonth}
          buckets={state.assetBuckets}
          initialBalances={currentSnapshot?.balances ?? {}}
          onClose={() => setShowNetWorthModal(false)}
          onSave={handleSaveNetWorth}
        />
      )}

      {editingGoal && (
        <GoalModal
          initial={editingGoal === 'new' ? undefined : editingGoal}
          onClose={() => setEditingGoal(null)}
          onSave={handleSaveGoal}
        />
      )}

      {showChecklistModal && (
        <ChecklistModal
          month={selectedMonth}
          completedIds={state.checklist?.[selectedMonth] ?? []}
          onClose={() => setShowChecklistModal(false)}
          onToggle={handleToggleChecklist}
          onShortcut={(taskId) => {
            if (taskId === 'invest_12') setQuickAddType('investment');
            else if (taskId === 'networth_12') setShowNetWorthModal(true);
            else if (taskId === 'review_15') setActiveTab('transactions');
          }}
        />
      )}
    </div>
  );
}
