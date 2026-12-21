const RATE_LIMIT_STORAGE_KEY = 'vantage_rate_limit_v1';

export type RateLimitAction =
  | 'auth_signin'
  | 'auth_signup'
  | 'auth_reset'
  | 'oauth_signin'
  | 'cloud_sync_write';

interface RateLimitPolicy {
  maxAttempts: number;
  windowMs: number;
  baseCooldownMs: number;
  maxCooldownMs: number;
}

const POLICIES: Record<RateLimitAction, RateLimitPolicy> = {
  auth_signin: {
    maxAttempts: 5,
    windowMs: 5 * 60 * 1000,
    baseCooldownMs: 30 * 1000,
    maxCooldownMs: 15 * 60 * 1000,
  },
  auth_signup: {
    maxAttempts: 4,
    windowMs: 10 * 60 * 1000,
    baseCooldownMs: 60 * 1000,
    maxCooldownMs: 15 * 60 * 1000,
  },
  auth_reset: {
    maxAttempts: 3,
    windowMs: 15 * 60 * 1000,
    baseCooldownMs: 60 * 1000,
    maxCooldownMs: 30 * 60 * 1000,
  },
  oauth_signin: {
    maxAttempts: 6,
    windowMs: 2 * 60 * 1000,
    baseCooldownMs: 15 * 1000,
    maxCooldownMs: 2 * 60 * 1000,
  },
  cloud_sync_write: {
    maxAttempts: 45,
    windowMs: 10 * 1000,
    baseCooldownMs: 5 * 1000,
    maxCooldownMs: 30 * 1000,
  },
};

interface BucketState {
  timestamps: number[];
  blockedUntil: number;
  violations: number;
}

type RateStoreMap = Record<string, BucketState>;

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memoryFallbackStore = new Map<string, string>();

function defaultStorage(): StorageAdapter {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Fallback below when storage is blocked
  }
  return {
    getItem: (k) => memoryFallbackStore.get(k) ?? null,
    setItem: (k, v) => {
      memoryFallbackStore.set(k, v);
    },
    removeItem: (k) => {
      memoryFallbackStore.delete(k);
    },
  };
}

function readStore(storage: StorageAdapter): RateStoreMap {
  try {
    const raw = storage.getItem(RATE_LIMIT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as RateStoreMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(storage: StorageAdapter, map: RateStoreMap): void {
  try {
    storage.setItem(RATE_LIMIT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota failure
  }
}

function bucketKey(action: RateLimitAction, subject = 'global'): string {
  return `${action}:${subject.trim().toLowerCase() || 'global'}`;
}

export function formatRetryWait(ms: number): string {
  const secs = Math.max(1, Math.ceil(ms / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.ceil(secs / 60);
  return `${mins} min`;
}

export function checkRateLimit(
  action: RateLimitAction,
  options?: { subject?: string; now?: number; storage?: StorageAdapter }
): { allowed: boolean; retryAfterMs: number; remaining: number } {
  const now = options?.now ?? Date.now();
  const storage = options?.storage ?? defaultStorage();
  const policy = POLICIES[action];
  const key = bucketKey(action, options?.subject);
  const store = readStore(storage);
  const bucket = store[key];

  if (!bucket) {
    return { allowed: true, retryAfterMs: 0, remaining: policy.maxAttempts };
  }

  if (bucket.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterMs: bucket.blockedUntil - now,
      remaining: 0,
    };
  }

  const active = (bucket.timestamps ?? []).filter(
    (ts) => typeof ts === 'number' && now - ts < policy.windowMs
  );
  const remaining = Math.max(0, policy.maxAttempts - active.length);
  return { allowed: remaining > 0, retryAfterMs: 0, remaining };
}

export function recordRateLimitAttempt(
  action: RateLimitAction,
  options?: { subject?: string; now?: number; storage?: StorageAdapter }
): { allowed: boolean; retryAfterMs: number; remaining: number } {
  const now = options?.now ?? Date.now();
  const storage = options?.storage ?? defaultStorage();
  const policy = POLICIES[action];
  const key = bucketKey(action, options?.subject);
  const store = readStore(storage);
  const existing = store[key] ?? {
    timestamps: [],
    blockedUntil: 0,
    violations: 0,
  };

  if (existing.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterMs: existing.blockedUntil - now,
      remaining: 0,
    };
  }

  const active = existing.timestamps.filter(
    (ts) => typeof ts === 'number' && now - ts < policy.windowMs
  );
  active.push(now);

  if (active.length > policy.maxAttempts) {
    const violations = existing.violations + 1;
    const cooldown = Math.min(
      policy.maxCooldownMs,
      policy.baseCooldownMs * 2 ** (violations - 1)
    );
    store[key] = {
      timestamps: active.slice(-policy.maxAttempts),
      blockedUntil: now + cooldown,
      violations,
    };
    writeStore(storage, store);
    return { allowed: false, retryAfterMs: cooldown, remaining: 0 };
  }

  store[key] = {
    timestamps: active,
    blockedUntil: 0,
    violations: existing.violations,
  };
  writeStore(storage, store);
  return {
    allowed: true,
    retryAfterMs: 0,
    remaining: Math.max(0, policy.maxAttempts - active.length),
  };
}

export function resetRateLimit(
  action: RateLimitAction,
  options?: { subject?: string; storage?: StorageAdapter }
): void {
  const storage = options?.storage ?? defaultStorage();
  const key = bucketKey(action, options?.subject);
  const store = readStore(storage);
  if (key in store) {
    delete store[key];
    writeStore(storage, store);
  }
}
