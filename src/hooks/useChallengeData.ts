import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CategoryName,
  Challenge,
  DailyLog,
  FocusSession,
  Habit,
} from '../types';
import {
  addDaysISO,
  deleteChallengeById,
  deleteHabitCloudAndLogs,
  formatDateISO,
  generateId,
  getAllChallenges,
  getFocusSessions,
  getLogsByChallenge,
  nextMonotonicIso,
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
import { sanitizeISODate, sanitizeText } from '../lib/validation';

export function useChallengeData(userId: string) {
  const [loading, setLoading] = useState(true);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const challengesRef = useRef<Challenge[]>([]);
  challengesRef.current = challenges;
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeId;
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const logsRef = useRef<DailyLog[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [allChRaw, allSessRaw] = await Promise.all([
        getAllChallenges(),
        getFocusSessions(),
      ]);
      const allCh = allChRaw.filter(
        (c) => c.user_id === userId || c.user_id === 'local-challenger'
      );
      const allSess = allSessRaw.filter(
        (s) => s.user_id === userId || s.user_id === 'local-challenger'
      );
      setChallenges(allCh);
      setSessions(allSess);

      const currentActiveId = activeIdRef.current;
      const active =
        (currentActiveId
          ? allCh.find((c) => c.id === currentActiveId)
          : undefined) ??
        allCh.find((c) => c.status === 'active') ??
        allCh[0] ??
        null;
      if (active) {
        activeIdRef.current = active.id;
        setActiveId(active.id);
        const chLogs = await getLogsByChallenge(active.id);
        logsRef.current = chLogs;
        setLogs(chLogs);
      } else {
        activeIdRef.current = null;
        setActiveId(null);
        logsRef.current = [];
        setLogs([]);
      }
    } catch {
      setChallenges([]);
      setSessions([]);
      activeIdRef.current = null;
      setActiveId(null);
      logsRef.current = [];
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const applySyncedWorkspace = useCallback(
    (snapshot: {
      challenges: Challenge[];
      logs: DailyLog[];
      sessions: FocusSession[];
    }) => {
      const currentId = activeIdRef.current;
      const currentMatch = currentId
        ? snapshot.challenges.find((c) => c.id === currentId)
        : undefined;
      const nextActive =
        (currentMatch && currentMatch.status === 'active'
          ? currentMatch
          : undefined) ??
        snapshot.challenges.find((c) => c.status === 'active') ??
        currentMatch ??
        snapshot.challenges[0] ??
        null;
      const resolvedId = nextActive?.id ?? null;

      activeIdRef.current = resolvedId;
      setChallenges(snapshot.challenges);
      setSessions(snapshot.sessions);
      setActiveId(resolvedId);
      const filteredLogs = resolvedId
        ? snapshot.logs.filter((l) => l.challenge_id === resolvedId)
        : [];
      logsRef.current = filteredLogs;
      setLogs(filteredLogs);
      setLoading(false);
    },
    []
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const activeChallenge = useMemo(
    () => challenges.find((c) => c.id === activeId) ?? null,
    [challenges, activeId]
  );

  const selectChallenge = useCallback(async (id: string) => {
    activeIdRef.current = id;
    setActiveId(id);
    const chLogs = await getLogsByChallenge(id);
    logsRef.current = chLogs;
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
      const now = new Date().toISOString();
      const updatedExisting = await Promise.all(
        challenges.map(async (c) => {
          if (c.status === 'active') {
            const archived: Challenge = {
              ...c,
              status: 'archived',
              updated_at: now,
            };
            await saveChallenge(archived);
            return archived;
          }
          return c;
        })
      );

      const safeTotalDays = Math.max(1, Math.min(3650, Math.round(input.total_days || 1)));
      const newChallenge: Challenge = {
        id,
        user_id: userId,
        name: sanitizeText(input.name, 120, 'Challenge'),
        total_days: safeTotalDays,
        start_date: sanitizeISODate(input.start_date, formatDateISO(new Date())),
        win_threshold: Math.max(10, Math.min(100, Math.round(input.win_threshold || 80))),
        strict_mode: Boolean(input.strict_mode),
        rest_weekdays: Array.isArray(input.rest_weekdays)
          ? input.rest_weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
          : [],
        status: 'active',
        created_at: now,
        updated_at: now,
        habits: input.habits.slice(0, 100).map((h, idx) => ({
          id: generateId(),
          challenge_id: id,
          name: sanitizeText(h.name, 120, 'Habit'),
          category: sanitizeText(h.category, 60, 'Skill'),
          target_goal: Math.max(1, Math.min(safeTotalDays, Math.round(h.target_goal || safeTotalDays))),
          exempt_rest_days: Boolean(h.exempt_rest_days),
          sort_order: idx,
        })),
      };

      await saveChallenge(newChallenge);
      setChallenges([newChallenge, ...updatedExisting]);
      activeIdRef.current = newChallenge.id;
      setActiveId(newChallenge.id);
      logsRef.current = [];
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

      const currentLogs = logsRef.current;
      const existing = currentLogs.find(
        (l) => l.habit_id === habitId && l.day_index === dayIndex
      );
      const nextLog: DailyLog = {
        id: logId,
        challenge_id: activeChallenge.id,
        habit_id: habitId,
        day_index: dayIndex,
        date: dateStr,
        completed: !(existing?.completed ?? false),
        updated_at: nextMonotonicIso(),
      };

      const nextLogs = [
        ...currentLogs.filter(
          (l) => !(l.habit_id === habitId && l.day_index === dayIndex)
        ),
        nextLog,
      ];
      logsRef.current = nextLogs;
      setLogs(nextLogs);

      await upsertDailyLog(nextLog, userId);
    },
    [activeChallenge, userId]
  );

  const toggleNextUncheckedToday = useCallback(async () => {
    if (!activeChallenge || activeChallenge.habits.length === 0) return null;
    const todayIdx = getActiveChallengeDayIndex(activeChallenge);
    const completedIds = new Set(
      logsRef.current
        .filter((l) => l.day_index === todayIdx && l.completed)
        .map((l) => l.habit_id)
    );
    const nextHabit = activeChallenge.habits
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .find((h) => !completedIds.has(h.id));
    if (!nextHabit) return null;
    await toggleHabitDay(nextHabit.id, todayIdx);
    return nextHabit.name;
  }, [activeChallenge, toggleHabitDay]);

  const addHabitToActive = useCallback(
    async (habit: Omit<Habit, 'id' | 'challenge_id' | 'sort_order'>) => {
      const target =
        challengesRef.current.find((c) => c.id === activeIdRef.current) ??
        activeChallenge;
      if (!target) return;
      const maxOrder = target.habits.reduce(
        (m, h) => Math.max(m, h.sort_order),
        -1
      );
      const next: Habit = {
        ...habit,
        name: sanitizeText(habit.name, 120, 'Habit'),
        category: sanitizeText(habit.category, 60, 'Skill'),
        target_goal: Math.max(1, Math.min(target.total_days, Math.round(habit.target_goal || target.total_days))),
        exempt_rest_days: Boolean(habit.exempt_rest_days),
        id: generateId(),
        challenge_id: target.id,
        sort_order: maxOrder + 1,
      };
      const updated: Challenge = {
        ...target,
        updated_at: nextMonotonicIso(),
        habits: [...target.habits, next],
      };
      const nextList = challengesRef.current.map((c) =>
        c.id === updated.id ? updated : c
      );
      challengesRef.current = nextList;
      setChallenges(nextList);
      await saveChallenge(updated);
    },
    [activeChallenge]
  );

  const updateHabitInActive = useCallback(
    async (
      habitId: string,
      patch: {
        name: string;
        category: CategoryName;
        target_goal: number;
        exempt_rest_days: boolean;
      }
    ) => {
      const target =
        challengesRef.current.find((c) => c.id === activeIdRef.current) ??
        activeChallenge;
      if (!target) return;
      const trimmedName = sanitizeText(patch.name, 120, '');
      if (!trimmedName) return;
      const trimmedCat = sanitizeText(patch.category, 60, 'Skill');
      const goalNum = Number.isFinite(patch.target_goal)
        ? Math.round(patch.target_goal)
        : target.total_days;
      const clampedGoal = Math.max(1, Math.min(target.total_days, goalNum));

      const updated: Challenge = {
        ...target,
        updated_at: nextMonotonicIso(),
        habits: target.habits.map((h) =>
          h.id === habitId
            ? {
                ...h,
                name: trimmedName,
                category: trimmedCat,
                target_goal: clampedGoal,
                exempt_rest_days: Boolean(patch.exempt_rest_days),
              }
            : h
        ),
      };
      const nextList = challengesRef.current.map((c) =>
        c.id === updated.id ? updated : c
      );
      challengesRef.current = nextList;
      setChallenges(nextList);
      await saveChallenge(updated);
    },
    [activeChallenge]
  );

  const reorderHabitInActive = useCallback(
    async (habitId: string, direction: 'up' | 'down') => {
      const target =
        challengesRef.current.find((c) => c.id === activeIdRef.current) ??
        activeChallenge;
      if (!target || target.habits.length < 2) return;

      const ordered = target.habits
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order);
      const index = ordered.findIndex((h) => h.id === habitId);
      if (index === -1) return;

      const swapIndex = direction === 'up' ? index - 1 : index + 1;
      if (swapIndex < 0 || swapIndex >= ordered.length) return;

      const swapped = ordered.slice();
      const [moved] = swapped.splice(index, 1);
      swapped.splice(swapIndex, 0, moved);

      const normalized = swapped.map((h, i) => ({
        ...h,
        sort_order: i,
      }));

      const updated: Challenge = {
        ...target,
        updated_at: nextMonotonicIso(),
        habits: normalized,
      };
      const nextList = challengesRef.current.map((c) =>
        c.id === updated.id ? updated : c
      );
      challengesRef.current = nextList;
      setChallenges(nextList);
      await saveChallenge(updated);
    },
    [activeChallenge]
  );

  const removeHabitFromActive = useCallback(
    async (habitId: string) => {
      const target =
        challengesRef.current.find((c) => c.id === activeIdRef.current) ??
        activeChallenge;
      if (!target) return;
      const remaining = target.habits
        .filter((h) => h.id !== habitId)
        .slice()
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((h, i) => ({ ...h, sort_order: i }));
      const updated: Challenge = {
        ...target,
        updated_at: nextMonotonicIso(),
        habits: remaining,
      };
      const nextList = challengesRef.current.map((c) =>
        c.id === updated.id ? updated : c
      );
      challengesRef.current = nextList;
      setChallenges(nextList);
      const nextLogs = logsRef.current.filter((l) => l.habit_id !== habitId);
      logsRef.current = nextLogs;
      setLogs(nextLogs);
      await saveChallenge(updated);
      await deleteHabitCloudAndLogs(habitId, target.id, userId);
    },
    [activeChallenge, userId]
  );

  const completeActiveChallenge = useCallback(async () => {
    if (!activeChallenge) return;
    const updated: Challenge = {
      ...activeChallenge,
      status: 'completed',
      updated_at: nextMonotonicIso(),
    };
    await saveChallenge(updated);
    setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, [activeChallenge]);

  const removeChallenge = useCallback(
    async (id: string) => {
      await deleteChallengeById(id, userId);
      const remaining = challenges.filter((c) => c.id !== id);
      setChallenges(remaining);
      if (activeId === id) {
        const next = remaining[0] ?? null;
        activeIdRef.current = next?.id ?? null;
        setActiveId(next?.id ?? null);
        const nextLogs = next ? await getLogsByChallenge(next.id) : [];
        logsRef.current = nextLogs;
        setLogs(nextLogs);
      }
    },
    [challenges, activeId, userId]
  );

  const loadSampleArena = useCallback(async () => {
    const seeded = await seedDemoChallenge(userId);
    setChallenges((prev) => [seeded.challenge, ...prev]);
    activeIdRef.current = seeded.challenge.id;
    setActiveId(seeded.challenge.id);
    logsRef.current = seeded.logs;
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
    applySyncedWorkspace,
    selectChallenge,
    createChallenge,
    toggleHabitDay,
    toggleNextUncheckedToday,
    addHabitToActive,
    updateHabitInActive,
    reorderHabitInActive,
    removeHabitFromActive,
    completeActiveChallenge,
    removeChallenge,
    loadSampleArena,
    recordFocusSession,
  };
}
