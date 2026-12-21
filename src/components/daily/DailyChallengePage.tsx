import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  LayoutGrid,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { DailyTask } from '../../types';
import { addDaysISO, formatDateISO } from '../../lib/storage';
import { sanitizeISODate, sanitizeText } from '../../lib/validation';
import { Button } from '../ui/Button';

interface DailyChallengePageProps {
  tasks: DailyTask[];
  tasksByDate: Map<string, DailyTask[]>;
  onAddTask: (date: string, title: string, tag?: string) => Promise<void>;
  onToggleTask: (id: string) => Promise<void>;
  onRenameTask: (id: string, title: string) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onCopyFromPreviousDay: (targetDate: string) => Promise<number>;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PRESET_TAGS = ['Focus', 'Health', 'Work', 'Personal'];

interface YearDayTile {
  date: string;
  month: number;
  dayOfMonth: number;
  weekCol: number;
  row: number; // 0=Mon..6=Sun
}

function buildYearGrid(year: number): {
  tiles: YearDayTile[];
  totalCols: number;
  monthColStarts: { month: number; label: string; col: number }[];
} {
  const jan1 = new Date(year, 0, 1);
  const startMonOffset = (jan1.getDay() + 6) % 7;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInYear = isLeap ? 366 : 365;

  const tiles: YearDayTile[] = [];
  const monthSeen = new Set<number>();
  const monthColStarts: { month: number; label: string; col: number }[] = [];

  for (let i = 0; i < daysInYear; i++) {
    const dt = new Date(year, 0, 1 + i);
    const iso = formatDateISO(dt);
    const row = (dt.getDay() + 6) % 7;
    const weekCol = Math.floor((startMonOffset + i) / 7);
    const month = dt.getMonth();

    if (!monthSeen.has(month)) {
      monthSeen.add(month);
      monthColStarts.push({ month, label: MONTH_NAMES[month], col: weekCol });
    }

    tiles.push({
      date: iso,
      month,
      dayOfMonth: dt.getDate(),
      weekCol,
      row,
    });
  }

  const totalCols = tiles.length > 0 ? tiles[tiles.length - 1].weekCol + 1 : 53;
  return { tiles, totalCols, monthColStarts };
}

function formatReadableDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString('en-US', { weekday: 'long' });
  const month = MONTH_FULL[m - 1] ?? '';
  return `${weekday}, ${month} ${d}, ${y}`;
}

export const DailyChallengePage: React.FC<DailyChallengePageProps> = React.memo(({
  tasks,
  tasksByDate,
  onAddTask,
  onToggleTask,
  onRenameTask,
  onDeleteTask,
  onCopyFromPreviousDay,
}) => {
  const todayISO = useMemo(() => formatDateISO(new Date()), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());
  const [calendarView, setCalendarView] = useState<'year' | 'month'>('year');

  const [newTitle, setNewTitle] = useState('');
  const [tagChoice, setTagChoice] = useState<string>('Focus');
  const [customTagInput, setCustomTagInput] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const yearGrid = useMemo(() => buildYearGrid(viewYear), [viewYear]);
  const yearScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (calendarView !== 'year') return;
    const el = yearScrollRef.current;
    if (!el) return;
    const tile = yearGrid.tiles.find((t) => t.date === selectedDate);
    if (!tile) return;
    const targetX = Math.max(0, tile.weekCol * 22 - el.clientWidth / 2);
    const id = window.setTimeout(() => {
      el.scrollTo({ left: targetX, behavior: 'auto' });
    }, 50);
    return () => window.clearTimeout(id);
  }, [calendarView, viewYear, selectedDate, yearGrid]);

  const selectedTasks = tasksByDate.get(selectedDate) ?? [];
  const selectedDoneCount = selectedTasks.filter((t) => t.completed).length;
  const selectedPct =
    selectedTasks.length > 0
      ? Math.round((selectedDoneCount / selectedTasks.length) * 100)
      : 0;

  // Compute summary stats across the displayed year
  const yearStats = useMemo(() => {
    const prefix = `${viewYear}-`;
    const yearTasks = tasks.filter((t) => t.date.startsWith(prefix));
    const done = yearTasks.filter((t) => t.completed).length;
    const activeDates = new Set(
      yearTasks.filter((t) => t.completed).map((t) => t.date)
    );

    let streak = 0;
    let cursor = todayISO;
    for (let i = 0; i < 366; i++) {
      const dayTasks = tasksByDate.get(cursor) ?? [];
      const anyDone = dayTasks.some((t) => t.completed);
      if (anyDone) {
        streak++;
      } else if (i === 0) {
        // Today still open
      } else {
        break;
      }
      cursor = addDaysISO(cursor, -1);
    }

    return {
      completedTasks: done,
      activeDays: activeDates.size,
      streak,
    };
  }, [tasks, tasksByDate, viewYear, todayISO]);

  // Month Calendar matrix (kept identical size as requested)
  const monthDays = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: ({ iso: string; day: number } | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: formatDateISO(new Date(viewYear, viewMonth, d)),
        day: d,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleSelectDate = (iso: string) => {
    const safeIso = sanitizeISODate(iso, todayISO);
    setSelectedDate(safeIso);
    const [y, m] = safeIso.split('-').map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = sanitizeText(newTitle, 200, '');
    if (!cleanedTitle) return;
    const finalTag =
      tagChoice === 'Custom'
        ? sanitizeText(customTagInput, 60, 'Custom')
        : tagChoice;
    await onAddTask(selectedDate, cleanedTitle, finalTag);
    setNewTitle('');
    if (tagChoice === 'Custom') setCustomTagInput('');
  };

  const getTileColorClass = (iso: string) => {
    const list = tasksByDate.get(iso) ?? [];
    if (list.length === 0) {
      return 'bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] hover:border-[var(--border-stone-strong)]';
    }
    const done = list.filter((t) => t.completed).length;
    if (done === 0) {
      return 'bg-[var(--amber-soft)] border border-[var(--amber)]/55 text-[var(--text-ink)]';
    }
    const ratio = done / list.length;
    if (ratio >= 0.9) return 'bg-[var(--accent)] border border-transparent text-white';
    if (ratio >= 0.5) return 'bg-[var(--accent)]/65 border border-transparent text-white';
    return 'bg-[var(--accent)]/35 border border-[var(--accent)]/40 text-[var(--text-ink)]';
  };

  const dateBadge =
    selectedDate === todayISO
      ? { label: 'Today', cls: 'bg-[var(--accent-soft)] text-[var(--accent-text)]' }
      : selectedDate > todayISO
      ? { label: 'Scheduled', cls: 'bg-[var(--amber-soft)] text-[var(--amber)]' }
      : { label: 'Past', cls: 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]' };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header + Stats */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-ink)]">
          Daily Challenge
        </h1>

        <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px] sm:text-xs">
          <div className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)]">
            <strong className="text-[var(--accent-text)]">{yearStats.completedTasks}</strong>{' '}
            <span className="text-[var(--text-muted)]">done in {viewYear}</span>
          </div>
          <div className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)]">
            <strong className="text-[var(--text-ink)]">{yearStats.activeDays}</strong>{' '}
            <span className="text-[var(--text-muted)]">active days</span>
          </div>
          <div className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)] inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[var(--amber)]" />
            <strong>{yearStats.streak}d</strong>{' '}
            <span className="text-[var(--text-muted)]">streak</span>
          </div>
        </div>
      </div>

      {/* Main Split: GitHub Calendar Heatmap (Left) + Selected Date Checklist (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Left: GitHub Heatmap Calendar */}
        <div className="lg:col-span-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-4 sm:p-6 shadow-[var(--shadow-card)] space-y-4 sm:space-y-5">
          {/* Calendar Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  calendarView === 'year'
                    ? setViewYear((y) => y - 1)
                    : setViewMonth((m) => {
                        if (m === 0) {
                          setViewYear((y) => y - 1);
                          return 11;
                        }
                        return m - 1;
                      })
                }
                className="p-1.5 rounded-lg border border-[var(--border-stone)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                aria-label="Previous"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="font-mono-num text-sm font-bold min-w-[96px] text-center">
                {calendarView === 'year'
                  ? viewYear
                  : `${MONTH_NAMES[viewMonth]} ${viewYear}`}
              </span>

              <button
                type="button"
                onClick={() =>
                  calendarView === 'year'
                    ? setViewYear((y) => y + 1)
                    : setViewMonth((m) => {
                        if (m === 11) {
                          setViewYear((y) => y + 1);
                          return 0;
                        }
                        return m + 1;
                      })
                }
                className="p-1.5 rounded-lg border border-[var(--border-stone)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                aria-label="Next"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleSelectDate(todayISO)}
                className="ml-1 px-2.5 py-1 rounded-lg font-mono-num text-[11px] font-semibold border border-[var(--border-stone)] bg-[var(--bg-surface-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              >
                Today
              </button>
            </div>

            {/* View Toggle */}
            <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs">
              <button
                type="button"
                onClick={() => setCalendarView('year')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  calendarView === 'year'
                    ? 'bg-[#111113] text-[#FAF9F7]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Year Heatmap</span>
              </button>
              <button
                type="button"
                onClick={() => setCalendarView('month')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  calendarView === 'month'
                    ? 'bg-[#111113] text-[#FAF9F7]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Month Grid</span>
              </button>
            </div>
          </div>

          {calendarView === 'year' ? (
            /* Larger Yearly Interactive GitHub Heatmap (17px tiles + 5px gap = 22px col pitch) */
            <div ref={yearScrollRef} className="overflow-x-auto pb-3">
              <div className="inline-block min-w-full py-1">
                {/* Month Axis Headers (36px left label + gap; 22px pitch) */}
                <div className="relative h-5 pl-9 mb-2">
                  {yearGrid.monthColStarts.map((m) => (
                    <button
                      key={m.month}
                      type="button"
                      onClick={() => {
                        setViewMonth(m.month);
                        setCalendarView('month');
                      }}
                      style={{ left: `${36 + m.col * 22}px` }}
                      className="absolute top-0 font-mono-num text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* 7 Weekday Rows × 53 Week Columns */}
                <div className="space-y-[5px]">
                  {WEEKDAYS.map((dayName, rowIdx) => (
                    <div key={dayName} className="flex items-center gap-[5px]">
                      <div className="w-8 shrink-0 font-mono-num text-[11px] text-[var(--text-subtle)]">
                        {rowIdx % 2 === 0 ? dayName : ''}
                      </div>
                      {Array.from({ length: yearGrid.totalCols }, (_, colIdx) => {
                        const tile = yearGrid.tiles.find(
                          (t) => t.weekCol === colIdx && t.row === rowIdx
                        );
                        if (!tile) {
                          return <div key={`empty-${colIdx}-${rowIdx}`} className="w-[17px] h-[17px] shrink-0" />;
                        }
                        const isSelected = tile.date === selectedDate;
                        const isToday = tile.date === todayISO;
                        const list = tasksByDate.get(tile.date) ?? [];
                        const done = list.filter((t) => t.completed).length;

                        return (
                          <button
                            key={tile.date}
                            type="button"
                            onClick={() => handleSelectDate(tile.date)}
                            title={`${tile.date} · ${
                              list.length === 0
                                ? 'No tasks — click to add'
                                : `${done}/${list.length} completed`
                            }`}
                            className={`w-[17px] h-[17px] shrink-0 rounded-[4px] transition-[transform,background-color,border-color] duration-150 cursor-pointer ${getTileColorClass(
                              tile.date
                            )} ${
                              isSelected
                                ? 'ring-2 ring-[var(--text-ink)] ring-offset-1 ring-offset-[var(--bg-surface)] scale-115 z-10'
                                : isToday
                                ? 'ring-1 ring-[var(--accent)]'
                                : 'hover:scale-110'
                            }`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Monthly Calendar Grid (unchanged clean size) */
            <div>
              <div className="grid grid-cols-7 gap-2 mb-2">
                {WEEKDAYS.map((w) => (
                  <div
                    key={w}
                    className="text-center font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-subtle)]"
                  >
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-2">
                {monthDays.map((cell, idx) => {
                  if (!cell) return <div key={`blank-${idx}`} className="aspect-square" />;
                  const list = tasksByDate.get(cell.iso) ?? [];
                  const done = list.filter((t) => t.completed).length;
                  const isSelected = cell.iso === selectedDate;
                  const isToday = cell.iso === todayISO;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => handleSelectDate(cell.iso)}
                      className={`aspect-square rounded-xl p-1.5 flex flex-col items-center justify-between transition-[transform,background-color,border-color] duration-150 cursor-pointer ${getTileColorClass(
                        cell.iso
                      )} ${
                        isSelected
                          ? 'ring-2 ring-[var(--text-ink)] ring-offset-2 ring-offset-[var(--bg-surface)]'
                          : isToday
                          ? 'ring-1 ring-[var(--accent)]'
                          : ''
                      }`}
                    >
                      <span className="font-mono-num text-xs font-semibold">
                        {cell.day}
                      </span>
                      {list.length > 0 && (
                        <span className="font-mono-num text-[9px] opacity-90">
                          {done}/{list.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="pt-3 border-t border-[var(--border-stone)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-[var(--text-muted)]">
            <span>Selected: {selectedDate}</span>
            <div className="flex items-center gap-2.5">
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-xs bg-[var(--bg-surface-muted)] border border-[var(--border-stone)]" /> Empty
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-xs bg-[var(--amber-soft)] border border-[var(--amber)]/55" /> Planned
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-xs bg-[var(--accent)]/40" /> Partial
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-xs bg-[var(--accent)]" /> Done
              </span>
            </div>
          </div>
        </div>

        {/* Right: Selected Date Habit & Task Checklist */}
        <div className="lg:col-span-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-5">
          {/* Date Header + Quick Nav */}
          <div className="border-b border-[var(--border-stone)] pb-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full font-mono-num text-[10px] uppercase font-semibold ${dateBadge.cls}`}
              >
                {dateBadge.label}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleSelectDate(addDaysISO(selectedDate, -1))}
                  className="p-1 rounded-md hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] cursor-pointer"
                  title="Previous Day"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && handleSelectDate(e.target.value)}
                  className="text-[11px] font-mono-num px-2 py-1 rounded-md bg-[var(--bg-surface-muted)] border border-[var(--border-stone)]"
                />
                <button
                  type="button"
                  onClick={() => handleSelectDate(addDaysISO(selectedDate, 1))}
                  className="p-1 rounded-md hover:bg-[var(--bg-surface-hover)] text-[var(--text-muted)] cursor-pointer"
                  title="Next Day"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <h3 className="font-display text-xl font-bold text-[var(--text-ink)]">
              {formatReadableDate(selectedDate)}
            </h3>

            {selectedTasks.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex justify-between font-mono-num text-[11px] text-[var(--text-muted)]">
                  <span>{selectedDoneCount} of {selectedTasks.length} done</span>
                  <span className="font-semibold text-[var(--accent-text)]">{selectedPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--border-stone)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
                    style={{ width: `${selectedPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Add Habit / Task Form (with Custom Tag Button) */}
          <form onSubmit={handleAddSubmit} className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={200}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={`Add habit or task for ${selectedDate.slice(5)}...`}
                className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone-strong)] focus:outline-none focus:border-[var(--accent)]"
              />
              <Button type="submit" variant="primary" size="sm">
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {[...PRESET_TAGS, 'Custom'].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTagChoice(tag)}
                    className={`px-2 py-0.5 rounded-md font-mono-num text-[10px] font-medium border cursor-pointer transition-colors ${
                      tagChoice === tag
                        ? 'bg-[#111113] text-[#FAF9F7] border-[#111113]'
                        : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)] border-[var(--border-stone)]'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onCopyFromPreviousDay(selectedDate)}
                title="Copy yesterday's tasks"
                className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer shrink-0"
              >
                <Copy className="w-3 h-3" />
                <span>Copy prev</span>
              </button>
            </div>

            {tagChoice === 'Custom' && (
              <input
                type="text"
                maxLength={60}
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                placeholder="Write custom label (e.g. Gym, Study)..."
                className="w-full px-3 py-1.5 text-xs rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--accent)] focus:outline-none"
                autoFocus
              />
            )}
          </form>

          {/* Task Checkboxes List */}
          <div className="space-y-2 max-h-[280px] sm:max-h-[380px] overflow-y-auto pr-1">
            {selectedTasks.length === 0 ? (
              <div className="py-8 px-4 rounded-xl border border-dashed border-[var(--border-stone-strong)] text-center text-xs text-[var(--text-muted)]">
                No tasks on {selectedDate}.
              </div>
            ) : (
              selectedTasks.map((task) => (
                <div
                  key={task.id}
                  className={`group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition-[background-color,border-color] duration-150 ${
                    task.completed
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/35'
                      : 'bg-[var(--bg-surface-muted)] border-[var(--border-stone)] hover:border-[var(--border-stone-strong)]'
                  }`}
                >
                  {editingId === task.id ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await onRenameTask(task.id, editingText);
                        setEditingId(null);
                      }}
                      className="flex-1 flex gap-1.5"
                    >
                      <input
                        autoFocus
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        onBlur={async () => {
                          await onRenameTask(task.id, editingText);
                          setEditingId(null);
                        }}
                        className="flex-1 px-2 py-1 text-xs rounded-md bg-[var(--bg-surface)] border border-[var(--accent)] focus:outline-none"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      className="flex-1 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                          task.completed
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'bg-[var(--bg-surface)] border-[var(--border-stone-strong)]'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </span>
                      <span
                        className={`text-xs font-medium truncate ${
                          task.completed
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-ink)]'
                        }`}
                      >
                        {task.title}
                      </span>
                    </button>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-stone)] text-[var(--text-subtle)] max-w-[82px] truncate">
                      {task.tag}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(task.id);
                        setEditingText(task.title);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer transition-opacity"
                      title="Edit task"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--text-subtle)] hover:text-[var(--danger)] cursor-pointer transition-opacity"
                      title="Delete task"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
