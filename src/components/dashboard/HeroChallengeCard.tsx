import React from 'react';
import { ArrowUpRight, Award, Flame, Share2, Trophy } from 'lucide-react';
import type { Challenge, ChallengeVerdict } from '../../types';
import { DonutRing } from '../ui/DonutRing';
import { Button } from '../ui/Button';
import { AnimatedNumber } from '../motion/AnimatedNumber';

interface HeroChallengeCardProps {
  challenge: Challenge;
  activeDayIndex: number;
  verdict: ChallengeVerdict;
  onOpenChallenge: () => void;
  onOpenShare: () => void;
}

export const HeroChallengeCard: React.FC<HeroChallengeCardProps> = React.memo(({
  challenge,
  activeDayIndex,
  verdict,
  onOpenChallenge,
  onOpenShare,
}) => {
  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-4 sm:p-6 shadow-[var(--shadow-card)]">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-2.5 sm:space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono-num text-[11px]">
            <span className="px-2.5 py-0.5 rounded-full font-medium bg-[var(--accent-soft)] text-[var(--accent-text)]">
              Day {activeDayIndex} of {challenge.total_days}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-[var(--text-muted)]">
              Target ≥ {challenge.win_threshold}%
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-[var(--text-ink)] font-semibold">
              Grade {verdict.grade}
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-ink)]">
            {challenge.name}
          </h1>

          <div className="pt-0.5 sm:pt-1 flex flex-wrap items-center gap-2 sm:gap-2.5">
            <Button variant="primary" size="sm" onClick={onOpenChallenge}>
              <span>Open Matrix & Heatmap</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
            <Button variant="secondary" size="sm" onClick={onOpenShare}>
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Proof Card</span>
            </Button>
          </div>
        </div>

        {/* Right KPI Cluster */}
        <div className="flex items-center gap-4 sm:gap-8 pt-3.5 sm:pt-4 lg:pt-0 border-t lg:border-t-0 border-[var(--border-stone)]">
          <DonutRing
            value={verdict.overall_pct}
            size={92}
            strokeWidth={7.5}
            label={`${verdict.overall_pct}%`}
            sublabel="OVERALL"
          />

          <div className="grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-2.5 sm:gap-y-3 flex-1 sm:flex-none">
            <div>
              <div className="flex items-center gap-1 text-[11px] font-mono-num uppercase text-[var(--text-muted)]">
                <Trophy className="w-3 h-3 text-[var(--accent)]" />
                <span>Win / Loss</span>
              </div>
              <div className="font-mono-num text-lg font-semibold mt-0.5">
                <AnimatedNumber value={verdict.wins} suffix="W" /> –{' '}
                <AnimatedNumber value={verdict.losses} suffix="L" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1 text-[11px] font-mono-num uppercase text-[var(--text-muted)]">
                <Flame className="w-3 h-3 text-[var(--amber)]" />
                <span>Current Streak</span>
              </div>
              <div className="font-mono-num text-lg font-semibold mt-0.5">
                <AnimatedNumber value={verdict.current_streak} suffix="d" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1 text-[11px] font-mono-num uppercase text-[var(--text-muted)]">
                <Award className="w-3 h-3 text-[var(--accent)]" />
                <span>Best Streak</span>
              </div>
              <div className="font-mono-num text-lg font-semibold mt-0.5">
                <AnimatedNumber value={verdict.longest_streak} suffix="d" />
              </div>
            </div>

            <div>
              <div className="text-[11px] font-mono-num uppercase text-[var(--text-muted)]">
                Focus Banked
              </div>
              <div className="font-mono-num text-lg font-semibold mt-0.5">
                <AnimatedNumber value={verdict.total_focus_minutes} suffix="m" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
