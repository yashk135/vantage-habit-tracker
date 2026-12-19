import React from 'react';
import type { WeekSummary } from '../../types';
import { DonutRing } from '../ui/DonutRing';

// 5-week soft pastel-muted editorial palette (inspired by sheets, free of neon)
const WEEK_ACCENTS = [
  '#6B8F74', // Muted Sage
  '#647B8C', // Quiet Slate
  '#96836B', // Warm Stone-Ochre
  '#7D7188', // Dusty Plum
  '#78716C', // Charcoal Stone
];

interface WeekDonutStripProps {
  weeks: WeekSummary[];
  onJumpToWeek?: (weekNumber: number) => void;
}

export const WeekDonutStrip: React.FC<WeekDonutStripProps> = ({
  weeks,
  onJumpToWeek,
}) => {
  return (
    <div className="flex items-center gap-2 md:gap-3 overflow-x-auto pb-1.5 md:pb-2">
      {weeks.map((w) => {
        const color = WEEK_ACCENTS[w.color_token];
        return (
          <button
            key={w.week_number}
            type="button"
            onClick={() => onJumpToWeek?.(w.week_number)}
            className="shrink-0 flex items-center gap-2 md:gap-3 px-2.5 py-1.5 md:px-3.5 md:py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)] hover:border-[var(--border-stone-strong)] transition-[border-color,background-color] duration-150 cursor-pointer text-left"
          >
            <div className="hidden md:block">
              <DonutRing
                value={w.completion_pct}
                size={46}
                strokeWidth={4.5}
                color={color}
                label={`${w.completion_pct}%`}
              />
            </div>

            {/* Compact mobile view pill */}
            <div className="flex md:hidden items-center gap-1.5 font-mono-num text-[11px]">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: color }}
              />
              <span className="font-semibold text-[var(--text-ink)]">
                W{w.week_number}
              </span>
              <span className="text-[var(--accent-text)] font-semibold">
                {w.completion_pct}%
              </span>
            </div>

            {/* Full desktop details */}
            <div className="hidden md:block">
              <div className="font-mono-num text-xs font-semibold text-[var(--text-ink)]">
                {w.label}
              </div>
              <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                {w.completed_count}/{w.target_count} done
              </div>
              <div className="font-mono-num text-[10px] text-[var(--text-subtle)]">
                D{w.days[0]?.day_index}–D{w.days[w.days.length - 1]?.day_index}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
