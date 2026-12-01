import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { PRESET_HABIT_CATEGORIES, type CategoryName } from '../../types';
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
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const finalCategory = isCustom
      ? customCategory.trim() || 'Custom'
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
      className="flex flex-wrap items-center gap-2.5 p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] shadow-[var(--shadow-card)]"
    >
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={placeholder}
        className="flex-1 min-w-[200px] px-3.5 py-2 text-sm rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
      />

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
          value={customCategory}
          onChange={(e) => setCustomCategory(e.target.value)}
          placeholder="Type custom label..."
          className="w-40 px-3 py-2 text-xs rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--accent)] focus:outline-none"
          autoFocus
        />
      )}

      <Button type="submit" variant="primary" size="sm" disabled={adding || !name.trim()}>
        <Plus className="w-3.5 h-3.5" />
        <span>Add Habit</span>
      </Button>
    </form>
  );
};
