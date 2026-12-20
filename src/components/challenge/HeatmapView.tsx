import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import type {
  CategoryName,
  Challenge,
  DailyLog,
  DayAnalysis,
  HeatmapTile,
} from '../../types';
import { buildCompletedSet } from '../../lib/analytics';
import { gsap, MOTION_EASE, MOTION_TIMING, useGSAP, useReducedMotion } from '../../lib/motion';
import { HabitQuickAdd } from './HabitQuickAdd';

interface HeatmapViewProps {
  challenge: Challenge;
  days: DayAnalysis[];
  heatmap: HeatmapTile[];
  logs: DailyLog[];
  activeDayIndex: number;
  onToggleHabitDay: (habitId: string, dayIndex: number) => void;
  onAddHabit: (habit: {
    name: string;
    category: CategoryName;
    target_goal: number;
    exempt_rest_days: boolean;
  }) => Promise<void>;
  onRemoveHabit: (habitId: string) => Promise<void>;
}

const ROW_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const HeatmapView: React.FC<HeatmapViewProps> = React.memo(({
  challenge,
  days,
  heatmap,
  logs,
  activeDayIndex,
  onToggleHabitDay,
  onAddHabit,
  onRemoveHabit,
}) => {
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(activeDayIndex);
  const heatScrollRef = useRef<HTMLDivElement | null>(null);
  const gridBodyRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();
  const completedSet = useMemo(() => buildCompletedSet(logs), [logs]);

  useEffect(() => {
    setSelectedDayIdx(activeDayIndex);
  }, [challenge.id, activeDayIndex]);

  useEffect(() => {
    const el = heatScrollRef.current;
    if (!el || typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const targetTile = heatmap.find((t) => t.day_index === activeDayIndex);
    if (!targetTile) return;
    const offset = Math.max(0, (targetTile.week_col - 2) * 42);
    const timer = window.setTimeout(() => {
      el.scrollTo({ left: offset, behavior: 'auto' });
    }, 50);
    return () => window.clearTimeout(timer);
  }, [challenge.id, activeDayIndex, heatmap]);

  const totalCols = useMemo(() => {
    if (heatmap.length === 0) return 1;
    return Math.max(...heatmap.map((t) => t.week_col)) + 1;
  }, [heatmap]);

  useGSAP(
    () => {
      if (reducedMotion || heatmap.length === 0) return;
      const tiles = gridBodyRef.current?.querySelectorAll('[data-heat-tile]');
      if (!tiles || tiles.length === 0) return;
      gsap.fromTo(
        tiles,
        { opacity: 0, scale: 0.88 },
        {
          opacity: 1,
          scale: 1,
          duration: MOTION_TIMING.standard,
          stagger: { amount: 0.28, from: 'start' },
          ease: MOTION_EASE,
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        }
      );
    },
    { scope: gridBodyRef, dependencies: [challenge.id, reducedMotion] }
  );

  const colHeaders = useMemo(() => {
    const map = new Map<number, string>();
    for (const tile of heatmap) {
      if (!map.has(tile.week_col)) {
        map.set(tile.week_col, `${tile.month_label} ${String(tile.year).slice(-2)}`);
      }
    }
    return map;
  }, [heatmap]);

  const selectedDay =
    days.find((d) => d.day_index === selectedDayIdx) ?? days[0];

  const getTileStyle = (tile: HeatmapTile) => {
    if (tile.status === 'future') {
      return 'bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-[var(--text-subtle)]';
    }
    if (tile.completion_pct >= challenge.win_threshold) {
      return 'bg-[var(--accent)] border border-transparent text-white font-semibold';
    }
    if (tile.completion_pct >= 50) {
      return 'bg-[var(--accent)]/60 border border-transparent text-white';
    }
    if (tile.completion_pct > 0) {
      return 'bg-[var(--accent)]/28 border border-[var(--accent)]/40 text-[var(--text-ink)]';
    }
    if (tile.status === 'rest') {
      return 'bg-[var(--border-stone)] border border-transparent text-[var(--text-muted)]';
    }
    if (tile.status === 'today') {
      return 'bg-[var(--amber-soft)] border border-[var(--amber)] text-[var(--text-ink)]';
    }
    return 'bg-[var(--danger-soft)] border border-[var(--danger)]/35 text-[var(--danger)]';
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Left: GitHub-Style Grid with Day # + Date + Week + Month/Year */}
        <div className="lg:col-span-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-4 sm:p-6 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-ink)]">
                Execution Heatmap ({challenge.total_days} Days)
              </h3>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-mono-num text-[var(--text-muted)]">
              <span>Missed</span>
              <span className="w-3 h-3 rounded-xs bg-[var(--danger-soft)] border border-[var(--danger)]/35" />
              <span className="w-3 h-3 rounded-xs bg-[var(--accent)]/28" />
              <span className="w-3 h-3 rounded-xs bg-[var(--accent)]/60" />
              <span className="w-3 h-3 rounded-xs bg-[var(--accent)]" />
              <span>Won</span>
            </div>
          </div>

          <div
            ref={heatScrollRef}
            className="overflow-x-auto pb-2"
            style={{ contain: 'layout style' }}
          >
            <div className="inline-block min-w-full">
              {/* Month + Year Header Row */}
              <div className="flex gap-1.5 pl-10 mb-1.5">
                {Array.from({ length: totalCols }, (_, col) => {
                  const label = colHeaders.get(col) ?? '';
                  const prevLabel = col > 0 ? colHeaders.get(col - 1) : '';
                  return (
                    <div
                      key={`hm-hdr-${col}`}
                      className="w-9 shrink-0 font-mono-num text-[9px] text-[var(--text-subtle)] truncate"
                    >
                      {label !== prevLabel ? label : `W${col + 1}`}
                    </div>
                  );
                })}
              </div>

              {/* 7 Weekday Rows */}
              <div ref={gridBodyRef} className="space-y-1.5">
                {ROW_LABELS.map((dayName, rowIdx) => (
                  <div key={dayName} className="flex items-center gap-1.5">
                    <div className="w-8.5 shrink-0 font-mono-num text-[10px] text-[var(--text-subtle)]">
                      {dayName}
                    </div>
                    {Array.from({ length: totalCols }, (_, colIdx) => {
                      const tile = heatmap.find(
                        (t) => t.week_col === colIdx && t.row === rowIdx
                      );
                      if (!tile) {
                        return <div key={`empty-${colIdx}-${rowIdx}`} className="w-9 h-9 shrink-0" />;
                      }
                      const isSelected = tile.day_index === selectedDayIdx;
                      return (
                        <button
                          key={tile.date}
                          data-heat-tile
                          type="button"
                          onClick={() => setSelectedDayIdx(tile.day_index)}
                          title={`Day ${tile.day_index} · ${tile.date} · ${tile.completion_pct}%`}
                          className={`w-9 h-9 shrink-0 rounded-lg flex flex-col items-center justify-center leading-none transition-[opacity,transform] duration-150 cursor-pointer ${getTileStyle(
                            tile
                          )} ${
                            isSelected
                              ? 'ring-2 ring-[var(--text-ink)] ring-offset-2 ring-offset-[var(--bg-surface)]'
                              : 'hover:opacity-85'
                          }`}
                        >
                          <span className="font-mono-num text-[10px]">
                            {tile.day_index}
                          </span>
                          <span className="text-[8px] opacity-80 mt-0.5">
                            {tile.date.slice(8)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Selected Day Inspector & Interactive Checklist */}
        <div className="lg:col-span-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-4 sm:p-6 shadow-[var(--shadow-card)] space-y-4">
          {selectedDay && (
            <>
              <div className="border-b border-[var(--border-stone)] pb-3 sm:pb-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-xs uppercase tracking-widest text-[var(--accent-text)]">
                    Day {selectedDay.day_index} of {challenge.total_days}
                  </span>
                  <span className="font-mono-num text-xs text-[var(--text-muted)]">
                    Week {selectedDay.week_number}
                  </span>
                </div>
                <h4 className="font-display text-xl sm:text-2xl font-bold mt-1">
                  {selectedDay.weekday_short}, {selectedDay.month_short} {selectedDay.day_of_month}, {selectedDay.year}
                </h4>
                <div className="mt-2 flex items-center gap-2 font-mono-num text-xs">
                  <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold">
                    {selectedDay.completion_pct}% Done
                  </span>
                  <span className="text-[var(--text-muted)]">
                    ({selectedDay.habits_done}/{selectedDay.habits_total} habits)
                  </span>
                </div>
              </div>

              {selectedDay.is_future ? (
                <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                  Scheduled for {selectedDay.date}. Unlocks on that date.
                </div>
              ) : (
                <div className="space-y-2 max-h-[260px] lg:max-h-none overflow-y-auto pr-1">
                  {challenge.habits
                    .slice()
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .map((h) => {
                    const checked = completedSet.has(`${h.id}_${selectedDay.day_index}`);
                    const locked =
                      challenge.strict_mode && selectedDay.day_index < activeDayIndex - 1;
                    return (
                      <div
                        key={h.id}
                        className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-[background-color,border-color,color] duration-150 ${
                          checked
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--text-ink)]'
                            : 'bg-[var(--bg-surface-muted)] border-[var(--border-stone)] text-[var(--text-muted)] hover:border-[var(--border-stone-strong)]'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => onToggleHabitDay(h.id, selectedDay.day_index)}
                          className={`flex-1 flex items-center gap-2.5 text-left text-xs min-w-0 ${
                            locked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 ${
                              checked
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                : 'border-[var(--border-stone-strong)] bg-[var(--bg-surface)]'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3 stroke-[2.5]" />}
                          </span>
                          <span className={`truncate ${checked ? 'line-through opacity-75' : 'text-[var(--text-ink)] font-medium'}`}>
                            {h.name}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono-num text-[10px]">
                            {h.category}
                          </span>
                          {challenge.habits.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onRemoveHabit(h.id)}
                              className="opacity-70 md:opacity-0 md:group-hover:opacity-100 p-1 rounded text-[var(--text-subtle)] hover:text-[var(--danger)] transition-opacity cursor-pointer"
                              title="Remove habit"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add Habit directly inside GitHub Heatmap view (matches Matrix feature parity + Custom label) */}
      <HabitQuickAdd
        totalDays={challenge.total_days}
        onAddHabit={onAddHabit}
        placeholder="Add another habit to this challenge heatmap..."
      />
    </div>
  );
});
