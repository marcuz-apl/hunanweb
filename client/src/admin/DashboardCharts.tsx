import { useState } from 'react';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
  sublabel?: string;
}

export const CHART_PALETTE = [
  '#C42026', // Heritage Crimson
  '#0284C7', // Azure
  '#059669', // Emerald
  '#D97706', // Amber
  '#7C3AED', // Plum
  '#0D9488', // Teal
  '#78716C', // Warm Slate (Other)
];

export function DonutChart({
  slices,
  centerLabel,
  centerValue,
  size = 132,
  strokeWidth = 22,
  showBars = false,
  emptyText = 'No data yet',
}: {
  slices: DonutSlice[];
  centerLabel: string;
  centerValue?: string | number;
  size?: number;
  strokeWidth?: number;
  showBars?: boolean;
  emptyText?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const activeSlices = slices.filter((s) => s.value > 0);
  const total = activeSlices.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return (
      <div className="flex h-full min-h-[130px] items-center justify-center text-xs text-[#8A8379]">
        {emptyText}
      </div>
    );
  }

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const hovered = hoveredIdx !== null ? activeSlices[hoveredIdx] : null;
  const displayValue = hovered
    ? `${Math.round((hovered.value / total) * 100)}%`
    : centerValue !== undefined
      ? centerValue
      : total;
  const displayLabel = hovered ? hovered.label : centerLabel;

  return (
    <div className="flex items-center gap-4 min-w-0">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F2EDE5"
            strokeWidth={strokeWidth}
          />
          {activeSlices.map((slice, idx) => {
            const frac = slice.value / total;
            const dash = Math.max(2, frac * circumference - (activeSlices.length > 1 ? 1.8 : 0));
            const offset = -cumulative * circumference;
            cumulative += frac;
            const isHover = hoveredIdx === idx;
            return (
              <circle
                key={`${slice.label}-${idx}`}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={isHover ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                className="transition-all duration-150 cursor-pointer"
                style={{ opacity: hoveredIdx !== null && !isHover ? 0.45 : 1 }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
          <span className="text-lg font-bold leading-tight text-[#181715] tabular-nums">{displayValue}</span>
          <span className="mt-0.5 max-w-[76px] truncate text-[10px] font-medium text-[#7B746B]">
            {displayLabel}
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        {activeSlices.map((slice, idx) => {
          const pct = Math.round((slice.value / total) * 100);
          const isHover = hoveredIdx === idx;
          return (
            <div
              key={`${slice.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`rounded-md px-1.5 py-0.5 transition-colors cursor-default ${
                isHover ? 'bg-[#FAF6F0]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="truncate font-medium text-[#2E2B27]" title={slice.label}>
                    {slice.label}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[11px] text-[#5E5952] tabular-nums">
                  {slice.sublabel ? (
                    <>
                      <strong className="font-semibold text-[#181715]">{slice.value}</strong>
                      <span className="ml-1 text-[#8A8379]">({slice.sublabel})</span>
                    </>
                  ) : (
                    <>
                      <strong className="font-semibold text-[#181715]">{slice.value}</strong>
                      <span className="ml-1 text-[#8A8379]">{pct}%</span>
                    </>
                  )}
                </span>
              </div>
              {showBars && (
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F1ECE4]">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{ width: `${Math.max(4, pct)}%`, backgroundColor: slice.color }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AreaTrendChart({
  data,
  height = 156,
}: {
  data: Array<{ date: string; visits: number; pageViews: number }>;
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="flex items-center justify-center text-xs text-[#8A8379]" style={{ height }}>
        No visitor traffic recorded yet
      </div>
    );
  }

  const width = 460;
  const padL = 28;
  const padR = 12;
  const padT = 14;
  const padB = 24;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.visits, d.pageViews)));
  const niceMax = maxVal <= 5 ? 5 : Math.ceil(maxVal / 5) * 5;

  const xAt = (i: number) =>
    data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
  const yAt = (v: number) => padT + innerH - (v / niceMax) * innerH;

  const visitPts = data.map((d, i) => ({ x: xAt(i), y: yAt(d.visits) }));
  const pvPts = data.map((d, i) => ({ x: xAt(i), y: yAt(d.pageViews) }));

  const linePath = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  const areaPath =
    visitPts.length === 1
      ? ''
      : `${linePath(visitPts)} L ${visitPts[visitPts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${visitPts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const gridTicks = [0, 0.5, 1];
  const labelIndices =
    data.length <= 4
      ? data.map((_, i) => i)
      : [0, Math.floor((data.length - 1) / 2), data.length - 1];

  const active = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        style={{ height }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="dashVisitGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C42026" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#C42026" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {gridTicks.map((t) => {
          const y = padT + innerH * (1 - t);
          const val = Math.round(niceMax * t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#EFEAE2" strokeWidth={1} />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                className="fill-[#8A8379] text-[9px] font-mono"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Page views line (subtle Azure dashed) */}
        {pvPts.length > 1 && (
          <path
            d={linePath(pvPts)}
            fill="none"
            stroke="#0284C7"
            strokeWidth={1.6}
            strokeDasharray="4 3"
            opacity={0.75}
          />
        )}

        {/* Visits area & line (Heritage Crimson) */}
        {areaPath && <path d={areaPath} fill="url(#dashVisitGrad)" />}
        {visitPts.length > 1 && (
          <path
            d={linePath(visitPts)}
            fill="none"
            stroke="#C42026"
            strokeWidth={2.2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Hover guide + points */}
        {hoverIdx !== null && (
          <line
            x1={visitPts[hoverIdx].x}
            y1={padT}
            x2={visitPts[hoverIdx].x}
            y2={padT + innerH}
            stroke="#C42026"
            strokeWidth={1}
            strokeDasharray="2 2"
            opacity={0.45}
          />
        )}

        {data.map((d, i) => {
          const isHover = hoverIdx === i;
          return (
            <g key={d.date}>
              <circle
                cx={pvPts[i].x}
                cy={pvPts[i].y}
                r={isHover ? 3.5 : data.length <= 14 ? 2 : 0}
                fill="#0284C7"
              />
              <circle
                cx={visitPts[i].x}
                cy={visitPts[i].y}
                r={isHover ? 4.5 : data.length <= 14 ? 2.8 : 0}
                fill="#C42026"
                stroke="#fff"
                strokeWidth={1.5}
              />
              {/* Invisible wide hover target */}
              <rect
                x={visitPts[i].x - Math.max(8, innerW / Math.max(data.length, 1) / 2)}
                y={padT}
                width={Math.max(16, innerW / Math.max(data.length, 1))}
                height={innerH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
              />
            </g>
          );
        })}

        {/* X-axis labels */}
        {labelIndices.map((idx) => (
          <text
            key={idx}
            x={xAt(idx)}
            y={height - 5}
            textAnchor={idx === 0 ? 'start' : idx === data.length - 1 ? 'end' : 'middle'}
            className="fill-[#8A8379] text-[9px] font-mono"
          >
            {data[idx].date.slice(5)}
          </text>
        ))}
      </svg>

      {/* Compact legend / live hover readout */}
      <div className="mt-1 flex items-center justify-between text-[11px] text-[#6B655D]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C42026]" />
            Visits
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#0284C7]" />
            Page Views
          </span>
        </div>
        {active ? (
          <span className="font-mono text-[11px] font-semibold text-[#181715] tabular-nums">
            {active.date}: {active.visits} visit{active.visits === 1 ? '' : 's'} · {active.pageViews} pv
          </span>
        ) : (
          <span className="text-[10px] text-[#8A8379]">Hover chart for daily details</span>
        )}
      </div>
    </div>
  );
}

export function YearBarChart({
  data,
  height = 136,
}: {
  data: Array<{ year: string; count: number }>;
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) {
    return (
      <div className="flex items-center justify-center text-xs text-[#8A8379]" style={{ height }}>
        No published posts yet
      </div>
    );
  }

  const maxCount = Math.max(1, ...data.map((d) => d.count));

  return (
    <div className="flex flex-col justify-between" style={{ height }}>
      <div className="flex flex-1 items-end gap-1.5 pt-4">
        {data.map((d, idx) => {
          const pct = Math.max(8, Math.round((d.count / maxCount) * 100));
          const isHover = hoverIdx === idx;
          return (
            <div
              key={d.year}
              className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <span
                className={`mb-1 font-mono text-[10px] font-semibold tabular-nums transition-opacity ${
                  isHover ? 'text-[#C42026] opacity-100' : 'text-[#6B655D] opacity-80'
                }`}
              >
                {d.count}
              </span>
              <div
                className="w-full max-w-[28px] rounded-t-md transition-all duration-150 cursor-pointer"
                style={{
                  height: `${pct}%`,
                  background: isHover
                    ? 'linear-gradient(180deg, #9E181D 0%, #C42026 100%)'
                    : 'linear-gradient(180deg, #C42026 0%, #E05257 100%)',
                  opacity: hoverIdx !== null && !isHover ? 0.5 : 1,
                }}
                title={`${d.year}: ${d.count} posts`}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 border-t border-[#EFEAE2] pt-1">
        {data.map((d) => (
          <div key={d.year} className="min-w-0 flex-1 text-center font-mono text-[9px] text-[#7B746B]">
            {d.year.slice(2)}
          </div>
        ))}
      </div>
    </div>
  );
}
