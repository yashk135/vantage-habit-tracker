import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { PRESET_HABIT_CATEGORIES, type CategoryName } from '../../types';
import { sanitizeText } from '../../lib/validation';
import { Button } from '../ui/Button';

interface HabitQuickAddProps {
  totalDays: number;
  onAddHabit: (habit: {
    name: string;
    category: CategoryName;
    target_goal: number;
    exempt_rest_days: boolean;
  }) => Promise<void>;
  placeholder?: string;
}

export const HabitQuickAdd: React.FC<HabitQuickAddProps> = ({
  totalDays,
  onAddHabit,
  placeholder = 'Add a new habit...',
}) => {
  const [name, setName] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<string>('Skill');
  const [customCategory, setCustomCategory] = useState('');
  const [adding, setAdding] = useState(false);

  const isCustom = selectedPreset === 'Custom';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = sanitizeText(name, 120, '');
    if (!trimmedName) return;

    const finalCategory = isCustom
      ? sanitizeText(customCategory, 60, 'Custom')
      : selectedPreset;

    setAdding(true);
    try {
      await onAddHabit({
        name: trimmedName,
        category: finalCategory,
        target_goal: totalDays,
        exempt_rest_days: false,
      });
      setName('');
      if (isCustom) setCustomCategory('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 p-3 sm:p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] shadow-[var(--shadow-card)]"
    >
      <input
        type="text"
        maxLength={120}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={placeholder}
        className="w-full sm:flex-1 sm:min-w-[200px] px-3.5 py-2 text-sm rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
      />

      <div className="flex flex-wrap items-center gap-2 sm:contents">
        <select
          value={selectedPreset}
          onChange={(e) => setSelectedPreset(e.target.value)}
          className="px-3 py-2 text-xs font-medium rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
          aria-label="Habit category"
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
            maxLength={60}
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value)}
            placeholder="Custom label..."
            className="flex-1 sm:flex-none sm:w-40 min-w-[110px] px-3 py-2 text-xs rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--accent)] focus:outline-none"
            autoFocus
          />
        )}

        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={adding || !name.trim()}
          className="ml-auto sm:ml-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Habit</span>
        </Button>
      </div>
    </form>
  );
};
