import type { AssetBucket, Goal, NetWorthSnapshot } from '../types';
import { formatILS, formatMonthHebrew } from '../utils/format';

interface NetWorthStockChartProps {
  snapshots: NetWorthSnapshot[];
  buckets: AssetBucket[];
  goals: Goal[];
  selectedMonth: string;
}

export function NetWorthStockChart({
  snapshots,
  buckets,
  goals,
  selectedMonth,
}: NetWorthStockChartProps) {
  const points = snapshots.slice(-6).map((snap) => {
    const total = buckets.reduce(
      (sum, b) => sum + ((snap.balances as Record<string, number>)[b.id] ?? 0),
      0,
    );
    return {
      month: snap.month,
      label: formatMonthHebrew(snap.month).split(' ')[0],
      total,
    };
  });

  if (points.length === 0) {
    return (
      <div className="rounded-xl bg-slate-50 py-10 text-center text-xs text-slate-400">
        עדכן יתרות הון עצמי כדי לראות את גרף הצמיחה שלך.
      </div>
    );
  }

  const values = points.map((p) => p.total);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const padding = maxVal === minVal ? Math.max(1000, maxVal * 0.2) : (maxVal - minVal) * 0.25;
  const yMin = Math.max(0, minVal - padding);
  const yMax = maxVal + padding;
  const yRange = Math.max(1, yMax - yMin);

  const width = 360;
  const height = 160;
  const padX = 28;
  const padTop = 26;
  const padBottom = 26;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * plotW;
    const y = padTop + plotH - ((p.total - yMin) / yRange) * plotH;
    return { ...p, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const firstTotal = points[0].total;
  const latestTotal = points[points.length - 1].total;
  const growth = latestTotal - firstTotal;
  const isPositive = growth >= 0;
  const strokeColor = isPositive ? '#10b981' : '#f43f5e';

  const primaryGoal = goals[0];

  return (
    <div className="space-y-3">
      {/* Top summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-500">שינוי בתקופה:</span>
          <span
            className={`font-bold tabular-nums ${
              isPositive ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {growth >= 0 ? '+' : ''}
            {formatILS(growth)}
          </span>
        </div>
        {primaryGoal && (
          <div className="text-slate-600 tabular-nums">
            יעד ({primaryGoal.title}):{' '}
            <span className="font-bold text-indigo-600">
              {formatILS(primaryGoal.targetAmount)}
            </span>
          </div>
        )}
      </div>

      {/* Stock-style SVG chart (chronological left-to-right) */}
      <div dir="ltr" className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-44 w-full overflow-visible"
          role="img"
          aria-label="גרף צמיחת הון עצמי"
        >
          <defs>
            <linearGradient id="nwGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal grid lines */}
          {[0.25, 0.5, 0.75].map((ratio) => {
            const y = padTop + plotH * ratio;
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
            );
          })}

          {/* Area fill */}
          {areaPath && <path d={areaPath} fill="url(#nwGradient)" />}

          {/* Rising stock line */}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Month points + labels */}
          {coords.map((c) => {
            const isSelected = c.month === selectedMonth;
            const compactVal =
              c.total >= 1000
                ? `${(c.total / 1000).toFixed(c.total % 1000 === 0 ? 0 : 1)}k`
                : String(Math.round(c.total));
            return (
              <g key={c.month}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 5.5 : 4}
                  fill="#ffffff"
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 3 : 2.5}
                />
                <text
                  x={c.x}
                  y={c.y - 10}
                  textAnchor="middle"
                  className="fill-slate-700 text-[10px] font-bold"
                >
                  {compactVal}
                </text>
                <text
                  x={c.x}
                  y={height - 6}
                  textAnchor="middle"
                  className={`text-[10px] ${
                    isSelected ? 'fill-indigo-600 font-bold' : 'fill-slate-500'
                  }`}
                >
                  {c.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {points.length === 1 && (
        <p className="text-center text-[11px] text-slate-400">
          עדכן הון עצמי גם בחודש הבא כדי לראות את קו העלייה.
        </p>
      )}
    </div>
  );
}
