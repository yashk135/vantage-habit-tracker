import React, { useState } from 'react';
import { Plus, ShieldAlert, Trash2 } from 'lucide-react';
import type { CategoryName, Habit } from '../../types';
import { PRESET_HABIT_CATEGORIES } from '../../types';
import { formatDateISO } from '../../lib/storage';
import { sanitizeISODate, sanitizeText } from '../../lib/validation';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface DraftHabit {
  name: string;
  presetCategory: string;
  customCategory: string;
  target_goal: number;
  exempt_rest_days: boolean;
}

interface ChallengeFormProps {
  onSubmit: (data: {
    name: string;
    total_days: number;
    start_date: string;
    win_threshold: number;
    strict_mode: boolean;
    rest_weekdays: number[];
    habits: Omit<Habit, 'id' | 'challenge_id' | 'sort_order'>[];
  }) => Promise<void>;
  onCancel?: () => void;
}

const WEEKDAYS = [
  { idx: 0, label: 'Sun' },
  { idx: 1, label: 'Mon' },
  { idx: 2, label: 'Tue' },
  { idx: 3, label: 'Wed' },
  { idx: 4, label: 'Thu' },
  { idx: 5, label: 'Fri' },
  { idx: 6, label: 'Sat' },
];

const DAY_PRESETS = [21, 30, 60, 75, 100, 365];

export const ChallengeForm: React.FC<ChallengeFormProps> = ({
  onSubmit,
  onCancel,
}) => {
  const [name, setName] = useState('100-Day Discipline Challenge');
  const [totalDays, setTotalDays] = useState<number>(100);
  const [startDate, setStartDate] = useState<string>(() => formatDateISO(new Date()));
  const [winThreshold, setWinThreshold] = useState<number>(80);
  const [strictMode, setStrictMode] = useState<boolean>(false);
  const [restWeekdays, setRestWeekdays] = useState<number[]>([]);
  const [habits, setHabits] = useState<DraftHabit[]>([
    { name: 'Wake up early (No Snooze)', presetCategory: 'Body', customCategory: '', target_goal: 100, exempt_rest_days: false },
    { name: 'Deep Work / Study Session', presetCategory: 'Work', customCategory: '', target_goal: 90, exempt_rest_days: true },
    { name: 'Workout / Movement 45m', presetCategory: 'Health', customCategory: '', target_goal: 85, exempt_rest_days: true },
    { name: 'Read 20 Pages', presetCategory: 'Mind', customCategory: '', target_goal: 100, exempt_rest_days: false },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const updateDays = (nextDays: number) => {
    const clamped = Math.max(1, Math.min(3650, nextDays || 1));
    setTotalDays(clamped);
    setHabits((prev) =>
      prev.map((h) => ({
        ...h,
        target_goal: Math.min(
          clamped,
          Math.max(1, Math.round((h.target_goal / totalDays) * clamped) || clamped)
        ),
      }))
    );
  };

  const toggleRestDay = (idx: number) => {
    setRestWeekdays((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
    );
  };

  const addHabitRow = () => {
    setHabits((prev) => [
      ...prev,
      {
        name: '',
        presetCategory: 'Skill',
        customCategory: '',
        target_goal: totalDays,
        exempt_rest_days: false,
      },
    ]);
  };

  const removeHabitRow = (index: number) => {
    if (habits.length <= 1) return;
    setHabits((prev) => prev.filter((_, i) => i !== index));
  };

  const updateHabit = (index: number, patch: Partial<DraftHabit>) => {
    setHabits((prev) => prev.map((h, i) => (i === index ? { ...h, ...patch } : h)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validHabits = habits.filter((h) => sanitizeText(h.name, 120, '').length > 0);
    const cleanTitle = sanitizeText(name, 120, '');
    if (!cleanTitle || validHabits.length === 0) return;
    setSubmitting(true);
    try {
      await onSubmit({
        name: cleanTitle,
        total_days: Math.max(1, Math.min(3650, Math.round(totalDays || 1))),
        start_date: sanitizeISODate(startDate, formatDateISO(new Date())),
        win_threshold: Math.max(10, Math.min(100, Math.round(winThreshold || 80))),
        strict_mode: Boolean(strictMode),
        rest_weekdays: restWeekdays,
        habits: validHabits.slice(0, 100).map((h) => {
          const category: CategoryName =
            h.presetCategory === 'Custom'
              ? sanitizeText(h.customCategory, 60, 'Custom')
              : h.presetCategory;
          return {
            name: sanitizeText(h.name, 120, 'Habit'),
            category,
            target_goal: Math.min(totalDays, Math.max(1, Math.round(h.target_goal || totalDays))),
            exempt_rest_days: Boolean(h.exempt_rest_days),
          };
        }),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 sm:p-8 shadow-[var(--shadow-card)] space-y-7 max-w-5xl mx-auto"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-stone)] pb-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-ink)]">
            New N-Day Challenge
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Set duration, start date, and daily habits.
          </p>
        </div>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>

      {/* Challenge Title & Start Date */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Input
          label="Challenge Title"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. 100-Day Monk Mode"
          required
        />

        <Input
          label="Start Date"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          required
        />
      </div>

      {/* Days Picker + Win Threshold */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase block">
            Number of Days
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {DAY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => updateDays(preset)}
                className={`px-3 py-1.5 rounded-lg font-mono-num text-xs border transition-colors cursor-pointer ${
                  totalDays === preset
                    ? 'bg-[#111113] text-[#FAF9F7] border-[#111113]'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)] border-[var(--border-stone)] hover:text-[var(--text-ink)]'
                }`}
              >
                {preset}d
              </button>
            ))}
          </div>
          <input
            type="number"
            min={1}
            max={3650}
            value={totalDays}
            onChange={(e) => updateDays(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 text-sm font-mono-num rounded-xl bg-[var(--bg-surface)] text-[var(--text-ink)] border border-[var(--border-stone-strong)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase">
              Daily Win Threshold
            </label>
            <span className="font-mono-num text-sm font-semibold text-[var(--accent-text)]">
              ≥ {winThreshold}%
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={100}
            step={5}
            value={winThreshold}
            onChange={(e) => setWinThreshold(Number(e.target.value))}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
          <p className="text-xs text-[var(--text-muted)]">
            Completing ≥ {winThreshold}% marks the day as Won.
          </p>
        </div>
      </div>

      {/* Rules: Rest Days & Strict Mode */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)]">
        <div className="space-y-2">
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
            Optional Rest Weekdays
          </div>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((w) => {
              const active = restWeekdays.includes(w.idx);
              return (
                <button
                  key={w.idx}
                  type="button"
                  onClick={() => toggleRestDay(w.idx)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono-num border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-stone)]'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={strictMode}
            onChange={(e) => setStrictMode(e.target.checked)}
            className="mt-1 accent-[var(--accent)]"
          />
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-ink)]">
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--amber)]" />
              <span>Strict Mode (Lock Past Days)</span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Prevent editing days older than yesterday.
            </p>
          </div>
        </label>
      </div>

      {/* Habits List with Custom Category Writer */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--text-ink)]">
            Habits ({habits.length})
          </h3>
          <Button type="button" variant="secondary" size="sm" onClick={addHabitRow}>
            <Plus className="w-3.5 h-3.5" />
            <span>Add Habit</span>
          </Button>
        </div>

        <div className="space-y-2.5">
          {habits.map((h, idx) => {
            const isCustom = h.presetCategory === 'Custom';
            return (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)]"
              >
                <div className={isCustom ? 'sm:col-span-4' : 'sm:col-span-5'}>
                  <input
                    type="text"
                    value={h.name}
                    onChange={(e) => updateHabit(idx, { name: e.target.value })}
                    placeholder={`Habit #${idx + 1}`}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--bg-surface)] border border-[var(--border-stone-strong)] focus:outline-none focus:border-[var(--accent)]"
                    required
                  />
                </div>

                <div className={isCustom ? 'sm:col-span-4 flex gap-1.5' : 'sm:col-span-3'}>
                  <select
                    value={h.presetCategory}
                    onChange={(e) =>
                      updateHabit(idx, { presetCategory: e.target.value })
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg bg-[var(--bg-surface)] border border-[var(--border-stone-strong)] focus:outline-none"
                  >
                    {PRESET_HABIT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="Custom">Custom</option>
                  </select>
                  {isCustom && (
                    <input
                      type="text"
                      value={h.customCategory}
                      onChange={(e) =>
                        updateHabit(idx, { customCategory: e.target.value })
                      }
                      placeholder="Custom tag..."
                      className="w-full px-2.5 py-2 text-xs rounded-lg bg-[var(--bg-surface)] border border-[var(--accent)] focus:outline-none"
                    />
                  )}
                </div>

                <div className="sm:col-span-2 flex items-center gap-1.5">
                  <span className="text-[11px] text-[var(--text-muted)]">Goal:</span>
                  <input
                    type="number"
                    min={1}
                    max={totalDays}
                    value={h.target_goal}
                    onChange={(e) =>
                      updateHabit(idx, { target_goal: Number(e.target.value) })
                    }
                    className="w-full px-2 py-2 text-xs font-mono-num rounded-lg bg-[var(--bg-surface)] border border-[var(--border-stone-strong)]"
                  />
                </div>

                <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                  <label className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={h.exempt_rest_days}
                      onChange={(e) =>
                        updateHabit(idx, { exempt_rest_days: e.target.checked })
                      }
                      className="accent-[var(--accent)]"
                    />
                    <span>Rest</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => removeHabitRow(idx)}
                    disabled={habits.length <= 1}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] disabled:opacity-30 cursor-pointer"
                    aria-label="Remove habit"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--border-stone)]">
        <Button type="submit" variant="primary" size="lg" disabled={submitting}>
          {submitting
            ? 'Creating...'
            : `Create ${totalDays}-Day Challenge`}
        </Button>
      </div>
    </form>
  );
};
