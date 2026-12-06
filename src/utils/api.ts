import type {
  AssetBucket,
  FinanceState,
  Goal,
  MonthlyForecast,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../types';

export async function fetchFinanceState(): Promise<FinanceState> {
  const res = await fetch('/api/state');
  if (!res.ok) throw new Error('Failed to load state');
  return (await res.json()) as FinanceState;
}

export async function apiCreateTransaction(payload: {
  month: string;
  type: TransactionType;
  status: TransactionStatus;
  amount: number;
  category: string;
  note?: string;
}): Promise<Transaction> {
  const res = await fetch('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to create transaction');
  return (await res.json()) as Transaction;
}

export async function apiUpdateTransactionStatus(
  id: string,
  status: TransactionStatus,
): Promise<void> {
  const res = await fetch(`/api/transactions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error('Failed to update transaction status');
}

export async function apiDeleteTransaction(id: string): Promise<void> {
  const res = await fetch(`/api/transactions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete transaction');
}

export async function apiSaveForecast(
  month: string,
  forecast: MonthlyForecast,
): Promise<void> {
  const res = await fetch(`/api/forecasts/${encodeURIComponent(month)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(forecast),
  });
  if (!res.ok) throw new Error('Failed to save forecast');
}

export async function apiSaveNetWorth(
  month: string,
  buckets: AssetBucket[],
  balances: Record<string, number>,
): Promise<void> {
  const res = await fetch(`/api/net-worth/${encodeURIComponent(month)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ buckets, balances }),
  });
  if (!res.ok) throw new Error('Failed to save net worth');
}

export async function apiCreateGoal(goal: Omit<Goal, 'id'>): Promise<Goal> {
  const res = await fetch('/api/goals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(goal),
  });
  if (!res.ok) throw new Error('Failed to create goal');
  return (await res.json()) as Goal;
}

export async function apiUpdateGoal(goal: Goal): Promise<void> {
  const res = await fetch(`/api/goals/${encodeURIComponent(goal.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(goal),
  });
  if (!res.ok) throw new Error('Failed to update goal');
}

export async function apiDeleteGoal(id: string): Promise<void> {
  const res = await fetch(`/api/goals/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete goal');
}

export async function apiToggleChecklistTask(
  month: string,
  taskId: string,
  completed: boolean,
): Promise<void> {
  const res = await fetch(
    `/api/checklist/${encodeURIComponent(month)}/${encodeURIComponent(taskId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed }),
    },
  );
  if (!res.ok) throw new Error('Failed to update checklist');
}

export async function apiResetDemo(): Promise<FinanceState> {
  const res = await fetch('/api/reset-demo', { method: 'POST' });
  if (!res.ok) throw new Error('Failed to reset demo');
  return (await res.json()) as FinanceState;
}

export async function apiClearAll(): Promise<FinanceState> {
  const res = await fetch('/api/clear-all', { method: 'POST' });
  if (!res.ok) throw new Error('Failed to clear data');
  return (await res.json()) as FinanceState;
}
