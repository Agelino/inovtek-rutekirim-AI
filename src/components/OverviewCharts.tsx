import React, { useMemo, useState } from "react";
import { BarChart2, PieChart } from "lucide-react";
import { ACTIVITY_CHART_DATA } from "../data/initialData";

type TimeRange = keyof typeof ACTIVITY_CHART_DATA;

interface OrderActivityChartProps {
  extraTodayCount?: number;
}

export const OrderActivityChart: React.FC<OrderActivityChartProps> = ({
  extraTodayCount = 0,
}) => {
  const [range, setRange] = useState<TimeRange>("7 Hari");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(() => {
    const base = ACTIVITY_CHART_DATA[range];
    return base.map((p, idx) =>
      idx === base.length - 1
        ? { ...p, value: Math.min(100, p.value + extraTodayCount) }
        : p
    );
  }, [range, extraTodayCount]);

  // SVG coordinate system
  const width = 620;
  const height = 210;
  const padLeft = 34;
  const padRight = 22;
  const padTop = 26;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = useMemo(() => {
    return points.map((p, i) => {
      const x =
        padLeft + (i / Math.max(1, points.length - 1)) * plotW;
      const y = padTop + plotH - (p.value / 100) * plotH;
      return { ...p, x, y };
    });
  }, [points, plotW, plotH]);

  // Build smooth Catmull-Rom / cubic Bezier SVG path
  const { linePath, areaPath } = useMemo(() => {
    if (coords.length === 0) return { linePath: "", areaPath: "" };
    let d = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[Math.max(0, i - 1)];
      const p1 = coords[i];
      const p2 = coords[i + 1];
      const p3 = coords[Math.min(coords.length - 1, i + 2)];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    const bottomY = padTop + plotH;
    const area = `${d} L ${coords[coords.length - 1].x} ${bottomY} L ${coords[0].x} ${bottomY} Z`;
    return { linePath: d, areaPath: area };
  }, [coords, plotH]);

  const activeIdx = hoveredIdx !== null ? hoveredIdx : coords.length - 1;
  const activePoint = coords[activeIdx];
  const yTicks = [0, 25, 50, 75, 100];

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#121816] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400">
            <BarChart2 className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-semibold text-white">
            Aktivitas Pesanan
          </h2>
        </div>

        <div className="flex items-center gap-1 rounded-full border border-white/[0.07] bg-[#0D1311] p-1">
          {(["7 Hari", "30 Hari", "90 Hari"] as TimeRange[]).map((tab) => {
            const active = range === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setRange(tab);
                  setHoveredIdx(null);
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#163626] text-emerald-300 border border-emerald-500/35"
                    : "text-[#8C9A93] hover:text-white border border-transparent"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[205px] w-full overflow-visible"
          role="img"
          aria-label="Grafik aktivitas pesanan"
        >
          <defs>
            <linearGradient id="emeraldAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.28" />
              <stop offset="75%" stopColor="#10B981" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
            </linearGradient>
            <filter id="emeraldGlow" x="-10%" y="-20%" width="120%" height="140%">
              <feDropShadow
                dx="0"
                dy="0"
                stdDeviation="3"
                floodColor="#34D399"
                floodOpacity="0.45"
              />
            </filter>
          </defs>

          {/* Horizontal Y gridlines & labels */}
          {yTicks.map((tick) => {
            const y = padTop + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#FFFFFF"
                  strokeOpacity="0.06"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#708078] font-mono text-[11px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Vertical subtle guide lines */}
          {coords.map((c) => (
            <line
              key={c.label}
              x1={c.x}
              y1={padTop}
              x2={c.x}
              y2={padTop + plotH}
              stroke="#FFFFFF"
              strokeOpacity="0.04"
              strokeWidth="1"
            />
          ))}

          {/* Area fill */}
          <path d={areaPath} fill="url(#emeraldAreaFill)" />

          {/* Glowing line */}
          <path
            d={linePath}
            fill="none"
            stroke="#34D399"
            strokeWidth="2.5"
            strokeLinecap="round"
            filter="url(#emeraldGlow)"
          />

          {/* Data nodes + interactive hit targets */}
          {coords.map((c, idx) => {
            const isSelected = idx === activeIdx;
            return (
              <g key={c.label}>
                {isSelected && (
                  <>
                    <line
                      x1={c.x}
                      y1={c.y}
                      x2={c.x}
                      y2={padTop + plotH}
                      stroke="#34D399"
                      strokeOpacity="0.3"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={10}
                      fill="#22C55E"
                      fillOpacity="0.18"
                    />
                  </>
                )}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 4.5 : 3.5}
                  fill={isSelected ? "#4ADE80" : "#34D399"}
                  stroke="#0E1512"
                  strokeWidth="1.5"
                />
                <text
                  x={c.x}
                  y={height - 6}
                  textAnchor="middle"
                  className={`text-[11px] ${
                    isSelected ? "fill-zinc-200 font-medium" : "fill-[#77877F]"
                  }`}
                >
                  {c.label}
                </text>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={22}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}

          {/* Tooltip Pill */}
          {activePoint && (
            <g
              transform={`translate(${Math.min(
                width - 104,
                Math.max(padLeft + 10, activePoint.x - 45)
              )}, ${Math.max(2, activePoint.y - 38)})`}
              className="pointer-events-none"
            >
              <rect
                x="0"
                y="0"
                width="96"
                height="26"
                rx="7"
                fill="#0D1411"
                stroke="#22C55E"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <text
                x="48"
                y="17"
                textAnchor="middle"
                className="fill-white font-mono text-[11px] font-semibold"
              >
                {activePoint.value} Pesanan
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};

interface StatusSegment {
  label: string;
  value: number;
  color: string;
}

interface OrderStatusDonutProps {
  segments: StatusSegment[];
  total: number;
}

export const OrderStatusDonut: React.FC<OrderStatusDonutProps> = ({
  segments,
  total,
}) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const size = 160;
  const center = size / 2;
  const radius = 58;
  const strokeWidth = 17;
  const circumference = 2 * Math.PI * radius;
  const gapPx = 4;

  const safeTotal = Math.max(1, total);

  let cumulativeOffset = 0;
  const computedSegments = segments.map((seg) => {
    const fraction = seg.value / safeTotal;
    const rawArc = fraction * circumference;
    const dashLength = Math.max(0, rawArc - gapPx);
    const offset = -cumulativeOffset;
    cumulativeOffset += rawArc;
    return {
      ...seg,
      dashArray: `${dashLength} ${circumference - dashLength}`,
      dashOffset: offset,
    };
  });

  const activeSeg = segments.find((s) => s.label === hoveredLabel);

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#121816] p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400">
          <PieChart className="h-4 w-4" />
        </div>
        <h2 className="font-display text-base font-semibold text-white">
          Status Pesanan
        </h2>
      </div>

      <div className="flex flex-1 flex-col items-center justify-between gap-5 sm:flex-row">
        {/* Donut SVG */}
        <div className="relative flex h-[160px] w-[160px] shrink-0 items-center justify-center">
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="h-full w-full -rotate-90"
            role="img"
            aria-label="Distribusi status pesanan"
          >
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#1A221F"
              strokeWidth={strokeWidth}
            />
            {computedSegments.map((seg) => {
              const isDimmed =
                hoveredLabel !== null && hoveredLabel !== seg.label;
              return (
                <circle
                  key={seg.label}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={
                    hoveredLabel === seg.label ? strokeWidth + 3 : strokeWidth
                  }
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  className="cursor-pointer transition-all duration-150"
                  style={{ opacity: isDimmed ? 0.35 : 1 }}
                  onMouseEnter={() => setHoveredLabel(seg.label)}
                  onMouseLeave={() => setHoveredLabel(null)}
                />
              );
            })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-2xl font-bold tabular-nums text-white">
              {activeSeg ? activeSeg.value : total}
            </span>
            <span className="text-xs text-[#8A9891]">
              {activeSeg ? activeSeg.label : "Total"}
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex w-full flex-col gap-3">
          {segments.map((seg) => {
            const isActive = hoveredLabel === seg.label;
            return (
              <div
                key={seg.label}
                onMouseEnter={() => setHoveredLabel(seg.label)}
                onMouseLeave={() => setHoveredLabel(null)}
                className={`flex cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-sm transition-colors ${
                  isActive ? "bg-white/[0.05]" : ""
                }`}
              >
                <span className="flex items-center gap-2.5 text-zinc-200">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-[13px]">{seg.label}</span>
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-white">
                  {seg.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
