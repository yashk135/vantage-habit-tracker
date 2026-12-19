import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Challenge, DailyLog, DailyTask, FocusSession } from '../types';
import {
  nextMonotonicIso,
  parseBackupJSON,
  type SyncTombstones,
} from './storage';
import {
  clearRuntimeSupabaseConfig,
  getSupabaseClient,
  getSupabaseConfig,
  saveRuntimeSupabaseConfig,
} from './supabase';
import {
  mergeChallenges,
  mergeDailyLogs,
  mergeDailyTasks,
  mergeFocusSessions,
} from './sync';
import {
  bumpLocalMutationEpoch,
  enqueueCloudWrite,
  getLastLocalCloudWriteAt,
  getLocalMutationEpoch,
  hasPendingCloudWrites,
  waitForPendingCloudWrites,
} from './syncCoordinator';

const EMPTY_TOMBSTONES: SyncTombstones = {
  challenges: [],
  habits: [],
  daily_tasks: [],
};

function makeChallenge(overrides: Partial<Challenge> = {}): Challenge {
  const id = overrides.id ?? 'ch-1';
  return {
    id,
    user_id: overrides.user_id ?? 'user-1',
    name: overrides.name ?? '60-Day Arena',
    total_days: overrides.total_days ?? 60,
    start_date: overrides.start_date ?? '2026-11-01',
    win_threshold: overrides.win_threshold ?? 80,
    strict_mode: overrides.strict_mode ?? false,
    rest_weekdays: overrides.rest_weekdays ?? [0],
    status: overrides.status ?? 'active',
    created_at: overrides.created_at ?? '2026-11-01T06:00:00.000Z',
    updated_at: overrides.updated_at,
    habits: overrides.habits ?? [
      {
        id: 'h-1',
        challenge_id: id,
        name: 'Deep Work',
        category: 'Work',
        target_goal: 50,
        exempt_rest_days: false,
        sort_order: 0,
      },
    ],
  };
}

describe('Two-way Supabase merge engine', () => {
  it('merges cloud challenges, promotes local guest challenges, and respects tombstones', () => {
    const localGuest = makeChallenge({
      id: 'ch-guest',
      user_id: 'local-challenger',
      name: 'Offline Local Protocol',
    });
    const localDeleted = makeChallenge({ id: 'ch-deleted', user_id: 'user-1' });
    const cloudOnly = makeChallenge({
      id: 'ch-cloud',
      user_id: 'user-1',
      name: 'Created on Phone',
      created_at: '2026-11-10T08:00:00.000Z',
    });
    const cloudResurrectAttempt = makeChallenge({
      id: 'ch-deleted',
      user_id: 'user-1',
    });

    const { merged, toPushChallenges } = mergeChallenges(
      [localGuest, localDeleted],
      [cloudOnly, cloudResurrectAttempt],
      { challenges: ['ch-deleted'], habits: [], daily_tasks: [] },
      'user-1'
    );

    expect(merged.map((c) => c.id)).toEqual(['ch-cloud', 'ch-guest']);
    expect(merged.find((c) => c.id === 'ch-guest')?.user_id).toBe('user-1');
    expect(toPushChallenges.map((c) => c.id)).toEqual(['ch-guest']);
  });

  it('uses LWW updated_at and strips tombstoned habits when merging challenges', () => {
    const localUpdated = makeChallenge({
      id: 'ch-1',
      updated_at: '2026-12-01T10:00:00.000Z',
      habits: [
        {
          id: 'h-1',
          challenge_id: 'ch-1',
          name: 'Deep Work',
          category: 'Work',
          target_goal: 50,
          exempt_rest_days: false,
          sort_order: 0,
        },
        {
          id: 'h-new',
          challenge_id: 'ch-1',
          name: 'Reading',
          category: 'Mind',
          target_goal: 40,
          exempt_rest_days: true,
          sort_order: 1,
        },
      ],
    });
    const cloudStale = makeChallenge({
      id: 'ch-1',
      updated_at: '2026-12-01T08:00:00.000Z',
      habits: [
        ...localUpdated.habits.slice(0, 1),
        {
          id: 'h-deleted-offline',
          challenge_id: 'ch-1',
          name: 'Old Habit',
          category: 'Body',
          target_goal: 10,
          exempt_rest_days: false,
          sort_order: 1,
        },
      ],
    });

    const { merged, toPushChallenges } = mergeChallenges(
      [localUpdated],
      [cloudStale],
      { challenges: [], habits: ['h-deleted-offline'], daily_tasks: [] },
      'user-1'
    );

    expect(merged).toHaveLength(1);
    expect(merged[0].habits.map((h) => h.id)).toEqual(['h-1', 'h-new']);
    expect(toPushChallenges).toHaveLength(1);
  });

  it('merges daily logs by canonical key with timestamp precedence and prunes orphans', () => {
    const validCh = new Set(['ch-1']);
    const validHb = new Set(['h-1']);

    const localLogs: DailyLog[] = [
      {
        id: 'h-1_1',
        challenge_id: 'ch-1',
        habit_id: 'h-1',
        day_index: 1,
        date: '2026-11-01',
        completed: true,
        updated_at: '2026-12-01T09:00:00.000Z',
      },
      {
        id: 'h-1_2',
        challenge_id: 'ch-1',
        habit_id: 'h-1',
        day_index: 2,
        date: '2026-11-02',
        completed: false,
        updated_at: '2026-12-01T07:00:00.000Z',
      },
      {
        id: 'h-orphan_1',
        challenge_id: 'ch-deleted',
        habit_id: 'h-orphan',
        day_index: 1,
        date: '2026-11-01',
        completed: true,
      },
    ];

    const cloudLogs: DailyLog[] = [
      {
        id: 'h-1_1',
        challenge_id: 'ch-1',
        habit_id: 'h-1',
        day_index: 1,
        date: '2026-11-01',
        completed: false,
        updated_at: '2026-12-01T08:00:00.000Z',
      },
      {
        id: 'h-1_2',
        challenge_id: 'ch-1',
        habit_id: 'h-1',
        day_index: 2,
        date: '2026-11-02',
        completed: true,
        updated_at: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 'h-1_3',
        challenge_id: 'ch-1',
        habit_id: 'h-1',
        day_index: 3,
        date: '2026-11-03',
        completed: true,
        updated_at: '2026-12-01T10:05:00.000Z',
      },
    ];

    const { merged, toPushLogs } = mergeDailyLogs(
      localLogs,
      cloudLogs,
      validCh,
      validHb
    );

    expect(merged).toHaveLength(3);
    expect(merged.find((l) => l.day_index === 1)?.completed).toBe(true);
    expect(merged.find((l) => l.day_index === 2)?.completed).toBe(true);
    expect(merged.find((l) => l.day_index === 3)?.completed).toBe(true);
    expect(toPushLogs.map((l) => l.day_index)).toEqual([1]);
  });

  it('merges daily tasks & focus sessions across devices without duplication', () => {
    const localTasks: DailyTask[] = [
      {
        id: 't-local',
        user_id: 'local-challenger',
        date: '2026-12-01',
        title: 'Run 5K',
        completed: true,
        tag: 'Body',
        created_at: '2026-12-01T05:00:00.000Z',
        updated_at: '2026-12-01T06:00:00.000Z',
      },
    ];
    const cloudTasks: DailyTask[] = [
      {
        id: 't-cloud',
        user_id: 'user-1',
        date: '2026-12-01',
        title: 'Read 20 pages',
        completed: false,
        tag: 'Mind',
        created_at: '2026-12-01T05:30:00.000Z',
      },
    ];

    const taskRes = mergeDailyTasks(
      localTasks,
      cloudTasks,
      EMPTY_TOMBSTONES,
      'user-1'
    );
    expect(taskRes.merged.map((t) => t.id)).toEqual(['t-local', 't-cloud']);
    expect(taskRes.merged[0].user_id).toBe('user-1');
    expect(taskRes.toPushTasks.map((t) => t.id)).toEqual(['t-local']);

    const localSessions: FocusSession[] = [
      {
        id: 's-1',
        user_id: 'local-challenger',
        challenge_id: 'ch-deleted',
        habit_id: 'h-deleted',
        mode: 'ghost',
        target_seconds: 1500,
        actual_seconds: 1500,
        overtime_seconds: 0,
        status: 'conquered',
        date: '2026-12-01',
        created_at: '2026-12-01T07:00:00.000Z',
      },
    ];
    const cloudSessions: FocusSession[] = [
      {
        id: 's-2',
        user_id: 'user-1',
        challenge_id: 'ch-live',
        habit_id: 'h-live',
        mode: 'focus',
        target_seconds: 1800,
        actual_seconds: 1800,
        overtime_seconds: 0,
        status: 'conquered',
        date: '2026-12-01',
        created_at: '2026-12-01T08:00:00.000Z',
      },
    ];

    const sessRes = mergeFocusSessions(
      localSessions,
      cloudSessions,
      'user-1',
      new Set(['ch-live']),
      new Set(['h-live'])
    );
    expect(sessRes.merged.map((s) => s.id)).toEqual(['s-2', 's-1']);
    expect(sessRes.toPushSessions.map((s) => s.id)).toEqual(['s-1']);
    expect(sessRes.toPushSessions[0].challenge_id).toBeUndefined();
    expect(sessRes.toPushSessions[0].habit_id).toBeUndefined();
    expect(sessRes.merged[0].challenge_id).toBe('ch-live');
  });
});

describe('Runtime Supabase client configuration', () => {
  const store = new Map<string, string>();
  const prevStorage = globalThis.localStorage;

  beforeEach(() => {
    store.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });
    clearRuntimeSupabaseConfig();
  });

  afterEach(() => {
    clearRuntimeSupabaseConfig();
    if (prevStorage) {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });

  it('validates and activates runtime URL + Anon Key cleanly', () => {
    const emptyEnv = { url: '', anonKey: '' };
    const badUrl = saveRuntimeSupabaseConfig('not-a-url', 'valid-length-key-1234567890');
    expect(badUrl.ok).toBe(false);

    const badKey = saveRuntimeSupabaseConfig('https://example.supabase.co', 'short');
    expect(badKey.ok).toBe(false);

    const good = saveRuntimeSupabaseConfig(
      'https://example.supabase.co/',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test_anon_key_12345'
    );
    expect(good.ok).toBe(true);
    expect(getSupabaseConfig(emptyEnv)).toMatchObject({
      url: 'https://example.supabase.co',
      source: 'runtime',
      configured: true,
    });
    expect(getSupabaseClient(emptyEnv)).not.toBeNull();

    clearRuntimeSupabaseConfig();
    expect(getSupabaseConfig(emptyEnv).configured).toBe(false);
    expect(getSupabaseClient(emptyEnv)).toBeNull();
  });
});

describe('JSON Backup Import validation', () => {
  it('parses VANTAGE JSON backup, scopes user_id, canonicalizes logs, and rejects invalid files', () => {
    expect(() => parseBackupJSON('not json', 'u-1')).toThrow(/Invalid JSON/);
    expect(() => parseBackupJSON(JSON.stringify({ hello: 'world' }), 'u-1')).toThrow(
      /does not look like a VANTAGE/
    );

    const payload = JSON.stringify({
      app: 'VANTAGE',
      version: 2,
      challenges: [
        {
          id: 'ch-1',
          user_id: 'old-user',
          name: 'Backup Protocol',
          total_days: 30,
          start_date: '2026-12-01',
          habits: [
            {
              id: 'hb-1',
              challenge_id: 'ch-1',
              name: 'Deep Work',
              category: 'Work',
              target_goal: 25,
            },
          ],
        },
      ],
      daily_logs: [
        {
          id: 'random-old-id',
          challenge_id: 'ch-1',
          habit_id: 'hb-1',
          day_index: 2,
          date: '2026-12-02',
          completed: true,
        },
        {
          id: 'orphan',
          challenge_id: 'ch-missing',
          habit_id: 'hb-missing',
          day_index: 1,
          date: '2026-12-01',
          completed: true,
        },
      ],
      daily_tasks: [
        {
          id: 'dt-1',
          user_id: 'old-user',
          date: '2026-12-02',
          title: 'Ship code',
          completed: false,
          tag: 'Work',
        },
      ],
      focus_sessions: [
        {
          id: 'fs-1',
          user_id: 'old-user',
          challenge_id: 'ch-deleted',
          mode: 'focus',
          target_seconds: 1500,
          actual_seconds: 1500,
        },
      ],
    });

    const res = parseBackupJSON(payload, 'u-new');
    expect(res.challenges[0].user_id).toBe('u-new');
    expect(res.logs).toHaveLength(1);
    expect(res.logs[0].id).toBe('hb-1_2');
    expect(res.dailyTasks[0].user_id).toBe('u-new');
    expect(res.sessions[0].challenge_id).toBeUndefined();
  });

  it('rejects oversized or malformed backup payloads cleanly', () => {
    const oversized = 'x'.repeat(10 * 1024 * 1024 + 10);
    expect(() => parseBackupJSON(oversized, 'u-1')).toThrow(/too large/i);
    expect(() => parseBackupJSON('[1, 2, 3]', 'u-1')).toThrow(/malformed/i);

    const extreme = JSON.stringify({
      app: 'VANTAGE',
      challenges: [
        {
          id: 'ch-ext',
          name: 'A'.repeat(300),
          total_days: 99999,
          win_threshold: 5,
          rest_weekdays: [0, 99, 6],
          habits: [{ id: 'hb-ext', name: 'H'.repeat(300), category: 'C'.repeat(120) }],
        },
      ],
    });
    const clamped = parseBackupJSON(extreme, 'u-1');
    expect(clamped.challenges[0].name).toHaveLength(120);
    expect(clamped.challenges[0].total_days).toBe(3650);
    expect(clamped.challenges[0].win_threshold).toBe(10);
    expect(clamped.challenges[0].rest_weekdays).toEqual([0, 6]);
    expect(clamped.challenges[0].habits[0].name).toHaveLength(120);
    expect(clamped.challenges[0].habits[0].category).toHaveLength(60);
  });
});

describe('Sync coordinator concurrency & rapid toggle guarantees', () => {
  it('serializes rapid writes per entity key in FIFO order and tracks pending writes', async () => {
    const startEpoch = getLocalMutationEpoch();
    const events: string[] = [];
    let latestServerValue = false;

    const p1 = enqueueCloudWrite('log:h1_1', async () => {
      bumpLocalMutationEpoch();
      events.push('start-1');
      await new Promise((r) => setTimeout(r, 35));
      latestServerValue = true;
      events.push('end-1');
    });

    expect(hasPendingCloudWrites()).toBe(true);

    const p2 = enqueueCloudWrite('log:h1_1', async () => {
      bumpLocalMutationEpoch();
      events.push('start-2');
      await new Promise((r) => setTimeout(r, 10));
      latestServerValue = false;
      events.push('end-2');
    });

    await Promise.all([p1, p2]);
    await waitForPendingCloudWrites();

    expect(events).toEqual(['start-1', 'end-1', 'start-2', 'end-2']);
    expect(latestServerValue).toBe(false);
    expect(hasPendingCloudWrites()).toBe(false);
    expect(getLocalMutationEpoch()).toBe(startEpoch + 2);
    expect(Date.now() - getLastLocalCloudWriteAt()).toBeLessThan(1000);
  });

  it('generates strictly monotonic timestamps for sub-millisecond rapid clicks', () => {
    const t1 = Date.parse(nextMonotonicIso());
    const t2 = Date.parse(nextMonotonicIso());
    const t3 = Date.parse(nextMonotonicIso());
    expect(t2).toBeGreaterThan(t1);
    expect(t3).toBeGreaterThan(t2);
  });
});
