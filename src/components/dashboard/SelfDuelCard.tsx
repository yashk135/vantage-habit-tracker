import React, { useMemo, useRef } from 'react';
import { Check, Swords } from 'lucide-react';
import type { DailyLog, GhostScore, Habit } from '../../types';
import { gsap, MOTION_EASE, MOTION_TIMING, useGSAP, useReducedMotion } from '../../lib/motion';
import { AnimatedNumber } from '../motion/AnimatedNumber';

interface SelfDuelCardProps {
  ghost: GhostScore;
  todayDayIndex: number;
  habits: Habit[];
  logs: DailyLog[];
  onToggleTodayHabit: (habitId: string, dayIndex: number) => void;
}

export const SelfDuelCard: React.FC<SelfDuelCardProps> = React.memo(({
  ghost,
  todayDayIndex,
  habits,
  logs,
  onToggleTodayHabit,
}) => {
  const completedSet = useMemo(() => {
    const s = new Set<string>();
    for (const l of logs) {
      if (l.day_index === todayDayIndex && l.completed) s.add(l.habit_id);
    }
    return s;
  }, [logs, todayDayIndex]);

  const ahead = ghost.delta_pct >= 0;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const prevScaleRef = useRef<number>(0);
  const reducedMotion = useReducedMotion();
  const targetScale = Math.max(0, Math.min(1, ghost.today_pct / 100));
  const ghostMarkPct = Math.max(0, Math.min(100, ghost.ghost_pct));

  useGSAP(
    () => {
      const bar = barRef.current;
      if (!bar) return;
      if (reducedMotion) {
        prevScaleRef.current = targetScale;
        gsap.set(bar, { scaleX: targetScale });
        return;
      }
      gsap.fromTo(
        bar,
        { scaleX: prevScaleRef.current },
        {
          scaleX: targetScale,
          duration: MOTION_TIMING.hero,
          ease: MOTION_EASE,
          overwrite: 'auto',
          transformOrigin: 'left center',
        }
      );
      prevScaleRef.current = targetScale;
    },
    { scope: cardRef, dependencies: [targetScale, reducedMotion] }
  );

  return (
    <div
      ref={cardRef}
      className="h-full rounded-2xl bg-[#141416] text-[#F4F4F5] border border-white/10 p-6 shadow-[var(--shadow-card)] flex flex-col justify-between gap-5"
    >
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

        {/* Duel Progress Race Bar */}
        <div className="space-y-1.5">
          <div className="relative h-2 rounded-full bg-white/8 overflow-hidden">
            <div
              ref={barRef}
              className={`h-full w-full rounded-full ${
                ahead ? 'bg-[#84A98C]' : 'bg-[#C79F59]'
              }`}
              style={{ transformOrigin: 'left center' }}
            />
            {ghostMarkPct > 0 && (
              <div
                title={`Ghost Pace: ${ghostMarkPct}%`}
                className="absolute top-0 bottom-0 w-[2px] bg-[#FAF9F7]/75"
                style={{ left: `calc(${Math.min(99, ghostMarkPct)}% - 1px)` }}
              />
            )}
          </div>
          <div className="flex items-center justify-between font-mono-num text-[10px] text-[#71717A]">
            <span>Today Pace ({ghost.today_pct}%)</span>
            <span>Ghost Marker ({ghost.ghost_pct}%)</span>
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
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-xs active:scale-[0.985] transition-[transform,background-color,border-color,color] duration-150 cursor-pointer border ${
                  done
                    ? 'bg-[#84A98C]/12 border-[#84A98C]/35 text-[#FAF9F7]'
                    : 'bg-[#1C1C20] border-white/6 text-[#D4D4D8] hover:border-white/18'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-md flex items-center justify-center border transition-[transform,background-color,border-color] duration-150 shrink-0 ${
                      done
                        ? 'bg-[#84A98C] border-[#84A98C] text-[#111113] scale-100'
                        : 'border-white/25 bg-transparent scale-95'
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
});
