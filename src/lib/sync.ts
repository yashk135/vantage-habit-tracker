import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type {
  AppSettings,
  Challenge,
  DailyLog,
  DailyTask,
  FocusSession,
  Habit,
  Profile,
} from '../types';
import {
  clearSyncTombstones,
  DEFAULT_PROFILE,
  getAllChallenges,
  getAllDailyTasks,
  getAllLogs,
  getFocusSessions,
  getProfile,
  getSyncTombstones,
  replaceSyncedLocalSnapshot,
  saveSettings,
  type SyncTombstones,
} from './storage';
import { getSupabaseClient } from './supabase';
import {
  enqueueCloudWrite,
  getLastLocalCloudWriteAt,
  getLocalMutationEpoch,
  hasPendingCloudWrites,
  markLocalCloudWrite,
  waitForPendingCloudWrites,
} from './syncCoordinator';

export const LOCAL_SETTINGS_UPDATED_AT_KEY = 'vantage_settings_updated_at_v1';
export const LOCAL_LAST_SYNCED_AT_KEY = 'vantage_last_synced_at_v1';

interface SyncableSettingsPayload {
  theme?: AppSettings['theme'];
  accent?: AppSettings['accent'];
  quote_filter?: AppSettings['quote_filter'];
  custom_quotes?: AppSettings['custom_quotes'];
  soundscape?: AppSettings['soundscape'];
  show_quote_on_launch?: boolean;
  shortcuts?: AppSettings['shortcuts'];
  widget_visible?: boolean;
  widget_opacity?: number;
  reminders?: AppSettings['reminders'];
  updated_at?: string;
}

export interface SyncWorkspaceResult {
  profile: Profile;
  challenges: Challenge[];
  logs: DailyLog[];
  sessions: FocusSession[];
  dailyTasks: DailyTask[];
  syncedSettings: AppSettings | null;
  pushedCount: number;
  pulledAt: string;
  abortedConcurrentEdit?: boolean;
}

// ─── Pure Time & Merge Helpers (Unit-Testable) ───────────────────────────────

function parseTimestamp(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function getLocalSettingsUpdatedAt(): string {
  try {
    return localStorage.getItem(LOCAL_SETTINGS_UPDATED_AT_KEY) ?? '';
  } catch {
    return '';
  }
}

export function touchLocalSettingsUpdatedAt(iso = new Date().toISOString()): void {
  try {
    localStorage.setItem(LOCAL_SETTINGS_UPDATED_AT_KEY, iso);
  } catch {
    // Ignore storage restriction
  }
}

export function mergeChallenges(
  localList: Challenge[],
  cloudList: Challenge[],
  tombstones: SyncTombstones,
  targetUserId: string
): {
  merged: Challenge[];
  toPushChallenges: Challenge[];
} {
  const deletedChallengeIds = new Set(tombstones.challenges);
  const deletedHabitIds = new Set(tombstones.habits);

  const cloudById = new Map<string, Challenge>();
  for (const c of cloudList) {
    if (!deletedChallengeIds.has(c.id)) {
      cloudById.set(c.id, {
        ...c,
        habits: c.habits.filter((h) => !deletedHabitIds.has(h.id)),
      });
    }
  }

  const localById = new Map<string, Challenge>();
  for (const c of localList) {
    if (deletedChallengeIds.has(c.id)) continue;
    // Only consider records belonging to targetUserId or guest records being promoted
    if (c.user_id !== targetUserId && c.user_id !== 'local-challenger') continue;
    localById.set(c.id, {
      ...c,
      user_id: targetUserId,
      habits: c.habits.filter((h) => !deletedHabitIds.has(h.id)),
    });
  }

  const allIds = new Set([...cloudById.keys(), ...localById.keys()]);
  const merged: Challenge[] = [];
  const toPushChallenges: Challenge[] = [];

  for (const id of allIds) {
    const local = localById.get(id);
    const cloud = cloudById.get(id);

    if (local && !cloud) {
      merged.push(local);
      toPushChallenges.push(local);
      continue;
    }

    if (!local && cloud) {
      merged.push(cloud);
      continue;
    }

    if (local && cloud) {
      const localTime = parseTimestamp(local.updated_at ?? local.created_at);
      const cloudTime = parseTimestamp(cloud.updated_at ?? cloud.created_at);

      if (localTime > cloudTime) {
        // Local has newer edits (e.g., habit added/renamed/status changed while offline)
        const resolved: Challenge = {
          ...local,
          user_id: targetUserId,
          habits: local.habits.map((h, idx) => ({ ...h, sort_order: idx })),
        };
        merged.push(resolved);
        toPushChallenges.push(resolved);
      } else {
        // Cloud is equal or newer: take cloud scalar fields + habits
        merged.push({
          ...cloud,
          user_id: targetUserId,
          habits: cloud.habits
            .slice()
            .sort((a, b) => a.sort_order - b.sort_order),
        });
      }
    }
  }

  merged.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { merged, toPushChallenges };
}

export function mergeDailyLogs(
  localList: DailyLog[],
  cloudList: DailyLog[],
  validChallengeIds: Set<string>,
  validHabitIds: Set<string>
): {
  merged: DailyLog[];
  toPushLogs: DailyLog[];
} {
  const keyOf = (l: DailyLog) => `${l.habit_id}_${l.day_index}`;
  const cloudByKey = new Map<string, DailyLog>();
  for (const l of cloudList) {
    if (!validChallengeIds.has(l.challenge_id) || !validHabitIds.has(l.habit_id)) {
      continue;
    }
    const id = keyOf(l);
    cloudByKey.set(id, { ...l, id });
  }

  const localByKey = new Map<string, DailyLog>();
  for (const l of localList) {
    if (!validChallengeIds.has(l.challenge_id) || !validHabitIds.has(l.habit_id)) {
      continue;
    }
    const id = keyOf(l);
    localByKey.set(id, { ...l, id });
  }

  const allKeys = new Set([...cloudByKey.keys(), ...localByKey.keys()]);
  const merged: DailyLog[] = [];
  const toPushLogs: DailyLog[] = [];

  for (const key of allKeys) {
    const local = localByKey.get(key);
    const cloud = cloudByKey.get(key);

    if (local && !cloud) {
      merged.push(local);
      toPushLogs.push(local);
      continue;
    }

    if (!local && cloud) {
      merged.push(cloud);
      continue;
    }

    if (local && cloud) {
      const localTime = parseTimestamp(local.updated_at);
      const cloudTime = parseTimestamp(cloud.updated_at);

      if (localTime > cloudTime) {
        merged.push(local);
        if (local.completed !== cloud.completed || cloudTime === 0) {
          toPushLogs.push(local);
        }
      } else if (cloudTime > localTime) {
        merged.push(cloud);
      } else {
        // Equal or missing timestamps
        const picked =
          local.completed !== cloud.completed && !local.updated_at && !cloud.updated_at
            ? { ...cloud, completed: local.completed || cloud.completed }
            : cloud;
        merged.push(picked);
        if (picked.completed !== cloud.completed) {
          toPushLogs.push(picked);
        }
      }
    }
  }

  return { merged, toPushLogs };
}

export function mergeDailyTasks(
  localList: DailyTask[],
  cloudList: DailyTask[],
  tombstones: SyncTombstones,
  targetUserId: string
): {
  merged: DailyTask[];
  toPushTasks: DailyTask[];
} {
  const deletedIds = new Set(tombstones.daily_tasks);
  const cloudById = new Map<string, DailyTask>();
  for (const t of cloudList) {
    if (!deletedIds.has(t.id)) {
      cloudById.set(t.id, { ...t, user_id: targetUserId });
    }
  }

  const localById = new Map<string, DailyTask>();
  for (const t of localList) {
    if (deletedIds.has(t.id)) continue;
    if (t.user_id !== targetUserId && t.user_id !== 'local-challenger') continue;
    localById.set(t.id, { ...t, user_id: targetUserId });
  }

  const allIds = new Set([...cloudById.keys(), ...localById.keys()]);
  const merged: DailyTask[] = [];
  const toPushTasks: DailyTask[] = [];

  for (const id of allIds) {
    const local = localById.get(id);
    const cloud = cloudById.get(id);

    if (local && !cloud) {
      merged.push(local);
      toPushTasks.push(local);
      continue;
    }

    if (!local && cloud) {
      merged.push(cloud);
      continue;
    }

    if (local && cloud) {
      const localTime = parseTimestamp(local.updated_at ?? local.created_at);
      const cloudTime = parseTimestamp(cloud.updated_at ?? cloud.created_at);
      if (localTime > cloudTime) {
        merged.push(local);
        toPushTasks.push(local);
      } else {
        merged.push(cloud);
      }
    }
  }

  merged.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return { merged, toPushTasks };
}

export function mergeFocusSessions(
  localList: FocusSession[],
  cloudList: FocusSession[],
  targetUserId: string,
  validChallengeIds?: Set<string>,
  validHabitIds?: Set<string>
): {
  merged: FocusSession[];
  toPushSessions: FocusSession[];
} {
  const sanitize = (s: FocusSession): FocusSession => ({
    ...s,
    user_id: targetUserId,
    challenge_id:
      s.challenge_id &&
      (!validChallengeIds || validChallengeIds.has(s.challenge_id))
        ? s.challenge_id
        : undefined,
    habit_id:
      s.habit_id && (!validHabitIds || validHabitIds.has(s.habit_id))
        ? s.habit_id
        : undefined,
  });

  const cloudById = new Map<string, FocusSession>();
  for (const s of cloudList) {
    cloudById.set(s.id, sanitize(s));
  }

  const localById = new Map<string, FocusSession>();
  for (const s of localList) {
    if (s.user_id !== targetUserId && s.user_id !== 'local-challenger') continue;
    localById.set(s.id, sanitize(s));
  }

  const merged: FocusSession[] = [...cloudById.values()];
  const toPushSessions: FocusSession[] = [];

  for (const [id, local] of localById.entries()) {
    if (!cloudById.has(id)) {
      merged.push(local);
      toPushSessions.push(local);
    }
  }

  merged.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { merged, toPushSessions };
}

// ─── Cloud Serialization Helpers ──────────────────────────────────────────────

function formatSupabaseError(err: { code?: string; message?: string }): string {
  const msg = err.message ?? 'Unknown sync error';
  if (
    err.code === '42P01' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  ) {
    return 'Database tables not found. Copy & run supabase/schema.sql inside your Supabase SQL Editor.';
  }
  if (err.code === '42501' || msg.toLowerCase().includes('permission denied')) {
    return 'Row-level security policy blocked access. Re-run supabase/schema.sql or sign in again.';
  }
  return msg;
}

function buildSettingsPayload(
  settings: AppSettings,
  updatedAt: string
): SyncableSettingsPayload {
  return {
    theme: settings.theme,
    accent: settings.accent,
    quote_filter: settings.quote_filter,
    custom_quotes: settings.custom_quotes,
    soundscape: settings.soundscape,
    show_quote_on_launch: settings.show_quote_on_launch,
    shortcuts: settings.shortcuts,
    widget_visible: settings.widget.visible,
    widget_opacity: settings.widget.opacity,
    reminders: settings.reminders,
    updated_at: updatedAt,
  };
}

function applyCloudSettingsPayload(
  local: AppSettings,
  payload: SyncableSettingsPayload
): AppSettings {
  return {
    ...local,
    theme: payload.theme ?? local.theme,
    accent: payload.accent ?? local.accent,
    quote_filter: payload.quote_filter ?? local.quote_filter,
    custom_quotes: Array.isArray(payload.custom_quotes)
      ? payload.custom_quotes
      : local.custom_quotes,
    soundscape: payload.soundscape ?? local.soundscape,
    show_quote_on_launch:
      typeof payload.show_quote_on_launch === 'boolean'
        ? payload.show_quote_on_launch
        : local.show_quote_on_launch,
    shortcuts: payload.shortcuts
      ? { ...local.shortcuts, ...payload.shortcuts }
      : local.shortcuts,
    widget: {
      ...local.widget,
      visible:
        typeof payload.widget_visible === 'boolean'
          ? payload.widget_visible
          : local.widget.visible,
      opacity:
        typeof payload.widget_opacity === 'number'
          ? payload.widget_opacity
          : local.widget.opacity,
    },
    reminders: payload.reminders
      ? { ...local.reminders, ...payload.reminders }
      : local.reminders,
  };
}

// ─── Full Two-Way Cloud Synchronization ───────────────────────────────────────

export async function pushSettingsToCloud(
  userId: string,
  settings: AppSettings
): Promise<void> {
  if (!userId || userId === 'local-challenger') return;
  const supabase = getSupabaseClient();
  if (!supabase) return;

  markLocalCloudWrite();
  const updatedAt = new Date().toISOString();
  touchLocalSettingsUpdatedAt(updatedAt);
  await enqueueCloudWrite(`settings:${userId}`, async () => {
    try {
      await supabase
        .from('profiles')
        .update({
          theme_mode: settings.theme,
          accent_tint: settings.accent,
          quote_intensity: settings.quote_filter,
          settings_json: buildSettingsPayload(settings, updatedAt),
          updated_at: updatedAt,
        })
        .eq('id', userId);
    } catch {
      // Saved locally via touchLocalSettingsUpdatedAt; next full sync will reconcile
    }
  });
}

async function flushTombstones(
  supabase: SupabaseClient,
  tombstones: SyncTombstones
): Promise<void> {
  if (tombstones.challenges.length > 0) {
    const { error } = await supabase
      .from('challenges')
      .delete()
      .in('id', tombstones.challenges);
    if (!error) {
      clearSyncTombstones({ challenges: tombstones.challenges });
    }
  }
  if (tombstones.habits.length > 0) {
    const { error } = await supabase
      .from('habits')
      .delete()
      .in('id', tombstones.habits);
    if (!error) {
      clearSyncTombstones({ habits: tombstones.habits });
    }
  }
  if (tombstones.daily_tasks.length > 0) {
    const { error } = await supabase
      .from('daily_tasks')
      .delete()
      .in('id', tombstones.daily_tasks);
    if (!error) {
      clearSyncTombstones({ daily_tasks: tombstones.daily_tasks });
    }
  }
}

export async function syncWorkspaceWithCloud(
  userId: string,
  localSettings: AppSettings,
  authMeta?: { email?: string; displayName?: string; avatarUrl?: string }
): Promise<SyncWorkspaceResult | null> {
  if (!userId || userId === 'local-challenger') return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline — local changes queued for next reconnect.');
  }

  const supabase = getSupabaseClient();
  if (!supabase) return null;

  // Ensure any in-flight optimistic writes (e.g. rapid checkbox taps) hit IDB & Supabase first
  await waitForPendingCloudWrites();
  const syncStartEpoch = getLocalMutationEpoch();

  // 1. Push pending offline deletions first so deleted items don't resurrect
  const tombstones = getSyncTombstones();
  await flushTombstones(supabase, tombstones);
  const remainingTombstones = getSyncTombstones();

  // 2. Load local snapshot
  const [localProfile, localChallenges, localLogs, localSessions, localTasks] =
    await Promise.all([
      getProfile(userId),
      getAllChallenges(),
      getAllLogs(),
      getFocusSessions(),
      getAllDailyTasks(),
    ]);

  // 3. Pull cloud state in parallel
  const [
    profileRes,
    challengesRes,
    habitsRes,
    logsRes,
    sessionsRes,
    tasksRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase
      .from('challenges')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('habits')
      .select('*')
      .eq('user_id', userId)
      .order('sort_order', { ascending: true }),
    supabase.from('daily_logs').select('*').eq('user_id', userId),
    supabase
      .from('focus_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('ended_at', { ascending: false }),
    supabase
      .from('daily_tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
  ]);

  for (const res of [
    profileRes,
    challengesRes,
    habitsRes,
    logsRes,
    sessionsRes,
    tasksRes,
  ]) {
    if (res.error) {
      throw new Error(formatSupabaseError(res.error));
    }
  }

  // 4. Normalize cloud structures
  const habitsByChallenge = new Map<string, Habit[]>();
  for (const row of habitsRes.data ?? []) {
    const chId = String(row.challenge_id);
    const list = habitsByChallenge.get(chId) ?? [];
    list.push({
      id: String(row.id),
      challenge_id: chId,
      name: String(row.name),
      category: String(row.category ?? 'Habit'),
      target_goal: Number(row.target_goal ?? 1),
      exempt_rest_days: Boolean(row.exempt_rest_days),
      sort_order: Number(row.sort_order ?? list.length),
    });
    habitsByChallenge.set(chId, list);
  }

  const cloudChallenges: Challenge[] = (challengesRes.data ?? []).map((row) => ({
    id: String(row.id),
    user_id: String(row.user_id),
    name: String(row.title ?? 'Challenge'),
    total_days: Number(row.total_days ?? 60),
    start_date: String(row.start_date),
    win_threshold: Number(row.win_threshold ?? 80),
    strict_mode: Boolean(row.strict_mode),
    rest_weekdays: Array.isArray(row.rest_weekdays)
      ? row.rest_weekdays.map((n: unknown) => Number(n))
      : [],
    status:
      row.status === 'completed' || row.status === 'archived'
        ? row.status
        : 'active',
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
    habits: (habitsByChallenge.get(String(row.id)) ?? []).sort(
      (a, b) => a.sort_order - b.sort_order
    ),
  }));

  const cloudLogs: DailyLog[] = (logsRes.data ?? []).map((row) => {
    const habitId = String(row.habit_id);
    const dayIndex = Number(row.day_index);
    return {
      id: `${habitId}_${dayIndex}`,
      challenge_id: String(row.challenge_id),
      habit_id: habitId,
      day_index: dayIndex,
      date: String(row.date_str),
      completed: Boolean(row.completed),
      updated_at: row.updated_at ? String(row.updated_at) : undefined,
    };
  });

  const cloudSessions: FocusSession[] = (sessionsRes.data ?? []).map((row) => ({
    id: String(row.id),
    user_id: String(row.user_id),
    challenge_id: row.challenge_id ? String(row.challenge_id) : undefined,
    habit_id: row.habit_id ? String(row.habit_id) : undefined,
    habit_name: row.habit_name ? String(row.habit_name) : undefined,
    mode:
      row.mode === 'no_mercy' ||
      row.mode === 'overtime' ||
      row.mode === 'focus'
        ? row.mode
        : 'ghost',
    target_seconds: Number(row.target_seconds ?? 1500),
    actual_seconds: Number(row.actual_seconds ?? 0),
    overtime_seconds: Number(row.overtime_seconds ?? 0),
    status:
      row.status === 'abandoned' || row.status === 'in_progress'
        ? row.status
        : 'conquered',
    date: String(row.ended_at ?? row.started_at ?? new Date().toISOString()).slice(
      0,
      10
    ),
    created_at: String(
      row.ended_at ?? row.started_at ?? new Date().toISOString()
    ),
  }));

  const cloudTasks: DailyTask[] = (tasksRes.data ?? []).map((row) => ({
    id: String(row.id),
    user_id: String(row.user_id),
    date: String(row.task_date),
    title: String(row.title),
    completed: Boolean(row.completed),
    tag: String(row.tag ?? 'General'),
    created_at: String(row.created_at ?? new Date().toISOString()),
  }));

  // 5. Two-way merge
  const { merged: mergedChallenges, toPushChallenges } = mergeChallenges(
    localChallenges,
    cloudChallenges,
    remainingTombstones,
    userId
  );

  const validChallengeIds = new Set(mergedChallenges.map((c) => c.id));
  const validHabitIds = new Set(
    mergedChallenges.flatMap((c) => c.habits.map((h) => h.id))
  );

  const { merged: mergedLogs, toPushLogs } = mergeDailyLogs(
    localLogs,
    cloudLogs,
    validChallengeIds,
    validHabitIds
  );

  const { merged: mergedTasks, toPushTasks } = mergeDailyTasks(
    localTasks,
    cloudTasks,
    remainingTombstones,
    userId
  );

  const { merged: mergedSessions, toPushSessions } = mergeFocusSessions(
    localSessions,
    cloudSessions,
    userId,
    validChallengeIds,
    validHabitIds
  );

  // 6. Merge Profile & Settings
  const cloudProfRow = profileRes.data;
  const fallbackHandle =
    (authMeta?.email?.split('@')[0] ?? 'challenger')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .toLowerCase() || 'challenger';

  const resolvedProfile: Profile = cloudProfRow
    ? {
        id: userId,
        email: String(cloudProfRow.email ?? authMeta?.email ?? localProfile.email ?? ''),
        display_name: String(
          cloudProfRow.display_name ??
            authMeta?.displayName ??
            localProfile.display_name ??
            'Challenger'
        ),
        handle: String(cloudProfRow.handle ?? localProfile.handle ?? fallbackHandle),
        avatar_url: String(cloudProfRow.avatar_url ?? authMeta?.avatarUrl ?? ''),
        bio: String(cloudProfRow.bio ?? localProfile.bio ?? ''),
        oath: String(cloudProfRow.oath ?? DEFAULT_PROFILE.oath),
        subscription_tier:
          cloudProfRow.subscription_tier === 'pro' ? 'pro' : 'free',
        is_public: Boolean(cloudProfRow.is_public),
        created_at: String(cloudProfRow.created_at ?? new Date().toISOString()),
      }
    : {
        ...localProfile,
        id: userId,
        email: authMeta?.email || localProfile.email,
        display_name:
          authMeta?.displayName || localProfile.display_name || 'Challenger',
        handle:
          localProfile.handle === 'challenger'
            ? fallbackHandle
            : localProfile.handle,
        avatar_url: authMeta?.avatarUrl || localProfile.avatar_url || '',
      };

  let syncedSettings: AppSettings | null = null;
  const cloudSettings =
    (cloudProfRow?.settings_json as SyncableSettingsPayload | null) ?? null;
  const localSettingsTime = parseTimestamp(getLocalSettingsUpdatedAt());
  const cloudSettingsTime = parseTimestamp(cloudSettings?.updated_at);

  let pushProfile = !cloudProfRow;
  let settingsToPush: SyncableSettingsPayload | undefined;

  if (cloudSettings && cloudSettingsTime > localSettingsTime) {
    syncedSettings = applyCloudSettingsPayload(localSettings, cloudSettings);
    saveSettings(syncedSettings);
    touchLocalSettingsUpdatedAt(cloudSettings.updated_at);
  } else if (!cloudSettings || localSettingsTime > cloudSettingsTime) {
    const stamp =
      getLocalSettingsUpdatedAt() || new Date().toISOString();
    touchLocalSettingsUpdatedAt(stamp);
    settingsToPush = buildSettingsPayload(localSettings, stamp);
    pushProfile = true;
  }

  const buildAbortedResult = (): SyncWorkspaceResult => ({
    profile: localProfile,
    challenges: localChallenges,
    logs: localLogs,
    sessions: localSessions,
    dailyTasks: localTasks,
    syncedSettings: null,
    pushedCount: 0,
    pulledAt: new Date().toISOString(),
    abortedConcurrentEdit: true,
  });

  if (getLocalMutationEpoch() !== syncStartEpoch || hasPendingCloudWrites()) {
    return buildAbortedResult();
  }

  // 7. Push local deltas to cloud
  let pushedCount = 0;

  if (pushProfile) {
    const { error } = await supabase.from('profiles').upsert({
      id: resolvedProfile.id,
      email: resolvedProfile.email,
      display_name: resolvedProfile.display_name,
      handle: resolvedProfile.handle,
      avatar_url: resolvedProfile.avatar_url ?? '',
      bio: resolvedProfile.bio,
      oath: resolvedProfile.oath,
      is_public: resolvedProfile.is_public,
      theme_mode: (syncedSettings ?? localSettings).theme,
      accent_tint: (syncedSettings ?? localSettings).accent,
      quote_intensity: (syncedSettings ?? localSettings).quote_filter,
      ...(settingsToPush ? { settings_json: settingsToPush } : {}),
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(formatSupabaseError(error));
    pushedCount += 1;
  }

  if (toPushChallenges.length > 0) {
    const { error: chErr } = await supabase.from('challenges').upsert(
      toPushChallenges.map((c) => ({
        id: c.id,
        user_id: userId,
        title: c.name,
        total_days: c.total_days,
        start_date: c.start_date,
        win_threshold: c.win_threshold,
        strict_mode: c.strict_mode,
        rest_weekdays: c.rest_weekdays,
        status: c.status,
        created_at: c.created_at,
        updated_at: c.updated_at ?? new Date().toISOString(),
      }))
    );
    if (chErr) throw new Error(formatSupabaseError(chErr));

    const habitRows = toPushChallenges.flatMap((c) =>
      c.habits.map((h) => ({
        id: h.id,
        challenge_id: c.id,
        user_id: userId,
        name: h.name,
        category: h.category,
        target_goal: h.target_goal,
        exempt_rest_days: h.exempt_rest_days,
        sort_order: h.sort_order,
      }))
    );
    if (habitRows.length > 0) {
      const { error: hbErr } = await supabase.from('habits').upsert(habitRows);
      if (hbErr) throw new Error(formatSupabaseError(hbErr));
    }
    pushedCount += toPushChallenges.length;
  }

  if (toPushLogs.length > 0) {
    for (let i = 0; i < toPushLogs.length; i += 200) {
      const chunk = toPushLogs.slice(i, i + 200);
      const { error: logErr } = await supabase.from('daily_logs').upsert(
        chunk.map((l) => ({
          challenge_id: l.challenge_id,
          habit_id: l.habit_id,
          user_id: userId,
          day_index: l.day_index,
          date_str: l.date,
          completed: l.completed,
          updated_at: l.updated_at ?? new Date().toISOString(),
        })),
        { onConflict: 'habit_id,day_index' }
      );
      if (logErr) throw new Error(formatSupabaseError(logErr));
    }
    pushedCount += toPushLogs.length;
  }

  if (toPushTasks.length > 0) {
    const { error: dtErr } = await supabase.from('daily_tasks').upsert(
      toPushTasks.map((t) => ({
        id: t.id,
        user_id: userId,
        task_date: t.date,
        title: t.title,
        completed: t.completed,
        tag: t.tag,
        created_at: t.created_at,
      }))
    );
    if (dtErr) throw new Error(formatSupabaseError(dtErr));
    pushedCount += toPushTasks.length;
  }

  if (toPushSessions.length > 0) {
    const { error: fsErr } = await supabase.from('focus_sessions').upsert(
      toPushSessions.map((s) => ({
        id: s.id,
        user_id: userId,
        challenge_id: s.challenge_id ?? null,
        habit_id: s.habit_id ?? null,
        habit_name: s.habit_name ?? null,
        mode: s.mode,
        target_seconds: s.target_seconds,
        actual_seconds: s.actual_seconds,
        overtime_seconds: s.overtime_seconds,
        status: s.status,
        started_at: s.created_at,
        ended_at: s.created_at,
      }))
    );
    if (fsErr) throw new Error(formatSupabaseError(fsErr));
    pushedCount += toPushSessions.length;
  }

  if (pushedCount > 0) {
    markLocalCloudWrite();
  }

  // Abort before touching IndexedDB if user clicked/edited anything during this sync
  if (getLocalMutationEpoch() !== syncStartEpoch || hasPendingCloudWrites()) {
    return buildAbortedResult();
  }

  // 8. Commit unified snapshot atomically into IndexedDB
  await replaceSyncedLocalSnapshot({
    profile: resolvedProfile,
    challenges: mergedChallenges,
    logs: mergedLogs,
    sessions: mergedSessions,
    dailyTasks: mergedTasks,
  });

  const pulledAt = new Date().toISOString();
  try {
    localStorage.setItem(LOCAL_LAST_SYNCED_AT_KEY, pulledAt);
  } catch {
    // Ignore storage limit
  }

  return {
    profile: resolvedProfile,
    challenges: mergedChallenges,
    logs: mergedLogs,
    sessions: mergedSessions,
    dailyTasks: mergedTasks,
    syncedSettings,
    pushedCount,
    pulledAt,
  };
}

// ─── Supabase Realtime Change Listener ────────────────────────────────────────

export function subscribeToCloudChanges(
  userId: string,
  onRemoteChange: () => void
): () => void {
  if (!userId || userId === 'local-challenger') return () => {};
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const schedulePull = () => {
    if (
      hasPendingCloudWrites() ||
      Date.now() - getLastLocalCloudWriteAt() < 2500
    ) {
      return;
    }
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (
        hasPendingCloudWrites() ||
        Date.now() - getLastLocalCloudWriteAt() < 2500
      ) {
        return;
      }
      onRemoteChange();
    }, 650);
  };

  const channel: RealtimeChannel = supabase
    .channel(`vantage-sync-${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'challenges',
        filter: `user_id=eq.${userId}`,
      },
      schedulePull
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'habits',
        filter: `user_id=eq.${userId}`,
      },
      schedulePull
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'daily_logs',
        filter: `user_id=eq.${userId}`,
      },
      schedulePull
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'daily_tasks',
        filter: `user_id=eq.${userId}`,
      },
      schedulePull
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'focus_sessions',
        filter: `user_id=eq.${userId}`,
      },
      schedulePull
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'profiles',
        filter: `id=eq.${userId}`,
      },
      schedulePull
    )
    .subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    supabase.removeChannel(channel).catch(() => undefined);
  };
}
