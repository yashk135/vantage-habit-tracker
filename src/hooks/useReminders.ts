import { useEffect, useRef } from 'react';
import type { Challenge, DailyTask, DayAnalysis, ReminderSettings } from '../types';
import { formatDateISO } from '../lib/storage';
import {
  checkNotificationPermissionAsync,
  evaluateDueReminders,
  loadReminderSentMap,
  markReminderSent,
  showAppNotification,
  syncNativeReminderSchedules,
  type ReminderContext,
} from '../lib/notifications';

interface UseRemindersOptions {
  enabled: boolean;
  reminders: ReminderSettings;
  activeChallenge: Challenge | null;
  todayAnalysis: DayAnalysis | null;
  nextHabitName: string | null;
  dailyTasks: DailyTask[];
  onNotificationFired?: (summary: string) => void;
}

export function useReminders({
  enabled,
  reminders,
  activeChallenge,
  todayAnalysis,
  nextHabitName,
  dailyTasks,
  onNotificationFired,
}: UseRemindersOptions): void {
  const latestRef = useRef({
    enabled,
    reminders,
    activeChallenge,
    todayAnalysis,
    nextHabitName,
    dailyTasks,
    onNotificationFired,
  });
  latestRef.current = {
    enabled,
    reminders,
    activeChallenge,
    todayAnalysis,
    nextHabitName,
    dailyTasks,
    onNotificationFired,
  };

  useEffect(() => {
    if (!enabled) return;

    const buildCtx = (): { now: Date; todayISO: string; ctx: ReminderContext } => {
      const cur = latestRef.current;
      const now = new Date();
      const todayISO = formatDateISO(now);
      const pendingDailyCount = cur.dailyTasks.filter(
        (t) => t.date === todayISO && !t.completed
      ).length;

      return {
        now,
        todayISO,
        ctx: {
          activeDayIndex: cur.todayAnalysis?.day_index,
          totalDays: cur.activeChallenge?.total_days,
          winThreshold: cur.activeChallenge?.win_threshold ?? 80,
          doneToday: cur.todayAnalysis?.habits_done ?? 0,
          totalToday: cur.todayAnalysis?.habits_total ?? 0,
          completionPct: cur.todayAnalysis?.completion_pct ?? 0,
          todayStatus: cur.todayAnalysis?.status,
          nextHabitName: cur.nextHabitName,
          pendingDailyTasksCount: pendingDailyCount,
        },
      };
    };

    const { ctx: initCtx } = buildCtx();
    void syncNativeReminderSchedules(reminders, initCtx);

    if (!reminders.enabled) return;

    let cancelled = false;

    const runCheck = async () => {
      if (cancelled) return;
      if ((await checkNotificationPermissionAsync()) !== 'granted') return;

      const cur = latestRef.current;
      const { now, todayISO, ctx } = buildCtx();
      const sentMap = loadReminderSentMap();
      const due = evaluateDueReminders(cur.reminders, now, todayISO, ctx, sentMap);

      for (const item of due) {
        if (cancelled) return;
        const ok = await showAppNotification(
          item.title,
          item.body,
          `vantage-${item.slot}-${todayISO}`
        );
        if (ok) {
          markReminderSent(item.slot, todayISO);
          cur.onNotificationFired?.(`${item.title} — ${item.body}`);
        }
      }
    };

    void runCheck();
    const interval = window.setInterval(() => {
      void runCheck();
    }, 30_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runCheck();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onVisibility);
    };
  }, [
    enabled,
    reminders.enabled,
    reminders.morning_enabled,
    reminders.morning_time,
    reminders.night_enabled,
    reminders.night_time,
    reminders.streak_alert_enabled,
    reminders.streak_alert_time,
  ]);
}
