import React, { useEffect, useState } from 'react';
import {
  PRESET_HABIT_CATEGORIES,
  type CategoryName,
  type Habit,
} from '../../types';
import { sanitizeText } from '../../lib/validation';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface EditHabitModalProps {
  habit: Habit | null;
  totalDays: number;
  onClose: () => void;
  onSave: (
    habitId: string,
    patch: {
      name: string;
      category: CategoryName;
      target_goal: number;
      exempt_rest_days: boolean;
    }
  ) => Promise<void>;
}

export const EditHabitModal: React.FC<EditHabitModalProps> = ({
  habit,
  totalDays,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [preset, setPreset] = useState<string>('Skill');
  const [customCat, setCustomCat] = useState('');
  const [goalStr, setGoalStr] = useState<string>(String(totalDays));
  const [exemptRest, setExemptRest] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!habit) return;
    setName(habit.name);
    if (PRESET_HABIT_CATEGORIES.includes(habit.category)) {
      setPreset(habit.category);
      setCustomCat('');
    } else {
      setPreset('Custom');
      setCustomCat(habit.category);
    }
    setGoalStr(String(habit.target_goal || totalDays));
    setExemptRest(Boolean(habit.exempt_rest_days));
    setSaving(false);
  }, [habit, totalDays]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habit) return;
    const trimmed = sanitizeText(name, 120, '');
    if (!trimmed) return;
    const category =
      preset === 'Custom' ? sanitizeText(customCat, 60, 'Custom') : preset;
    const parsedGoal = Number.parseInt(goalStr, 10);
    const clampedGoal = Number.isFinite(parsedGoal)
      ? Math.max(1, Math.min(totalDays, parsedGoal))
      : totalDays;

    setSaving(true);
    try {
      await onSave(habit.id, {
        name: trimmed,
        category,
        target_goal: clampedGoal,
        exempt_rest_days: exemptRest,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(habit)}
      onClose={onClose}
      title="Edit Habit"
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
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
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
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
              Target Goal (of {totalDays}d)
            </label>
            <input
              id="edit-habit-goal"
              type="number"
              min={1}
              max={totalDays}
              value={goalStr}
              onChange={(e) => setGoalStr(e.target.value)}
              onBlur={() => {
                const parsed = Number.parseInt(goalStr, 10);
                const safe = Number.isFinite(parsed)
                  ? Math.max(1, Math.min(totalDays, parsed))
                  : totalDays;
                setGoalStr(String(safe));
              }}
              className="w-full px-3 py-2.5 text-sm font-mono-num rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        {preset === 'Custom' && (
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
              maxLength={60}
              value={customCat}
              onChange={(e) => setCustomCat(e.target.value)}
              placeholder="e.g. Sprint, Career, Deep Work"
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--accent)] focus:outline-none"
            />
          </div>
        )}

        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={exemptRest}
            onChange={(e) => setExemptRest(e.target.checked)}
            className="mt-0.5 accent-[var(--accent)]"
          />
          <div>
            <div className="font-semibold text-[var(--text-ink)]">
              Exempt on scheduled rest days
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Optional on rest days — skipping won&apos;t hurt your daily score percentage
            </div>
          </div>
        </label>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={saving || !name.trim()}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
