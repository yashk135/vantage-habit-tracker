import type {
  AppSettings,
  Challenge,
  DailyLog,
  DailyTask,
  FocusSession,
  Habit,
  Profile,
} from '../types';
import { getSupabaseClient } from './supabase';

// ─── Safe UUID Generator (Works over both HTTPS/localhost & plain HTTP LAN) ──

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// ─── Storage Keys & Defaults ──────────────────────────────────────────────────

const DB_NAME = 'vantage_habit_arena_db';
const DB_VERSION = 2;

const STORES = {
  PROFILE: 'profile',
  CHALLENGES: 'challenges',
  LOGS: 'daily_logs',
  SESSIONS: 'focus_sessions',
  DAILY_TASKS: 'daily_tasks',
} as const;

export const LOCAL_SETTINGS_KEY = 'vantage_app_settings_v1';
export const LOCAL_SEEN_QUOTES_KEY = 'vantage_seen_quotes_v1';
export const LOCAL_AUTH_MODE_KEY = 'vantage_local_session_v1';
export const LOCAL_TOMBSTONES_KEY = 'vantage_sync_tombstones_v1';

export interface SyncTombstones {
  challenges: string[];
  habits: string[];
  daily_tasks: string[];
}

export function getSyncTombstones(): SyncTombstones {
  try {
    const raw = localStorage.getItem(LOCAL_TOMBSTONES_KEY);
    if (!raw) return { challenges: [], habits: [], daily_tasks: [] };
    const parsed = JSON.parse(raw) as Partial<SyncTombstones>;
    return {
      challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      daily_tasks: Array.isArray(parsed.daily_tasks) ? parsed.daily_tasks : [],
    };
  } catch {
    return { challenges: [], habits: [], daily_tasks: [] };
  }
}

export function recordDeletionTombstone(
  kind: keyof SyncTombstones,
  id: string
): void {
  try {
    const current = getSyncTombstones();
    if (!current[kind].includes(id)) {
      current[kind].push(id);
      localStorage.setItem(LOCAL_TOMBSTONES_KEY, JSON.stringify(current));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSyncTombstones(partial?: Partial<SyncTombstones>): void {
  try {
    if (!partial) {
      localStorage.removeItem(LOCAL_TOMBSTONES_KEY);
      return;
    }
    const current = getSyncTombstones();
    const next: SyncTombstones = {
      challenges: partial.challenges
        ? current.challenges.filter((id) => !partial.challenges!.includes(id))
        : current.challenges,
      habits: partial.habits
        ? current.habits.filter((id) => !partial.habits!.includes(id))
        : current.habits,
      daily_tasks: partial.daily_tasks
        ? current.daily_tasks.filter((id) => !partial.daily_tasks!.includes(id))
        : current.daily_tasks,
    };
    localStorage.setItem(LOCAL_TOMBSTONES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'hybrid',
  accent: 'sage',
  quote_filter: 'all',
  custom_quotes: [],
  widget: {
    visible: true,
    x: -1, // sentinel: auto-place cleanly centered at bottom (Wispr Flow style)
    y: -1,
    width: 276,
    height: 124,
    opacity: 0.96,
  },
  shortcuts: {
    command_palette: 'Ctrl+K',
    toggle_sidebar: 'Ctrl+B',
    quick_check: 'Alt+H',
    quick_timer: 'Alt+T',
    trigger_quote: 'Alt+Q',
    toggle_widget: 'Alt+W',
  },
  soundscape: 'off',
  show_quote_on_launch: true,
};

export const DEFAULT_PROFILE: Profile = {
  id: 'local-challenger',
  email: 'challenger@vantage.local',
  display_name: 'Challenger',
  handle: 'challenger',
  bio: 'Building daily proof through deliberate, unexcused repetition.',
  oath: 'Nobody owes me a result. I earn the day before midnight.',
  subscription_tier: 'free',
  is_public: false,
  created_at: new Date().toISOString(),
};

// ─── Native IndexedDB Wrapper ─────────────────────────────────────────────────

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let settled = false;
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.PROFILE)) {
        db.createObjectStore(STORES.PROFILE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.CHALLENGES)) {
        db.createObjectStore(STORES.CHALLENGES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.LOGS)) {
        const logStore = db.createObjectStore(STORES.LOGS, { keyPath: 'id' });
        logStore.createIndex('by_challenge', 'challenge_id', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.SESSIONS)) {
        db.createObjectStore(STORES.SESSIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.DAILY_TASKS)) {
        const dtStore = db.createObjectStore(STORES.DAILY_TASKS, { keyPath: 'id' });
        dtStore.createIndex('by_date', 'date', { unique: false });
      }
    };

    req.onsuccess = () => {
      settled = true;
      const db = req.result;
      // Close cleanly if another tab upgrades the DB schema so nothing hangs
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    req.onerror = () => {
      settled = true;
      dbPromise = null;
      reject(req.error);
    };

    req.onblocked = () => {
      if (!settled) {
        settled = true;
        dbPromise = null;
        reject(new Error('IndexedDB upgrade blocked by another tab'));
      }
    };
  });
  return dbPromise;
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(Object.values(STORES), 'readwrite');
    Object.values(STORES).forEach((s) => tx.objectStore(s).clear());
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ─── Settings & Local Storage ─────────────────────────────────────────────────

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const mergedWidget = { ...DEFAULT_SETTINGS.widget, ...(parsed.widget ?? {}) };
    // Auto-migrate legacy top-left (24,24) default coordinate that covered the sidebar
    if (mergedWidget.x === 24 && mergedWidget.y === 24) {
      mergedWidget.x = -1;
      mergedWidget.y = -1;
    }
    if (mergedWidget.height === 152 && mergedWidget.width === 264 && mergedWidget.x === -1) {
      mergedWidget.width = 276;
      mergedWidget.height = 124;
    }
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      widget: mergedWidget,
      shortcuts: { ...DEFAULT_SETTINGS.shortcuts, ...(parsed.shortcuts ?? {}) },
      custom_quotes: Array.isArray(parsed.custom_quotes) ? parsed.custom_quotes : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
}

// ─── Profile CRUD + Cloud Bridge ──────────────────────────────────────────────

export async function getProfile(userId?: string): Promise<Profile> {
  const profiles = await idbGetAll<Profile>(STORES.PROFILE);
  const match = userId ? profiles.find((p) => p.id === userId) : profiles[0];
  if (match) return match;

  const supabase = getSupabaseClient();
  if (supabase && userId && userId !== 'local-challenger') {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (data) {
        const cloudProfile: Profile = {
          id: data.id,
          email: data.email ?? '',
          display_name: data.display_name ?? 'Challenger',
          handle: data.handle ?? 'challenger',
          avatar_url: data.avatar_url ?? '',
          bio: data.bio ?? '',
          oath: data.oath ?? DEFAULT_PROFILE.oath,
          subscription_tier: data.subscription_tier === 'pro' ? 'pro' : 'free',
          is_public: Boolean(data.is_public),
          created_at: data.created_at ?? new Date().toISOString(),
        };
        await idbPut(STORES.PROFILE, cloudProfile);
        return cloudProfile;
      }
    } catch {
      // Offline fallback silently
    }
  }

  return userId ? { ...DEFAULT_PROFILE, id: userId } : DEFAULT_PROFILE;
}

export async function saveProfile(profile: Profile): Promise<void> {
  await idbPut(STORES.PROFILE, profile);

  const supabase = getSupabaseClient();
  if (supabase && profile.id !== 'local-challenger') {
    try {
      await supabase.from('profiles').upsert({
        id: profile.id,
        email: profile.email,
        display_name: profile.display_name,
        handle: profile.handle,
        avatar_url: profile.avatar_url ?? '',
        bio: profile.bio,
        oath: profile.oath,
        is_public: profile.is_public,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Ignore sync failures offline; local copy is canonical until online
    }
  }
}

// ─── Challenges CRUD ──────────────────────────────────────────────────────────

export async function getAllChallenges(): Promise<Challenge[]> {
  const local = await idbGetAll<Challenge>(STORES.CHALLENGES);
  return local.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function saveChallenge(challenge: Challenge): Promise<void> {
  const updatedAt = challenge.updated_at ?? new Date().toISOString();
  const stamped: Challenge = { ...challenge, updated_at: updatedAt };
  await idbPut(STORES.CHALLENGES, stamped);

  const supabase = getSupabaseClient();
  if (supabase && challenge.user_id !== 'local-challenger') {
    try {
      await supabase.from('challenges').upsert({
        id: challenge.id,
        user_id: challenge.user_id,
        title: challenge.name,
        total_days: challenge.total_days,
        start_date: challenge.start_date,
        win_threshold: challenge.win_threshold,
        strict_mode: challenge.strict_mode,
        rest_weekdays: challenge.rest_weekdays,
        status: challenge.status,
        created_at: challenge.created_at,
        updated_at: updatedAt,
      });
      if (challenge.habits.length > 0) {
        await supabase.from('habits').upsert(
          challenge.habits.map((h) => ({
            id: h.id,
            challenge_id: challenge.id,
            user_id: challenge.user_id,
            name: h.name,
            category: h.category,
            target_goal: h.target_goal,
            exempt_rest_days: h.exempt_rest_days,
            sort_order: h.sort_order,
          }))
        );
      }
    } catch {
      // Local saved safely
    }
  }
}

export async function deleteChallengeById(
  challengeId: string,
  userId?: string
): Promise<void> {
  await idbDelete(STORES.CHALLENGES, challengeId);
  const logs = await getLogsByChallenge(challengeId);
  for (const l of logs) {
    await idbDelete(STORES.LOGS, l.id);
  }
  const sessions = await idbGetAll<FocusSession>(STORES.SESSIONS);
  for (const s of sessions) {
    if (s.challenge_id === challengeId) {
      await idbPut(STORES.SESSIONS, {
        ...s,
        challenge_id: undefined,
        habit_id: undefined,
      });
    }
  }
  if (!userId || userId !== 'local-challenger') {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from('challenges')
          .delete()
          .eq('id', challengeId);
        if (error) {
          recordDeletionTombstone('challenges', challengeId);
        }
      } catch {
        recordDeletionTombstone('challenges', challengeId);
      }
    } else if (userId) {
      recordDeletionTombstone('challenges', challengeId);
    }
  }
}

export async function deleteHabitCloudAndLogs(
  habitId: string,
  challengeId: string,
  userId: string
): Promise<void> {
  const logs = await getLogsByChallenge(challengeId);
  for (const l of logs) {
    if (l.habit_id === habitId) {
      await idbDelete(STORES.LOGS, l.id);
    }
  }
  const sessions = await idbGetAll<FocusSession>(STORES.SESSIONS);
  for (const s of sessions) {
    if (s.habit_id === habitId) {
      await idbPut(STORES.SESSIONS, { ...s, habit_id: undefined });
    }
  }
  if (userId !== 'local-challenger') {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from('habits')
          .delete()
          .eq('id', habitId);
        if (error) {
          recordDeletionTombstone('habits', habitId);
        }
      } catch {
        recordDeletionTombstone('habits', habitId);
      }
    } else {
      recordDeletionTombstone('habits', habitId);
    }
  }
}

// ─── Daily Logs CRUD ──────────────────────────────────────────────────────────

export async function getLogsByChallenge(challengeId: string): Promise<DailyLog[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.LOGS, 'readonly');
    const idx = tx.objectStore(STORES.LOGS).index('by_challenge');
    const req = idx.getAll(challengeId);
    req.onsuccess = () => resolve((req.result as DailyLog[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllLogs(): Promise<DailyLog[]> {
  return idbGetAll<DailyLog>(STORES.LOGS);
}

export async function upsertDailyLog(
  log: DailyLog,
  userId: string
): Promise<void> {
  const updatedAt = log.updated_at ?? new Date().toISOString();
  const canonical: DailyLog = {
    ...log,
    id: `${log.habit_id}_${log.day_index}`,
    updated_at: updatedAt,
  };
  await idbPut(STORES.LOGS, canonical);

  const supabase = getSupabaseClient();
  if (supabase && userId !== 'local-challenger') {
    try {
      await supabase.from('daily_logs').upsert(
        {
          challenge_id: canonical.challenge_id,
          habit_id: canonical.habit_id,
          user_id: userId,
          day_index: canonical.day_index,
          date_str: canonical.date,
          completed: canonical.completed,
          updated_at: updatedAt,
        },
        { onConflict: 'habit_id,day_index' }
      );
    } catch {
      // Saved locally
    }
  }
}

// ─── Focus Sessions CRUD ──────────────────────────────────────────────────────

export async function getFocusSessions(): Promise<FocusSession[]> {
  const all = await idbGetAll<FocusSession>(STORES.SESSIONS);
  return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function saveFocusSession(session: FocusSession): Promise<void> {
  await idbPut(STORES.SESSIONS, session);

  const supabase = getSupabaseClient();
  if (supabase && session.user_id !== 'local-challenger') {
    try {
      const payload = {
        id: session.id,
        user_id: session.user_id,
        challenge_id: session.challenge_id ?? null,
        habit_id: session.habit_id ?? null,
        habit_name: session.habit_name ?? null,
        mode: session.mode,
        target_seconds: session.target_seconds,
        actual_seconds: session.actual_seconds,
        overtime_seconds: session.overtime_seconds,
        status: session.status,
        started_at: session.created_at,
        ended_at: session.created_at,
      };
      const { error } = await supabase.from('focus_sessions').upsert(payload);
      if (error?.code === '23503') {
        await supabase.from('focus_sessions').upsert({
          ...payload,
          challenge_id: null,
          habit_id: null,
        });
      }
    } catch {
      // Saved locally
    }
  }
}

// ─── Standalone Daily Challenge Tasks CRUD ───────────────────────────────────

export async function getAllDailyTasks(): Promise<DailyTask[]> {
  const all = await idbGetAll<DailyTask>(STORES.DAILY_TASKS);
  return all.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function saveDailyTask(task: DailyTask): Promise<void> {
  const stamped: DailyTask = {
    ...task,
    updated_at: task.updated_at ?? new Date().toISOString(),
  };
  await idbPut(STORES.DAILY_TASKS, stamped);

  const supabase = getSupabaseClient();
  if (supabase && task.user_id !== 'local-challenger') {
    try {
      await supabase.from('daily_tasks').upsert({
        id: task.id,
        user_id: task.user_id,
        task_date: task.date,
        title: task.title,
        completed: task.completed,
        tag: task.tag,
        created_at: task.created_at,
      });
    } catch {
      // Saved locally
    }
  }
}

export async function deleteDailyTaskById(
  taskId: string,
  userId?: string
): Promise<void> {
  await idbDelete(STORES.DAILY_TASKS, taskId);
  if (!userId || userId !== 'local-challenger') {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase
          .from('daily_tasks')
          .delete()
          .eq('id', taskId);
        if (error) {
          recordDeletionTombstone('daily_tasks', taskId);
        }
      } catch {
        recordDeletionTombstone('daily_tasks', taskId);
      }
    } else if (userId) {
      recordDeletionTombstone('daily_tasks', taskId);
    }
  }
}

// ─── Demo Data Seeding (for immediate realistic exploration) ──────────────────

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(startISO: string, offsetDays: number): string {
  const [y, m, d] = startISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + offsetDays);
  return formatDateISO(dt);
}

export async function seedDemoChallenge(userId: string): Promise<{
  challenge: Challenge;
  logs: DailyLog[];
  sessions: FocusSession[];
}> {
  const today = new Date();
  const start = new Date(today);
  // Start 18 days ago in a 60-day challenge so matrix & heatmap show realistic history + today + future
  start.setDate(today.getDate() - 17);
  const startISO = formatDateISO(start);
  const challengeId = generateId();

  const habits: Habit[] = [
    {
      id: generateId(),
      challenge_id: challengeId,
      name: 'Wake at 05:30 AM (No Snooze)',
      category: 'Body',
      target_goal: 55,
      exempt_rest_days: false,
      sort_order: 0,
    },
    {
      id: generateId(),
      challenge_id: challengeId,
      name: '90m Unbroken Deep Work',
      category: 'Work',
      target_goal: 50,
      exempt_rest_days: true,
      sort_order: 1,
    },
    {
      id: generateId(),
      challenge_id: challengeId,
      name: 'Strength / Conditioning 45m',
      category: 'Health',
      target_goal: 50,
      exempt_rest_days: true,
      sort_order: 2,
    },
    {
      id: generateId(),
      challenge_id: challengeId,
      name: 'Read 25 Pages Non-Fiction',
      category: 'Mind',
      target_goal: 55,
      exempt_rest_days: false,
      sort_order: 3,
    },
    {
      id: generateId(),
      challenge_id: challengeId,
      name: 'Zero Sugar & Clean Hydration',
      category: 'Health',
      target_goal: 55,
      exempt_rest_days: false,
      sort_order: 4,
    },
    {
      id: generateId(),
      challenge_id: challengeId,
      name: 'Night Journal & Plan Tomorrow',
      category: 'Spirit',
      target_goal: 55,
      exempt_rest_days: false,
      sort_order: 5,
    },
  ];

  const challenge: Challenge = {
    id: challengeId,
    user_id: userId,
    name: '60-Day Iron Execution Protocol',
    total_days: 60,
    start_date: startISO,
    win_threshold: 80,
    strict_mode: false,
    rest_weekdays: [0], // Sunday rest optional
    status: 'active',
    created_at: new Date().toISOString(),
    habits,
  };

  await saveChallenge(challenge);

  // Realistic deterministic pattern over Days 1..17 (up to yesterday)
  const logs: DailyLog[] = [];
  const pattern = [
    [1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 0],
    [1, 1, 0, 1, 1, 1],
    [0, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1],
    [1, 0, 1, 0, 1, 1],
    [1, 0, 0, 1, 1, 1], // Sunday
    [1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 0, 1],
    [0, 1, 0, 1, 1, 0],
    [1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1],
    [1, 0, 0, 1, 1, 1], // Sunday
    [1, 1, 1, 1, 1, 1],
    [1, 1, 1, 0, 1, 1],
    [1, 1, 1, 1, 1, 1],
  ];

  for (let d = 0; d < 17; d++) {
    const date = addDaysISO(startISO, d);
    const dayIndex = d + 1;
    const row = pattern[d];
    for (let h = 0; h < habits.length; h++) {
      if (row[h] === 1) {
        const log: DailyLog = {
          id: `${habits[h].id}_${dayIndex}`,
          challenge_id: challenge.id,
          habit_id: habits[h].id,
          day_index: dayIndex,
          date,
          completed: true,
        };
        logs.push(log);
        await idbPut(STORES.LOGS, log);
      }
    }
  }

  // Seed 2 checked habits on Today (Day 18) so dashboard + widget feel alive right away
  const todayISO = addDaysISO(startISO, 17);
  for (let h = 0; h < 2; h++) {
    const log: DailyLog = {
      id: `${habits[h].id}_18`,
      challenge_id: challenge.id,
      habit_id: habits[h].id,
      day_index: 18,
      date: todayISO,
      completed: true,
    };
    logs.push(log);
    await idbPut(STORES.LOGS, log);
  }

  // Seed 2 historical focus sessions
  const sessions: FocusSession[] = [
    {
      id: generateId(),
      user_id: userId,
      challenge_id: challenge.id,
      habit_id: habits[1].id,
      habit_name: habits[1].name,
      mode: 'ghost',
      target_seconds: 2700,
      actual_seconds: 2940,
      overtime_seconds: 240,
      status: 'conquered',
      date: addDaysISO(startISO, 15),
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: generateId(),
      user_id: userId,
      challenge_id: challenge.id,
      habit_id: habits[1].id,
      habit_name: habits[1].name,
      mode: 'no_mercy',
      target_seconds: 1500,
      actual_seconds: 1500,
      overtime_seconds: 0,
      status: 'conquered',
      date: addDaysISO(startISO, 16),
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ];
  for (const s of sessions) {
    await idbPut(STORES.SESSIONS, s);
  }

  return { challenge, logs, sessions };
}

// ─── Export & Reset ───────────────────────────────────────────────────────────

export async function exportAllDataJSON(): Promise<string> {
  const [profiles, challenges, logs, sessions, dailyTasks] = await Promise.all([
    idbGetAll<Profile>(STORES.PROFILE),
    getAllChallenges(),
    getAllLogs(),
    getFocusSessions(),
    getAllDailyTasks(),
  ]);
  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      app: 'VANTAGE',
      version: 2,
      profile: profiles[0] ?? DEFAULT_PROFILE,
      challenges,
      daily_logs: logs,
      daily_tasks: dailyTasks,
      focus_sessions: sessions,
      settings: loadSettings(),
    },
    null,
    2
  );
}

export async function replaceSyncedLocalSnapshot(snapshot: {
  profile?: Profile;
  challenges: Challenge[];
  logs: DailyLog[];
  sessions: FocusSession[];
  dailyTasks: DailyTask[];
}): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const stores = [
      STORES.CHALLENGES,
      STORES.LOGS,
      STORES.SESSIONS,
      STORES.DAILY_TASKS,
      ...(snapshot.profile ? [STORES.PROFILE] : []),
    ];
    const tx = db.transaction(stores, 'readwrite');
    if (snapshot.profile) {
      tx.objectStore(STORES.PROFILE).put(snapshot.profile);
    }
    const chStore = tx.objectStore(STORES.CHALLENGES);
    chStore.clear();
    snapshot.challenges.forEach((c) => chStore.put(c));

    const logStore = tx.objectStore(STORES.LOGS);
    logStore.clear();
    snapshot.logs.forEach((l) => logStore.put(l));

    const sesStore = tx.objectStore(STORES.SESSIONS);
    sesStore.clear();
    snapshot.sessions.forEach((s) => sesStore.put(s));

    const dtStore = tx.objectStore(STORES.DAILY_TASKS);
    dtStore.clear();
    snapshot.dailyTasks.forEach((t) => dtStore.put(t));

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllUserStores(): Promise<void> {
  await idbClearAll();
}

export async function resetAllLocalData(): Promise<void> {
  await idbClearAll();
  localStorage.removeItem(LOCAL_SEEN_QUOTES_KEY);
  localStorage.removeItem(LOCAL_TOMBSTONES_KEY);
}
