import React, { useEffect, useState } from 'react';
import { Bell, BellRing, Moon, ShieldAlert, Sun } from 'lucide-react';
import type { AppSettings } from '../../types';
import {
  buildNightPreviewMessage,
  buildReminderMessage,
  checkNotificationPermissionAsync,
  formatTimeDisplay,
  getNotificationPermission,
  requestNotificationPermission,
  showAppNotification,
  type NotificationPermissionState,
  type ReminderContext,
} from '../../lib/notifications';
import { Button } from '../ui/Button';

interface RemindersSettingsSectionProps {
  reminders: AppSettings['reminders'];
  reminderContext: ReminderContext;
  onUpdateReminders: (patch: Partial<AppSettings['reminders']>) => void;
}

export const RemindersSettingsSection: React.FC<RemindersSettingsSectionProps> = ({
  reminders,
  reminderContext,
  onUpdateReminders,
}) => {
  const [notifPermission, setNotifPermission] =
    useState<NotificationPermissionState>(() => getNotificationPermission());
  const [notifFeedback, setNotifFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    void checkNotificationPermissionAsync().then(setNotifPermission);
  }, []);

  const previewNight = buildNightPreviewMessage(reminders, reminderContext);
  const fallbackContext: ReminderContext = {
    activeDayIndex: 18,
    totalDays: 60,
    winThreshold: 80,
    doneToday: 0,
    totalToday: 6,
    completionPct: 0,
    todayStatus: 'today',
    nextHabitName: 'Wake at 05:30 AM',
    pendingDailyTasksCount: 0,
  };
  const previewMorning = buildReminderMessage(
    'morning',
    reminders.morning_time,
    8 * 60,
    reminderContext.totalToday > 0 ? reminderContext : fallbackContext
  );
  const previewStreak = buildReminderMessage(
    'streak',
    reminders.streak_alert_time,
    23 * 60 + 15,
    reminderContext.totalToday > 0
      ? {
          ...reminderContext,
          doneToday:
            reminderContext.doneToday >= reminderContext.totalToday
              ? Math.max(0, reminderContext.totalToday - 2)
              : reminderContext.doneToday,
        }
      : { ...fallbackContext, doneToday: 3, completionPct: 50, nextHabitName: null }
  );

  const handleEnablePermission = async () => {
    setNotifFeedback(null);
    const nextPerm = await requestNotificationPermission();
    setNotifPermission(nextPerm);
    if (nextPerm === 'granted') {
      onUpdateReminders({ enabled: true });
      setNotifFeedback({
        type: 'ok',
        text: 'Notifications enabled! Reminders will trigger on your chosen schedule.',
      });
    } else if (nextPerm === 'denied') {
      setNotifFeedback({
        type: 'err',
        text: 'Permission denied. Enable notifications for VANTAGE in your browser or device settings.',
      });
    } else if (nextPerm === 'unsupported') {
      setNotifFeedback({
        type: 'err',
        text: 'Notifications are unavailable in this browser view. On iPhone/iPad, install VANTAGE via Share -> Add to Home Screen first.',
      });
    }
  };

  const handleSendTestNotification = async () => {
    setNotifFeedback(null);
    let perm = await checkNotificationPermissionAsync();
    setNotifPermission(perm);
    if (perm === 'default') {
      perm = await requestNotificationPermission();
      setNotifPermission(perm);
    }
    if (perm === 'granted') {
      const dispatched = await showAppNotification(
        previewNight.title,
        previewNight.body,
        'vantage-test-ping'
      );
      setNotifFeedback(
        dispatched
          ? {
              type: 'ok',
              text: `Test ping sent: "${previewNight.title} — ${previewNight.body}"`,
            }
          : {
              type: 'err',
              text: 'Notification API rejected the request in this browser environment.',
            }
      );
    } else {
      setNotifFeedback({
        type: 'err',
        text:
          perm === 'denied'
            ? 'Notifications are blocked for this site. Re-enable them in browser permissions to receive test alerts.'
            : 'Browser notifications are unavailable here.',
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-5 flex flex-col justify-between">
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[var(--accent)]" />
                <h3 className="text-base font-bold text-[var(--text-ink)]">
                  Daily Reminders &amp; Streak Alerts
                </h3>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Scheduled alerts aligned with your active challenge win rule.
              </p>
            </div>

            <span
              className={`px-2.5 py-1 rounded-full font-mono-num text-[11px] font-semibold ${
                notifPermission === 'granted'
                  ? 'bg-[#84A98C]/18 text-[#3F6B4B]'
                  : notifPermission === 'denied'
                  ? 'bg-[#B4534A]/12 text-[#B4534A]'
                  : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)] border border-[var(--border-stone)]'
              }`}
            >
              {notifPermission === 'granted'
                ? 'Notifications Granted'
                : notifPermission === 'denied'
                ? 'Permission Blocked'
                : notifPermission === 'unsupported'
                ? 'Not Supported'
                : 'Permission Needed'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={reminders.enabled}
                onChange={async (e) => {
                  const checked = e.target.checked;
                  const curPerm = await checkNotificationPermissionAsync();
                  if (checked && curPerm === 'default') {
                    const perm = await requestNotificationPermission();
                    setNotifPermission(perm);
                  } else {
                    setNotifPermission(curPerm);
                  }
                  onUpdateReminders({ enabled: checked });
                }}
                className="w-4 h-4 accent-[var(--accent)]"
              />
              <div>
                <div className="text-sm font-semibold text-[var(--text-ink)]">
                  Enable Daily Reminders
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Syncs schedule across your Laptop &amp; Phone
                </div>
              </div>
            </label>

            {notifPermission !== 'granted' && (
              <Button variant="primary" size="sm" onClick={handleEnablePermission}>
                <BellRing className="w-3.5 h-3.5" />
                <span>Allow Notifications</span>
              </Button>
            )}
          </div>

          <div className="space-y-3">
            <div className="p-4 rounded-xl border border-[var(--border-stone)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="flex items-start gap-3 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={reminders.morning_enabled}
                  onChange={(e) =>
                    onUpdateReminders({ morning_enabled: e.target.checked })
                  }
                  className="mt-1 w-4 h-4 accent-[var(--accent)]"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-ink)]">
                    <Sun className="w-3.5 h-3.5 text-[#A4824F]" />
                    <span>Morning Kickoff</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Lists today&apos;s habit count and next unchecked habit to execute first.
                  </p>
                </div>
              </label>
              <input
                type="time"
                aria-label="Morning Kickoff Time"
                value={reminders.morning_time}
                onChange={(e) =>
                  onUpdateReminders({
                    morning_time: e.target.value || '08:00',
                  })
                }
                className="px-3 py-2 text-xs font-mono-num rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-stone)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="flex items-start gap-3 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={reminders.night_enabled}
                  onChange={(e) =>
                    onUpdateReminders({ night_enabled: e.target.checked })
                  }
                  className="mt-1 w-4 h-4 accent-[var(--accent)]"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-ink)]">
                    <Moon className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Night Win-Rule Check</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Tells you exactly how many habits remain to hit your challenge threshold.
                  </p>
                </div>
              </label>
              <input
                type="time"
                aria-label="Night Check-In Time"
                value={reminders.night_time}
                onChange={(e) =>
                  onUpdateReminders({
                    night_time: e.target.value || '20:00',
                  })
                }
                className="px-3 py-2 text-xs font-mono-num rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-stone)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="flex items-start gap-3 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={reminders.streak_alert_enabled}
                  onChange={(e) =>
                    onUpdateReminders({
                      streak_alert_enabled: e.target.checked,
                    })
                  }
                  className="mt-1 w-4 h-4 accent-[var(--accent)]"
                />
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-ink)]">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#B4534A]" />
                    <span>Midnight Streak Alert</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Only alerts before midnight if your win rule isn&apos;t locked in yet.
                  </p>
                </div>
              </label>
              <input
                type="time"
                aria-label="Midnight Streak Alert Time"
                value={reminders.streak_alert_time}
                onChange={(e) =>
                  onUpdateReminders({
                    streak_alert_time: e.target.value || '23:00',
                  })
                }
                className="px-3 py-2 text-xs font-mono-num rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border-stone)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSendTestNotification}
            >
              <BellRing className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Send Test Notification</span>
            </Button>
            <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
              Active schedule: {formatTimeDisplay(reminders.morning_time)} ·{' '}
              {formatTimeDisplay(reminders.night_time)} ·{' '}
              {formatTimeDisplay(reminders.streak_alert_time)}
            </span>
          </div>

          {notifFeedback && (
            <div
              role="status"
              className={`rounded-xl px-3.5 py-2 text-xs ${
                notifFeedback.type === 'ok'
                  ? 'bg-[#84A98C]/15 text-[#3F6B4B]'
                  : 'bg-[#B4534A]/10 text-[#B4534A]'
              }`}
            >
              {notifFeedback.text}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-5 rounded-2xl bg-[#111113] text-[#FAF9F7] p-6 sm:p-7 flex flex-col justify-between gap-6 border border-white/10">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-num text-[11px] uppercase tracking-widest text-[#A1A1AA]">
              Live Alert Preview
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono-num bg-white/10 text-[#84A98C]">
              {reminders.enabled ? 'Active' : 'Paused'}
            </span>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl bg-[#18181B] border border-white/10 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-[#A1A1AA]">
                <span>{previewMorning.title}</span>
                <span>{formatTimeDisplay(reminders.morning_time)}</span>
              </div>
              <p className="text-xs text-[#E4E4E7] leading-relaxed">
                {previewMorning.body}
              </p>
            </div>

            <div className="rounded-xl bg-[#18181B] border border-[#84A98C]/35 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-[#84A98C]">
                <span>{previewNight.title}</span>
                <span>{formatTimeDisplay(reminders.night_time)}</span>
              </div>
              <p className="text-xs text-[#FAF9F7] leading-relaxed font-medium">
                {previewNight.body}
              </p>
            </div>

            <div className="rounded-xl bg-[#18181B] border border-[#B4534A]/35 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-[#F2A7A0]">
                <span>{previewStreak.title}</span>
                <span>{formatTimeDisplay(reminders.streak_alert_time)}</span>
              </div>
              <p className="text-xs text-[#E4E4E7] leading-relaxed">
                {previewStreak.body}
              </p>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 text-[11px] text-[#71717A] leading-relaxed">
          Alerts fire once per day per scheduled slot. Once you hit 100% (or clear your win threshold for the Streak Alert), unnecessary notifications are skipped automatically.
        </div>
      </div>
    </div>
  );
};
