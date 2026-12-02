import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  Lock,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import {
  PRESET_HABIT_CATEGORIES,
  type CategoryName,
  type Challenge,
  type DailyLog,
  type DayAnalysis,
  type Habit,
  type HabitStats,
  type WeekSummary,
} from '../../types';
import { buildCompletedSet } from '../../lib/analytics';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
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
  onUpdateHabit: (
    habitId: string,
    patch: {
      name: string;
      category: CategoryName;
      target_goal: number;
      exempt_rest_days: boolean;
    }
  ) => Promise<void>;
  onReorderHabit: (habitId: string, direction: 'up' | 'down') => Promise<void>;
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
  onUpdateHabit,
  onReorderHabit,
  onRemoveHabit,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [habitFilter, setHabitFilter] = useState('');
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [editName, setEditName] = useState('');
  const [editPreset, setEditPreset] = useState<string>('Skill');
  const [editCustomCat, setEditCustomCat] = useState('');
  const [editGoalStr, setEditGoalStr] = useState<string>(
    String(challenge.total_days)
  );
  const [editExemptRest, setEditExemptRest] = useState<boolean>(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditModal = (h: Habit) => {
    setEditingHabit(h);
    setEditName(h.name);
    if (PRESET_HABIT_CATEGORIES.includes(h.category)) {
      setEditPreset(h.category);
      setEditCustomCat('');
    } else {
      setEditPreset('Custom');
      setEditCustomCat(h.category);
    }
    setEditGoalStr(String(h.target_goal || challenge.total_days));
    setEditExemptRest(Boolean(h.exempt_rest_days));
  };

  const closeEditModal = () => {
    setEditingHabit(null);
    setSavingEdit(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHabit) return;
    const trimmed = editName.trim();
    if (!trimmed) return;
    const category =
      editPreset === 'Custom' ? editCustomCat.trim() || 'Custom' : editPreset;
    const parsedGoal = Number.parseInt(editGoalStr, 10);
    const clampedGoal = Number.isFinite(parsedGoal)
      ? Math.max(1, Math.min(challenge.total_days, parsedGoal))
      : challenge.total_days;
    setSavingEdit(true);
    try {
      await onUpdateHabit(editingHabit.id, {
        name: trimmed,
        category,
        target_goal: clampedGoal,
        exempt_rest_days: editExemptRest,
      });
      closeEditModal();
    } finally {
      setSavingEdit(false);
    }
  };

  const completedSet = useMemo(() => buildCompletedSet(logs), [logs]);

  const filteredHabitStats = useMemo(() => {
    const q = habitFilter.trim().toLowerCase();
    if (!q) return habitStats;
    return habitStats.filter(
      (s) =>
        s.habit.name.toLowerCase().includes(q) ||
        s.habit.category.toLowerCase().includes(q)
    );
  }, [habitStats, habitFilter]);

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

  const jumpToDay = (dayIndex: number, smooth = true) => {
    if (!scrollRef.current) return;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const colWidth = isMobile ? 38 : 40;
    const targetLeft = Math.max(0, (dayIndex - (isMobile ? 2 : 3)) * colWidth);
    scrollRef.current.scrollTo({
      left: targetLeft,
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  const jumpToWeek = (weekNumber: number) => {
    if (!scrollRef.current) return;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const colWidth = isMobile ? 38 : 40;
    const colOffset = (weekNumber - 1) * 7 * colWidth;
    scrollRef.current.scrollTo({ left: colOffset, behavior: 'smooth' });
  };

  // On mobile viewports, automatically focus Today's checkboxes instead of stale Day 1
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      const id = window.setTimeout(() => jumpToDay(activeDayIndex, false), 60);
      return () => window.clearTimeout(id);
    }
  }, [challenge.id, activeDayIndex]);

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Per-Week Donut Rings Strip */}
      <WeekDonutStrip weeks={weeks} onJumpToWeek={jumpToWeek} />

      {/* Spreadsheet Matrix Card */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] shadow-[var(--shadow-card)] overflow-hidden">
        {/* Mobile Quick Jump & Anti-Doomscroll Habit Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-stone)] bg-[var(--bg-surface-muted)] md:hidden">
          <button
            type="button"
            onClick={() => jumpToDay(activeDayIndex)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] font-mono-num text-[11px] font-semibold cursor-pointer"
          >
            <Calendar className="w-3 h-3" />
            <span>Today (D{activeDayIndex})</span>
          </button>

          {challenge.habits.length > 5 && (
            <div className="relative flex-1 max-w-[175px]">
              <Search className="w-3 h-3 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={habitFilter}
                onChange={(e) => setHabitFilter(e.target.value)}
                placeholder="Filter habits..."
                className="w-full pl-7 pr-2 py-1 text-[11px] rounded-lg bg-[var(--bg-surface)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          )}
        </div>

        <div
          ref={scrollRef}
          className="overflow-auto max-h-[54vh] md:max-h-none"
        >
          <table className="border-collapse w-max min-w-full text-xs">
            <thead className="sticky top-0 z-20 bg-[var(--bg-surface)]">
              {/* Row 1: Month & Year Headers */}
              <tr className="border-b border-[var(--border-stone)] bg-[var(--bg-surface-muted)]">
                <th
                  rowSpan={4}
                  className="sticky left-0 z-30 bg-[var(--bg-surface-muted)] border-r border-[var(--border-stone)] px-2.5 py-2 md:px-4 md:py-3 text-left min-w-[132px] max-w-[132px] md:min-w-[235px] md:max-w-none align-bottom"
                >
                  <div className="font-mono-num text-[9px] md:text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                    Daily Protocol
                  </div>
                  <div className="text-xs md:text-sm font-semibold text-[var(--text-ink)] mt-0.5">
                    Habits ({filteredHabitStats.length})
                  </div>
                </th>

                {monthSpans.map((m, idx) => (
                  <th
                    key={`${m.label}-${idx}`}
                    colSpan={m.count}
                    className="border-r border-[var(--border-stone)] px-2 py-1 md:py-1.5 text-left font-mono-num text-[10px] uppercase tracking-widest text-[var(--text-muted)]"
                  >
                    {m.label}
                  </th>
                ))}

                {/* Sticky Right Summary Columns (Hidden on small mobile screens so checkboxes remain visible) */}
                <th
                  rowSpan={4}
                  className="hidden md:table-cell sticky right-0 z-30 bg-[var(--bg-surface-muted)] border-l border-[var(--border-stone)] px-4 py-3 text-left min-w-[170px] align-bottom"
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
              <tr className="border-b border-[var(--border-stone)] bg-[var(--bg-surface)]">
                {weeks.map((w) => (
                  <th
                    key={w.week_number}
                    colSpan={w.days.length}
                    className={`border-r border-[var(--border-stone)] px-2 py-1 md:py-1.5 text-center font-mono-num text-[10px] font-semibold tracking-wider uppercase ${WEEK_BAND_COLORS[w.color_token]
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
                    className={`w-[38px] min-w-[38px] md:w-10 md:min-w-[40px] border-r border-[var(--border-stone)] py-1 text-center font-mono-num text-[10px] ${d.day_index === activeDayIndex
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
                    className={`w-[38px] min-w-[38px] md:w-10 md:min-w-[40px] border-r border-[var(--border-stone)] py-1 md:py-1.5 text-center leading-tight ${d.day_index === activeDayIndex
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
              {filteredHabitStats.map((stat, idx) => {
                const h = stat.habit;
                const canReorder = !habitFilter.trim() && filteredHabitStats.length > 1;
                return (
                  <tr
                    key={h.id}
                    className="border-b border-[var(--border-stone)] hover:bg-[var(--bg-surface-muted)]/60 transition-colors group"
                  >
                    {/* Sticky Left Habit Title + Inline Edit & Reorder */}
                    <td className="sticky left-0 z-10 bg-[var(--bg-surface)] group-hover:bg-[var(--bg-surface-muted)] border-r border-[var(--border-stone)] px-2.5 py-2 md:px-4 md:py-2.5 max-w-[132px] md:max-w-none">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-1 md:gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(h)}
                            className="block w-full text-left font-medium text-[11px] md:text-xs leading-snug text-[var(--text-ink)] hover:text-[var(--accent-text)] transition-colors line-clamp-2 md:line-clamp-none md:truncate md:max-w-[155px] cursor-pointer"
                            title={`Edit "${h.name}"`}
                          >
                            {h.name}
                          </button>
                          {/* Mobile inline compact metrics (since Analytics column is hidden on < md) */}
                          <div className="md:hidden font-mono-num text-[9px] text-[var(--text-subtle)] mt-0.5 flex items-center gap-1 whitespace-nowrap">
                            <span className="truncate max-w-[54px]">{h.category}</span>
                            <span>·</span>
                            <span className="text-[var(--accent-text)] font-semibold">
                              {stat.completion_pct}%
                            </span>
                            <span>·</span>
                            <span>{stat.longest_streak}d</span>
                          </div>
                          {/* Desktop original subtitle */}
                          <div className="hidden md:block font-mono-num text-[10px] text-[var(--text-subtle)]">
                            {h.category} · Goal {h.target_goal}d
                            {h.exempt_rest_days ? ' · Rest exempt' : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity shrink-0">
                          {challenge.habits.length > 1 && (
                            <>
                              <button
                                type="button"
                                disabled={!canReorder || idx === 0}
                                onClick={() => void onReorderHabit(h.id, 'up')}
                                className="p-0.5 md:p-1 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                                aria-label={`Move ${h.name} up`}
                                title={
                                  canReorder
                                    ? 'Move habit up'
                                    : 'Clear filter to reorder'
                                }
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  !canReorder || idx === filteredHabitStats.length - 1
                                }
                                onClick={() => void onReorderHabit(h.id, 'down')}
                                className="p-0.5 md:p-1 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                                aria-label={`Move ${h.name} down`}
                                title={
                                  canReorder
                                    ? 'Move habit down'
                                    : 'Clear filter to reorder'
                                }
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(h)}
                            className="p-0.5 md:p-1 rounded text-[var(--text-subtle)] hover:text-[var(--accent-text)] cursor-pointer"
                            aria-label={`Edit ${h.name}`}
                            title="Edit habit details"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          {challenge.habits.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onRemoveHabit(h.id)}
                              className="p-0.5 md:p-1 rounded text-[var(--text-subtle)] hover:text-[var(--danger)] cursor-pointer"
                              aria-label={`Delete ${h.name}`}
                              title="Delete habit"
                            >
                              <Trash2 className="w-3 h-3 md:w-3.5 md:h-3.5" />
                            </button>
                          )}
                        </div>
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
                          className={`border-r border-[var(--border-stone)] p-1 text-center ${d.day_index === activeDayIndex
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
                            className={`w-6 h-6 mx-auto rounded-md flex items-center justify-center border transition-all ${checked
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

                    {/* Sticky Right Progress + Streak Summary (Desktop >= md) */}
                    <td className="hidden md:table-cell sticky right-0 z-10 bg-[var(--bg-surface)] group-hover:bg-[var(--bg-surface-muted)] border-l border-[var(--border-stone)] px-4 py-2">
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
                <td className="sticky left-0 z-10 bg-[var(--bg-surface-muted)] border-r border-[var(--border-stone)] px-2.5 md:px-4 py-2 md:py-2.5 font-semibold text-[var(--text-muted)] uppercase">
                  Daily Score
                </td>
                {days.map((d) => (
                  <td
                    key={`score-${d.day_index}`}
                    className={`border-r border-[var(--border-stone)] py-2 text-center ${d.is_future
                      ? 'text-[var(--text-subtle)]'
                      : d.status === 'won'
                        ? 'text-[var(--accent-text)] font-semibold'
                        : 'text-[var(--text-muted)]'
                      }`}
                  >
                    {d.is_future ? '—' : `${d.completion_pct}%`}
                  </td>
                ))}
                <td className="hidden md:table-cell sticky right-0 z-10 bg-[var(--bg-surface-muted)] border-l border-[var(--border-stone)] px-4 py-2 text-[var(--text-muted)]">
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
        placeholder="Add habit to this challenge..."
      />

      {/* Inline Edit Habit Modal */}
      <Modal
        open={Boolean(editingHabit)}
        onClose={closeEditModal}
        title="Edit Habit"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label
              htmlFor="edit-habit-name"
              className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
            >
              Habit Name
            </label>
            <input
              id="edit-habit-name"
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="e.g. Read 25 Pages"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
              autoFocus
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-habit-category"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Category
              </label>
              <select
                id="edit-habit-category"
                value={editPreset}
                onChange={(e) => setEditPreset(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-medium rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
              >
                {PRESET_HABIT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="Custom">Custom</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-habit-goal"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Target Goal (of {challenge.total_days}d)
              </label>
              <input
                id="edit-habit-goal"
                type="number"
                min={1}
                max={challenge.total_days}
                value={editGoalStr}
                onChange={(e) => setEditGoalStr(e.target.value)}
                onBlur={() => {
                  const parsed = Number.parseInt(editGoalStr, 10);
                  const safe = Number.isFinite(parsed)
                    ? Math.max(1, Math.min(challenge.total_days, parsed))
                    : challenge.total_days;
                  setEditGoalStr(String(safe));
                }}
                className="w-full px-3 py-2.5 text-sm font-mono-num rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          {editPreset === 'Custom' && (
            <div>
              <label
                htmlFor="edit-habit-custom-cat"
                className="block text-xs font-medium text-[var(--text-muted)] mb-1.5"
              >
                Custom Category Label
              </label>
              <input
                id="edit-habit-custom-cat"
                type="text"
                value={editCustomCat}
                onChange={(e) => setEditCustomCat(e.target.value)}
                placeholder="e.g. Sprint, Career, Deep Work"
                className="w-full px-3.5 py-2 text-sm rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--accent)] focus:outline-none"
              />
            </div>
          )}

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={editExemptRest}
              onChange={(e) => setEditExemptRest(e.target.checked)}
              className="mt-0.5 accent-[var(--accent)]"
            />
            <div>
              <div className="font-semibold text-[var(--text-ink)]">
                Exempt on scheduled rest days
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Optional on rest days — skipping won&apos;t hurt your daily score percentage.
              </div>
            </div>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={closeEditModal}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={savingEdit || !editName.trim()}
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
