import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.FINANCE_DB_PATH || path.join(dataDir, 'finance.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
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

export function seedDemoData() {
  db.exec('DELETE FROM transactions; DELETE FROM monthly_forecasts; DELETE FROM asset_buckets; DELETE FROM net_worth_balances; DELETE FROM goals;');

  const insertTx = db.prepare(
    'INSERT INTO transactions (id, month, type, amount, category, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  );
  const demoTxs = [
    ['t1', '2026-12', 'income', 14500, 'משכורת', 'משכורת חודש דצמבר (נכנסת ב-10.1)', '2026-12-01T09:00:00Z'],
    ['t2', '2026-12', 'income', 3200, 'עצמאי', 'פרויקט ייעוץ', '2026-12-04T14:00:00Z'],
    ['t3', '2026-12', 'expense', 4800, 'דיור וחשבונות', 'שכירות וארנונה', '2026-12-01T10:00:00Z'],
    ['t4', '2026-12', 'expense', 1450, 'אוכל וסופר', 'קניות שבועיות', '2026-12-02T17:30:00Z'],
    ['t5', '2026-12', 'expense', 680, 'בילויים ומסעדות', 'ארוחת ערב וקפה', '2026-12-03T21:00:00Z'],
    ['t6', '2026-12', 'expense', 420, 'רכב ותחבורה', 'דלק', '2026-12-05T08:15:00Z'],
    ['t7', '2026-12', 'expense', 350, 'בריאות וכושר', 'חדר כושר', '2026-12-05T11:00:00Z'],
    ['t8', '2026-12', 'investment', 3500, 'תיק השקעות', 'העברה חודשית למדד S&P', '2026-12-05T12:00:00Z'],
    ['t9', '2026-11', 'income', 14500, 'משכורת', 'משכורת נובמבר', '2026-11-10T09:00:00Z'],
    ['t10', '2026-11', 'income', 2100, 'עצמאי', 'עבודה צדדית', '2026-11-18T12:00:00Z'],
    ['t11', '2026-11', 'expense', 4800, 'דיור וחשבונות', 'שכירות וחשבונות', '2026-11-02T10:00:00Z'],
    ['t12', '2026-11', 'expense', 2200, 'אוכל וסופר', 'סופר', '2026-11-15T18:00:00Z'],
    ['t13', '2026-11', 'expense', 1350, 'בילויים ומסעדות', 'יציאות', '2026-11-20T22:00:00Z'],
    ['t14', '2026-11', 'expense', 850, 'רכב ותחבורה', 'דלק וביטוח', '2026-11-22T09:00:00Z'],
    ['t15', '2026-11', 'investment', 4000, 'תיק השקעות', 'הפקדה חודשית', '2026-11-25T10:00:00Z'],
    ['t16', '2026-10', 'income', 14500, 'משכורת', 'משכורת אוקטובר', '2026-10-10T09:00:00Z'],
    ['t17', '2026-10', 'expense', 4800, 'דיור וחשבונות', 'שכירות', '2026-10-02T10:00:00Z'],
    ['t18', '2026-10', 'expense', 2500, 'אוכל וסופר', 'חגים וסופר', '2026-10-12T16:00:00Z'],
    ['t19', '2026-10', 'expense', 1100, 'קניות וביגוד', 'בגדים', '2026-10-18T14:00:00Z'],
    ['t20', '2026-10', 'investment', 3000, 'תיק השקעות', 'הפקדה חודשית', '2026-10-28T10:00:00Z'],
  ];
  for (const row of demoTxs) insertTx.run(...row);

  const insertForecast = db.prepare(
    'INSERT INTO monthly_forecasts (month, expected_income, expected_expense, expected_investment) VALUES (?, ?, ?, ?)',
  );
  insertForecast.run('2026-12', 18000, 10000, 4500);
  insertForecast.run('2026-11', 16500, 9500, 4000);
  insertForecast.run('2026-10', 15000, 9000, 3500);

  const insertBucket = db.prepare(
    'INSERT INTO asset_buckets (id, name, color, sort_order) VALUES (?, ?, ?, ?)',
  );
  insertBucket.run('checking', 'עובר ושב', '#3b82f6', 0);
  insertBucket.run('investments', 'תיק השקעות', '#6366f1', 1);
  insertBucket.run('hishtalmut', 'קרן השתלמות', '#14b8a6', 2);
  insertBucket.run('savings', 'חיסכון נזיל', '#f59e0b', 3);

  const insertBalance = db.prepare(
    'INSERT INTO net_worth_balances (month, bucket_id, amount) VALUES (?, ?, ?)',
  );
  const snapshots = [
    ['2026-10', { checking: 18000, investments: 82000, hishtalmut: 44000, savings: 15000 }],
    ['2026-11', { checking: 21000, investments: 87500, hishtalmut: 46200, savings: 15000 }],
    ['2026-12', { checking: 22500, investments: 92000, hishtalmut: 48500, savings: 16000 }],
  ];
  for (const [month, balances] of snapshots) {
    for (const [bucketId, amount] of Object.entries(balances)) {
      insertBalance.run(month, bucketId, amount);
    }
  }

  const insertGoal = db.prepare(
    'INSERT INTO goals (id, title, target_amount, current_amount, linked_to_total_net_worth) VALUES (?, ?, ?, ?, ?)',
  );
  insertGoal.run('g1', 'הון עצמי כולל של 250,000 ₪', 250000, 179000, 1);
  insertGoal.run('g2', 'קרן ביטחון (הוצאות לחצי שנה)', 60000, 38500, 0);
  insertGoal.run('g3', 'יעד השקעות שנתי', 50000, 36500, 0);

  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', '1')").run();
}

// Ensure status column exists on pre-existing DBs
const txCols = db.prepare('PRAGMA table_info(transactions)').all();
if (!txCols.some((c) => c.name === 'status')) {
  db.exec("ALTER TABLE transactions ADD COLUMN status TEXT NOT NULL DEFAULT 'actual'");
}

// Ensure target_date column exists on pre-existing DBs
const goalCols = db.prepare('PRAGMA table_info(goals)').all();
if (!goalCols.some((c) => c.name === 'target_date')) {
  db.exec('ALTER TABLE goals ADD COLUMN target_date TEXT');
}

// Seed on first run only
const seededRow = db.prepare("SELECT value FROM meta WHERE key = 'seeded'").get();
if (!seededRow) {
  seedDemoData();
}

export function clearAllData() {
  db.exec('DELETE FROM transactions; DELETE FROM monthly_forecasts; DELETE FROM net_worth_balances; DELETE FROM goals; DELETE FROM monthly_checklist;');
}

export function getFullState() {
  const txRows = db
    .prepare('SELECT id, month, type, status, amount, category, note, created_at FROM transactions ORDER BY created_at DESC')
    .all();

  const transactions = txRows.map((r) => ({
    id: r.id,
    month: r.month,
    type: r.type,
    status: r.status || 'actual',
    amount: r.amount,
    category: r.category,
    note: r.note ?? undefined,
    createdAt: r.created_at,
  }));

  const forecastRows = db
    .prepare('SELECT month, expected_income, expected_expense, expected_investment FROM monthly_forecasts')
    .all();
  const forecasts = {};
  for (const r of forecastRows) {
    forecasts[r.month] = {
      expectedIncome: r.expected_income,
      expectedExpense: r.expected_expense,
      expectedInvestment: r.expected_investment,
    };
  }

  const assetBuckets = db
    .prepare('SELECT id, name, color FROM asset_buckets ORDER BY sort_order ASC')
    .all();

  const balanceRows = db
    .prepare('SELECT month, bucket_id, amount FROM net_worth_balances ORDER BY month ASC')
    .all();
  const snapshotMap = new Map();
  for (const r of balanceRows) {
    if (!snapshotMap.has(r.month)) {
      snapshotMap.set(r.month, { month: r.month, balances: {} });
    }
    snapshotMap.get(r.month).balances[r.bucket_id] = r.amount;
  }

  const goalRows = db
    .prepare('SELECT id, title, target_amount, current_amount, linked_to_total_net_worth, target_date FROM goals')
    .all();
  const goals = goalRows.map((r) => ({
    id: r.id,
    title: r.title,
    targetAmount: r.target_amount,
    currentAmount: r.current_amount,
    linkedToTotalNetWorth: Boolean(r.linked_to_total_net_worth),
    targetDate: r.target_date ?? undefined,
  }));

  const checklistRows = db
    .prepare('SELECT month, task_id FROM monthly_checklist WHERE completed = 1')
    .all();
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
