import type { FinanceState } from '../types';
import { INITIAL_STATE } from '../defaultData';

const HEBREW_MONTHS = [
  'ינואר',
  'פברואר',
  'מרץ',
  'אפריל',
  'מאי',
  'יוני',
  'יולי',
  'אוגוסט',
  'ספטמבר',
  'אוקטובר',
  'נובמבר',
  'דצמבר',
];

export function formatMonthHebrew(ym: string): string {
  const [year, monthStr] = ym.split('-');
  const idx = Number(monthStr) - 1;
  return `${HEBREW_MONTHS[idx] ?? monthStr} ${year}`;
}

export function getNextMonthName(ym: string): string {
  const [, monthStr] = ym.split('-');
  const idx = Number(monthStr) % 12;
  return HEBREW_MONTHS[idx];
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatILS(amount: number): string {
  return `${Math.round(amount).toLocaleString('he-IL')} ₪`;
}

const STORAGE_KEY = 'personal_finance_v1';

export async function loadFinanceData(): Promise<FinanceState> {
  try {
    const res = await fetch('/api/data');
    if (res.ok) {
      return (await res.json()) as FinanceState;
    }
  } catch {
    // Fallback to localStorage
  }
  const local = localStorage.getItem(STORAGE_KEY);
  if (local) {
    try {
      return JSON.parse(local) as FinanceState;
    } catch {
      // ignore
    }
  }
  return INITIAL_STATE;
}

export async function saveFinanceData(state: FinanceState): Promise<void> {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  try {
    await fetch('/api/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
  } catch {
    // localStorage already saved
  }
}
