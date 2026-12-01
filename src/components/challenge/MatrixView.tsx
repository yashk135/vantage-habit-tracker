import React, { useMemo, useRef } from 'react';
import { Check, Lock, Trash2 } from 'lucide-react';
import type {
  CategoryName,
  Challenge,
  DailyLog,
  DayAnalysis,
  HabitStats,
  WeekSummary,
} from '../../types';
import { buildCompletedSet } from '../../lib/analytics';
import { WeekDonutStrip } from './WeekDonutStrip';
import { HabitQuickAdd } from './HabitQuickAdd';

// Soft, refined week band headers (zero harsh saturation)
const WEEK_BAND_COLORS = [
  'bg-[#6B8F74]/14 text-[var(--text-ink)]',
  'bg-[#647B8C]/14 text-[var(--text-ink)]',
  'bg-[#96836B]/14 text-[var(--text-ink)]',
  'bg-[#7D7188]/14 text-[var(--text-ink)]',
  'bg-[#78716C]/14 text-[var(--text-ink)]',
];

interface MatrixViewProps {
  challenge: Challenge;
  days: DayAnalysis[];
  weeks: WeekSummary[];
  habitStats: HabitStats[];
  logs: DailyLog[];
  activeDayIndex: number;
  onToggle: (habitId: string, dayIndex: number) => void;
  onAddHabit: (habit: {
    name: string;
    category: CategoryName;
    target_goal: number;
    exempt_rest_days: boolean;
  }) => Promise<void>;
  onRemoveHabit: (habitId: string) => Promise<void>;
}

export const MatrixView: React.FC<MatrixViewProps> = ({
  challenge,
  days,
  weeks,
  habitStats,
  logs,
  activeDayIndex,
  onToggle,
  onAddHabit,
  onRemoveHabit,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const completedSet = useMemo(() => buildCompletedSet(logs), [logs]);

  // Group month+year runs across columns cleanly
  const monthSpans = useMemo(() => {
    const spans: { label: string; count: number }[] = [];
    for (const d of days) {
      const label = `${d.month_short.toUpperCase()} ${d.year}`;
      if (spans.length > 0 && spans[spans.length - 1].label === label) {
        spans[spans.length - 1].count++;
      } else {
        spans.push({ label, count: 1 });
      }
    }
    return spans;
  }, [days]);

  const jumpToWeek = (weekNumber: number) => {
    if (!scrollRef.current) return;
    const colOffset = (weekNumber - 1) * 7 * 40;
    scrollRef.current.scrollTo({ left: colOffset, behavior: 'smooth' });
  };

  return (
    <div className="space-y-4">
      {/* Per-Week Donut Rings Strip */}
      <WeekDonutStrip weeks={weeks} onJumpToWeek={jumpToWeek} />

      {/* Spreadsheet Matrix Card */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] shadow-[var(--shadow-card)] overflow-hidden">
        <div ref={scrollRef} className="overflow-x-auto">
          <table className="border-collapse w-max min-w-full text-xs">
            <thead>
              {/* Row 1: Month & Year Headers */}
              <tr className="border-b border-[var(--border-stone)] bg-[var(--bg-surface-muted)]">
                <th
                  rowSpan={4}
                  className="sticky left-0 z-20 bg-[var(--bg-surface-muted)] border-r border-[var(--border-stone)] px-4 py-3 text-left min-w-[210px] align-bottom"
                >
                  <div className="font-mono-num text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                    Daily Protocol
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-ink)] mt-0.5">
                    Habits ({challenge.habits.length})
                  </div>
                </th>

                {monthSpans.map((m, idx) => (
                  <th
                    key={`${m.label}-${idx}`}
                    colSpan={m.count}
                    className="border-r border-[var(--border-stone)] px-2 py-1.5 text-left font-mono-num text-[10px] uppercase tracking-widest text-[var(--text-muted)]"
                  >
                    {m.label}
                  </th>
                ))}

                {/* Sticky Right Summary Columns */}
                <th
                  rowSpan={4}
                  className="sticky right-0 z-20 bg-[var(--bg-surface-muted)] border-l border-[var(--border-stone)] px-4 py-3 text-left min-w-[170px] align-bottom"
                >
                  <div className="font-mono-num text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                    Analytics
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-ink)] mt-0.5">
                    Progress / Streak
                  </div>
                </th>
              </tr>

              {/* Row 2: Week Blocks */}
              <tr className="border-b border-[var(--border-stone)]">
                {weeks.map((w) => (
                  <th
                    key={w.week_number}
                    colSpan={w.days.length}
                    className={`border-r border-[var(--border-stone)] px-2 py-1.5 text-center font-mono-num text-[10px] font-semibold tracking-wider uppercase ${
                      WEEK_BAND_COLORS[w.color_token]
                    }`}
                  >
                    {w.label} ({w.completion_pct}%)
                  </th>
                ))}
              </tr>

              {/* Row 3: Day Numbers (1..N) */}
              <tr className="border-b border-[var(--border-stone)] bg-[var(--bg-surface)]">
                {days.map((d) => (
                  <th
                    key={`dn-${d.day_index}`}
                    className={`w-10 min-w-[40px] border-r border-[var(--border-stone)] py-1 text-center font-mono-num text-[10px] ${
                      d.day_index === activeDayIndex
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-bold'
                        : 'text-[var(--text-subtle)] font-normal'
                    }`}
                  >
                    {d.day_index}
                  </th>
                ))}
              </tr>

              {/* Row 4: Date + Weekday */}
              <tr className="border-b border-[var(--border-stone-strong)] bg-[var(--bg-surface)]">
                {days.map((d) => (
                  <th
                    key={`dt-${d.day_index}`}
                    title={d.date}
                    className={`w-10 min-w-[40px] border-r border-[var(--border-stone)] py-1.5 text-center leading-tight ${
                      d.day_index === activeDayIndex
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : d.is_rest_day
                        ? 'bg-[var(--bg-surface-muted)] text-[var(--text-subtle)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <div className="font-mono-num text-[10px] font-semibold">
                      {d.day_of_month}
                    </div>
                    <div className="text-[9px] font-normal">
                      {d.weekday_short.slice(0, 2)}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {habitStats.map((stat) => {
                const h = stat.habit;
                return (
                  <tr
                    key={h.id}
                    className="border-b border-[var(--border-stone)] hover:bg-[var(--bg-surface-muted)]/60 transition-colors group"
                  >
                    {/* Sticky Left Habit Title */}
                    <td className="sticky left-0 z-10 bg-[var(--bg-surface)] group-hover:bg-[var(--bg-surface-muted)] border-r border-[var(--border-stone)] px-4 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-ink)] truncate max-w-[160px]" title={h.name}>
                            {h.name}
                          </div>
                          <div className="font-mono-num text-[10px] text-[var(--text-subtle)]">
                            {h.category} · Goal {h.target_goal}d
                          </div>
                        </div>
                        {challenge.habits.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onRemoveHabit(h.id)}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--text-subtle)] hover:text-[var(--danger)] transition-opacity cursor-pointer"
                            title="Delete habit"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Interactive Day Checkboxes */}
                    {days.map((d) => {
                      const checked = completedSet.has(`${h.id}_${d.day_index}`);
                      const isLocked =
                        challenge.strict_mode && d.day_index < activeDayIndex - 1;
                      const exempt = d.is_rest_day && h.exempt_rest_days;

                      return (
                        <td
                          key={`${h.id}_${d.day_index}`}
                          className={`border-r border-[var(--border-stone)] p-1 text-center ${
                            d.day_index === activeDayIndex
                              ? 'bg-[var(--accent-soft)]/45'
                              : d.is_rest_day
                              ? 'bg-[var(--bg-surface-muted)]/70'
                              : ''
                          }`}
                        >
                          <button
                            type="button"
                            disabled={isLocked || d.is_future}
                            onClick={() => onToggle(h.id, d.day_index)}
                            title={`Day ${d.day_index} (${d.date}) — ${h.name}`}
                            className={`w-6 h-6 mx-auto rounded-md flex items-center justify-center border transition-all ${
                              checked
                                ? 'bg-[var(--accent)] border-[var(--accent)] text-white shadow-2xs'
                                : exempt
                                ? 'bg-transparent border-dashed border-[var(--border-stone-strong)] text-[var(--text-subtle)]'
                                : d.is_future
                                ? 'bg-transparent border-[var(--border-stone)]/60 opacity-45 cursor-not-allowed'
                                : isLocked
                                ? 'bg-[var(--bg-surface-muted)] border-[var(--border-stone)] opacity-60 cursor-not-allowed'
                                : 'bg-[var(--bg-surface)] border-[var(--border-stone-strong)] hover:border-[var(--accent)] cursor-pointer'
                            }`}
                          >
                            {checked ? (
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            ) : isLocked ? (
                              <Lock className="w-2.5 h-2.5 text-[var(--text-subtle)]" />
                            ) : null}
                          </button>
                        </td>
                      );
                    })}

                    {/* Sticky Right Progress + Streak Summary */}
                    <td className="sticky right-0 z-10 bg-[var(--bg-surface)] group-hover:bg-[var(--bg-surface-muted)] border-l border-[var(--border-stone)] px-4 py-2">
                      <div className="flex items-center justify-between gap-2 font-mono-num text-[11px]">
                        <span className="font-semibold text-[var(--text-ink)]">
                          {stat.completed_count}/{stat.goal}
                        </span>
                        <span className="text-[var(--accent-text)] font-semibold">
                          {stat.completion_pct}%
                        </span>
                        <span className="text-[var(--amber)]">
                          {stat.longest_streak}d🔥
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--border-stone)] mt-1 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
                          style={{ width: `${stat.completion_pct}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}

              {/* Footer Row: Per-Day Completion % */}
              <tr className="bg-[var(--bg-surface-muted)] border-t border-[var(--border-stone-strong)] font-mono-num text-[10px]">
                <td className="sticky left-0 z-10 bg-[var(--bg-surface-muted)] border-r border-[var(--border-stone)] px-4 py-2.5 font-semibold text-[var(--text-muted)] uppercase">
                  Daily Score
                </td>
                {days.map((d) => (
                  <td
                    key={`score-${d.day_index}`}
                    className={`border-r border-[var(--border-stone)] py-2 text-center ${
                      d.is_future
                        ? 'text-[var(--text-subtle)]'
                        : d.status === 'won'
                        ? 'text-[var(--accent-text)] font-semibold'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {d.is_future ? '—' : `${d.completion_pct}%`}
                  </td>
                ))}
                <td className="sticky right-0 z-10 bg-[var(--bg-surface-muted)] border-l border-[var(--border-stone)] px-4 py-2 text-[var(--text-muted)]">
                  Target ≥ {challenge.win_threshold}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Habit Directly to Ongoing Matrix (Supports Custom Category Label) */}
      <HabitQuickAdd
        totalDays={challenge.total_days}
        onAddHabit={onAddHabit}
        placeholder="Add another habit to this challenge matrix..."
      />
    </div>
  );
};
