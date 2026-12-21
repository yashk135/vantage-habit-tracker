import type {
  AccentTint,
  AppSettings,
  Quote,
  QuoteCategory,
  QuoteFilter,
  SoundscapeType,
  ThemeMode,
} from '../types';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const VALID_THEMES = new Set<ThemeMode>(['hybrid', 'obsidian', 'alabaster']);
const VALID_ACCENTS = new Set<AccentTint>(['sage', 'slate', 'stone', 'ochre']);
const VALID_QUOTE_FILTERS = new Set<QuoteFilter>([
  'all',
  'no_mercy',
  'rage',
  'brutal',
  'revenge',
  'stoic',
]);
const VALID_QUOTE_CATEGORIES = new Set<QuoteCategory>([
  'no_mercy',
  'rage',
  'brutal',
  'revenge',
  'stoic',
]);
const VALID_SOUNDSCAPES = new Set<SoundscapeType>([
  'off',
  'rain',
  'brown_noise',
  'tick',
]);

// Curated NIST/OWASP blocklist of top breached & trivial passwords
const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  '00000000',
  '11111111',
  'password',
  'password1',
  'password123',
  'passw0rd',
  'qwerty',
  'qwerty123',
  'qwertyuiop',
  'asdfghjkl',
  'admin123',
  'administrator',
  'welcome1',
  'welcome123',
  'letmein',
  'letmein123',
  'iloveyou',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'dragon123',
  'monkey123',
  'vantage123',
  'challenger',
  'habit123',
  'abc12345',
  '1q2w3e4r',
  '1qaz2wsx',
]);

export const MAX_PASSWORD_LENGTH = 128;
export const MIN_PASSWORD_LENGTH = 8;

/** Remove dangerous ASCII control chars (keeps optional \n/\t if specified). */
export function stripControlChars(
  value: string,
  preserveNewlines = false
): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const allowedControl =
      preserveNewlines && (code === 10 || code === 13 || code === 9);
    if ((code < 32 && !allowedControl) || code === 127) {
      continue;
    }
    out += value[i];
  }
  return out;
}

export function sanitizeText(
  raw: unknown,
  maxLen: number,
  fallback = '',
  options?: { preserveNewlines?: boolean }
): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = stripControlChars(raw, options?.preserveNewlines).trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

export function sanitizeHandle(raw: unknown, fallback = 'challenger'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 32);
  return cleaned || fallback;
}

export function sanitizeEmail(raw: unknown): {
  valid: boolean;
  email: string;
  error?: string;
} {
  if (typeof raw !== 'string') {
    return { valid: false, email: '', error: 'Enter your email address.' };
  }
  const email = stripControlChars(raw).trim().toLowerCase();
  if (!email) {
    return { valid: false, email: '', error: 'Enter your email address.' };
  }
  if (email.length > 254) {
    return {
      valid: false,
      email: '',
      error: 'Email address exceeds maximum allowed length.',
    };
  }
  // Reject spaces, angle brackets, quotes, CRLF, or multiple @ symbols
  const emailRegex =
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
  if (!emailRegex.test(email)) {
    return {
      valid: false,
      email: '',
      error: 'Enter a valid email address.',
    };
  }
  return { valid: true, email };
}

export interface PasswordValidationResult {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  error?: string;
}

/**
 * Evaluate password strength per OWASP Authentication Cheat Sheet & NIST 800-63B:
 * - Minimum 8 chars, max 128 chars (prevents hash DoS)
 * - Allows spaces & Unicode passphrases (no forced symbol exclusion)
 * - Blocks common dictionary/repeated passwords & simple email reuse
 */
export function validatePasswordPolicy(
  password: string,
  context?: { email?: string; requireStrong?: boolean }
): PasswordValidationResult {
  if (typeof password !== 'string' || password.length === 0) {
    return {
      valid: false,
      score: 0,
      label: 'Too short',
      error: 'Enter a password.',
    };
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      score: 0,
      label: 'Weak',
      error: `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`,
    };
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      score: 0,
      label: 'Too short',
      error: `Use at least ${MIN_PASSWORD_LENGTH} characters (12+ recommended).`,
    };
  }

  const normalized = password.trim().toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(normalized)) {
    return {
      valid: false,
      score: 1,
      label: 'Weak',
      error: 'This password is too common. Choose a less predictable passphrase.',
    };
  }

  // Block single repeated character (e.g. "aaaaaaaa")
  if (/^(.)\1+$/.test(normalized)) {
    return {
      valid: false,
      score: 1,
      label: 'Weak',
      error: 'Avoid repeating the same character.',
    };
  }

  if (context?.email) {
    const emailLocal = context.email.split('@')[0]?.toLowerCase() ?? '';
    if (
      emailLocal.length >= 4 &&
      (normalized === emailLocal || normalized === context.email.toLowerCase())
    ) {
      return {
        valid: false,
        score: 1,
        label: 'Weak',
        error: 'Password cannot match your email address.',
      };
    }
  }

  let variety = 0;
  if (/[a-z]/.test(password)) variety += 1;
  if (/[A-Z]/.test(password)) variety += 1;
  if (/\d/.test(password)) variety += 1;
  if (/[^a-zA-Z0-9]/.test(password)) variety += 1;

  let score: 0 | 1 | 2 | 3 | 4 = 2;
  if (password.length >= 14 || (password.length >= 12 && variety >= 3)) {
    score = 4;
  } else if (password.length >= 10 && variety >= 2) {
    score = 3;
  } else if (variety === 1 && password.length < 12) {
    score = 1;
  }

  if (context?.requireStrong && score < 2) {
    return {
      valid: false,
      score,
      label: 'Weak',
      error: 'Make your password longer (12+ chars) or mix letters and numbers.',
    };
  }

  const label =
    score >= 4
      ? 'Very Strong'
      : score === 3
        ? 'Strong'
        : score === 2
          ? 'Fair'
          : 'Weak';

  return { valid: true, score, label };
}

export function sanitizeISODate(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return fallback;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return fallback;
  }
  return trimmed;
}

export function sanitizeTimeHHMM(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return fallback;
  const h = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return fallback;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function sanitizeFilename(
  raw: string,
  fallback = 'vantage-export'
): string {
  const cleaned = stripControlChars(raw)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export function sanitizeEntityId(
  raw: unknown,
  generateFallback: () => string
): string {
  if (typeof raw !== 'string') return generateFallback();
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) return generateFallback();
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return generateFallback();
  return trimmed;
}

export function isSafeHttpUrl(
  raw: string,
  options?: { allowLocalHttp?: boolean }
): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === 'https:') return Boolean(parsed.hostname);
    if (options?.allowLocalHttp && parsed.protocol === 'http:') {
      return (
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === 'localhost'
      );
    }
    return false;
  } catch {
    return false;
  }
}

export function isSafeRecordObject(
  value: unknown
): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  // Reject explicit JSON prototype-pollution keys
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) return false;
  }
  return true;
}

/** Recursively clone plain JSON values while stripping __proto__/constructor/prototype keys. */
export function stripDangerousObjectKeys<T>(input: T, depth = 0): T {
  if (depth > 8 || input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.map((item) => stripDangerousObjectKeys(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    clean[k] = stripDangerousObjectKeys(v, depth + 1);
  }
  return clean as T;
}

export function sanitizeQuotesArray(raw: unknown): Quote[] {
  if (!Array.isArray(raw)) return [];
  const out: Quote[] = [];
  for (const item of raw.slice(0, 200)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const q = item as Record<string, unknown>;
    const text = sanitizeText(q.text, 500, '');
    if (!text) continue;
    const category = VALID_QUOTE_CATEGORIES.has(q.category as QuoteCategory)
      ? (q.category as QuoteCategory)
      : 'no_mercy';
    out.push({
      id: sanitizeEntityId(q.id, () => `custom-${out.length}`),
      text,
      category,
      author: sanitizeText(q.author, 80, '') || undefined,
      isCustom: typeof q.isCustom === 'boolean' ? q.isCustom : true,
    });
  }
  return out;
}

function clampFinite(
  val: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Construct a strict, allowlisted AppSettings object from untrusted storage,
 * backup JSON, or cloud settings_json without leaking unknown keys or prototype chains.
 */
export function sanitizeAppSettings(
  raw: unknown,
  fallback: AppSettings
): AppSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const obj = stripDangerousObjectKeys(raw as Record<string, unknown>);

  const rawWidget =
    obj.widget && typeof obj.widget === 'object' && !Array.isArray(obj.widget)
      ? (obj.widget as Record<string, unknown>)
      : {};
  const rawShortcuts =
    obj.shortcuts &&
    typeof obj.shortcuts === 'object' &&
    !Array.isArray(obj.shortcuts)
      ? (obj.shortcuts as Record<string, unknown>)
      : {};
  const rawReminders =
    obj.reminders &&
    typeof obj.reminders === 'object' &&
    !Array.isArray(obj.reminders)
      ? (obj.reminders as Record<string, unknown>)
      : {};

  return {
    theme: VALID_THEMES.has(obj.theme as ThemeMode)
      ? (obj.theme as ThemeMode)
      : fallback.theme,
    accent: VALID_ACCENTS.has(obj.accent as AccentTint)
      ? (obj.accent as AccentTint)
      : fallback.accent,
    quote_filter: VALID_QUOTE_FILTERS.has(obj.quote_filter as QuoteFilter)
      ? (obj.quote_filter as QuoteFilter)
      : fallback.quote_filter,
    custom_quotes: Array.isArray(obj.custom_quotes)
      ? sanitizeQuotesArray(obj.custom_quotes)
      : fallback.custom_quotes,
    widget: {
      visible:
        typeof rawWidget.visible === 'boolean'
          ? rawWidget.visible
          : fallback.widget.visible,
      x: Math.round(clampFinite(rawWidget.x, -1, 10000, fallback.widget.x)),
      y: Math.round(clampFinite(rawWidget.y, -1, 10000, fallback.widget.y)),
      width: Math.round(
        clampFinite(rawWidget.width, 160, 800, fallback.widget.width)
      ),
      height: Math.round(
        clampFinite(rawWidget.height, 80, 600, fallback.widget.height)
      ),
      opacity: clampFinite(rawWidget.opacity, 0.2, 1, fallback.widget.opacity),
    },
    shortcuts: {
      command_palette: sanitizeText(
        rawShortcuts.command_palette,
        32,
        fallback.shortcuts.command_palette
      ),
      toggle_sidebar: sanitizeText(
        rawShortcuts.toggle_sidebar,
        32,
        fallback.shortcuts.toggle_sidebar
      ),
      quick_check: sanitizeText(
        rawShortcuts.quick_check,
        32,
        fallback.shortcuts.quick_check
      ),
      quick_timer: sanitizeText(
        rawShortcuts.quick_timer,
        32,
        fallback.shortcuts.quick_timer
      ),
      trigger_quote: sanitizeText(
        rawShortcuts.trigger_quote,
        32,
        fallback.shortcuts.trigger_quote
      ),
    },
    soundscape: VALID_SOUNDSCAPES.has(obj.soundscape as SoundscapeType)
      ? (obj.soundscape as SoundscapeType)
      : fallback.soundscape,
    show_quote_on_launch:
      typeof obj.show_quote_on_launch === 'boolean'
        ? obj.show_quote_on_launch
        : fallback.show_quote_on_launch,
    reminders: {
      enabled:
        typeof rawReminders.enabled === 'boolean'
          ? rawReminders.enabled
          : fallback.reminders.enabled,
      morning_enabled:
        typeof rawReminders.morning_enabled === 'boolean'
          ? rawReminders.morning_enabled
          : fallback.reminders.morning_enabled,
      morning_time: sanitizeTimeHHMM(
        rawReminders.morning_time,
        fallback.reminders.morning_time
      ),
      night_enabled:
        typeof rawReminders.night_enabled === 'boolean'
          ? rawReminders.night_enabled
          : fallback.reminders.night_enabled,
      night_time: sanitizeTimeHHMM(
        rawReminders.night_time,
        fallback.reminders.night_time
      ),
      streak_alert_enabled:
        typeof rawReminders.streak_alert_enabled === 'boolean'
          ? rawReminders.streak_alert_enabled
          : fallback.reminders.streak_alert_enabled,
      streak_alert_time: sanitizeTimeHHMM(
        rawReminders.streak_alert_time,
        fallback.reminders.streak_alert_time
      ),
    },
  };
}
