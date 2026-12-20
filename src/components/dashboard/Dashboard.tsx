import React, { useEffect, useRef, useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import type {
  Challenge,
  ChallengeVerdict,
  DailyLog,
  DayAnalysis,
  GhostScore,
  HabitStats,
  Profile,
} from '../../types';
import { gsap, MOTION_EASE, MOTION_TIMING, useGSAP, useReducedMotion } from '../../lib/motion';
import { Button } from '../ui/Button';
import { HeroChallengeCard } from './HeroChallengeCard';
import { SelfDuelCard } from './SelfDuelCard';
import { DailyTrendChart } from './DailyTrendChart';
import { TopHabitsRank } from './TopHabitsRank';
import { MiniHeatmap } from './MiniHeatmap';
import { ShareCardModal } from './ShareCardModal';
import { WinBurstCanvas } from '../motion/WinBurstCanvas';

interface DashboardProps {
  profile: Profile;
  challenge: Challenge | null;
  logs: DailyLog[];
  analytics: {
    days: DayAnalysis[];
    habitStats: HabitStats[];
    ghost: GhostScore;
    verdict: ChallengeVerdict;
    activeDayIndex: number;
  } | null;
  onToggleHabitDay: (habitId: string, dayIndex: number) => void;
  onGoToChallenge: (subTab?: 'matrix' | 'heatmap') => void;
  onLoadSampleArena: () => Promise<void>;
}

export const Dashboard: React.FC<DashboardProps> = React.memo(({
  profile,
  challenge,
  logs,
  analytics,
  onToggleHabitDay,
  onGoToChallenge,
  onLoadSampleArena,
}) => {
  const [shareOpen, setShareOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [winBurstKey, setWinBurstKey] = useState(0);
  const dashRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();
  const prevWinCtxRef = useRef<{ key: string; pct: number } | null>(null);

  useEffect(() => {
    if (!challenge || !analytics) {
      prevWinCtxRef.current = null;
      return;
    }
    const ctxKey = `${challenge.id}:${analytics.activeDayIndex}`;
    const pct = analytics.ghost.today_pct;
    const prev = prevWinCtxRef.current;
    if (
      prev &&
      prev.key === ctxKey &&
      prev.pct < challenge.win_threshold &&
      pct >= challenge.win_threshold
    ) {
      setWinBurstKey((k) => k + 1);
    }
    prevWinCtxRef.current = { key: ctxKey, pct };
  }, [challenge, analytics]);

  useGSAP(
    () => {
      if (reducedMotion || !challenge) return;
      gsap.fromTo(
        '[data-motion-section]',
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: MOTION_TIMING.standard,
          stagger: 0.06,
          ease: MOTION_EASE,
          overwrite: 'auto',
          clearProps: 'transform,opacity',
        }
      );
    },
    { scope: dashRef, dependencies: [challenge?.id, reducedMotion] }
  );

  if (!challenge || !analytics) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-8 sm:p-12 shadow-[var(--shadow-card)] text-center max-w-2xl mx-auto mt-6">
          <div className="w-12 h-12 rounded-2xl bg-[#111113] text-[#84A98C] flex items-center justify-center mx-auto mb-5">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--text-ink)]">
            Welcome, {profile.display_name}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-2.5 max-w-md mx-auto">
            Create an N-day challenge to track habits in the Spreadsheet Matrix and GitHub Heatmap.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button variant="primary" size="lg" onClick={() => onGoToChallenge('matrix')}>
              <Plus className="w-4 h-4" />
              <span>Create N-Day Challenge</span>
            </Button>
            <Button
              variant="secondary"
              size="lg"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true);
                await onLoadSampleArena();
                setSeeding(false);
              }}
            >
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              <span>{seeding ? 'Loading Sample...' : 'Load 60-Day Sample Protocol'}</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={dashRef} className="space-y-4 sm:space-y-6">
      <WinBurstCanvas triggerKey={winBurstKey} />

      {/* Hero Summary Card */}
      <div data-motion-section>
        <HeroChallengeCard
          challenge={challenge}
          activeDayIndex={analytics.activeDayIndex}
          verdict={analytics.verdict}
          onOpenChallenge={() => onGoToChallenge('matrix')}
          onOpenShare={() => setShareOpen(true)}
        />
      </div>

      {/* Row 2: Equal-Height Daily Trend Chart + Self-Duel Today Check-Off (Today's Check-Off first on mobile!) */}
      <div data-motion-section className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 items-stretch">
        <div className="xl:col-span-7 order-2 xl:order-1">
          <DailyTrendChart
            days={analytics.days}
            winThreshold={challenge.win_threshold}
          />
        </div>
        <div className="xl:col-span-5 order-1 xl:order-2">
          <SelfDuelCard
            ghost={analytics.ghost}
            todayDayIndex={analytics.activeDayIndex}
            habits={challenge.habits}
            logs={logs}
            onToggleTodayHabit={onToggleHabitDay}
          />
        </div>
      </div>

      {/* Row 3: Balanced 50/50 Top Habits Leaderboard + Arena Heatmap Preview */}
      <div data-motion-section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch">
        <div className="lg:col-span-6">
          <TopHabitsRank habitStats={analytics.habitStats} />
        </div>
        <div className="lg:col-span-6">
          <MiniHeatmap
            days={analytics.days}
            onOpenHeatmap={() => onGoToChallenge('heatmap')}
          />
        </div>
      </div>

      <ShareCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        profile={profile}
        challenge={challenge}
        verdict={analytics.verdict}
        days={analytics.days}
      />
    </div>
  );
});
