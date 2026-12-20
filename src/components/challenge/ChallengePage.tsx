import React, { useState } from 'react';
import { Award, LayoutGrid, Plus, Table2 } from 'lucide-react';
import type {
  CategoryName,
  Challenge,
  ChallengeSubTab,
  ChallengeVerdict,
  DailyLog,
  DayAnalysis,
  Habit,
  HabitStats,
  HeatmapTile,
  WeekSummary,
} from '../../types';
import { Button } from '../ui/Button';
import { ChallengeForm } from './ChallengeForm';
import { MatrixView } from './MatrixView';
import { HeatmapView } from './HeatmapView';
import { ChallengeVerdictModal } from './ChallengeVerdictModal';

interface ChallengePageProps {
  challenges: Challenge[];
  activeChallenge: Challenge | null;
  logs: DailyLog[];
  analytics: {
    days: DayAnalysis[];
    weeks: WeekSummary[];
    heatmap: HeatmapTile[];
    habitStats: HabitStats[];
    verdict: ChallengeVerdict;
    activeDayIndex: number;
  } | null;
  subTab: ChallengeSubTab;
  isCreating?: boolean;
  onChangeCreating?: (creating: boolean) => void;
  onChangeSubTab: (sub: ChallengeSubTab) => void;
  onSelectChallenge: (id: string) => Promise<void>;
  onCreateChallenge: (data: {
    name: string;
    total_days: number;
    start_date: string;
    win_threshold: number;
    strict_mode: boolean;
    rest_weekdays: number[];
    habits: Omit<Habit, 'id' | 'challenge_id' | 'sort_order'>[];
  }) => Promise<Challenge>;
  onToggleHabitDay: (habitId: string, dayIndex: number) => void;
  onAddHabit: (habit: {
    name: string;
    category: CategoryName;
    target_goal: number;
    exempt_rest_days: boolean;
  }) => Promise<void>;
  onUpdateHabit: (
    habitId: string,
    patch: {
      name: string;
      category: CategoryName;
      target_goal: number;
      exempt_rest_days: boolean;
    }
  ) => Promise<void>;
  onReorderHabit: (habitId: string, direction: 'up' | 'down') => Promise<void>;
  onRemoveHabit: (habitId: string) => Promise<void>;
  onCompleteChallenge: () => Promise<void>;
}

export const ChallengePage: React.FC<ChallengePageProps> = React.memo(({
  challenges,
  activeChallenge,
  logs,
  analytics,
  subTab,
  isCreating,
  onChangeCreating,
  onChangeSubTab,
  onSelectChallenge,
  onCreateChallenge,
  onToggleHabitDay,
  onAddHabit,
  onUpdateHabit,
  onReorderHabit,
  onRemoveHabit,
  onCompleteChallenge,
}) => {
  const [localCreating, setLocalCreating] = useState<boolean>(false);
  const creating = isCreating ?? localCreating;
  const setCreating = onChangeCreating ?? setLocalCreating;
  const [verdictOpen, setVerdictOpen] = useState(false);

  if (creating || !activeChallenge || !analytics) {
    return (
      <ChallengeForm
        onSubmit={async (data) => {
          await onCreateChallenge(data);
          setCreating(false);
          onChangeSubTab('matrix');
        }}
        onCancel={activeChallenge ? () => setCreating(false) : undefined}
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px] sm:text-xs text-[var(--text-muted)]">
            <span>{activeChallenge.total_days} Days</span>
            <span>·</span>
            <span>Started {activeChallenge.start_date}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-1">
            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold leading-tight">
              {activeChallenge.name}
            </h1>
            {challenges.length > 1 && (
              <select
                value={activeChallenge.id}
                onChange={(e) => onSelectChallenge(e.target.value)}
                className="w-full sm:w-auto max-w-full px-2.5 py-1.5 text-xs rounded-lg bg-[var(--bg-surface)] border border-[var(--border-stone)]"
              >
                {challenges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.total_days}d · {c.status})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setVerdictOpen(true)}>
            <Award className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Verdict</span>
          </Button>

          <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>New Challenge</span>
          </Button>
        </div>
      </div>

      {/* Explicit Challenge Sub-Tabs Bar */}
      <div
        role="tablist"
        aria-label="Challenge Views"
        className="border-b border-[var(--border-stone)] flex items-center gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'matrix'}
          onClick={() => onChangeSubTab('matrix')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer -mb-px ${
            subTab === 'matrix'
              ? 'border-[var(--text-ink)] text-[var(--text-ink)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          <Table2 className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Spreadsheet Matrix</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'heatmap'}
          onClick={() => onChangeSubTab('heatmap')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer -mb-px ${
            subTab === 'heatmap'
              ? 'border-[var(--text-ink)] text-[var(--text-ink)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-ink)]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>GitHub Heatmap</span>
        </button>
      </div>

      {/* Active Sub-Tab Workspace */}
      {subTab === 'matrix' ? (
        <MatrixView
          challenge={activeChallenge}
          days={analytics.days}
          weeks={analytics.weeks}
          habitStats={analytics.habitStats}
          logs={logs}
          activeDayIndex={analytics.activeDayIndex}
          onToggle={onToggleHabitDay}
          onAddHabit={onAddHabit}
          onUpdateHabit={onUpdateHabit}
          onReorderHabit={onReorderHabit}
          onRemoveHabit={onRemoveHabit}
        />
      ) : (
        <HeatmapView
          challenge={activeChallenge}
          days={analytics.days}
          heatmap={analytics.heatmap}
          logs={logs}
          activeDayIndex={analytics.activeDayIndex}
          onToggleHabitDay={onToggleHabitDay}
          onAddHabit={onAddHabit}
          onRemoveHabit={onRemoveHabit}
        />
      )}

      <ChallengeVerdictModal
        open={verdictOpen}
        onClose={() => setVerdictOpen(false)}
        challenge={activeChallenge}
        verdict={analytics.verdict}
        onArchiveAndNew={async () => {
          await onCompleteChallenge();
          setVerdictOpen(false);
          setCreating(true);
        }}
      />
    </div>
  );
});
