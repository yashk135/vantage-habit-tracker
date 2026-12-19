import React from 'react';
import { Check, Swords } from 'lucide-react';
import type { DailyLog, GhostScore, Habit } from '../../types';
import { AnimatedNumber } from '../motion/AnimatedNumber';

interface SelfDuelCardProps {
  ghost: GhostScore;
  todayDayIndex: number;
  habits: Habit[];
  logs: DailyLog[];
  onToggleTodayHabit: (habitId: string, dayIndex: number) => void;
}

export const SelfDuelCard: React.FC<SelfDuelCardProps> = ({
  ghost,
  todayDayIndex,
  habits,
  logs,
  onToggleTodayHabit,
}) => {
  const completedSet = new Set(
    logs
      .filter((l) => l.day_index === todayDayIndex && l.completed)
      .map((l) => l.habit_id)
  );

  const ahead = ghost.delta_pct >= 0;

  return (
    <div className="h-full rounded-2xl bg-[#141416] text-[#F4F4F5] border border-white/10 p-6 shadow-[var(--shadow-card)] flex flex-col justify-between gap-5">
      {/* Top Duel Scoreboard */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-[#84A98C]" />
            <span className="text-xs font-semibold tracking-wide text-[#A1A1AA]">
              Self-Competition Duel
            </span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full font-mono-num text-xs font-medium ${
              ahead
                ? 'bg-[#84A98C]/15 text-[#84A98C] border border-[#84A98C]/30'
                : 'bg-[#B4534A]/15 text-[#DF877F] border border-[#B4534A]/30'
            }`}
          >
            {ahead ? `+${ghost.delta_pct}%` : `${ghost.delta_pct}%`} vs Ghost
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#1C1C20] border border-white/8 p-3.5">
            <div className="font-mono-num text-[11px] text-[#A1A1AA]">
              Today · Day {todayDayIndex}
            </div>
            <div className="font-mono-num text-3xl font-semibold text-[#FAF9F7] mt-1">
              <AnimatedNumber value={ghost.today_pct} suffix="%" />
            </div>
            <div className="text-xs text-[#84A98C] mt-0.5">
              {completedSet.size} / {habits.length} habits logged
            </div>
          </div>

          <div className="rounded-xl bg-[#1C1C20] border border-white/8 p-3.5">
            <div className="font-mono-num text-[11px] text-[#A1A1AA]">
              Past-You Ghost
            </div>
            <div className="font-mono-num text-3xl font-semibold text-[#D4D4D8] mt-1">
              <AnimatedNumber value={ghost.ghost_pct} suffix="%" />
            </div>
            <div className="text-xs text-[#71717A] mt-0.5 truncate">
              {ghost.ghost_label}
            </div>
          </div>
        </div>
      </div>

      {/* Today's Instant Check-Off Checklist */}
      <div className="space-y-2 border-t border-white/10 pt-4">
        <div className="flex items-center justify-between text-[11px] font-mono-num text-[#71717A]">
          <span>Today’s Check-Off</span>
          <span>Shortcut: Alt+H</span>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {habits.map((h) => {
            const done = completedSet.has(h.id);
            return (
              <button
                key={h.id}
                type="button"
                aria-pressed={done}
                onClick={() => onToggleTodayHabit(h.id, todayDayIndex)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-xs transition-[background-color,border-color,color] duration-150 cursor-pointer border ${
                  done
                    ? 'bg-[#84A98C]/12 border-[#84A98C]/35 text-[#FAF9F7]'
                    : 'bg-[#1C1C20] border-white/6 text-[#D4D4D8] hover:border-white/18'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                      done
                        ? 'bg-[#84A98C] border-[#84A98C] text-[#111113]'
                        : 'border-white/25 bg-transparent'
                    }`}
                  >
                    {done && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </span>
                  <span className={`truncate ${done ? 'line-through text-[#A1A1AA]' : ''}`}>
                    {h.name}
                  </span>
                </span>
                <span className="font-mono-num text-[10px] text-[#71717A] shrink-0">
                  {h.category}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
