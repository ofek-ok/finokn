import { useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INVESTMENT_CATEGORIES,
  type TransactionStatus,
  type TransactionType,
} from '../types';
import { formatILS, formatMonthHebrew } from '../utils/format';

interface QuickAddModalProps {
  month: string;
  initialType?: TransactionType;
  initialStatus?: TransactionStatus;
  onClose: () => void;
  onAdd: (entry: {
    type: TransactionType;
    status: TransactionStatus;
    amount: number;
    category: string;
    note?: string;
  }) => Promise<void> | void;
}

export function QuickAddModal({
  month,
  initialType = 'expense',
  initialStatus = 'actual',
  onClose,
  onAdd,
}: QuickAddModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [status, setStatus] = useState<TransactionStatus>(initialStatus);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>(
    initialType === 'expense'
      ? EXPENSE_CATEGORIES[0].id
      : initialType === 'income'
        ? INCOME_CATEGORIES[0].id
        : INVESTMENT_CATEGORIES[0].id,
  );
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<{
    amount: number;
    category: string;
  } | null>(null);

  const amountInputRef = useRef<HTMLInputElement>(null);

  const categories =
    type === 'expense'
      ? EXPENSE_CATEGORIES
      : type === 'income'
        ? INCOME_CATEGORIES
        : INVESTMENT_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType === 'expense') setCategory(EXPENSE_CATEGORIES[0].id);
    if (nextType === 'income') setCategory(INCOME_CATEGORIES[0].id);
    if (nextType === 'investment') setCategory(INVESTMENT_CATEGORIES[0].id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!numeric || numeric <= 0 || saving) return;
    setSaving(true);
    try {
      await onAdd({
        type,
        status,
        amount: numeric,
        category,
        note: note.trim() || undefined,
      });
      setLastSaved({ amount: numeric, category });
    } finally {
      setSaving(false);
    }
  };

  const handleAddAnother = () => {
    setLastSaved(null);
    setAmount('');
    setNote('');
    setTimeout(() => {
      amountInputRef.current?.focus();
    }, 30);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">הזנה מהירה</h2>
            <p className="text-xs text-slate-500">משויך לחודש {formatMonthHebrew(month)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {lastSaved ? (
          <div className="space-y-5 py-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">נשמר בהצלחה!</h3>
              <p className="mt-1 text-sm text-slate-500">
                {formatILS(lastSaved.amount)} · {lastSaved.category}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-sm font-medium text-slate-700">
              האם קיימת הזנה נוספת?
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleAddAnother}
                className="rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
              >
                כן, הזנה נוספת
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                לא, סגור מסך
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Actual vs Planned Toggle */}
            <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setStatus('actual')}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  status === 'actual'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                בפועל (כבר קרה)
              </button>
              <button
                type="button"
                onClick={() => setStatus('planned')}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  status === 'planned'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                תחזית (צפוי החודש)
              </button>
            </div>

            {/* Type Toggle */}
            <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  type === 'expense'
                    ? 'bg-white text-rose-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                הוצאה
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  type === 'income'
                    ? 'bg-white text-emerald-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                הכנסה
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('investment')}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  type === 'investment'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                העברה להשקעה
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">סכום (₪)</label>
                <input
                  ref={amountInputRef}
                  type="number"
                  inputMode="decimal"
                  autoFocus
                  required
                  min="1"
                  step="any"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-3xl font-bold text-slate-900 tabular-nums outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">קטגוריה</label>
                <div className="grid grid-cols-2 gap-2">
                  {categories.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-right text-sm font-medium transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-500'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-base">{cat.emoji}</span>
                        <span className="truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  הערה קצרה (לא חובה)
                </label>
                <input
                  type="text"
                  placeholder="למשל: סופר, שכירות, לקוח חדש..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className={`w-full rounded-xl py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-60 ${
                  type === 'expense'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : type === 'income'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {saving ? 'שומר...' : status === 'planned' ? 'שמור כתחזית' : 'שמור עכשיו'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
