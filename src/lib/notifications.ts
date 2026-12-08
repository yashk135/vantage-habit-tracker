import type { ReminderSettings } from '../types';
import { getDesktopBridge, getPlatformKind } from './nativeAuth';

export type NotificationPermissionState =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export type ReminderSlot = 'morning' | 'night' | 'streak';

export interface ReminderContext {
  activeDayIndex?: number;
  totalDays?: number;
  winThreshold?: number;
  doneToday: number;
  totalToday: number;
  completionPct: number;
  todayStatus?: string;
  nextHabitName?: string | null;
  pendingDailyTasksCount: number;
}

export interface ScheduledNotificationItem {
  slot: ReminderSlot;
  title: string;
  body: string;
}

const REMINDER_SENT_STORAGE_KEY = 'vantage_reminder_sent_v1';

export function isNotificationSupported(): boolean {
  const kind = getPlatformKind();
  if (kind === 'electron' || kind === 'capacitor') return true;
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermissionState {
  const kind = getPlatformKind();
  if (kind === 'electron') return 'granted';
  if (kind === 'capacitor') return 'default';
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return window.Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export async function checkNotificationPermissionAsync(): Promise<NotificationPermissionState> {
  const kind = getPlatformKind();
  if (kind === 'electron') return 'granted';
  if (kind === 'capacitor') {
    try {
      const { LocalNotifications } = await import(
        '@capacitor/local-notifications'
      );
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  return getNotificationPermission();
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  const kind = getPlatformKind();
  if (kind === 'electron') return 'granted';
  if (kind === 'capacitor') {
    try {
      const { LocalNotifications } = await import(
        '@capacitor/local-notifications'
      );
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const result = await window.Notification.requestPermission();
    return result;
  } catch {
    return getNotificationPermission();
  }
}

/** Parse "HH:MM" (24-hour clock) into total minutes since midnight [0..1439]. */
export function parseTimeToMinutes(hhmm: string): number | null {
  if (!/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number.parseInt(hStr, 10);
  const m = Number.parseInt(mStr, 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function formatTimeDisplay(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function computeHabitsLeftToWin(
  doneToday: number,
  totalToday: number,
  winThreshold: number
): number {
  if (totalToday <= 0) return 0;
  const needed = Math.ceil((Math.max(1, winThreshold) / 100) * totalToday);
  return Math.max(0, needed - doneToday);
}

function pluralHabit(n: number): string {
  return n === 1 ? 'habit' : 'habits';
}

function pluralTask(n: number): string {
  return n === 1 ? 'task' : 'tasks';
}

export function buildReminderMessage(
  slot: ReminderSlot,
  timeStr: string,
  nowMinutes: number,
  ctx: ReminderContext
): ScheduledNotificationItem {
  const timeLabel = formatTimeDisplay(timeStr);
  const dayTag =
    ctx.activeDayIndex && ctx.totalDays
      ? `Day ${ctx.activeDayIndex}/${ctx.totalDays}`
      : 'Today';
  const threshold = ctx.winThreshold ?? 80;
  const remainingTotal = Math.max(0, ctx.totalToday - ctx.doneToday);
  const leftForWin = computeHabitsLeftToWin(
    ctx.doneToday,
    ctx.totalToday,
    threshold
  );

  if (slot === 'morning') {
    if (ctx.totalToday > 0) {
      const nextPart = ctx.nextHabitName ? ` First up: ${ctx.nextHabitName}.` : '';
      return {
        slot,
        title: `Morning Protocol · ${dayTag}`,
        body: `${ctx.totalToday} ${pluralHabit(ctx.totalToday)} on the board today.${nextPart}`,
      };
    }
    if (ctx.pendingDailyTasksCount > 0) {
      return {
        slot,
        title: `Morning Protocol · ${timeLabel}`,
        body: `${ctx.pendingDailyTasksCount} Daily Challenge ${pluralTask(ctx.pendingDailyTasksCount)} queued today.`,
      };
    }
    return {
      slot,
      title: `Morning Protocol · ${timeLabel}`,
      body: 'Open VANTAGE to lock in today’s execution plan.',
    };
  }

  if (slot === 'night') {
    if (ctx.totalToday > 0) {
      if (leftForWin > 0) {
        return {
          slot,
          title: `${timeLabel} check · ${dayTag}`,
          body: `${leftForWin} ${pluralHabit(leftForWin)} left to hit your ${threshold}% win rule today (${ctx.doneToday}/${ctx.totalToday} done).`,
        };
      }
      return {
        slot,
        title: `${timeLabel} check · ${dayTag}`,
        body: `${threshold}% win rule hit (${ctx.doneToday}/${ctx.totalToday}) — ${remainingTotal} bonus ${pluralHabit(remainingTotal)} remaining.`,
      };
    }
    return {
      slot,
      title: `${timeLabel} check · Daily Challenge`,
      body: `${ctx.pendingDailyTasksCount} daily ${pluralTask(ctx.pendingDailyTasksCount)} still unchecked today.`,
    };
  }

  // streak alert
  const minsLeft = Math.max(1, 24 * 60 - nowMinutes);
  const hrs = Math.floor(minsLeft / 60);
  const remM = minsLeft % 60;
  const windowLabel = hrs > 0 ? `${hrs}h ${remM}m` : `${remM}m`;

  if (ctx.totalToday > 0) {
    const needed = leftForWin > 0 ? leftForWin : remainingTotal;
    return {
      slot,
      title: `Midnight Streak Alert · ${dayTag}`,
      body: `${windowLabel} before midnight: complete ${needed} more ${pluralHabit(needed)} to protect your ${threshold}% streak.`,
    };
  }
  return {
    slot,
    title: 'Midnight Streak Alert',
    body: `${windowLabel} before midnight: ${ctx.pendingDailyTasksCount} daily ${pluralTask(ctx.pendingDailyTasksCount)} remaining.`,
  };
}

/** Pure evaluator determining which notifications are due at `now`. */
export function evaluateDueReminders(
  settings: ReminderSettings,
  now: Date,
  todayISO: string,
  ctx: ReminderContext,
  sentMap: Record<string, string>
): ScheduledNotificationItem[] {
  if (!settings.enabled) return [];

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const threshold = ctx.winThreshold ?? 80;
  const isTodayRest = ctx.todayStatus === 'rest';
  const hasIncompleteHabits =
    ctx.totalToday > 0 && ctx.doneToday < ctx.totalToday;
  const isTodayWon =
    ctx.todayStatus === 'won' ||
    (ctx.totalToday > 0 && ctx.completionPct >= threshold);
  const hasPendingWork =
    hasIncompleteHabits || ctx.pendingDailyTasksCount > 0;

  const due: ScheduledNotificationItem[] = [];

  // 1. Morning Kickoff (2-hour catch-up window so it won't fire late at night)
  if (settings.morning_enabled && sentMap.morning !== todayISO) {
    const morningMin = parseTimeToMinutes(settings.morning_time);
    if (
      morningMin !== null &&
      nowMinutes >= morningMin &&
      nowMinutes < morningMin + 120
    ) {
      if (!isTodayRest || ctx.pendingDailyTasksCount > 0) {
        due.push(
          buildReminderMessage('morning', settings.morning_time, nowMinutes, ctx)
        );
      }
    }
  }

  // 2. Night Check-In (2.5-hour window; skipped if 100% done)
  if (settings.night_enabled && sentMap.night !== todayISO && hasPendingWork) {
    const nightMin = parseTimeToMinutes(settings.night_time);
    if (
      nightMin !== null &&
      nowMinutes >= nightMin &&
      nowMinutes < nightMin + 150
    ) {
      if (!isTodayRest || ctx.pendingDailyTasksCount > 0) {
        due.push(
          buildReminderMessage('night', settings.night_time, nowMinutes, ctx)
        );
      }
    }
  }

  // 3. Midnight Streak Alert (fires anytime after alert time until 23:59 if win rule not yet met)
  if (
    settings.streak_alert_enabled &&
    sentMap.streak !== todayISO &&
    hasPendingWork &&
    !isTodayRest &&
    !isTodayWon
  ) {
    const streakMin = parseTimeToMinutes(settings.streak_alert_time);
    if (streakMin !== null && nowMinutes >= streakMin) {
      due.push(
        buildReminderMessage('streak', settings.streak_alert_time, nowMinutes, ctx)
      );
    }
  }

  return due;
}

export function loadReminderSentMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(REMINDER_SENT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export function markReminderSent(
  slot: ReminderSlot,
  todayISO: string
): Record<string, string> {
  const current = loadReminderSentMap();
  const next = { ...current, [slot]: todayISO };
  try {
    localStorage.setItem(REMINDER_SENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

const ANDROID_CHANNEL_ID = 'vantage_reminders';

async function ensureAndroidChannel(): Promise<void> {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  await LocalNotifications.createChannel({
    id: ANDROID_CHANNEL_ID,
    name: 'VANTAGE Habit Reminders',
    description: 'Morning kickoff, night win-rule check, and midnight streak alerts',
    importance: 4,
    visibility: 1,
  }).catch(() => undefined);
}

/** Keep native Android OS daily reminder alarms synced with user settings. */
export async function syncNativeReminderSchedules(
  settings: ReminderSettings,
  ctx: ReminderContext
): Promise<void> {
  if (getPlatformKind() !== 'capacitor') return;
  try {
    const perm = await checkNotificationPermissionAsync();
    if (perm !== 'granted') return;

    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await ensureAndroidChannel();
    await LocalNotifications.cancel({
      notifications: [{ id: 101 }, { id: 102 }, { id: 103 }],
    }).catch(() => undefined);

    if (!settings.enabled) return;

    const toSchedule: {
      id: number;
      title: string;
      body: string;
      channelId: string;
      schedule: { on: { hour: number; minute: number }; allowWhileIdle: boolean };
    }[] = [];

    const addSlot = (
      id: number,
      slot: ReminderSlot,
      enabled: boolean,
      timeStr: string
    ) => {
      if (!enabled) return;
      const mins = parseTimeToMinutes(timeStr);
      if (mins === null) return;
      const hour = Math.floor(mins / 60);
      const minute = mins % 60;
      const msg = buildReminderMessage(slot, timeStr, mins, ctx);
      toSchedule.push({
        id,
        title: msg.title,
        body: msg.body,
        channelId: ANDROID_CHANNEL_ID,
        schedule: { on: { hour, minute }, allowWhileIdle: true },
      });
    };

    addSlot(101, 'morning', settings.morning_enabled, settings.morning_time);
    addSlot(102, 'night', settings.night_enabled, settings.night_time);
    addSlot(103, 'streak', settings.streak_alert_enabled, settings.streak_alert_time);

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // Non-fatal on unsupported OS variants
  }
}

/** Dispatch notification natively on Electron / Capacitor Android, or via SW/Browser API on Web. */
export async function showAppNotification(
  title: string,
  body: string,
  tag = 'vantage-reminder'
): Promise<boolean> {
  const kind = getPlatformKind();

  if (kind === 'electron') {
    const bridge = getDesktopBridge();
    if (bridge?.notify) {
      try {
        const sent = await bridge.notify(title, body);
        if (sent) return true;
      } catch {
        // Fallback to Chromium Notification below
      }
    }
  }

  if (kind === 'capacitor') {
    try {
      const perm = await checkNotificationPermissionAsync();
      if (perm !== 'granted') return false;
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await ensureAndroidChannel();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor((Date.now() % 1_000_000) + 1000),
            title,
            body,
            channelId: ANDROID_CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 250) },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if ((await checkNotificationPermissionAsync()) !== 'granted') return false;

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.active && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag,
        });
        return true;
      }
    }
  } catch {
    // Fall through to window.Notification
  }

  try {
    new window.Notification(title, {
      body,
      icon: '/icon-192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

export function buildNightPreviewMessage(
  settings: ReminderSettings,
  ctx: ReminderContext
): { title: string; body: string } {
  const sampleCtx: ReminderContext =
    ctx.totalToday > 0
      ? ctx
      : {
          activeDayIndex: 18,
          totalDays: 60,
          winThreshold: 80,
          doneToday: 3,
          totalToday: 6,
          completionPct: 50,
          todayStatus: 'today',
          nextHabitName: 'Read 25 Pages',
          pendingDailyTasksCount: 0,
        };
  const nightMin = parseTimeToMinutes(settings.night_time) ?? 20 * 60;
  const item = buildReminderMessage('night', settings.night_time, nightMin, {
    ...sampleCtx,
    doneToday:
      sampleCtx.totalToday > 0 && sampleCtx.doneToday === sampleCtx.totalToday
        ? Math.max(0, sampleCtx.totalToday - 2)
        : sampleCtx.doneToday,
  });
  return { title: item.title, body: item.body };
}
