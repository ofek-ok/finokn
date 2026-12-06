import express from 'express';
import { fileURLToPath } from 'node:url';
import { db, getFullState, seedDemoData, clearAllData } from './db.mjs';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: 'sqlite' });
  });

  app.get('/api/state', (_req, res) => {
    res.json(getFullState());
  });

  app.post('/api/transactions', (req, res) => {
    const { id, month, type, status = 'actual', amount, category, note, createdAt } = req.body ?? {};
    if (
      !month ||
      !['expense', 'income', 'investment'].includes(type) ||
      !['actual', 'planned'].includes(status) ||
      typeof amount !== 'number' ||
      amount <= 0 ||
      !category
    ) {
      res.status(400).json({ error: 'Invalid transaction payload' });
      return;
    }
    const txId = id || `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const ts = createdAt || new Date().toISOString();
    db.prepare(
      'INSERT INTO transactions (id, month, type, status, amount, category, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(txId, month, type, status, amount, category, note ?? null, ts);

    res.status(201).json({
      id: txId,
      month,
      type,
      status,
      amount,
      category,
      note: note ?? undefined,
      createdAt: ts,
    });
  });

  app.patch('/api/transactions/:id', (req, res) => {
    const { status } = req.body ?? {};
    if (!['actual', 'planned'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    db.prepare('UPDATE transactions SET status = ? WHERE id = ?').run(status, req.params.id);
    res.json({ ok: true, status });
  });

  app.delete('/api/transactions/:id', (req, res) => {
    db.prepare('DELETE FROM transactions WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  app.put('/api/forecasts/:month', (req, res) => {
    const { month } = req.params;
    const { expectedIncome = 0, expectedExpense = 0, expectedInvestment = 0 } = req.body ?? {};
    db.prepare(
      `INSERT INTO monthly_forecasts (month, expected_income, expected_expense, expected_investment)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(month) DO UPDATE SET
         expected_income = excluded.expected_income,
         expected_expense = excluded.expected_expense,
         expected_investment = excluded.expected_investment`,
    ).run(month, Number(expectedIncome) || 0, Number(expectedExpense) || 0, Number(expectedInvestment) || 0);

    res.json({ ok: true });
  });

  app.put('/api/net-worth/:month', (req, res) => {
    const { month } = req.params;
    const { buckets, balances } = req.body ?? {};
    if (!Array.isArray(buckets) || typeof balances !== 'object' || balances === null) {
      res.status(400).json({ error: 'Invalid net worth payload' });
      return;
    }

    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM asset_buckets').run();
      const insertBucket = db.prepare(
        'INSERT INTO asset_buckets (id, name, color, sort_order) VALUES (?, ?, ?, ?)',
      );
      buckets.forEach((b, idx) => {
        insertBucket.run(b.id, b.name, b.color, idx);
      });

      db.prepare('DELETE FROM net_worth_balances WHERE month = ?').run(month);
      const insertBalance = db.prepare(
        'INSERT INTO net_worth_balances (month, bucket_id, amount) VALUES (?, ?, ?)',
      );
      for (const b of buckets) {
        insertBalance.run(month, b.id, Number(balances[b.id]) || 0);
      }
      db.exec('COMMIT');
      res.json({ ok: true });
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update net worth' });
    }
  });

  app.post('/api/goals', (req, res) => {
    const {
      id,
      title,
      targetAmount,
      currentAmount = 0,
      linkedToTotalNetWorth = true,
      targetDate,
    } = req.body ?? {};
    if (!title || typeof targetAmount !== 'number' || targetAmount <= 0) {
      res.status(400).json({ error: 'Invalid goal payload' });
      return;
    }
    const goalId = id || `g_${Date.now()}`;
    db.prepare(
      'INSERT INTO goals (id, title, target_amount, current_amount, linked_to_total_net_worth, target_date) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(
      goalId,
      title,
      targetAmount,
      Number(currentAmount) || 0,
      linkedToTotalNetWorth ? 1 : 0,
      targetDate ?? null,
    );

    res.status(201).json({
      id: goalId,
      title,
      targetAmount,
      currentAmount: Number(currentAmount) || 0,
      linkedToTotalNetWorth: Boolean(linkedToTotalNetWorth),
      targetDate: targetDate ?? undefined,
    });
  });

  app.put('/api/goals/:id', (req, res) => {
    const { id } = req.params;
    const {
      title,
      targetAmount,
      currentAmount = 0,
      linkedToTotalNetWorth = true,
      targetDate,
    } = req.body ?? {};
    if (!title || typeof targetAmount !== 'number' || targetAmount <= 0) {
      res.status(400).json({ error: 'Invalid goal payload' });
      return;
    }
    db.prepare(
      'UPDATE goals SET title = ?, target_amount = ?, current_amount = ?, linked_to_total_net_worth = ?, target_date = ? WHERE id = ?',
    ).run(
      title,
      targetAmount,
      Number(currentAmount) || 0,
      linkedToTotalNetWorth ? 1 : 0,
      targetDate ?? null,
      id,
    );
    res.json({ ok: true });
  });

  app.delete('/api/goals/:id', (req, res) => {
    db.prepare('DELETE FROM goals WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  app.put('/api/checklist/:month/:taskId', (req, res) => {
    const { month, taskId } = req.params;
    const { completed } = req.body ?? {};
    db.prepare(
      `INSERT INTO monthly_checklist (month, task_id, completed)
       VALUES (?, ?, ?)
       ON CONFLICT(month, task_id) DO UPDATE SET completed = excluded.completed`,
    ).run(month, taskId, completed ? 1 : 0);
    res.json({ ok: true, completed: Boolean(completed) });
  });

  app.post('/api/reset-demo', (_req, res) => {
    seedDemoData();
    res.json(getFullState());
  });

  app.post('/api/clear-all', (_req, res) => {
    clearAllData();
    res.json(getFullState());
  });

  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3001;
  const app = createApp();
  app.listen(port, () => {
    console.log(`Finance API listening on http://localhost:${port}`);
  });
}
