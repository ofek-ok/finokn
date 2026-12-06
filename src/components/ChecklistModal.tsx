import { CheckCircle2, Circle, X } from 'lucide-react';
import { MONTHLY_CHECKLIST_TASKS } from '../types';
import { formatMonthHebrew } from '../utils/format';

interface ChecklistModalProps {
  month: string;
  completedIds: string[];
  onClose: () => void;
  onToggle: (taskId: string) => void;
  onShortcut: (taskId: string) => void;
}

export function ChecklistModal({
  month,
  completedIds,
  onClose,
  onToggle,
  onShortcut,
}: ChecklistModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-8 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              צ׳ק-ליסט חודשי — {formatMonthHebrew(month)}
            </h2>
            <p className="text-xs text-slate-500">
              הושלמו {completedIds.length} מתוך {MONTHLY_CHECKLIST_TASKS.length} משימות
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

        <div className="divide-y divide-slate-100">
          {MONTHLY_CHECKLIST_TASKS.map((task) => {
            const done = completedIds.includes(task.id);
            return (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
              >
                <button
                  type="button"
                  onClick={() => onToggle(task.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-right"
                >
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-slate-300 hover:text-indigo-500" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        done ? 'text-slate-400 line-through' : 'text-slate-800'
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-400">
                      יעד: {task.day} לחודש
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onShortcut(task.id);
                  }}
                  className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {task.actionLabel}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
