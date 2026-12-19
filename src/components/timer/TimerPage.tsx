import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Swords,
  Volume2,
  Zap,
} from 'lucide-react';
import type {
  Challenge,
  FocusSession,
  SoundscapeType,
  TimerMode,
} from '../../types';
import { formatClock, useTimer } from '../../hooks/useTimer';
import { gsap, MOTION_EASE, MOTION_TIMING, useGSAP, useReducedMotion } from '../../lib/motion';
import { Button } from '../ui/Button';
import { WinBurstCanvas } from '../motion/WinBurstCanvas';

interface TimerPageProps {
  challenge: Challenge | null;
  sessions: FocusSession[];
  soundscape: SoundscapeType;
  onChangeSoundscape: (s: SoundscapeType) => void;
  onSessionFinished: (
    session: Omit<FocusSession, 'id' | 'user_id' | 'date' | 'created_at'>
  ) => Promise<FocusSession>;
  timerController?: ReturnType<typeof useTimer>;
}

const MODE_CARDS: {
  id: TimerMode;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'ghost',
    title: 'Ghost Pace',
    desc: 'Race against your longest conquered session',
    icon: Swords,
  },
  {
    id: 'no_mercy',
    title: 'No-Mercy Lock',
    desc: 'Stopping early logs a Surrender mark on your record',
    icon: ShieldAlert,
  },
  {
    id: 'overtime',
    title: 'Overtime Escalator',
    desc: 'Crosses 00:00 into surplus minutes until you bank',
    icon: Zap,
  },
  {
    id: 'focus',
    title: 'Pure Focus',
    desc: 'Clean uninterrupted countdown with zero noise',
    icon: Flame,
  },
];

const PRESET_MINS = [15, 25, 45, 60, 90];

export const TimerPage: React.FC<TimerPageProps> = ({
  challenge,
  sessions,
  soundscape,
  onChangeSoundscape,
  onSessionFinished,
  timerController,
}) => {
  const bestGhostSeconds = useMemo(() => {
    const conquered = sessions.filter((s) => s.status === 'conquered');
    if (conquered.length === 0) return 0;
    return Math.max(...conquered.map((s) => s.actual_seconds));
  }, [sessions]);

  const internalTimer = useTimer({
    soundscape,
    bestGhostSeconds,
    onSessionFinished,
  });
  const timer = timerController ?? internalTimer;

  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [conquerBurstKey, setConquerBurstKey] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const prevPhaseRef = useRef(timer.phase);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const prev = prevPhaseRef.current;
    if ((prev === 'running' || prev === 'overtime') && timer.phase === 'completed') {
      setConquerBurstKey((k) => k + 1);
    }
    prevPhaseRef.current = timer.phase;
  }, [timer.phase]);

  useGSAP(
    () => {
      if (reducedMotion || !ringRef.current) return;
      if (timer.phase === 'running' || timer.phase === 'completed') {
        gsap.fromTo(
          ringRef.current,
          { scale: 0.96 },
          { scale: 1, duration: MOTION_TIMING.standard, ease: MOTION_EASE, overwrite: 'auto' }
        );
      }
      if (timer.phase === 'running' || timer.phase === 'overtime') {
        gsap.to('.timer-orbit-svg', {
          rotation: 360,
          duration: timer.phase === 'overtime' ? 14 : 26,
          repeat: -1,
          ease: 'none',
          transformOrigin: '50% 50%',
        });
        gsap.fromTo(
          '.timer-halo-ring',
          { opacity: 0.2 },
          {
            opacity: 0.65,
            duration: 1.6,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          }
        );
      } else {
        gsap.killTweensOf(['.timer-orbit-svg', '.timer-halo-ring']);
        gsap.to('.timer-halo-ring', { opacity: 0.2, duration: MOTION_TIMING.standard });
      }
    },
    { scope: stageRef, dependencies: [timer.phase, reducedMotion] }
  );

  const ringSize = 276;
  const stroke = 7;
  const radius = (ringSize - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (timer.progressPct / 100) * circumference;

  const isRunningOrPaused =
    timer.phase === 'running' ||
    timer.phase === 'paused' ||
    timer.phase === 'overtime';

  const displayTime =
    timer.phase === 'overtime'
      ? `+${formatClock(timer.overtimeSeconds)}`
      : formatClock(timer.remainingSeconds);

  const conqueredCount = sessions.filter((s) => s.status === 'conquered').length;
  const surrenderedCount = sessions.filter((s) => s.status === 'surrendered').length;

  return (
    <div ref={stageRef} className="space-y-4 sm:space-y-6">
      <WinBurstCanvas triggerKey={conquerBurstKey} />
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-ink)]">
          Focus Timer
        </h1>

        <div className="flex items-center gap-2 sm:gap-3 font-mono-num text-[11px] sm:text-xs">
          <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)]">
            <strong className="text-[var(--accent-text)]">{conqueredCount}</strong> Conquered
          </span>
          <span className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)]">
            <strong className="text-[var(--danger)]">{surrenderedCount}</strong> Surrendered
          </span>
        </div>
      </div>

      {/* Mode Selector Grid (Compact 2x2 pills on mobile so Countdown + Lock In button fit Screen 1; full cards on sm+) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {MODE_CARDS.map((m) => {
          const Icon = m.icon;
          const active = timer.mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={isRunningOrPaused}
              onClick={() => timer.setMode(m.id)}
              className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border text-left transition-[background-color,border-color,color,box-shadow] duration-150 ${
                active
                  ? 'bg-[#111113] text-[#FAF9F7] border-[#111113] shadow-md'
                  : 'bg-[var(--bg-surface)] text-[var(--text-ink)] border-[var(--border-stone)] hover:border-[var(--border-stone-strong)]'
              } disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer`}
            >
              <div className="flex items-center justify-between">
                <Icon
                  className={`w-4 h-4 ${
                    active ? 'text-[#84A98C]' : 'text-[var(--text-muted)]'
                  }`}
                />
                {active && (
                  <span className="font-mono-num text-[9px] sm:text-[10px] uppercase tracking-widest text-[#84A98C]">
                    Active
                  </span>
                )}
              </div>
              <div className="text-xs sm:text-sm font-semibold mt-1.5 sm:mt-2.5">
                {m.title}
              </div>
              <div
                className={`hidden sm:block text-xs mt-1 leading-relaxed ${
                  active ? 'text-[#A1A1AA]' : 'text-[var(--text-muted)]'
                }`}
              >
                {m.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Obsidian Lock-In Stage */}
      <div className="rounded-2xl sm:rounded-3xl bg-[#111113] text-[#FAF9F7] border border-white/10 p-5 sm:p-10 shadow-xl grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
        {/* Ring Clock */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center">
          <div ref={ringRef} className="relative flex items-center justify-center">
            {/* Ambient Orbital Precision Track */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 300 300"
                className="timer-orbit-svg shrink-0 w-[236px] h-[236px] sm:w-[300px] sm:h-[300px]"
              >
                <circle
                  cx="150"
                  cy="150"
                  r="144"
                  fill="none"
                  stroke={timer.phase === 'overtime' ? 'rgba(199,159,89,0.34)' : 'rgba(132,169,140,0.28)'}
                  strokeWidth="1.25"
                  strokeDasharray="3 9"
                  className="timer-halo-ring"
                />
                {(timer.phase === 'running' || timer.phase === 'overtime') && (
                  <circle
                    cx="150"
                    cy="6"
                    r="3.5"
                    fill={timer.phase === 'overtime' ? '#C79F59' : '#84A98C'}
                  />
                )}
              </svg>
            </div>

            <svg
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              className="w-[216px] h-[216px] sm:w-[276px] sm:h-[276px] -rotate-90"
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={stroke}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke={timer.phase === 'overtime' ? '#C79F59' : '#84A98C'}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={timer.phase === 'overtime' ? 0 : offset}
                style={{ transition: 'stroke-dashoffset 0.8s linear' }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 sm:px-6">
              <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider text-[#84A98C]">
                {timer.phase === 'overtime'
                  ? 'Overtime'
                  : timer.phase === 'completed'
                  ? 'Completed'
                  : timer.mode.replace('_', ' ')}
              </span>

              <div className="font-mono-num text-4xl sm:text-6xl font-semibold tracking-tight mt-1.5 sm:mt-2">
                {displayTime}
              </div>

              <div className="text-[11px] sm:text-xs text-[#A1A1AA] mt-1.5 sm:mt-2 truncate max-w-[160px] sm:max-w-[200px]">
                {timer.selectedHabitName}
              </div>

              {timer.mode === 'ghost' && bestGhostSeconds > 0 && (
                <div className="mt-1.5 sm:mt-2 font-mono-num text-[10px] sm:text-[11px] text-[#71717A]">
                  Ghost Record: {formatClock(bestGhostSeconds)}
                </div>
              )}
            </div>
          </div>

          {/* Transport Controls */}
          <div className="mt-5 sm:mt-7 flex flex-wrap items-center justify-center gap-3">
            {timer.phase === 'idle' || timer.phase === 'completed' ? (
              <button
                type="button"
                onClick={timer.start}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#FAF9F7] text-[#111113] text-sm font-semibold hover:bg-[#E4E4E7] active:scale-[0.98] transition-[transform,background-color] duration-150 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{timer.phase === 'completed' ? 'Lock In Again' : 'Lock In Now'}</span>
              </button>
            ) : timer.phase === 'overtime' ? (
              <button
                type="button"
                onClick={timer.bankOvertimeAndFinish}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#84A98C] text-[#111113] text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-[transform,opacity] duration-150 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Bank +{formatClock(timer.overtimeSeconds)} & Complete</span>
              </button>
            ) : (
              <>
                {timer.phase === 'running' ? (
                  <button
                    type="button"
                    onClick={timer.pause}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/15 cursor-pointer"
                  >
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={timer.resume}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#84A98C] text-[#111113] text-sm font-semibold cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Resume</span>
                  </button>
                )}

                {timer.mode === 'no_mercy' ? (
                  confirmSurrender ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await timer.surrender();
                          setConfirmSurrender(false);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-[#B4534A] text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm Surrender
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmSurrender(false)}
                        className="px-3 py-2.5 rounded-xl bg-white/10 text-xs text-[#D4D4D8] cursor-pointer"
                      >
                        Back to Work
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmSurrender(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#B4534A]/50 text-[#DF877F] text-xs font-medium hover:bg-[#B4534A]/15 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Surrender</span>
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={timer.reset}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/8 text-[#A1A1AA] hover:text-white text-xs font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right Controls: Target Duration, Linked Habit & Soundscape */}
        <div className="lg:col-span-6 space-y-6 border-t lg:border-t-0 lg:border-l border-white/10 pt-6 lg:pt-0 lg:pl-8">
          {/* Linked Habit */}
          <div className="space-y-2">
            <label className="font-mono-num text-[11px] uppercase tracking-wider text-[#A1A1AA]">
              Lock-In Target Habit
            </label>
            <select
              disabled={isRunningOrPaused}
              value={timer.selectedHabitId}
              onChange={(e) => {
                const id = e.target.value;
                timer.setSelectedHabitId(id);
                const found = challenge?.habits.find((h) => h.id === id);
                timer.setSelectedHabitName(found?.name ?? 'Deep Focus Block');
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#18181B] border border-white/12 text-sm text-[#FAF9F7] focus:outline-none disabled:opacity-50"
            >
              <option value="">General Deep Focus Block</option>
              {challenge?.habits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.category})
                </option>
              ))}
            </select>
          </div>

          {/* Duration Presets */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-mono-num text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                Duration (Minutes)
              </label>
              <span className="font-mono-num text-xs text-[#84A98C]">
                {timer.targetMinutes} min
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {PRESET_MINS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={isRunningOrPaused}
                  onClick={() => timer.setTargetMinutes(m)}
                  className={`px-3 py-1.5 rounded-lg font-mono-num text-xs border transition-colors cursor-pointer disabled:opacity-45 ${
                    timer.targetMinutes === m
                      ? 'bg-[#84A98C] text-[#111113] border-[#84A98C] font-semibold'
                      : 'bg-[#18181B] text-[#D4D4D8] border-white/10 hover:border-white/25'
                  }`}
                >
                  {m}m
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={360}
                disabled={isRunningOrPaused}
                value={timer.targetMinutes}
                onChange={(e) =>
                  timer.setTargetMinutes(Math.max(1, Math.min(360, Number(e.target.value) || 1)))
                }
                className="w-20 px-2.5 py-1.5 rounded-lg font-mono-num text-xs bg-[#18181B] border border-white/10 text-white"
              />
            </div>
          </div>

          {/* Ambient Soundscape (Pure Web Audio API) */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 font-mono-num text-[11px] uppercase tracking-wider text-[#A1A1AA]">
              <Volume2 className="w-3.5 h-3.5 text-[#84A98C]" />
              <span>Ambient Sound</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'off', label: 'Silent' },
                  { id: 'rain', label: 'Rain' },
                  { id: 'brown_noise', label: 'Brown Noise' },
                  { id: 'tick', label: 'Soft Tick' },
                ] as { id: SoundscapeType; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeSoundscape(s.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    soundscape === s.id
                      ? 'bg-white/12 text-white border-[#84A98C]'
                      : 'bg-[#18181B] text-[#A1A1AA] border-white/8 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ghost Pace Live Bar */}
          {timer.mode === 'ghost' && bestGhostSeconds > 0 && (
            <div className="rounded-xl bg-[#18181B] border border-white/10 p-3.5 space-y-2">
              <div className="flex justify-between font-mono-num text-[11px]">
                <span className="text-[#A1A1AA]">GHOST DUEL PROGRESS</span>
                <span className={timer.elapsedSeconds >= bestGhostSeconds ? 'text-[#84A98C]' : 'text-[#D4D4D8]'}>
                  {formatClock(timer.elapsedSeconds)} / {formatClock(bestGhostSeconds)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#84A98C] transition-[width] duration-500"
                  style={{
                    width: `${Math.min(100, (timer.elapsedSeconds / bestGhostSeconds) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Focus Sessions Ledger */}
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-4 sm:p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div>
            <h3 className="text-sm font-semibold">Recent Lock-In Ledger</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Every completed and surrendered session stays on record
            </p>
          </div>
          {sessions.length === 0 && (
            <Button variant="ghost" size="sm" onClick={timer.start}>
              Start First Session
            </Button>
          )}
        </div>

        {sessions.length === 0 ? (
          <div className="py-6 text-center text-xs text-[var(--text-muted)]">
            No sessions recorded yet. Start a lock-in block to set your Ghost pace.
          </div>
        ) : (
          <div className="space-y-2 max-h-[260px] sm:max-h-[380px] overflow-y-auto pr-1">
            {sessions.slice(0, 8).map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono-num text-[10px] uppercase font-semibold ${
                      s.status === 'conquered'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                    }`}
                  >
                    {s.status}
                  </span>
                  <span className="font-medium text-[var(--text-ink)]">
                    {s.habit_name || 'Focus Session'}
                  </span>
                  <span className="font-mono-num text-[10px] text-[var(--text-subtle)] uppercase">
                    {s.mode.replace('_', ' ')}
                  </span>
                </div>

                <div className="flex items-center gap-4 font-mono-num text-[11px] text-[var(--text-muted)]">
                  <span>
                    {formatClock(s.actual_seconds)}
                    {s.overtime_seconds > 0 && ` (+${formatClock(s.overtime_seconds)} OT)`}
                  </span>
                  <span>{s.date}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
