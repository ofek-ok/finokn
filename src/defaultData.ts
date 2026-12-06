import type { FinanceState } from './types';

export const INITIAL_STATE: FinanceState = {
  transactions: [
    { id: 't1', month: '2026-12', type: 'income', status: 'actual', amount: 14500, category: 'משכורת', note: 'משכורת חודש דצמבר (נכנסת ב-10.1)', createdAt: '2026-12-01T09:00:00Z' },
    { id: 't2', month: '2026-12', type: 'income', status: 'actual', amount: 3200, category: 'עצמאי', note: 'פרויקט ייעוץ', createdAt: '2026-12-04T14:00:00Z' },
    { id: 't3', month: '2026-12', type: 'expense', status: 'actual', amount: 4800, category: 'דיור וחשבונות', note: 'שכירות וארנונה', createdAt: '2026-12-01T10:00:00Z' },
    { id: 't4', month: '2026-12', type: 'expense', status: 'actual', amount: 1450, category: 'אוכל וסופר', note: 'קניות שבועיות', createdAt: '2026-12-02T17:30:00Z' },
    { id: 't5', month: '2026-12', type: 'expense', status: 'actual', amount: 680, category: 'בילויים ומסעדות', note: 'ארוחת ערב וקפה', createdAt: '2026-12-03T21:00:00Z' },
    { id: 't6', month: '2026-12', type: 'expense', status: 'actual', amount: 420, category: 'רכב ותחבורה', note: 'דלק', createdAt: '2026-12-05T08:15:00Z' },
    { id: 't7', month: '2026-12', type: 'expense', status: 'actual', amount: 350, category: 'בריאות וכושר', note: 'חדר כושר', createdAt: '2026-12-05T11:00:00Z' },
    { id: 't8', month: '2026-12', type: 'investment', status: 'actual', amount: 3500, category: 'תיק השקעות', note: 'העברה חודשית למדד S&P', createdAt: '2026-12-05T12:00:00Z' },
  ],
  forecasts: {
    '2026-12': { expectedIncome: 18000, expectedExpense: 10000, expectedInvestment: 4500 },
  },
  assetBuckets: [
    { id: 'checking', name: 'עובר ושב', color: '#3b82f6' },
    { id: 'investments', name: 'תיק השקעות', color: '#6366f1' },
    { id: 'hishtalmut', name: 'קרן השתלמות', color: '#14b8a6' },
    { id: 'savings', name: 'חיסכון נזיל', color: '#f59e0b' },
  ],
  netWorthSnapshots: [],
  goals: [],
};
