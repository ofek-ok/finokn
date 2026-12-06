import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const tmpDb = path.join(os.tmpdir(), `finance_test_${Date.now()}.db`);
process.env.FINANCE_DB_PATH = tmpDb;

const { createApp } = await import('./index.mjs');

let server;
let baseUrl;

describe('Finance REST API + SQLite', () => {
  before(async () => {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(tmpDb + suffix)) fs.unlinkSync(tmpDb + suffix);
    }
  });

  it('health endpoint returns ok and sqlite', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { ok: true, db: 'sqlite' });
  });

  it('returns seeded initial state', async () => {
    const res = await fetch(`${baseUrl}/api/state`);
    assert.equal(res.status, 200);
    const state = await res.json();
    assert.ok(state.transactions.length > 0);
    assert.ok(state.assetBuckets.length === 4);
    assert.ok(state.goals.length >= 1);
  });

  it('creates and deletes a transaction with persistence', async () => {
    const createRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        month: '2026-12',
        type: 'expense',
        amount: 120,
        category: 'אוכל וסופר',
        note: 'בדיקה אוטומטית',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.amount, 120);

    const stateRes = await fetch(`${baseUrl}/api/state`);
    const state = await stateRes.json();
    assert.ok(state.transactions.some((t) => t.id === created.id));

    const delRes = await fetch(`${baseUrl}/api/transactions/${created.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);

    const afterRes = await fetch(`${baseUrl}/api/state`);
    const afterState = await afterRes.json();
    assert.ok(!afterState.transactions.some((t) => t.id === created.id));
  });

  it('creates a planned transaction and marks it as actual', async () => {
    const createRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        month: '2026-12',
        type: 'expense',
        status: 'planned',
        amount: 5000,
        category: 'דיור וחשבונות',
        note: 'שכירות צפויה',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.status, 'planned');

    const patchRes = await fetch(`${baseUrl}/api/transactions/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'actual' }),
    });
    assert.equal(patchRes.status, 200);

    const state = await (await fetch(`${baseUrl}/api/state`)).json();
    const updated = state.transactions.find((t) => t.id === created.id);
    assert.equal(updated.status, 'actual');

    await fetch(`${baseUrl}/api/transactions/${created.id}`, { method: 'DELETE' });
  });

  it('upserts monthly forecast', async () => {
    const res = await fetch(`${baseUrl}/api/forecasts/2027-01`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expectedIncome: 20000,
        expectedExpense: 11000,
        expectedInvestment: 5000,
      }),
    });
    assert.equal(res.status, 200);

    const state = await (await fetch(`${baseUrl}/api/state`)).json();
    assert.deepEqual(state.forecasts['2027-01'], {
      expectedIncome: 20000,
      expectedExpense: 11000,
      expectedInvestment: 5000,
    });
  });

  it('updates net worth buckets and balances', async () => {
    const res = await fetch(`${baseUrl}/api/net-worth/2026-12`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buckets: [
          { id: 'checking', name: 'עובר ושב', color: '#3b82f6' },
          { id: 'investments', name: 'תיק השקעות', color: '#6366f1' },
        ],
        balances: { checking: 30000, investments: 100000 },
      }),
    });
    assert.equal(res.status, 200);

    const state = await (await fetch(`${baseUrl}/api/state`)).json();
    const dec = state.netWorthSnapshots.find((s) => s.month === '2026-12');
    assert.deepEqual(dec.balances, { checking: 30000, investments: 100000 });
  });

  it('updating December net worth preserves November snapshot independently', async () => {
    await fetch(`${baseUrl}/api/net-worth/2026-11`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buckets: [
          { id: 'checking', name: 'עובר ושב', color: '#3b82f6' },
          { id: 'investments', name: 'תיק השקעות', color: '#6366f1' },
        ],
        balances: { checking: 20000, investments: 80000 },
      }),
    });

    await fetch(`${baseUrl}/api/net-worth/2026-12`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buckets: [
          { id: 'checking', name: 'עובר ושב', color: '#3b82f6' },
          { id: 'investments', name: 'תיק השקעות', color: '#6366f1' },
        ],
        balances: { checking: 25000, investments: 95000 },
      }),
    });

    const state = await (await fetch(`${baseUrl}/api/state`)).json();
    const nov = state.netWorthSnapshots.find((s) => s.month === '2026-11');
    const dec = state.netWorthSnapshots.find((s) => s.month === '2026-12');
    assert.deepEqual(nov.balances, { checking: 20000, investments: 80000 });
    assert.deepEqual(dec.balances, { checking: 25000, investments: 95000 });
  });

  it('creates, updates, and deletes a goal', async () => {
    const createRes = await fetch(`${baseUrl}/api/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'חופשה ביפן',
        targetAmount: 25000,
        currentAmount: 5000,
        linkedToTotalNetWorth: false,
      }),
    });
    assert.equal(createRes.status, 201);
    const goal = await createRes.json();

    const updRes = await fetch(`${baseUrl}/api/goals/${goal.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'חופשה ביפן',
        targetAmount: 25000,
        currentAmount: 10000,
        linkedToTotalNetWorth: false,
      }),
    });
    assert.equal(updRes.status, 200);

    const delRes = await fetch(`${baseUrl}/api/goals/${goal.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
  });

  it('toggles monthly checklist task', async () => {
    const res = await fetch(`${baseUrl}/api/checklist/2026-12/invest_12`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(res.status, 200);
    const state = await (await fetch(`${baseUrl}/api/state`)).json();
    assert.ok(state.checklist['2026-12'].includes('invest_12'));
  });

  it('clears all data and resets demo', async () => {
    const clearRes = await fetch(`${baseUrl}/api/clear-all`, { method: 'POST' });
    assert.equal(clearRes.status, 200);
    const cleared = await clearRes.json();
    assert.equal(cleared.transactions.length, 0);

    const resetRes = await fetch(`${baseUrl}/api/reset-demo`, { method: 'POST' });
    assert.equal(resetRes.status, 200);
    const reset = await resetRes.json();
    assert.ok(reset.transactions.length > 0);
  });
});
