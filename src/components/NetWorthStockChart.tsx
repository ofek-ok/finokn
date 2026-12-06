import type { AssetBucket, Goal, NetWorthSnapshot } from '../types';
import { formatILS, formatMonthHebrew } from '../utils/format';

interface NetWorthStockChartProps {
  snapshots: NetWorthSnapshot[];
  buckets: AssetBucket[];
  goals: Goal[];
  selectedMonth: string;
}

function formatCompactAmount(val: number): string {
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(Math.round(val));
}

function formatGoalDateShort(dateStr?: string): string {
  if (!dateStr) return 'יעד';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 'יעד';
  const month = d.toLocaleDateString('he-IL', { month: 'short' });
  const year = String(d.getFullYear()).slice(-2);
  return `${month} ${year}`;
}

export function NetWorthStockChart({
  snapshots,
  buckets,
  goals,
  selectedMonth,
}: NetWorthStockChartProps) {
  const actualPoints = snapshots.slice(-6).map((snap) => {
    const total = buckets.reduce(
      (sum, b) => sum + ((snap.balances as Record<string, number>)[b.id] ?? 0),
      0,
    );
    return {
      key: `actual_${snap.month}`,
      month: snap.month,
      xLabel: formatMonthHebrew(snap.month).split(' ')[0],
      total,
      kind: 'actual' as const,
      isSelected: snap.month === selectedMonth,
    };
  });

  // Sort goals chronologically by targetDate (goals without date come last, ordered by targetAmount)
  const goalPoints = [...goals]
    .sort((a, b) => {
      if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
      if (a.targetDate) return -1;
      if (b.targetDate) return 1;
      return a.targetAmount - b.targetAmount;
    })
    .map((g) => ({
      key: `goal_${g.id}`,
      title: g.title,
      xLabel: formatGoalDateShort(g.targetDate),
      total: g.targetAmount,
      kind: 'goal' as const,
      isSelected: false,
    }));

  const allPoints = [...actualPoints, ...goalPoints];

  if (allPoints.length === 0) {
    return (
      <div className="rounded-xl bg-slate-50 py-10 text-center text-xs text-slate-400">
        עדכן יתרות הון עצמי או הוסף מטרות כדי לראות את גרף הצמיחה שלך.
      </div>
    );
  }

  const values = allPoints.map((p) => p.total);
  const yMin = 0;
  const maxVal = Math.max(...values, 1);
  const yMax = maxVal * 1.15;
  const yRange = Math.max(1, yMax - yMin);

  const width = 380;
  const height = 185;
  const padX = 28;
  const padTop = 28;
  const padBottom = 30;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const coords = allPoints.map((p, idx) => {
    const x =
      allPoints.length === 1
        ? width / 2
        : padX + (idx / (allPoints.length - 1)) * plotW;
    const y = padTop + plotH - ((p.total - yMin) / yRange) * plotH;
    return { ...p, x, y };
  });

  const actualCoords = coords.filter((c) => c.kind === 'actual');
  const goalCoords = coords.filter((c) => c.kind === 'goal');

  const actualLinePath = actualCoords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const actualAreaPath =
    actualCoords.length > 1
      ? `${actualLinePath} L ${actualCoords[actualCoords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${actualCoords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  // Trajectory dashed line from latest actual point (or 0) through all goal milestones
  const trajectoryStart = actualCoords[actualCoords.length - 1];
  const trajectoryNodes = trajectoryStart
    ? [trajectoryStart, ...goalCoords]
    : goalCoords;

  const trajectoryPath =
    trajectoryNodes.length > 1
      ? trajectoryNodes
          .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
          .join(' ')
      : '';

  const latestActual = actualPoints[actualPoints.length - 1]?.total ?? 0;

  return (
    <div className="space-y-2.5">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            בפועל ({formatCompactAmount(latestActual)})
          </span>
          {goalPoints.length > 0 && (
            <span className="flex items-center gap-1.5 font-medium text-slate-700">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-indigo-600 bg-white" />
              יעדים ({goalPoints.map((g) => formatCompactAmount(g.total)).join(' ← ')})
            </span>
          )}
        </div>
      </div>

      {/* Stock-style Trajectory SVG Chart (chronological left-to-right) */}
      <div dir="ltr" className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-48 w-full overflow-visible"
          role="img"
          aria-label="גרף צמיחת הון עצמי מול יעדים"
        >
          <defs>
            <linearGradient id="nwActualGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal baseline & subtle grid */}
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + plotH * ratio;
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke={ratio === 1 ? '#cbd5e1' : '#e2e8f0'}
                strokeDasharray={ratio === 1 ? undefined : '3 3'}
                strokeWidth="1"
              />
            );
          })}

          {/* Actual Area Fill */}
          {actualAreaPath && <path d={actualAreaPath} fill="url(#nwActualGradient)" />}

          {/* Future Trajectory Dashed Line (Actual -> Goals) */}
          {trajectoryPath && (
            <path
              d={trajectoryPath}
              fill="none"
              stroke="#6366f1"
              strokeWidth="2.5"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Actual Solid Stock Line */}
          {actualCoords.length > 1 && (
            <path
              d={actualLinePath}
              fill="none"
              stroke="#10b981"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Actual Points */}
          {actualCoords.map((c) => (
            <g key={c.key}>
              <circle
                cx={c.x}
                cy={c.y}
                r={c.isSelected ? 5.5 : 4.5}
                fill="#10b981"
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text
                x={c.x}
                y={c.y - 10}
                textAnchor="middle"
                className="fill-emerald-700 text-[10px] font-bold"
              >
                {formatCompactAmount(c.total)}
              </text>
              <text
                x={c.x}
                y={height - 8}
                textAnchor="middle"
                className={`text-[10px] ${
                  c.isSelected ? 'fill-emerald-700 font-bold' : 'fill-slate-500'
                }`}
              >
                {c.xLabel}
              </text>
            </g>
          ))}

          {/* Goal Milestone Points */}
          {goalCoords.map((c) => (
            <g key={c.key}>
              {/* Vertical guide drop to date */}
              <line
                x1={c.x}
                y1={c.y}
                x2={c.x}
                y2={padTop + plotH}
                stroke="#c7d2fe"
                strokeDasharray="2 2"
                strokeWidth="1"
              />
              <circle
                cx={c.x}
                cy={c.y}
                r={5.5}
                fill="#ffffff"
                stroke="#4f46e5"
                strokeWidth="2.5"
              />
              <text
                x={c.x}
                y={c.y - 10}
                textAnchor="middle"
                className="fill-indigo-700 text-[10px] font-extrabold"
              >
                {formatCompactAmount(c.total)}
              </text>
              <text
                x={c.x}
                y={height - 8}
                textAnchor="middle"
                className="fill-indigo-600 text-[10px] font-semibold"
              >
                {c.xLabel}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Clear summary below */}
      {goalPoints.length > 0 && (
        <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
          {goalPoints.map((g) => (
            <span
              key={g.key}
              className="rounded-lg bg-indigo-50 px-2 py-1 font-medium text-indigo-700 tabular-nums"
            >
              {g.title}: {formatILS(g.total)} ({g.xLabel})
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
