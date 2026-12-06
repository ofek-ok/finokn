import { useState } from 'react';
import { X } from 'lucide-react';
import type { Goal } from '../types';

interface GoalModalProps {
  initial?: Goal;
  onClose: () => void;
  onSave: (goal: Omit<Goal, 'id'> & { id?: string }) => void;
}

export function GoalModal({ initial, onClose, onSave }: GoalModalProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [targetAmount, setTargetAmount] = useState(
    initial ? String(initial.targetAmount) : '',
  );
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '');
  const [currentAmount, setCurrentAmount] = useState(
    initial ? String(initial.currentAmount) : '0',
  );
  const [linkedToTotalNetWorth, setLinkedToTotalNetWorth] = useState(
    initial ? Boolean(initial.linkedToTotalNetWorth) : true,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !Number(targetAmount)) return;
    onSave({
      id: initial?.id,
      title: title.trim(),
      targetAmount: Math.max(1, Number(targetAmount)),
      currentAmount: Math.max(0, Number(currentAmount) || 0),
      linkedToTotalNetWorth,
      targetDate: targetDate || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {initial ? 'עריכת מטרה' : 'מטרה כלכלית חדשה'}
          </h2>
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
            <label className="mb-1 block text-xs font-medium text-slate-600">שם המטרה</label>
            <input
              type="text"
              required
              placeholder="למשל: הון עצמי לדירה / חופשה / קרן ביטחון"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">סכום יעד (₪)</label>
              <input
                type="number"
                required
                min="1"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-semibold tabular-nums outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                תאריך יעד (לא חובה)
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={linkedToTotalNetWorth}
              onChange={(e) => setLinkedToTotalNetWorth(e.target.checked)}
              className="h-4 w-4 rounded text-indigo-600"
            />
            <span>מעקב אוטומטי מול ההון העצמי הכולל שלי</span>
          </label>

          {!linkedToTotalNetWorth && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                כמה יש כרגע לטובת המטרה (₪)
              </label>
              <input
                type="number"
                min="0"
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-semibold tabular-nums outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
          >
            שמור מטרה
          </button>
        </form>
      </div>
    </div>
  );
}
