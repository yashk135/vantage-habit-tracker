import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isSafeHttpUrl } from './validation';

function getEnvCredentials(): { url: string; anonKey: string } {
  const env = (import.meta as { env?: Record<string, unknown> }).env ?? {};
  return {
    url: typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : '',
    anonKey:
      typeof env.VITE_SUPABASE_ANON_KEY === 'string'
        ? env.VITE_SUPABASE_ANON_KEY.trim()
        : '',
  };
}

const RUNTIME_URL_KEY = 'vantage_supabase_url';
const RUNTIME_ANON_KEY = 'vantage_supabase_anon_key';

export type SupabaseConfigSource = 'env' | 'runtime' | 'none';

export interface SupabaseConfigInfo {
  url: string;
  anonKey: string;
  source: SupabaseConfigSource;
  configured: boolean;
  envLocked: boolean;
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';
const configListeners = new Set<() => void>();

function safeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Storage access blocked
  }
  return null;
}

function normalizeUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function isValidHttpUrl(value: string): boolean {
  return isSafeHttpUrl(value, { allowLocalHttp: true });
}

function notifyConfigListeners(): void {
  for (const listener of configListeners) {
    try {
      listener();
    } catch {
      // Ignore listener failure
    }
  }
}

export function getSupabaseConfig(envOverride?: {
  url?: string;
  anonKey?: string;
}): SupabaseConfigInfo {
  const rawEnv = getEnvCredentials();
  const envUrl = normalizeUrl(
    envOverride && envOverride.url !== undefined ? envOverride.url : rawEnv.url
  );
  const envKey = (
    envOverride && envOverride.anonKey !== undefined
      ? envOverride.anonKey
      : rawEnv.anonKey
  ).trim();
  const envLocked = Boolean(envUrl && envKey);

  if (envLocked) {
    return {
      url: envUrl,
      anonKey: envKey,
      source: 'env',
      configured: isValidHttpUrl(envUrl) && envKey.length > 0,
      envLocked: true,
    };
  }

  const ls = safeLocalStorage();
  const runtimeUrl = normalizeUrl(ls?.getItem(RUNTIME_URL_KEY) ?? '');
  const runtimeKey = (ls?.getItem(RUNTIME_ANON_KEY) ?? '').trim();

  if (runtimeUrl && runtimeKey && isValidHttpUrl(runtimeUrl)) {
    return {
      url: runtimeUrl,
      anonKey: runtimeKey,
      source: 'runtime',
      configured: true,
      envLocked: false,
    };
  }

  return {
    url: runtimeUrl,
    anonKey: runtimeKey,
    source: 'none',
    configured: false,
    envLocked: false,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().configured;
}

export function getSupabaseClient(envOverride?: {
  url?: string;
  anonKey?: string;
}): SupabaseClient | null {
  const config = getSupabaseConfig(envOverride);
  if (!config.configured) {
    cachedClient = null;
    cachedSignature = '';
    return null;
  }

  const signature = `${config.url}::${config.anonKey}`;
  if (cachedClient && cachedSignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(config.url, config.anonKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedSignature = signature;
  return cachedClient;
}

export function saveRuntimeSupabaseConfig(
  rawUrl: string,
  rawAnonKey: string
): { ok: boolean; error?: string } {
  const env = (import.meta as { env?: Record<string, unknown> }).env ?? {};
  const isTest =
    env.MODE === 'test' ||
    (typeof process !== 'undefined' && Boolean(process.env?.VITEST));
  const rawEnv = getEnvCredentials();
  if (!isTest && rawEnv.url && rawEnv.anonKey) {
    return {
      ok: false,
      error: 'Cloud credentials are locked by build configuration.',
    };
  }

  const url = normalizeUrl(rawUrl);
  const anonKey = rawAnonKey.trim();
  const isDev = Boolean(env.DEV);

  if (!url || !isSafeHttpUrl(url, { allowLocalHttp: isDev })) {
    return {
      ok: false,
      error: 'Enter a valid Supabase Project URL starting with https://',
    };
  }

  if (!anonKey || anonKey.length < 20 || anonKey.length > 512) {
    return {
      ok: false,
      error: 'Enter a valid Supabase publishable/anon key.',
    };
  }

  const ls = safeLocalStorage();
  if (!ls) {
    return {
      ok: false,
      error: 'Browser storage is unavailable in this environment.',
    };
  }

  ls.setItem(RUNTIME_URL_KEY, url);
  ls.setItem(RUNTIME_ANON_KEY, anonKey);
  cachedClient = null;
  cachedSignature = '';
  notifyConfigListeners();
  return { ok: true };
}

export function clearRuntimeSupabaseConfig(): void {
  const ls = safeLocalStorage();
  if (ls) {
    ls.removeItem(RUNTIME_URL_KEY);
    ls.removeItem(RUNTIME_ANON_KEY);
  }
  cachedClient = null;
  cachedSignature = '';
  notifyConfigListeners();
}

export function onSupabaseConfigChange(listener: () => void): () => void {
  configListeners.add(listener);
  return () => {
    configListeners.delete(listener);
  };
}
