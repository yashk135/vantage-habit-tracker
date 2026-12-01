import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { DayAnalysis } from '../../types';

interface MiniHeatmapProps {
  days: DayAnalysis[];
  onOpenHeatmap: () => void;
}

export const MiniHeatmap: React.FC<MiniHeatmapProps> = ({
  days,
  onOpenHeatmap,
}) => {
  const preview = days.slice(0, 60);

  return (
    <div className="h-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-[var(--text-ink)]">
            Heatmap Preview
          </h3>
          <button
            type="button"
            onClick={onOpenHeatmap}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
          >
            <span>Open Full Heatmap</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-10 gap-2">
          {preview.map((d) => {
            let bg = 'bg-[var(--bg-surface-muted)] border border-[var(--border-stone)]';
            if (!d.is_future) {
              if (d.status === 'won') bg = 'bg-[var(--accent)] border border-transparent';
              else if (d.status === 'partial')
                bg = 'bg-[var(--accent)]/40 border border-[var(--accent)]/30';
              else if (d.status === 'rest')
                bg = 'bg-[var(--border-stone)] border border-transparent';
              else if (d.status === 'today')
                bg = 'bg-[var(--amber-soft)] border border-[var(--amber)]';
              else bg = 'bg-[var(--danger-soft)] border border-[var(--danger)]/35';
            }

            return (
              <div
                key={d.day_index}
                title={`Day ${d.day_index} (${d.date}) — ${d.completion_pct}%`}
                className={`aspect-square rounded-lg flex items-center justify-center font-mono-num text-[10px] ${bg} ${
                  d.status === 'won'
                    ? 'text-white font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {d.day_index}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-5 pt-3 border-t border-[var(--border-stone)] flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--accent)]" /> Won
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--accent)]/40" /> Partial
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--amber-soft)] border border-[var(--amber)]" /> Today
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[var(--danger-soft)] border border-[var(--danger)]/35" /> Missed
        </span>
      </div>
    </div>
  );
};
