import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { CategoryMeta, Transaction, TransactionStatus, TransactionType } from '../types';
import { formatILS, formatMonthHebrew } from '../utils/format';

interface TransactionsViewProps {
  month: string;
  transactions: Transaction[];
  filterType: 'all' | TransactionType;
  onFilterChange: (type: 'all' | TransactionType) => void;
  onQuickAdd: (type: TransactionType) => void;
  onToggleStatus: (id: string, nextStatus: TransactionStatus) => void;
  onDelete: (id: string) => void;
  getCategoryMeta: (id: string) => CategoryMeta;
}

export function TransactionsView({
  month,
  transactions,
  filterType,
  onFilterChange,
  onQuickAdd,
  onToggleStatus,
  onDelete,
  getCategoryMeta,
}: TransactionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all');

  const filtered = transactions.filter((t) => {
    if (filterType !== 'all' && t.type !== filterType) return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    return true;
  });

  const actualTotal = filtered
    .filter((t) => t.status === 'actual')
    .reduce((sum, t) => sum + t.amount, 0);
  const plannedTotal = filtered
    .filter((t) => t.status === 'planned')
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <section className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              ניהול תנועות — {formatMonthHebrew(month)}
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              בפועל: {formatILS(actualTotal)} · תחזית: {formatILS(plannedTotal)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onQuickAdd(filterType === 'all' ? 'expense' : filterType)}
            className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            הוסף תנועה
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                ['all', 'הכל'],
                ['expense', 'הוצאות'],
                ['income', 'הכנסות'],
                ['investment', 'השקעות'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onFilterChange(key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                  filterType === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                ['all', 'הכל'],
                ['actual', 'בפועל'],
                ['planned', 'תחזית'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                  statusFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            אין תנועות להצגה בחודש זה.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((tx) => {
              const meta = getCategoryMeta(tx.category);
              const isPlanned = tx.status === 'planned';
              const typeBadge =
                tx.type === 'income'
                  ? 'הכנסה'
                  : tx.type === 'investment'
                    ? 'השקעה'
                    : 'הוצאה';
              return (
                <div
                  key={tx.id}
                  className={`flex items-center justify-between gap-2 py-3.5 transition hover:bg-slate-50/70 ${
                    isPlanned ? 'opacity-85' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ${
                        isPlanned
                          ? 'border border-dashed border-amber-300 bg-amber-50'
                          : 'bg-slate-100'
                      }`}
                    >
                      {meta.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-slate-800">
                          {meta.label}
                        </span>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                          {typeBadge}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            isPlanned
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {isPlanned ? 'תחזית' : 'בפועל'}
                        </span>
                      </div>
                      {tx.note && (
                        <div className="truncate text-xs text-slate-500">{tx.note}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        tx.type === 'income'
                          ? 'text-emerald-600'
                          : tx.type === 'investment'
                            ? 'text-indigo-600'
                            : 'text-rose-600'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '↗ '}
                      {formatILS(tx.amount)}
                    </span>

                    {isPlanned && (
                      <button
                        type="button"
                        onClick={() => onToggleStatus(tx.id, 'actual')}
                        className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
                        title="סמן כבוצע בפועל"
                      >
                        <Check className="h-3.5 w-3.5" />
                        בוצע
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDelete(tx.id)}
                      className="rounded-lg p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
                      title="מחק"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
