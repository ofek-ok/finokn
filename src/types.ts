export type TransactionType = 'expense' | 'income' | 'investment';
export type TransactionStatus = 'actual' | 'planned';

export interface Transaction {
  id: string;
  month: string; // YYYY-MM (the "activity month", e.g., 2026-12)
  type: TransactionType;
  status: TransactionStatus;
  amount: number;
  category: string;
  note?: string;
  createdAt: string; // ISO date string
}

export interface MonthlyForecast {
  expectedIncome: number;
  expectedExpense: number;
  expectedInvestment: number;
}

export interface AssetBucket {
  id: string;
  name: string;
  color: string;
}

export interface NetWorthSnapshot {
  month: string; // YYYY-MM
  balances: Record<string, number>; // bucketId -> amount
}

export interface Goal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  linkedToTotalNetWorth?: boolean;
  targetDate?: string; // YYYY-MM-DD
}

export interface FinanceState {
  transactions: Transaction[];
  forecasts: Record<string, MonthlyForecast>;
  assetBuckets: AssetBucket[];
  netWorthSnapshots: NetWorthSnapshot[];
  goals: Goal[];
  checklist?: Record<string, string[]>;
}

export interface ChecklistTaskDef {
  id: string;
  day: number;
  title: string;
  actionLabel: string;
}

export const MONTHLY_CHECKLIST_TASKS: ChecklistTaskDef[] = [
  {
    id: 'invest_12',
    day: 12,
    title: 'להעביר כסף להשקעות',
    actionLabel: 'העבר להשקעה',
  },
  {
    id: 'networth_12',
    day: 12,
    title: 'הזנת הון עצמי כולל',
    actionLabel: 'עדכן הון',
  },
  {
    id: 'review_15',
    day: 15,
    title: 'לוודא שהכנסתי את כל ההכנסות וההוצאות',
    actionLabel: 'בדוק תנועות',
  },
];

export interface CategoryMeta {
  id: string;
  label: string;
  emoji: string;
  color: string;
}

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { id: 'אוכל וסופר', label: 'אוכל וסופר', emoji: '🛒', color: '#f97316' },
  { id: 'דיור וחשבונות', label: 'דיור וחשבונות', emoji: '🏠', color: '#3b82f6' },
  { id: 'בילויים ומסעדות', label: 'בילויים ומסעדות', emoji: '🍽️', color: '#ec4899' },
  { id: 'רכב ותחבורה', label: 'רכב ותחבורה', emoji: '🚗', color: '#8b5cf6' },
  { id: 'עסק ועצמאי', label: 'עסק ועצמאי', emoji: '💼', color: '#06b6d4' },
  { id: 'קניות וביגוד', label: 'קניות וביגוד', emoji: '🛍️', color: '#eab308' },
  { id: 'בריאות וכושר', label: 'בריאות וכושר', emoji: '💪', color: '#10b981' },
  { id: 'שונות', label: 'שונות', emoji: '✨', color: '#64748b' },
];

export const INCOME_CATEGORIES: CategoryMeta[] = [
  { id: 'משכורת', label: 'משכורת', emoji: '💳', color: '#10b981' },
  { id: 'עצמאי', label: 'עצמאי', emoji: '🚀', color: '#0ea5e9' },
  { id: 'אחר', label: 'הכנסה אחרת', emoji: '🎁', color: '#8b5cf6' },
];

export const INVESTMENT_CATEGORIES: CategoryMeta[] = [
  { id: 'תיק השקעות', label: 'תיק השקעות', emoji: '📈', color: '#6366f1' },
  { id: 'קרן השתלמות', label: 'קרן השתלמות', emoji: '🏦', color: '#14b8a6' },
  { id: 'חיסכון', label: 'חיסכון נזיל', emoji: '💰', color: '#f59e0b' },
];
