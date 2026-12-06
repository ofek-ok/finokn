import { useMemo, useState } from 'react';
import type { FinanceState } from '../types';
import { formatILS, formatMonthHebrew, shiftMonth } from '../utils/format';

interface CashFlowViewProps {
  state: FinanceState;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  onEditForecast: () => void;
}

export function CashFlowView({
  state,
  selectedMonth,
  onSelectMonth,
  onEditForecast,
}: CashFlowViewProps) {
  const [viewMode, setViewMode] = useState<'actual' | 'projected'>('actual');

  // Show 6-month window ending 1 month after selectedMonth
  const months = useMemo(() => {
    const set = new Set<string>();
    for (let i = -4; i <= 1; i++) {
      set.add(shiftMonth(selectedMonth, i));
    }
    return Array.from(set).sort();
  }, [selectedMonth]);

  const rows = useMemo(() => {
    return months.map((m) => {
      const txs = state.transactions.filter((t) => t.month === m);
      let actualIncome = 0;
      let actualExpense = 0;
      let actualInvestment = 0;
      let plannedIncome = 0;
      let plannedExpense = 0;
      let plannedInvestment = 0;

      for (const t of txs) {
        const isPlanned = t.status === 'planned';
        if (t.type === 'income') {
          if (isPlanned) plannedIncome += t.amount;
          else actualIncome += t.amount;
        } else if (t.type === 'expense') {
          if (isPlanned) plannedExpense += t.amount;
          else actualExpense += t.amount;
        } else if (t.type === 'investment') {
          if (isPlanned) plannedInvestment += t.amount;
          else actualInvestment += t.amount;
        }
      }

      const manual = state.forecasts[m];
      const projectedIncome =
        plannedIncome > 0
          ? actualIncome + plannedIncome
          : manual?.expectedIncome && manual.expectedIncome > 0
            ? manual.expectedIncome
            : actualIncome;
      const projectedExpense =
        plannedExpense > 0
          ? actualExpense + plannedExpense
          : manual?.expectedExpense && manual.expectedExpense > 0
            ? manual.expectedExpense
            : actualExpense;
      const projectedInvestment =
        plannedInvestment > 0
          ? actualInvestment + plannedInvestment
          : manual?.expectedInvestment && manual.expectedInvestment > 0
            ? manual.expectedInvestment
            : actualInvestment;

      return {
        month: m,
        actual: {
          income: actualIncome,
          expense: actualExpense,
          investment: actualInvestment,
          freeCash: actualIncome - actualExpense - actualInvestment,
        },
        projected: {
          income: projectedIncome,
          expense: projectedExpense,
          investment: projectedInvestment,
          freeCash: projectedIncome - projectedExpense - projectedInvestment,
        },
        hasPlanned:
          plannedIncome > 0 ||
          plannedExpense > 0 ||
          plannedInvestment > 0 ||
          Boolean(manual),
      };
    });
  }, [months, state.transactions, state.forecasts]);

  const maxBar = useMemo(() => {
    let max = 1;
    for (const r of rows) {
      const d = viewMode === 'actual' ? r.actual : r.projected;
      max = Math.max(max, d.income, d.expense + d.investment);
    }
    return max;
  }, [rows, viewMode]);

  const selectedRow = rows.find((r) => r.month === selectedMonth);

  return (
    <section className="space-y-6">
      {/* Top Summary for Selected Month */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              תזרים חודש {formatMonthHebrew(selectedMonth)}
            </h2>
            <p className="text-xs text-slate-500">
              הפרדה ברורה בין תזרים בפועל לבין צפי החודש (בפועל + תחזית)
            </p>
          </div>
          <button
            type="button"
            onClick={onEditForecast}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            ערוך תחזית לחודש זה
          </button>
        </div>

        {selectedRow && (
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-emerald-50/70 p-4">
              <div className="text-xs font-medium text-emerald-700">הכנסות בפועל</div>
              <div className="mt-1 text-xl font-extrabold text-emerald-900 tabular-nums">
                {formatILS(selectedRow.actual.income)}
              </div>
              <div className="mt-1 text-[11px] font-medium text-emerald-700/80 tabular-nums">
                צפי כולל: {formatILS(selectedRow.projected.income)}
              </div>
            </div>

            <div className="rounded-xl bg-rose-50/70 p-4">
              <div className="text-xs font-medium text-rose-700">הוצאות בפועל</div>
              <div className="mt-1 text-xl font-extrabold text-rose-900 tabular-nums">
                {formatILS(selectedRow.actual.expense)}
              </div>
              <div className="mt-1 text-[11px] font-medium text-rose-700/80 tabular-nums">
                צפי כולל: {formatILS(selectedRow.projected.expense)}
              </div>
            </div>

            <div className="rounded-xl bg-indigo-50/70 p-4">
              <div className="text-xs font-medium text-indigo-700">הושקע בפועל</div>
              <div className="mt-1 text-xl font-extrabold text-indigo-900 tabular-nums">
                {formatILS(selectedRow.actual.investment)}
              </div>
              <div className="mt-1 text-[11px] font-medium text-indigo-700/80 tabular-nums">
                צפי כולל: {formatILS(selectedRow.projected.investment)}
              </div>
            </div>

            <div className="rounded-xl bg-slate-100 p-4">
              <div className="text-xs font-medium text-slate-600">יתרה חופשית בפועל</div>
              <div
                className={`mt-1 text-xl font-extrabold tabular-nums ${
                  selectedRow.actual.freeCash >= 0 ? 'text-slate-900' : 'text-rose-600'
                }`}
              >
                {selectedRow.actual.freeCash >= 0 ? '+' : ''}
                {formatILS(selectedRow.actual.freeCash)}
              </div>
              <div className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums">
                צפי כולל: {selectedRow.projected.freeCash >= 0 ? '+' : ''}
                {formatILS(selectedRow.projected.freeCash)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Multi-month Visual Comparison */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-bold text-slate-800">
              השוואת תזרים לאורך חודשים
            </h3>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('actual')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === 'actual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                תזרים בפועל
              </button>
              <button
                type="button"
                onClick={() => setViewMode('projected')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === 'projected'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                צפי כולל (בפועל + תחזית)
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              הכנסות
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              הוצאות
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
              השקעות
            </span>
          </div>
        </div>

        <div className="mb-6 flex h-44 items-end gap-2 rounded-xl bg-slate-50 p-3 sm:gap-4 sm:p-4">
          {rows.map((r) => {
            const d = viewMode === 'actual' ? r.actual : r.projected;
            const incH = Math.max(4, Math.round((d.income / maxBar) * 100));
            const expH = Math.max(4, Math.round((d.expense / maxBar) * 100));
            const invH = Math.max(4, Math.round((d.investment / maxBar) * 100));
            const isSelected = r.month === selectedMonth;
            return (
              <button
                key={r.month}
                type="button"
                onClick={() => onSelectMonth(r.month)}
                className={`flex flex-1 flex-col items-center justify-end gap-2 rounded-xl p-1.5 transition sm:p-2 ${
                  isSelected ? 'bg-white shadow-xs ring-1 ring-indigo-200' : 'hover:bg-white/60'
                }`}
              >
                <div className="flex h-28 w-full items-end justify-center gap-1">
                  <div
                    className="w-2.5 rounded-t bg-emerald-500 sm:w-3"
                    style={{ height: `${d.income > 0 ? incH : 0}%` }}
                    title={`הכנסות: ${formatILS(d.income)}`}
                  />
                  <div
                    className="w-2.5 rounded-t bg-rose-400 sm:w-3"
                    style={{ height: `${d.expense > 0 ? expH : 0}%` }}
                    title={`הוצאות: ${formatILS(d.expense)}`}
                  />
                  <div
                    className="w-2.5 rounded-t bg-indigo-500 sm:w-3"
                    style={{ height: `${d.investment > 0 ? invH : 0}%` }}
                    title={`השקעות: ${formatILS(d.investment)}`}
                  />
                </div>
                <span
                  className={`text-[11px] sm:text-xs ${
                    isSelected ? 'font-bold text-indigo-700' : 'text-slate-600'
                  }`}
                >
                  {formatMonthHebrew(r.month).split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Clean Monthly Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="pb-2.5 font-semibold">חודש</th>
                <th className="pb-2.5 font-semibold">הכנסות</th>
                <th className="pb-2.5 font-semibold">הוצאות</th>
                <th className="pb-2.5 font-semibold">השקעות</th>
                <th className="pb-2.5 font-semibold">נשאר נטו</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const d = viewMode === 'actual' ? r.actual : r.projected;
                const isSelected = r.month === selectedMonth;
                return (
                  <tr
                    key={r.month}
                    onClick={() => onSelectMonth(r.month)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-indigo-50/50 font-semibold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 text-slate-800">
                      {formatMonthHebrew(r.month)}
                      {viewMode === 'projected' && r.hasPlanned && (
                        <span className="mr-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                          צפי
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-emerald-600 tabular-nums">
                      {formatILS(d.income)}
                    </td>
                    <td className="py-3 text-rose-600 tabular-nums">
                      {formatILS(d.expense)}
                    </td>
                    <td className="py-3 text-indigo-600 tabular-nums">
                      {formatILS(d.investment)}
                    </td>
                    <td
                      className={`py-3 font-bold tabular-nums ${
                        d.freeCash >= 0 ? 'text-slate-900' : 'text-rose-600'
                      }`}
                    >
                      {d.freeCash >= 0 ? '+' : ''}
                      {formatILS(d.freeCash)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
