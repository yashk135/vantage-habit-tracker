import { getPlatformKind } from './nativeAuth';
import { getSupabaseClient } from './supabase';
import { sanitizeText, stripControlChars } from './validation';

const SECURITY_LOG_KEY = 'vantage_security_log_v1';
const MAX_LOCAL_SECURITY_EVENTS = 100;

export type SecuritySeverity = 'info' | 'warn' | 'critical';

export type SecurityEventType =
  | 'auth.signin_success'
  | 'auth.signin_failed'
  | 'auth.signup_success'
  | 'auth.signup_failed'
  | 'auth.oauth_started'
  | 'auth.oauth_failed'
  | 'auth.password_reset_requested'
  | 'auth.password_reset_completed'
  | 'auth.session_expired'
  | 'auth.signout'
  | 'abuse.rate_limited'
  | 'abuse.sync_burst'
  | 'validation.rejected'
  | 'sync.error'
  | 'api.error';

export interface SecurityEventRecord {
  id: string;
  event_type: SecurityEventType;
  severity: SecuritySeverity;
  user_id?: string;
  platform: 'web' | 'electron' | 'capacitor';
  message: string;
  meta: Record<string, string | number | boolean>;
  created_at: string;
}

/** Mask an email address for PII-safe audit trails (e.g. "ya***@gmail.com"). */
export function maskEmailForLog(email?: string): string {
  if (!email) return '';
  const cleaned = stripControlChars(email).trim().toLowerCase();
  const at = cleaned.indexOf('@');
  if (at <= 0) return '***';
  const local = cleaned.slice(0, at);
  const domain = cleaned.slice(at + 1);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

/** Redact bearer tokens, JWTs, OAuth codes, or key-value secrets before persisting logs. */
export function redactSensitiveText(raw: string): string {
  const noControls = stripControlChars(raw).slice(0, 400);
  return noControls
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.?[A-Za-z0-9_-]*/g, '[JWT_REDACTED]')
    .replace(/\bsb_(?:publishable|secret)_[A-Za-z0-9_-]+/g, '[SUPABASE_KEY_REDACTED]')
    .replace(/(access_token|refresh_token|password|secret|apikey|code)=([^&\s]+)/gi, '$1=[REDACTED]');
}

function sanitizeMeta(
  raw?: Record<string, unknown>
): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    const safeKey = sanitizeText(k, 40, '');
    if (!safeKey || /^(password|token|secret|authorization|cookie)$/i.test(safeKey)) {
      continue;
    }
    if (typeof v === 'boolean' || typeof v === 'number') {
      if (typeof v === 'number' && !Number.isFinite(v)) continue;
      clean[safeKey] = v;
    } else if (typeof v === 'string') {
      clean[safeKey] = redactSensitiveText(v).slice(0, 120);
    }
  }
  return clean;
}

export function getLocalSecurityEvents(): SecurityEventRecord[] {
  try {
    const raw = localStorage.getItem(SECURITY_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SecurityEventRecord[]) : [];
  } catch {
    return [];
  }
}

export function clearLocalSecurityEvents(): void {
  try {
    localStorage.removeItem(SECURITY_LOG_KEY);
  } catch {
    // Ignore storage unavailability
  }
}

function appendLocalSecurityEvent(record: SecurityEventRecord): void {
  try {
    const current = getLocalSecurityEvents();
    const next = [record, ...current].slice(0, MAX_LOCAL_SECURITY_EVENTS);
    localStorage.setItem(SECURITY_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota failure
  }
}

/**
 * Record a structured security/monitoring event locally and forward authenticated
 * telemetry to Supabase `public.security_events` when available (non-blocking).
 */
export function recordSecurityEvent(input: {
  eventType: SecurityEventType;
  severity?: SecuritySeverity;
  userId?: string;
  message: string;
  meta?: Record<string, unknown>;
  skipCloud?: boolean;
}): SecurityEventRecord {
  const severity: SecuritySeverity =
    input.severity ??
    (input.eventType.startsWith('abuse.')
      ? 'critical'
      : input.eventType.endsWith('_failed') ||
          input.eventType.endsWith('.error') ||
          input.eventType === 'validation.rejected'
        ? 'warn'
        : 'info');

  const record: SecurityEventRecord = {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    event_type: input.eventType,
    severity,
    user_id: input.userId && input.userId !== 'local-challenger' ? input.userId : undefined,
    platform: getPlatformKind(),
    message: redactSensitiveText(input.message),
    meta: sanitizeMeta(input.meta),
    created_at: new Date().toISOString(),
  };

  appendLocalSecurityEvent(record);

  if (!input.skipCloud && record.user_id) {
    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        void Promise.resolve(
          supabase.from('security_events').insert({
            user_id: record.user_id,
            event_type: record.event_type,
            severity: record.severity,
            platform: record.platform,
            message: record.message,
            meta_json: record.meta,
          })
        ).catch(() => undefined);
      }
    } catch {
      // Telemetry must never interrupt user flow
    }
  }

  return record;
}
