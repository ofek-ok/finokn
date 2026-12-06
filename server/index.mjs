import express from 'express';
import { fileURLToPath } from 'node:url';
import {
  clearAllData,
  deleteGoal,
  deleteTransaction,
  getDbMode,
  getFullState,
  insertGoal,
  insertTransaction,
  seedDemoData,
  setChecklistTask,
  updateGoal,
  updateNetWorth,
  updateTransactionStatus,
  upsertForecast,
} from './db.mjs';

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: getDbMode() });
  });

  app.get('/api/state', async (_req, res, next) => {
    try {
      res.json(await getFullState());
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/transactions', async (req, res, next) => {
    try {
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
      const tx = {
        id: id || `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        month,
        type,
        status,
        amount,
        category,
        note: note ?? undefined,
        createdAt: createdAt || new Date().toISOString(),
      };
      await insertTransaction(tx);
      res.status(201).json(tx);
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/transactions/:id', async (req, res, next) => {
    try {
      const { status } = req.body ?? {};
      if (!['actual', 'planned'].includes(status)) {
        res.status(400).json({ error: 'Invalid status' });
        return;
      }
      await updateTransactionStatus(req.params.id, status);
      res.json({ ok: true, status });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/transactions/:id', async (req, res, next) => {
    try {
      await deleteTransaction(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/forecasts/:month', async (req, res, next) => {
    try {
      const { month } = req.params;
      const { expectedIncome = 0, expectedExpense = 0, expectedInvestment = 0 } = req.body ?? {};
      await upsertForecast(
        month,
        Number(expectedIncome) || 0,
        Number(expectedExpense) || 0,
        Number(expectedInvestment) || 0,
      );
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/net-worth/:month', async (req, res, next) => {
    try {
      const { month } = req.params;
      const { buckets, balances } = req.body ?? {};
      if (!Array.isArray(buckets) || typeof balances !== 'object' || balances === null) {
        res.status(400).json({ error: 'Invalid net worth payload' });
        return;
      }
      await updateNetWorth(month, buckets, balances);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/goals', async (req, res, next) => {
    try {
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
      const goal = {
        id: id || `g_${Date.now()}`,
        title,
        targetAmount,
        currentAmount: Number(currentAmount) || 0,
        linkedToTotalNetWorth: Boolean(linkedToTotalNetWorth),
        targetDate: targetDate ?? undefined,
      };
      await insertGoal(goal);
      res.status(201).json(goal);
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/goals/:id', async (req, res, next) => {
    try {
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
      await updateGoal({
        id,
        title,
        targetAmount,
        currentAmount: Number(currentAmount) || 0,
        linkedToTotalNetWorth: Boolean(linkedToTotalNetWorth),
        targetDate: targetDate ?? undefined,
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/goals/:id', async (req, res, next) => {
    try {
      await deleteGoal(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/checklist/:month/:taskId', async (req, res, next) => {
    try {
      const { month, taskId } = req.params;
      const { completed } = req.body ?? {};
      await setChecklistTask(month, taskId, Boolean(completed));
      res.json({ ok: true, completed: Boolean(completed) });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/reset-demo', async (_req, res, next) => {
    try {
      await seedDemoData();
      res.json(await getFullState());
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/clear-all', async (_req, res, next) => {
    try {
      await clearAllData();
      res.json(await getFullState());
    } catch (err) {
      next(err);
    }
  });

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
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
