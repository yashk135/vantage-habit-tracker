import { describe, expect, it } from 'vitest';
import {
  analyzeChallengeDays,
  buildHeatmapTiles,
  buildWeekSummaries,
  computeHabitStats,
  computeVerdict,
} from './analytics';
import { addDaysISO, generateId } from './storage';
import type { Challenge, DailyLog } from '../types';

describe('VANTAGE Analytics Engine', () => {
  const sampleChallenge: Challenge = {
    id: 'ch-1',
    user_id: 'u-1',
    name: '10-Day Test Arena',
    total_days: 10,
    start_date: '2026-11-01',
    win_threshold: 50,
    strict_mode: false,
    rest_weekdays: [],
    status: 'active',
    created_at: '2026-11-01T00:00:00Z',
    habits: [
      {
        id: 'h-1',
        challenge_id: 'ch-1',
        name: 'Morning Run',
        category: 'Body',
        target_goal: 10,
        exempt_rest_days: false,
        sort_order: 0,
      },
      {
        id: 'h-2',
        challenge_id: 'ch-1',
        name: 'Deep Work',
        category: 'Work',
        target_goal: 10,
        exempt_rest_days: false,
        sort_order: 1,
      },
    ],
  };

  const logs: DailyLog[] = [
    { id: '1', challenge_id: 'ch-1', habit_id: 'h-1', day_index: 1, date: '2026-11-01', completed: true },
    { id: '2', challenge_id: 'ch-1', habit_id: 'h-2', day_index: 1, date: '2026-11-01', completed: true },
    { id: '3', challenge_id: 'ch-1', habit_id: 'h-1', day_index: 2, date: '2026-11-02', completed: true },
    // Day 3 zero logs -> loss & breaks streak
    { id: '4', challenge_id: 'ch-1', habit_id: 'h-1', day_index: 4, date: '2026-11-04', completed: true },
    { id: '5', challenge_id: 'ch-1', habit_id: 'h-2', day_index: 4, date: '2026-11-04', completed: true },
  ];

  it('analyzes days with accurate status & completion percentages', () => {
    const days = analyzeChallengeDays(sampleChallenge, logs, '2026-11-05');
    expect(days).toHaveLength(10);
    expect(days[0].completion_pct).toBe(100);
    expect(days[0].status).toBe('won');
    expect(days[1].completion_pct).toBe(50);
    expect(days[1].status).toBe('won');
    expect(days[2].completion_pct).toBe(0);
    expect(days[2].status).toBe('missed');
    expect(days[4].is_today).toBe(true);
    expect(days[5].is_future).toBe(true);
  });

  it('builds week summaries and GitHub heatmap tiles', () => {
    const days = analyzeChallengeDays(sampleChallenge, logs, '2026-11-05');
    const weeks = buildWeekSummaries(sampleChallenge, days);
    const heatmap = buildHeatmapTiles(days);

    expect(weeks).toHaveLength(2);
    expect(weeks[0].days).toHaveLength(7);
    expect(weeks[1].days).toHaveLength(3);
    expect(heatmap).toHaveLength(10);
    expect(heatmap[0].day_index).toBe(1);
  });

  it('computes habit streaks and verdict grade accurately', () => {
    const days = analyzeChallengeDays(sampleChallenge, logs, '2026-11-05');
    const habitStats = computeHabitStats(sampleChallenge, logs, days);
    const verdict = computeVerdict(sampleChallenge, days, habitStats, []);

    expect(habitStats[0].completed_count).toBe(3);
    expect(habitStats[0].longest_streak).toBe(2);
    expect(verdict.wins).toBe(3);
    expect(verdict.best_habit).toBe('Morning Run');
  });

  it('steps dates accurately forward and backward across month/year boundaries', () => {
    expect(addDaysISO('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDaysISO('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDaysISO('2024-03-01', -1)).toBe('2024-02-29'); // leap year
  });

  it('generates valid UUID v4 IDs across all contexts', () => {
    const id1 = generateId();
    const id2 = generateId();
    expect(id1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(id1).not.toBe(id2);
  });
});
