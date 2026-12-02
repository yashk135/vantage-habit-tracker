import React from 'react';
import { Flame } from 'lucide-react';
import type { HabitStats } from '../../types';

interface TopHabitsRankProps {
  habitStats: HabitStats[];
}

export const TopHabitsRank: React.FC<TopHabitsRankProps> = ({ habitStats }) => {
  const ranked = habitStats
    .slice()
    .sort((a, b) => b.completion_pct - a.completion_pct || b.longest_streak - a.longest_streak);

  return (
    <div className="h-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-4 sm:p-6 shadow-[var(--shadow-card)] flex flex-col justify-between">
      <div>
        <div className="mb-3 sm:mb-4">
          <h3 className="text-base font-bold text-[var(--text-ink)]">
            Top Habits
          </h3>
        </div>

        <div className="space-y-2 sm:space-y-2.5 max-h-[260px] lg:max-h-none overflow-y-auto pr-1">
          {ranked.map((item, idx) => (
            <div
              key={item.habit.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono-num text-xs font-semibold w-5 text-[var(--text-subtle)]">
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-ink)] truncate">
                    {item.habit.name}
                  </div>
                  <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {item.completed_count}/{item.goal} days · {item.habit.category}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[var(--amber)]">
                  <Flame className="w-3 h-3" />
                  {item.longest_streak}d
                </span>
                <span className="font-mono-num text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  {item.completion_pct}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
