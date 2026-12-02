import { describe, expect, it } from 'vitest';
import {
  computeHabitsLeftToWin,
  evaluateDueReminders,
  formatTimeDisplay,
  parseTimeToMinutes,
  type ReminderContext,
} from './notifications';
import { DEFAULT_SETTINGS, parseBackupJSON } from './storage';
import type { ReminderSettings } from '../types';

const BASE_REMINDERS: ReminderSettings = {
  enabled: true,
  morning_enabled: true,
  morning_time: '08:00',
  night_enabled: true,
  night_time: '20:00',
  streak_alert_enabled: true,
  streak_alert_time: '23:00',
};

const BASE_CTX: ReminderContext = {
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

describe('Reminder schedule engine', () => {
  it('parses and formats 24h times safely', () => {
    expect(parseTimeToMinutes('08:00')).toBe(480);
    expect(parseTimeToMinutes('20:30')).toBe(1230);
    expect(parseTimeToMinutes('25:00')).toBeNull();
    expect(parseTimeToMinutes('bad')).toBeNull();
    expect(formatTimeDisplay('00:05')).toBe('12:05 AM');
    expect(formatTimeDisplay('20:00')).toBe('8:00 PM');
  });

  it('computes exact remaining habits needed to hit win threshold', () => {
    expect(computeHabitsLeftToWin(3, 6, 80)).toBe(2); // need ceil(4.8) = 5 -> 2 left
    expect(computeHabitsLeftToWin(5, 6, 80)).toBe(0);
    expect(computeHabitsLeftToWin(0, 5, 80)).toBe(4);
  });

  it('fires night win-rule check with exact remaining count inside window', () => {
    const now = new Date(2026, 11, 2, 20, 10, 0); // 20:10
    const due = evaluateDueReminders(
      BASE_REMINDERS,
      now,
      '2026-12-02',
      BASE_CTX,
      {}
    );
    expect(due).toHaveLength(1);
    expect(due[0].slot).toBe('night');
    expect(due[0].body).toContain('2 habits left to hit your 80% win rule today');
  });

  it('does not re-send a reminder already dispatched on the same day', () => {
    const now = new Date(2026, 11, 2, 20, 15, 0);
    const due = evaluateDueReminders(
      BASE_REMINDERS,
      now,
      '2026-12-02',
      BASE_CTX,
      { night: '2026-12-02' }
    );
    expect(due).toHaveLength(0);
  });

  it('triggers midnight streak alert only when win rule is not yet met', () => {
    const now = new Date(2026, 11, 2, 23, 15, 0); // 23:15
    const dueMissing = evaluateDueReminders(
      BASE_REMINDERS,
      now,
      '2026-12-02',
      BASE_CTX,
      {}
    );
    expect(dueMissing.map((d) => d.slot)).toEqual(['streak']);
    expect(dueMissing[0].body).toContain('2 more habits');

    const dueAlreadyWon = evaluateDueReminders(
      BASE_REMINDERS,
      now,
      '2026-12-02',
      {
        ...BASE_CTX,
        doneToday: 5,
        completionPct: 83,
        todayStatus: 'won',
      },
      {}
    );
    expect(dueAlreadyWon).toHaveLength(0);
  });

  it('merges reminder settings safely during backup import when omitted', () => {
    const raw = JSON.stringify({
      challenges: [],
      daily_logs: [],
      daily_tasks: [],
      focus_sessions: [],
      settings: {
        theme: 'obsidian',
      },
    });
    const parsed = parseBackupJSON(raw, 'u-1');
    expect(parsed.settings?.reminders).toEqual(DEFAULT_SETTINGS.reminders);
  });
});
