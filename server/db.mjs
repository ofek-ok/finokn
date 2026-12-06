import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;

let mode = pgUrl ? 'postgres' : 'sqlite';
let sqliteDb = null;
let sql = null;
let initialized = false;

async function ensureInit() {
  if (initialized) return;

  if (mode === 'postgres') {
    const { neon } = await import('@neondatabase/serverless');
    sql = neon(pgUrl);

    await sql`
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        month TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('expense', 'income', 'investment')),
        status TEXT NOT NULL DEFAULT 'actual' CHECK(status IN ('actual', 'planned')),
        amount DOUBLE PRECISION NOT NULL,
        category TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_transactions_month ON transactions(month)`;
    await sql`
      CREATE TABLE IF NOT EXISTS monthly_forecasts (
        month TEXT PRIMARY KEY,
        expected_income DOUBLE PRECISION NOT NULL DEFAULT 0,
        expected_expense DOUBLE PRECISION NOT NULL DEFAULT 0,
        expected_investment DOUBLE PRECISION NOT NULL DEFAULT 0
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS asset_buckets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS net_worth_balances (
        month TEXT NOT NULL,
        bucket_id TEXT NOT NULL,
        amount DOUBLE PRECISION NOT NULL DEFAULT 0,
        PRIMARY KEY (month, bucket_id)
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS goals (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        target_amount DOUBLE PRECISION NOT NULL,
        current_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
        linked_to_total_net_worth INTEGER NOT NULL DEFAULT 1,
        target_date TEXT
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS monthly_checklist (
        month TEXT NOT NULL,
        task_id TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (month, task_id)
      )
    `;

    // Seed default 4 asset buckets if none exist
    const existingBuckets = await sql`SELECT id FROM asset_buckets LIMIT 1`;
    if (existingBuckets.length === 0) {
      await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES ('checking', 'עובר ושב', '#3b82f6', 0) ON CONFLICT DO NOTHING`;
      await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES ('investments', 'תיק השקעות', '#6366f1', 1) ON CONFLICT DO NOTHING`;
      await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES ('hishtalmut', 'קרן השתלמות', '#14b8a6', 2) ON CONFLICT DO NOTHING`;
      await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES ('savings', 'חיסכון נזיל', '#f59e0b', 3) ON CONFLICT DO NOTHING`;
    }
  } else {
    const { DatabaseSync } = await import('node:sqlite');
    const dataDir = path.resolve(__dirname, '../data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = process.env.FINANCE_DB_PATH || path.join(dataDir, 'finance.db');
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        month TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('expense', 'income', 'investment')),
        status TEXT NOT NULL DEFAULT 'actual' CHECK(status IN ('actual', 'planned')),
        amount REAL NOT NULL,
        category TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_month ON transactions(month);

      CREATE TABLE IF NOT EXISTS monthly_forecasts (
        month TEXT PRIMARY KEY,
        expected_income REAL NOT NULL DEFAULT 0,
        expected_expense REAL NOT NULL DEFAULT 0,
        expected_investment REAL NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS asset_buckets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS net_worth_balances (
        month TEXT NOT NULL,
        bucket_id TEXT NOT NULL,
        amount REAL NOT NULL DEFAULT 0,
        PRIMARY KEY (month, bucket_id)
      );

      CREATE TABLE IF NOT EXISTS goals (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        target_amount REAL NOT NULL,
        current_amount REAL NOT NULL DEFAULT 0,
        linked_to_total_net_worth INTEGER NOT NULL DEFAULT 1,
        target_date TEXT
      );

      CREATE TABLE IF NOT EXISTS monthly_checklist (
        month TEXT NOT NULL,
        task_id TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (month, task_id)
      );
    `);

    const txCols = sqliteDb.prepare('PRAGMA table_info(transactions)').all();
    if (!txCols.some((c) => c.name === 'status')) {
      sqliteDb.exec("ALTER TABLE transactions ADD COLUMN status TEXT NOT NULL DEFAULT 'actual'");
    }
    const goalCols = sqliteDb.prepare('PRAGMA table_info(goals)').all();
    if (!goalCols.some((c) => c.name === 'target_date')) {
      sqliteDb.exec('ALTER TABLE goals ADD COLUMN target_date TEXT');
    }

    const seededRow = sqliteDb.prepare("SELECT value FROM meta WHERE key = 'seeded'").get();
    if (!seededRow) {
      await seedDemoDataInternal();
    }
  }

  initialized = true;
}

export function getDbMode() {
  return mode;
}

async function seedDemoDataInternal() {
  if (mode === 'postgres') {
    await sql`DELETE FROM transactions`;
    await sql`DELETE FROM monthly_forecasts`;
    await sql`DELETE FROM net_worth_balances`;
    await sql`DELETE FROM goals`;
    await sql`DELETE FROM monthly_checklist`;
    await sql`DELETE FROM asset_buckets`;
    await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES ('checking', 'עובר ושב', '#3b82f6', 0)`;
    await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES ('investments', 'תיק השקעות', '#6366f1', 1)`;
    await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES ('hishtalmut', 'קרן השתלמות', '#14b8a6', 2)`;
    await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES ('savings', 'חיסכון נזיל', '#f59e0b', 3)`;
    await sql`INSERT INTO transactions (id, month, type, status, amount, category, note, created_at) VALUES ('t1', '2026-12', 'income', 'actual', 14500, 'משכורת', 'משכורת חודש דצמבר (נכנסת ב-10.1)', '2026-12-01T09:00:00Z')`;
    await sql`INSERT INTO transactions (id, month, type, status, amount, category, note, created_at) VALUES ('t2', '2026-12', 'expense', 'actual', 4800, 'דיור וחשבונות', 'שכירות וארנונה', '2026-12-01T10:00:00Z')`;
    await sql`INSERT INTO transactions (id, month, type, status, amount, category, note, created_at) VALUES ('t3', '2026-12', 'investment', 'actual', 3500, 'תיק השקעות', 'העברה חודשית למדד S&P', '2026-12-05T12:00:00Z')`;
    await sql`INSERT INTO monthly_forecasts (month, expected_income, expected_expense, expected_investment) VALUES ('2026-12', 18000, 10000, 4500)`;
    await sql`INSERT INTO net_worth_balances (month, bucket_id, amount) VALUES ('2026-12', 'checking', 22500), ('2026-12', 'investments', 92000), ('2026-12', 'hishtalmut', 48500), ('2026-12', 'savings', 16000)`;
    await sql`INSERT INTO goals (id, title, target_amount, current_amount, linked_to_total_net_worth) VALUES ('g1', 'הון עצמי כולל של 250,000 ₪', 250000, 179000, 1)`;
    return;
  }

  sqliteDb.exec('DELETE FROM transactions; DELETE FROM monthly_forecasts; DELETE FROM asset_buckets; DELETE FROM net_worth_balances; DELETE FROM goals; DELETE FROM monthly_checklist;');
  const insertTx = sqliteDb.prepare(
    'INSERT INTO transactions (id, month, type, status, amount, category, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  const demoTxs = [
    ['t1', '2026-12', 'income', 'actual', 14500, 'משכורת', 'משכורת חודש דצמבר (נכנסת ב-10.1)', '2026-12-01T09:00:00Z'],
    ['t2', '2026-12', 'income', 'actual', 3200, 'עצמאי', 'פרויקט ייעוץ', '2026-12-04T14:00:00Z'],
    ['t3', '2026-12', 'expense', 'actual', 4800, 'דיור וחשבונות', 'שכירות וארנונה', '2026-12-01T10:00:00Z'],
    ['t4', '2026-12', 'expense', 'actual', 1450, 'אוכל וסופר', 'קניות שבועיות', '2026-12-02T17:30:00Z'],
    ['t5', '2026-12', 'expense', 'actual', 680, 'בילויים ומסעדות', 'ארוחת ערב וקפה', '2026-12-03T21:00:00Z'],
    ['t6', '2026-12', 'expense', 'actual', 420, 'רכב ותחבורה', 'דלק', '2026-12-05T08:15:00Z'],
    ['t7', '2026-12', 'expense', 'actual', 350, 'בריאות וכושר', 'חדר כושר', '2026-12-05T11:00:00Z'],
    ['t8', '2026-12', 'investment', 'actual', 3500, 'תיק השקעות', 'העברה חודשית למדד S&P', '2026-12-05T12:00:00Z'],
  ];
  for (const row of demoTxs) insertTx.run(...row);

  sqliteDb
    .prepare('INSERT INTO monthly_forecasts (month, expected_income, expected_expense, expected_investment) VALUES (?, ?, ?, ?)')
    .run('2026-12', 18000, 10000, 4500);

  const insertBucket = sqliteDb.prepare(
    'INSERT INTO asset_buckets (id, name, color, sort_order) VALUES (?, ?, ?, ?)',
  );
  insertBucket.run('checking', 'עובר ושב', '#3b82f6', 0);
  insertBucket.run('investments', 'תיק השקעות', '#6366f1', 1);
  insertBucket.run('hishtalmut', 'קרן השתלמות', '#14b8a6', 2);
  insertBucket.run('savings', 'חיסכון נזיל', '#f59e0b', 3);

  const insertBalance = sqliteDb.prepare(
    'INSERT INTO net_worth_balances (month, bucket_id, amount) VALUES (?, ?, ?)',
  );
  const balances = { checking: 22500, investments: 92000, hishtalmut: 48500, savings: 16000 };
  for (const [bucketId, amount] of Object.entries(balances)) {
    insertBalance.run('2026-12', bucketId, amount);
  }

  sqliteDb
    .prepare('INSERT INTO goals (id, title, target_amount, current_amount, linked_to_total_net_worth) VALUES (?, ?, ?, ?, ?)')
    .run('g1', 'הון עצמי כולל של 250,000 ₪', 250000, 179000, 1);

  sqliteDb.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', '1')").run();
}

export async function seedDemoData() {
  await ensureInit();
  await seedDemoDataInternal();
}

export async function clearAllData() {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`DELETE FROM transactions`;
    await sql`DELETE FROM monthly_forecasts`;
    await sql`DELETE FROM net_worth_balances`;
    await sql`DELETE FROM goals`;
    await sql`DELETE FROM monthly_checklist`;
    return;
  }
  sqliteDb.exec('DELETE FROM transactions; DELETE FROM monthly_forecasts; DELETE FROM net_worth_balances; DELETE FROM goals; DELETE FROM monthly_checklist;');
}

export async function getFullState() {
  await ensureInit();

  const txRows =
    mode === 'postgres'
      ? await sql`SELECT id, month, type, status, amount, category, note, created_at FROM transactions ORDER BY created_at DESC`
      : sqliteDb.prepare('SELECT id, month, type, status, amount, category, note, created_at FROM transactions ORDER BY created_at DESC').all();

  const transactions = txRows.map((r) => ({
    id: r.id,
    month: r.month,
    type: r.type,
    status: r.status || 'actual',
    amount: Number(r.amount),
    category: r.category,
    note: r.note ?? undefined,
    createdAt: r.created_at,
  }));

  const forecastRows =
    mode === 'postgres'
      ? await sql`SELECT month, expected_income, expected_expense, expected_investment FROM monthly_forecasts`
      : sqliteDb.prepare('SELECT month, expected_income, expected_expense, expected_investment FROM monthly_forecasts').all();

  const forecasts = {};
  for (const r of forecastRows) {
    forecasts[r.month] = {
      expectedIncome: Number(r.expected_income),
      expectedExpense: Number(r.expected_expense),
      expectedInvestment: Number(r.expected_investment),
    };
  }

  const assetBuckets =
    mode === 'postgres'
      ? await sql`SELECT id, name, color FROM asset_buckets ORDER BY sort_order ASC`
      : sqliteDb.prepare('SELECT id, name, color FROM asset_buckets ORDER BY sort_order ASC').all();

  const balanceRows =
    mode === 'postgres'
      ? await sql`SELECT month, bucket_id, amount FROM net_worth_balances ORDER BY month ASC`
      : sqliteDb.prepare('SELECT month, bucket_id, amount FROM net_worth_balances ORDER BY month ASC').all();

  const snapshotMap = new Map();
  for (const r of balanceRows) {
    if (!snapshotMap.has(r.month)) {
      snapshotMap.set(r.month, { month: r.month, balances: {} });
    }
    snapshotMap.get(r.month).balances[r.bucket_id] = Number(r.amount);
  }

  const goalRows =
    mode === 'postgres'
      ? await sql`SELECT id, title, target_amount, current_amount, linked_to_total_net_worth, target_date FROM goals`
      : sqliteDb.prepare('SELECT id, title, target_amount, current_amount, linked_to_total_net_worth, target_date FROM goals').all();

  const goals = goalRows.map((r) => ({
    id: r.id,
    title: r.title,
    targetAmount: Number(r.target_amount),
    currentAmount: Number(r.current_amount),
    linkedToTotalNetWorth: Boolean(r.linked_to_total_net_worth),
    targetDate: r.target_date ?? undefined,
  }));

  const checklistRows =
    mode === 'postgres'
      ? await sql`SELECT month, task_id FROM monthly_checklist WHERE completed = 1`
      : sqliteDb.prepare('SELECT month, task_id FROM monthly_checklist WHERE completed = 1').all();

  const checklist = {};
  for (const r of checklistRows) {
    if (!checklist[r.month]) checklist[r.month] = [];
    checklist[r.month].push(r.task_id);
  }

  return {
    transactions,
    forecasts,
    assetBuckets,
    netWorthSnapshots: Array.from(snapshotMap.values()),
    goals,
    checklist,
  };
}

export async function insertTransaction(tx) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`
      INSERT INTO transactions (id, month, type, status, amount, category, note, created_at)
      VALUES (${tx.id}, ${tx.month}, ${tx.type}, ${tx.status}, ${tx.amount}, ${tx.category}, ${tx.note ?? null}, ${tx.createdAt})
    `;
    return;
  }
  sqliteDb
    .prepare('INSERT INTO transactions (id, month, type, status, amount, category, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(tx.id, tx.month, tx.type, tx.status, tx.amount, tx.category, tx.note ?? null, tx.createdAt);
}

export async function updateTransactionStatus(id, status) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`UPDATE transactions SET status = ${status} WHERE id = ${id}`;
    return;
  }
  sqliteDb.prepare('UPDATE transactions SET status = ? WHERE id = ?').run(status, id);
}

export async function deleteTransaction(id) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`DELETE FROM transactions WHERE id = ${id}`;
    return;
  }
  sqliteDb.prepare('DELETE FROM transactions WHERE id = ?').run(id);
}

export async function upsertForecast(month, expectedIncome, expectedExpense, expectedInvestment) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`
      INSERT INTO monthly_forecasts (month, expected_income, expected_expense, expected_investment)
      VALUES (${month}, ${expectedIncome}, ${expectedExpense}, ${expectedInvestment})
      ON CONFLICT (month) DO UPDATE SET
        expected_income = EXCLUDED.expected_income,
        expected_expense = EXCLUDED.expected_expense,
        expected_investment = EXCLUDED.expected_investment
    `;
    return;
  }
  sqliteDb
    .prepare(
      `INSERT INTO monthly_forecasts (month, expected_income, expected_expense, expected_investment)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(month) DO UPDATE SET
         expected_income = excluded.expected_income,
         expected_expense = excluded.expected_expense,
         expected_investment = excluded.expected_investment`,
    )
    .run(month, expectedIncome, expectedExpense, expectedInvestment);
}

export async function updateNetWorth(month, buckets, balances) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`DELETE FROM asset_buckets`;
    for (let idx = 0; idx < buckets.length; idx++) {
      const b = buckets[idx];
      await sql`INSERT INTO asset_buckets (id, name, color, sort_order) VALUES (${b.id}, ${b.name}, ${b.color}, ${idx})`;
    }
    await sql`DELETE FROM net_worth_balances WHERE month = ${month}`;
    for (const b of buckets) {
      await sql`INSERT INTO net_worth_balances (month, bucket_id, amount) VALUES (${month}, ${b.id}, ${Number(balances[b.id]) || 0})`;
    }
    return;
  }

  sqliteDb.exec('BEGIN');
  try {
    sqliteDb.prepare('DELETE FROM asset_buckets').run();
    const insertBucket = sqliteDb.prepare(
      'INSERT INTO asset_buckets (id, name, color, sort_order) VALUES (?, ?, ?, ?)',
    );
    buckets.forEach((b, idx) => {
      insertBucket.run(b.id, b.name, b.color, idx);
    });
    sqliteDb.prepare('DELETE FROM net_worth_balances WHERE month = ?').run(month);
    const insertBalance = sqliteDb.prepare(
      'INSERT INTO net_worth_balances (month, bucket_id, amount) VALUES (?, ?, ?)',
    );
    for (const b of buckets) {
      insertBalance.run(month, b.id, Number(balances[b.id]) || 0);
    }
    sqliteDb.exec('COMMIT');
  } catch (err) {
    sqliteDb.exec('ROLLBACK');
    throw err;
  }
}

export async function insertGoal(goal) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`
      INSERT INTO goals (id, title, target_amount, current_amount, linked_to_total_net_worth, target_date)
      VALUES (${goal.id}, ${goal.title}, ${goal.targetAmount}, ${goal.currentAmount}, ${goal.linkedToTotalNetWorth ? 1 : 0}, ${goal.targetDate ?? null})
    `;
    return;
  }
  sqliteDb
    .prepare('INSERT INTO goals (id, title, target_amount, current_amount, linked_to_total_net_worth, target_date) VALUES (?, ?, ?, ?, ?, ?)')
    .run(goal.id, goal.title, goal.targetAmount, goal.currentAmount, goal.linkedToTotalNetWorth ? 1 : 0, goal.targetDate ?? null);
}

export async function updateGoal(goal) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`
      UPDATE goals
      SET title = ${goal.title},
          target_amount = ${goal.targetAmount},
          current_amount = ${goal.currentAmount},
          linked_to_total_net_worth = ${goal.linkedToTotalNetWorth ? 1 : 0},
          target_date = ${goal.targetDate ?? null}
      WHERE id = ${goal.id}
    `;
    return;
  }
  sqliteDb
    .prepare('UPDATE goals SET title = ?, target_amount = ?, current_amount = ?, linked_to_total_net_worth = ?, target_date = ? WHERE id = ?')
    .run(goal.title, goal.targetAmount, goal.currentAmount, goal.linkedToTotalNetWorth ? 1 : 0, goal.targetDate ?? null, goal.id);
}

export async function deleteGoal(id) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`DELETE FROM goals WHERE id = ${id}`;
    return;
  }
  sqliteDb.prepare('DELETE FROM goals WHERE id = ?').run(id);
}

export async function setChecklistTask(month, taskId, completed) {
  await ensureInit();
  if (mode === 'postgres') {
    await sql`
      INSERT INTO monthly_checklist (month, task_id, completed)
      VALUES (${month}, ${taskId}, ${completed ? 1 : 0})
      ON CONFLICT (month, task_id) DO UPDATE SET completed = EXCLUDED.completed
    `;
    return;
  }
  sqliteDb
    .prepare(
      `INSERT INTO monthly_checklist (month, task_id, completed)
       VALUES (?, ?, ?)
       ON CONFLICT(month, task_id) DO UPDATE SET completed = excluded.completed`,
    )
    .run(month, taskId, completed ? 1 : 0);
}
