import { useState } from 'react';
import { X } from 'lucide-react';
import type { MonthlyForecast } from '../types';
import { formatMonthHebrew } from '../utils/format';

interface ForecastModalProps {
  month: string;
  initial: MonthlyForecast;
  onClose: () => void;
  onSave: (forecast: MonthlyForecast) => void;
}

export function ForecastModal({ month, initial, onClose, onSave }: ForecastModalProps) {
  const [expectedIncome, setExpectedIncome] = useState(String(initial.expectedIncome));
  const [expectedExpense, setExpectedExpense] = useState(String(initial.expectedExpense));
  const [expectedInvestment, setExpectedInvestment] = useState(String(initial.expectedInvestment));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      expectedIncome: Math.max(0, Number(expectedIncome) || 0),
      expectedExpense: Math.max(0, Number(expectedExpense) || 0),
      expectedInvestment: Math.max(0, Number(expectedInvestment) || 0),
    });
    onClose();
  };

  const projectedLeft =
    (Number(expectedIncome) || 0) -
    (Number(expectedExpense) || 0) -
    (Number(expectedInvestment) || 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              תחזית לחודש {formatMonthHebrew(month)}
            </h2>
            <p className="text-xs text-slate-500">
              כמה אתה צפוי להכניס, להוציא ולהעביר להשקעות החודש
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              הכנסה צפויה החודש (₪)
            </label>
            <input
              type="number"
              min="0"
              value={expectedIncome}
              onChange={(e) => setExpectedIncome(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-semibold tabular-nums outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              תקציב / צפי הוצאות החודש (₪)
            </label>
            <input
              type="number"
              min="0"
              value={expectedExpense}
              onChange={(e) => setExpectedExpense(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-semibold tabular-nums outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              יעד העברה להשקעות החודש (₪)
            </label>
            <input
              type="number"
              min="0"
              value={expectedInvestment}
              onChange={(e) => setExpectedInvestment(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-semibold tabular-nums outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="rounded-xl bg-slate-50 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">צפי יתרה חופשית (אחרי הוצאות והשקעות):</span>
              <span
                className={`font-bold tabular-nums ${
                  projectedLeft >= 0 ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {projectedLeft.toLocaleString('he-IL')} ₪
              </span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
          >
            שמור תחזית
          </button>
        </form>
      </div>
    </div>
  );
}
