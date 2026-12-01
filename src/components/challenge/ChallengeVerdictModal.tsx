import React from 'react';
import { Award, CheckCircle2, Flame, Trophy } from 'lucide-react';
import type { Challenge, ChallengeVerdict } from '../../types';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface ChallengeVerdictModalProps {
  open: boolean;
  onClose: () => void;
  challenge: Challenge;
  verdict: ChallengeVerdict;
  onArchiveAndNew: () => Promise<void>;
}

export const ChallengeVerdictModal: React.FC<ChallengeVerdictModalProps> = ({
  open,
  onClose,
  challenge,
  verdict,
  onArchiveAndNew,
}) => {
  return (
    <Modal open={open} onClose={onClose} title="Challenge Verdict & Final Report" maxWidth="max-w-xl">
      <div className="space-y-6">
        {/* Matte Obsidian Verdict Banner */}
        <div className="rounded-2xl bg-[#111113] text-[#FAF9F7] p-6 border border-white/10">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#84A98C]">
                {challenge.total_days}-Day Final Report
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold mt-1">
                {challenge.name}
              </h3>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-[#1C1C20] border border-white/15 flex flex-col items-center justify-center shrink-0">
              <span className="font-mono-num text-[10px] text-[#A1A1AA]">GRADE</span>
              <span className="font-mono-num text-2xl font-bold text-[#84A98C]">
                {verdict.grade}
              </span>
            </div>
          </div>

          <p className="text-sm text-[#D4D4D8] mt-3">{verdict.message}</p>
        </div>

        {/* Key Numbers Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: CheckCircle2, label: 'Overall %', value: `${verdict.overall_pct}%` },
            { icon: Trophy, label: 'Record', value: `${verdict.wins}W–${verdict.losses}L` },
            { icon: Flame, label: 'Max Streak', value: `${verdict.longest_streak}d` },
            { icon: Award, label: 'Focus Mins', value: `${verdict.total_focus_minutes}m` },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] p-3.5"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono-num uppercase text-[var(--text-muted)]">
                  <Icon className="w-3 h-3 text-[var(--accent)]" />
                  <span>{stat.label}</span>
                </div>
                <div className="font-mono-num text-lg font-semibold mt-1">
                  {stat.value}
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] p-4 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[var(--text-muted)]">Strongest Habit</span>
            <span className="font-semibold text-[var(--accent-text)]">{verdict.best_habit}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-muted)]">Weakest Link</span>
            <span className="font-semibold text-[var(--danger)]">{verdict.worst_habit}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-muted)]">Timer Discipline</span>
            <span className="font-mono-num">
              {verdict.conquered_sessions} Conquered · {verdict.surrendered_sessions} Surrendered
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Keep Viewing Matrix
          </Button>
          <Button variant="primary" onClick={onArchiveAndNew}>
            Archive & Launch Next Challenge
          </Button>
        </div>
      </div>
    </Modal>
  );
};
