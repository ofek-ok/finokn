import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { AssetBucket } from '../types';
import { formatILS, formatMonthHebrew } from '../utils/format';

interface NetWorthModalProps {
  month: string;
  buckets: AssetBucket[];
  initialBalances: Record<string, number>;
  onClose: () => void;
  onSave: (buckets: AssetBucket[], balances: Record<string, number>) => void;
}

const PALETTE = ['#3b82f6', '#6366f1', '#14b8a6', '#f59e0b', '#ec4899', '#8b5cf6'];

export function NetWorthModal({
  month,
  buckets: initialBuckets,
  initialBalances,
  onClose,
  onSave,
}: NetWorthModalProps) {
  const [buckets, setBuckets] = useState<AssetBucket[]>(initialBuckets);
  const [balances, setBalances] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const b of initialBuckets) {
      map[b.id] = String(initialBalances[b.id] ?? 0);
    }
    return map;
  });
  const [newBucketName, setNewBucketName] = useState('');

  const handleAddBucket = () => {
    const trimmed = newBucketName.trim();
    if (!trimmed) return;
    const id = `b_${Date.now()}`;
    const color = PALETTE[buckets.length % PALETTE.length];
    setBuckets([...buckets, { id, name: trimmed, color }]);
    setBalances({ ...balances, [id]: '0' });
    setNewBucketName('');
  };

  const handleRemoveBucket = (id: string) => {
    setBuckets(buckets.filter((b) => b.id !== id));
    const copy = { ...balances };
    delete copy[id];
    setBalances(copy);
  };

  const total = buckets.reduce((acc, b) => acc + (Number(balances[b.id]) || 0), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericBalances: Record<string, number> = {};
    for (const b of buckets) {
      numericBalances[b.id] = Math.max(0, Number(balances[b.id]) || 0);
    }
    onSave(buckets, numericBalances);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              עדכון הון עצמי — {formatMonthHebrew(month)}
            </h2>
            <p className="text-xs text-slate-500">עדכן פעם בחודש כמה יש בכל מקום</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="max-h-72 space-y-2.5 overflow-y-auto pl-1">
            {buckets.map((bucket) => (
              <div
                key={bucket.id}
                className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5"
              >
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: bucket.color }}
                />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">
                  {bucket.name}
                </span>
                <input
                  type="number"
                  min="0"
                  value={balances[bucket.id] ?? '0'}
                  onChange={(e) => setBalances({ ...balances, [bucket.id]: e.target.value })}
                  className="w-32 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-sm font-semibold tabular-nums outline-none focus:border-indigo-500 focus:bg-white"
                />
                {buckets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveBucket(bucket.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="הסר קופה"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <input
              type="text"
              placeholder="הוסף קופה חדשה (למשל: פנסיה, קריפטו)..."
              value={newBucketName}
              onChange={(e) => setNewBucketName(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={handleAddBucket}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              הוסף
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
            <span className="text-sm font-medium text-indigo-900">סך הון עצמי מעודכן:</span>
            <span className="text-lg font-extrabold text-indigo-700 tabular-nums">
              {formatILS(total)}
            </span>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
          >
            שמור יתרות
          </button>
        </form>
      </div>
    </div>
  );
}
