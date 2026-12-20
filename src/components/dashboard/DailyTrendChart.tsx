import React, { useMemo, useRef, useState } from 'react';
import type { DayAnalysis } from '../../types';
import { gsap, MOTION_EASE, MOTION_TIMING, useGSAP, useReducedMotion } from '../../lib/motion';

interface DailyTrendChartProps {
  days: DayAnalysis[];
  winThreshold: number;
}

type RangeKey = '7d' | '14d' | '30d' | 'all';
type ChartStyle = 'combo' | 'bars';

export const DailyTrendChart: React.FC<DailyTrendChartProps> = React.memo(({
  days,
  winThreshold,
}) => {
  const [range, setRange] = useState<RangeKey>('14d');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('combo');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const svgWrapRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  const slice = useMemo(() => {
    const elapsed = days.filter((d) => !d.is_future);
    const source = elapsed.length > 0 ? elapsed : days;
    if (range === '7d') return source.slice(-7);
    if (range === '14d') return source.slice(-14);
    if (range === '30d') return source.slice(-30);
    return source;
  }, [days, range]);

  const activeDay = useMemo(() => {
    if (slice.length === 0) return null;
    if (hoveredDayIdx !== null) {
      return slice.find((d) => d.day_index === hoveredDayIdx) ?? slice[slice.length - 1];
    }
    return slice[slice.length - 1];
  }, [slice, hoveredDayIdx]);

  const W = 640;
  const H = 290;
  const padX = 32;
  const padTop = 20;
  const padBottom = 34;
  const chartW = W - padX * 2;
  const chartH = H - padTop - padBottom;

  const { points, areaPath, linePath, thresholdY } = useMemo(() => {
    if (slice.length === 0) {
      return { points: [], areaPath: '', linePath: '', thresholdY: padTop };
    }
    const step = slice.length > 1 ? chartW / (slice.length - 1) : chartW / 2;
    const pts = slice.map((d, i) => {
      const x = slice.length > 1 ? padX + i * step : padX + chartW / 2;
      const y = padTop + chartH - (d.completion_pct / 100) * chartH;
      return { x, y, day: d };
    });

    let lp = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cx = (prev.x + curr.x) / 2;
      lp += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }

    const baseLine = padTop + chartH;
    const ap = `${lp} L ${pts[pts.length - 1].x} ${baseLine} L ${pts[0].x} ${baseLine} Z`;
    const ty = padTop + chartH - (winThreshold / 100) * chartH;

    return { points: pts, areaPath: ap, linePath: lp, thresholdY: ty };
  }, [slice, chartW, chartH, winThreshold]);

  useGSAP(
    () => {
      if (reducedMotion || slice.length === 0) return;

      const bars = svgWrapRef.current?.querySelectorAll('.vantage-day-bar');
      if (bars && bars.length > 0) {
        gsap.fromTo(
          bars,
          { scaleY: 0, transformOrigin: '50% 100%' },
          {
            scaleY: 1,
            duration: MOTION_TIMING.chart,
            stagger: { amount: 0.22, from: 'start' },
            ease: MOTION_EASE,
            overwrite: 'auto',
          }
        );
      }

      const line = svgWrapRef.current?.querySelector<SVGPathElement>('.vantage-trend-line');
      if (line && typeof line.getTotalLength === 'function') {
        const len = line.getTotalLength();
        if (len > 0) {
          gsap.fromTo(
            line,
            { strokeDasharray: len, strokeDashoffset: len },
            {
              strokeDashoffset: 0,
              duration: MOTION_TIMING.chart * 1.15,
              ease: MOTION_EASE,
              overwrite: 'auto',
            }
          );
        }
      }

      const area = svgWrapRef.current?.querySelector('.vantage-trend-area');
      if (area) {
        gsap.fromTo(
          area,
          { opacity: 0 },
          { opacity: 1, duration: MOTION_TIMING.chart, ease: MOTION_EASE, overwrite: 'auto' }
        );
      }
    },
    { scope: svgWrapRef, dependencies: [range, chartStyle, slice.length, reducedMotion] }
  );

  return (
    <div className="h-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] flex flex-col justify-between gap-4">
      {/* Top Header + Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-ink)]">
              Daily Execution Trend
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Day-by-day completion vs {winThreshold}% win target
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Day Window Switcher */}
            <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-[11px] font-mono-num">
              {(['7d', '14d', '30d', 'all'] as RangeKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRange(key)}
                  className={`px-2 py-1 rounded-md uppercase transition-colors cursor-pointer ${
                    range === key
                      ? 'bg-[#111113] text-[#FAF9F7] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>

            {/* Chart Style Switcher */}
            <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-[11px] font-mono-num">
              <button
                type="button"
                onClick={() => setChartStyle('combo')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  chartStyle === 'combo'
                    ? 'bg-[var(--accent)] text-white font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                Combo
              </button>
              <button
                type="button"
                onClick={() => setChartStyle('bars')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  chartStyle === 'bars'
                    ? 'bg-[var(--accent)] text-white font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                Day Bars
              </button>
            </div>
          </div>
        </div>

        {/* Live Inspected Day Readout Bar */}
        {activeDay && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs">
            <div className="flex items-center gap-2 font-mono-num">
              <span className="font-semibold text-[var(--text-ink)]">
                Day {activeDay.day_index}
              </span>
              <span className="text-[var(--text-muted)]">
                ({activeDay.weekday_short}, {activeDay.month_short} {activeDay.day_of_month})
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono-num">
              <span className="text-[var(--text-muted)]">
                {activeDay.habits_done}/{activeDay.habits_total} habits
              </span>
              <span
                className={`px-2 py-0.5 rounded-md font-semibold ${
                  activeDay.completion_pct >= winThreshold
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : activeDay.completion_pct > 0
                    ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                    : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                }`}
              >
                {activeDay.completion_pct}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main SVG Area — stretches smoothly to match SelfDuelCard height */}
      {slice.length === 0 ? (
        <div className="flex-1 min-h-[240px] flex items-center justify-center text-xs text-[var(--text-muted)]">
          Log your first day to populate the day-wise execution graph.
        </div>
      ) : (
        <div ref={svgWrapRef} className="flex-1 flex flex-col justify-center w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto max-h-[320px] overflow-visible"
          >
            <defs>
              <linearGradient id="vantageAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[0, 25, 50, 75, 100].map((pct) => {
              const y = padTop + chartH - (pct / 100) * chartH;
              return (
                <g key={pct}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={W - padX}
                    y2={y}
                    stroke="var(--border-stone)"
                    strokeWidth="1"
                  />
                  <text
                    x={padX - 6}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--text-subtle)"
                    fontSize="10"
                    className="font-mono-num"
                  >
                    {pct}%
                  </text>
                </g>
              );
            })}

            {/* Win threshold dashed reference line */}
            <line
              x1={padX}
              y1={thresholdY}
              x2={W - padX}
              y2={thresholdY}
              stroke="var(--text-subtle)"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />

            {/* Day Bars */}
            {points.map((p) => {
              const slotW = chartW / Math.max(1, slice.length);
              const barW = Math.min(26, Math.max(4, slotW * 0.6));
              const barH = Math.max(2, (p.day.completion_pct / 100) * chartH);
              const isSelected = activeDay?.day_index === p.day.day_index;
              const won = p.day.completion_pct >= winThreshold;
              return (
                <rect
                  key={`bar-${p.day.day_index}`}
                  x={p.x - barW / 2}
                  y={padTop + chartH - barH}
                  width={barW}
                  height={barH}
                  rx={3}
                  fill={won ? 'var(--accent)' : 'var(--amber)'}
                  opacity={
                    chartStyle === 'bars'
                      ? isSelected
                        ? 0.95
                        : 0.55
                      : isSelected
                      ? 0.45
                      : 0.16
                  }
                  onMouseEnter={() => setHoveredDayIdx(p.day.day_index)}
                  onClick={() => setHoveredDayIdx(p.day.day_index)}
                  className="vantage-day-bar cursor-pointer transition-opacity"
                />
              );
            })}

            {/* Smooth area fill + trend line in Combo mode */}
            {chartStyle === 'combo' && (
              <>
                <path
                  d={areaPath}
                  fill="url(#vantageAreaGrad)"
                  className="vantage-trend-area pointer-events-none"
                />
                <path
                  d={linePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  className="vantage-trend-line pointer-events-none"
                />
              </>
            )}

            {/* Interactive Day Points + Axis Labels */}
            {points.map((p, idx) => {
              const showLabel =
                slice.length <= 14 ||
                idx === 0 ||
                idx === slice.length - 1 ||
                idx % Math.ceil(slice.length / 8) === 0;
              const isSelected = activeDay?.day_index === p.day.day_index;
              return (
                <g
                  key={`pt-${p.day.day_index}`}
                  onMouseEnter={() => setHoveredDayIdx(p.day.day_index)}
                  onClick={() => setHoveredDayIdx(p.day.day_index)}
                  className="cursor-pointer"
                >
                  {chartStyle === 'combo' && (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isSelected ? 5 : p.day.is_today ? 4.5 : 3}
                      fill={isSelected ? 'var(--text-ink)' : 'var(--bg-surface)'}
                      stroke="var(--accent)"
                      strokeWidth="2"
                    />
                  )}
                  {showLabel && (
                    <text
                      x={p.x}
                      y={H - 8}
                      textAnchor="middle"
                      fill={isSelected || p.day.is_today ? 'var(--text-ink)' : 'var(--text-subtle)'}
                      fontSize="10"
                      fontWeight={isSelected || p.day.is_today ? 600 : 400}
                      className="font-mono-num"
                    >
                      D{p.day.day_index}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Footer Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-stone)] text-[11px] font-mono-num text-[var(--text-muted)]">
        <span>Showing {slice.length} elapsed days · Hover or click any day to inspect</span>
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[var(--accent)]" /> Won Day
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-[var(--text-subtle)]" /> {winThreshold}% Rule
          </span>
        </span>
      </div>
    </div>
  );
});
