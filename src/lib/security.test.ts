import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isSafeHttpUrl,
  isSafeRecordObject,
  sanitizeAppSettings,
  sanitizeEmail,
  sanitizeFilename,
  sanitizeISODate,
  sanitizeText,
  stripDangerousObjectKeys,
  validatePasswordPolicy,
} from './validation';
import {
  checkRateLimit,
  recordRateLimitAttempt,
  resetRateLimit,
  type StorageAdapter,
} from './rateLimit';
import {
  getLocalSecurityEvents,
  maskEmailForLog,
  recordSecurityEvent,
  redactSensitiveText,
} from './securityLog';
import { isTrustedAuthCallbackUrl } from './nativeAuth';
import { DEFAULT_SETTINGS, parseBackupJSON } from './storage';
import { saveRuntimeSupabaseConfig } from './supabase';

function createMemoryStorage(): StorageAdapter {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
  };
}

describe('Input Validation & Prototype Pollution Defenses', () => {
  it('enforces NIST/OWASP password policy and blocks weak/breached passwords', () => {
    expect(validatePasswordPolicy('short')).toMatchObject({ valid: false });
    expect(validatePasswordPolicy('password123')).toMatchObject({ valid: false });
    expect(validatePasswordPolicy('aaaaaaaa')).toMatchObject({ valid: false });
    expect(
      validatePasswordPolicy('yashkarwa', {
        email: 'yashkarwa@example.com',
        requireStrong: true,
      })
    ).toMatchObject({ valid: false });
    expect(validatePasswordPolicy('x'.repeat(200))).toMatchObject({
      valid: false,
    });

    // Spaces and passphrases with good length are explicitly allowed & rated strong
    expect(
      validatePasswordPolicy('correct horse battery staple', {
        requireStrong: true,
      })
    ).toMatchObject({ valid: true, score: 4 });
  });

  it('sanitizes emails, control chars, filenames, dates, and rejects bad URLs', () => {
    expect(sanitizeEmail("Yash@Example.com\r\n").valid).toBe(true);
    expect(sanitizeEmail('bad@@example.com').valid).toBe(false);
    expect(sanitizeEmail('javascript:alert(1)').valid).toBe(false);

    expect(sanitizeText('Hello\x00\x07 World', 50)).toBe('Hello World');
    expect(sanitizeISODate('2026-02-31', '2026-12-21')).toBe('2026-12-21');
    expect(sanitizeISODate('2026-12-21', '2026-01-01')).toBe('2026-12-21');
    expect(sanitizeFilename('../../evil<script>.png')).toBe('evil-script-.png');

    expect(isSafeHttpUrl('https://vdserwejmaggcogchuey.supabase.co')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('http://evil.com')).toBe(false);
    expect(isSafeHttpUrl('https://user:pass@evil.com')).toBe(false);
    expect(
      isSafeHttpUrl('http://127.0.0.1:48215/auth/callback', {
        allowLocalHttp: true,
      })
    ).toBe(true);
  });

  it('blocks prototype pollution payloads in backup JSON and app settings', () => {
    const rawMaliciousJson =
      '{"app":"VANTAGE","settings":{"__proto__":{"polluted":true},"theme":"evil","widget":{"opacity":999},"custom_quotes":[{"id":"1","text":"hi\\u0000there","category":"invalid"}]}}';
    const parsedRaw = JSON.parse(rawMaliciousJson);
    expect(isSafeRecordObject(parsedRaw.settings)).toBe(false);

    const stripped = stripDangerousObjectKeys(parsedRaw);
    expect(Object.prototype.hasOwnProperty.call(stripped.settings, '__proto__')).toBe(
      false
    );
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();

    const cleanSettings = sanitizeAppSettings(parsedRaw.settings, DEFAULT_SETTINGS);
    expect(cleanSettings.theme).toBe('hybrid');
    expect(cleanSettings.widget.opacity).toBe(1);
    expect(cleanSettings.custom_quotes[0].text).toBe('hithere');
    expect(cleanSettings.custom_quotes[0].category).toBe('no_mercy');

    expect(() => parseBackupJSON(rawMaliciousJson, 'user-a')).not.toThrow();
    const evilRootJson = '{"__proto__":{"polluted":true},"app":"VANTAGE"}';
    expect(() => parseBackupJSON(evilRootJson, 'user-a')).toThrow(
      /unsafe object keys/
    );
  });
});

describe('Abuse Protection & Rate Limiter', () => {
  it('enforces progressive cooldown lockout after failed login burst and resets on clean login', () => {
    const storage = createMemoryStorage();
    let now = 1_000_000;

    for (let i = 0; i < 5; i++) {
      const r = recordRateLimitAttempt('auth_signin', {
        subject: 'target@domain.com',
        now: now + i * 1000,
        storage,
      });
      expect(r.allowed).toBe(true);
    }

    const blocked = recordRateLimitAttempt('auth_signin', {
      subject: 'target@domain.com',
      now: now + 6000,
      storage,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThanOrEqual(30_000);

    const checkMid = checkRateLimit('auth_signin', {
      subject: 'target@domain.com',
      now: now + 10_000,
      storage,
    });
    expect(checkMid.allowed).toBe(false);

    resetRateLimit('auth_signin', { subject: 'target@domain.com', storage });
    const afterReset = checkRateLimit('auth_signin', {
      subject: 'target@domain.com',
      now: now + 10_000,
      storage,
    });
    expect(afterReset.allowed).toBe(true);
  });
});

describe('Security Telemetry, Redaction & OAuth Callback Trust', () => {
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
  });

  afterEach(() => {
    if (prevStorage) {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });

  it('masks email PII and redacts JWTs/tokens before writing security logs', () => {
    expect(maskEmailForLog('yashkarwa135@gmail.com')).toBe('ya***@gmail.com');
    const redacted = redactSensitiveText(
      'Failed Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig code=secret123'
    );
    expect(redacted).not.toContain('payload');
    expect(redacted).not.toContain('secret123');

    recordSecurityEvent({
      eventType: 'auth.signin_failed',
      message: 'Failed with access_token=topsecret_val',
      meta: { password: 'should-never-be-logged', reason: 'bad_creds' },
      skipCloud: true,
    });

    const events = getLocalSecurityEvents();
    expect(events.length).toBe(1);
    expect(events[0].message).not.toContain('topsecret_val');
    expect(events[0].meta.password).toBeUndefined();
    expect(events[0].meta.reason).toBe('bad_creds');
  });

  it('accepts trusted OAuth redirect callbacks and blocks external phishing redirects', () => {
    expect(
      isTrustedAuthCallbackUrl('com.vantage.habittracker://auth/callback?code=abc')
    ).toBe(true);
    expect(
      isTrustedAuthCallbackUrl('http://127.0.0.1:48215/auth/callback?code=abc')
    ).toBe(true);
    expect(
      isTrustedAuthCallbackUrl('https://vantage-habit-tracker.vercel.app/app?code=abc')
    ).toBe(true);

    expect(isTrustedAuthCallbackUrl('https://evil.com/steal?code=abc')).toBe(false);
    expect(isTrustedAuthCallbackUrl('javascript:alert(1)')).toBe(false);
    expect(isTrustedAuthCallbackUrl('http://attacker.local/auth')).toBe(false);
  });

  it('blocks insecure HTTP runtime Supabase URLs', () => {
    const res = saveRuntimeSupabaseConfig(
      'http://insecure.supabase.co',
      'valid-length-key-1234567890'
    );
    expect(res.ok).toBe(false);
  });
});
