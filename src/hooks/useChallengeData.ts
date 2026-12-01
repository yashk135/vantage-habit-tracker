import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Challenge, DailyLog, FocusSession, Habit } from '../types';
import {
  addDaysISO,
  deleteChallengeById,
  formatDateISO,
  generateId,
  getAllChallenges,
  getFocusSessions,
  getLogsByChallenge,
  saveChallenge,
  saveFocusSession,
  seedDemoChallenge,
  upsertDailyLog,
} from '../lib/storage';
import {
  analyzeChallengeDays,
  buildHeatmapTiles,
  buildWeekSummaries,
  computeGhostScore,
  computeHabitStats,
  computeVerdict,
  getActiveChallengeDayIndex,
} from '../lib/analytics';

export function useChallengeData(userId: string) {
  const [loading, setLoading] = useState(true);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [allCh, allSess] = await Promise.all([
        getAllChallenges(),
        getFocusSessions(),
      ]);
      setChallenges(allCh);
      setSessions(allSess);

      const active = allCh.find((c) => c.status === 'active') ?? allCh[0] ?? null;
      if (active) {
        setActiveId(active.id);
        const chLogs = await getLogsByChallenge(active.id);
        setLogs(chLogs);
      } else {
        setActiveId(null);
        setLogs([]);
      }
    } catch {
      setChallenges([]);
      setSessions([]);
      setActiveId(null);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const activeChallenge = useMemo(
    () => challenges.find((c) => c.id === activeId) ?? null,
    [challenges, activeId]
  );

  const selectChallenge = useCallback(async (id: string) => {
    setActiveId(id);
    const chLogs = await getLogsByChallenge(id);
    setLogs(chLogs);
  }, []);

  const createChallenge = useCallback(
    async (input: {
      name: string;
      total_days: number;
      start_date: string;
      win_threshold: number;
      strict_mode: boolean;
      rest_weekdays: number[];
      habits: Omit<Habit, 'id' | 'challenge_id' | 'sort_order'>[];
    }) => {
      const id = generateId();
      // Archive any currently active challenge before starting a new arena
      const updatedExisting = await Promise.all(
        challenges.map(async (c) => {
          if (c.status === 'active') {
            const archived: Challenge = { ...c, status: 'archived' };
            await saveChallenge(archived);
            return archived;
          }
          return c;
        })
      );

      const newChallenge: Challenge = {
        id,
        user_id: userId,
        name: input.name.trim(),
        total_days: input.total_days,
        start_date: input.start_date,
        win_threshold: input.win_threshold,
        strict_mode: input.strict_mode,
        rest_weekdays: input.rest_weekdays,
        status: 'active',
        created_at: new Date().toISOString(),
        habits: input.habits.map((h, idx) => ({
          id: generateId(),
          challenge_id: id,
          name: h.name.trim(),
          category: h.category,
          target_goal: h.target_goal || input.total_days,
          exempt_rest_days: h.exempt_rest_days,
          sort_order: idx,
        })),
      };

      await saveChallenge(newChallenge);
      setChallenges([newChallenge, ...updatedExisting]);
      setActiveId(newChallenge.id);
      setLogs([]);
      return newChallenge;
    },
    [challenges, userId]
  );

  const toggleHabitDay = useCallback(
    async (habitId: string, dayIndex: number) => {
      if (!activeChallenge) return;
      const dateStr = addDaysISO(activeChallenge.start_date, dayIndex - 1);
      const logId = `${habitId}_${dayIndex}`;

      const existing = logs.find(
        (l) => l.habit_id === habitId && l.day_index === dayIndex
      );
      const nextLog: DailyLog = {
        id: existing?.id ?? logId,
        challenge_id: activeChallenge.id,
        habit_id: habitId,
        day_index: dayIndex,
        date: dateStr,
        completed: !(existing?.completed ?? false),
      };

      setLogs((prev) => {
        const filtered = prev.filter(
          (l) => !(l.habit_id === habitId && l.day_index === dayIndex)
        );
        return [...filtered, nextLog];
      });

      await upsertDailyLog(nextLog, userId);
    },
    [activeChallenge, logs, userId]
  );

  const toggleNextUncheckedToday = useCallback(async () => {
    if (!activeChallenge || activeChallenge.habits.length === 0) return null;
    const todayIdx = getActiveChallengeDayIndex(activeChallenge);
    const completedIds = new Set(
      logs
        .filter((l) => l.day_index === todayIdx && l.completed)
        .map((l) => l.habit_id)
    );
    const nextHabit = activeChallenge.habits.find((h) => !completedIds.has(h.id));
    if (!nextHabit) return null;
    await toggleHabitDay(nextHabit.id, todayIdx);
    return nextHabit.name;
  }, [activeChallenge, logs, toggleHabitDay]);

  const addHabitToActive = useCallback(
    async (habit: Omit<Habit, 'id' | 'challenge_id' | 'sort_order'>) => {
      if (!activeChallenge) return;
      const next: Habit = {
        ...habit,
        id: generateId(),
        challenge_id: activeChallenge.id,
        sort_order: activeChallenge.habits.length,
      };
      const updated: Challenge = {
        ...activeChallenge,
        habits: [...activeChallenge.habits, next],
      };
      await saveChallenge(updated);
      setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    },
    [activeChallenge]
  );

  const removeHabitFromActive = useCallback(
    async (habitId: string) => {
      if (!activeChallenge) return;
      const updated: Challenge = {
        ...activeChallenge,
        habits: activeChallenge.habits.filter((h) => h.id !== habitId),
      };
      await saveChallenge(updated);
      setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    },
    [activeChallenge]
  );

  const completeActiveChallenge = useCallback(async () => {
    if (!activeChallenge) return;
    const updated: Challenge = { ...activeChallenge, status: 'completed' };
    await saveChallenge(updated);
    setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, [activeChallenge]);

  const removeChallenge = useCallback(
    async (id: string) => {
      await deleteChallengeById(id);
      const remaining = challenges.filter((c) => c.id !== id);
      setChallenges(remaining);
      if (activeId === id) {
        const next = remaining[0] ?? null;
        setActiveId(next?.id ?? null);
        setLogs(next ? await getLogsByChallenge(next.id) : []);
      }
    },
    [challenges, activeId]
  );

  const loadSampleArena = useCallback(async () => {
    const seeded = await seedDemoChallenge(userId);
    setChallenges((prev) => [seeded.challenge, ...prev]);
    setActiveId(seeded.challenge.id);
    setLogs(seeded.logs);
    setSessions((prev) => [...seeded.sessions, ...prev]);
  }, [userId]);

  const recordFocusSession = useCallback(
    async (sessionInput: Omit<FocusSession, 'id' | 'user_id' | 'date' | 'created_at'>) => {
      const session: FocusSession = {
        ...sessionInput,
        id: generateId(),
        user_id: userId,
        challenge_id: sessionInput.challenge_id ?? activeChallenge?.id,
        date: formatDateISO(new Date()),
        created_at: new Date().toISOString(),
      };
      await saveFocusSession(session);
      setSessions((prev) => [session, ...prev]);
      return session;
    },
    [userId, activeChallenge]
  );

  // Derived analytics
  const analytics = useMemo(() => {
    if (!activeChallenge) return null;
    const days = analyzeChallengeDays(activeChallenge, logs);
    const weeks = buildWeekSummaries(activeChallenge, days);
    const heatmap = buildHeatmapTiles(days);
    const habitStats = computeHabitStats(activeChallenge, logs, days);
    const ghost = computeGhostScore(days);
    const verdict = computeVerdict(activeChallenge, days, habitStats, sessions);
    const activeDayIndex = getActiveChallengeDayIndex(activeChallenge);
    const todayAnalysis =
      days.find((d) => d.is_today) ??
      days[activeDayIndex - 1] ??
      days[0];

    return {
      days,
      weeks,
      heatmap,
      habitStats,
      ghost,
      verdict,
      activeDayIndex,
      todayAnalysis,
    };
  }, [activeChallenge, logs, sessions]);

  return {
    loading,
    challenges,
    activeChallenge,
    logs,
    sessions,
    analytics,
    reload,
    selectChallenge,
    createChallenge,
    toggleHabitDay,
    toggleNextUncheckedToday,
    addHabitToActive,
    removeHabitFromActive,
    completeActiveChallenge,
    removeChallenge,
    loadSampleArena,
    recordFocusSession,
  };
}
