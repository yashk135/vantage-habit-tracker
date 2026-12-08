import type { SupabaseClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { getSupabaseConfig } from './supabase';

export type AppPlatformKind = 'electron' | 'capacitor' | 'web';

export interface VantageDesktopBridge {
  isElectron: true;
  platform: string;
  getOAuthRedirectUrl: () => Promise<string>;
  openExternal: (url: string) => Promise<void>;
  onAuthCallback: (cb: (callbackUrl: string) => void) => () => void;
  notify?: (title: string, body: string) => Promise<boolean>;
}

declare global {
  interface Window {
    vantageDesktop?: VantageDesktopBridge;
  }
}

export const ANDROID_OAUTH_REDIRECT = 'com.vantage.habittracker://auth/callback';
export const PUBLIC_WEB_ORIGIN = 'https://vantage-habit-tracker.vercel.app';
export const GOOGLE_DISABLED_ERROR =
  'Google Sign-In is not enabled in your Supabase project yet. Enable Google under Supabase Dashboard → Authentication → Providers (or use Email + Password above).';

const processedAuthCodes = new Set<string>();

export function getDesktopBridge(): VantageDesktopBridge | null {
  if (typeof window !== 'undefined' && window.vantageDesktop?.isElectron) {
    return window.vantageDesktop;
  }
  return null;
}

export function getPlatformKind(): AppPlatformKind {
  if (getDesktopBridge()) return 'electron';
  try {
    if (Capacitor.isNativePlatform()) return 'capacitor';
  } catch {
    // Non-native fallback
  }
  return 'web';
}

export function getEmailRedirectTarget(): string | undefined {
  if (getPlatformKind() === 'web') {
    return typeof window !== 'undefined' ? window.location.origin : undefined;
  }
  return PUBLIC_WEB_ORIGIN;
}

export async function handleSupabaseRedirectCallback(
  supabase: SupabaseClient,
  rawUrl: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const parsed = new URL(rawUrl);
    const hashParams = new URLSearchParams(
      parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash
    );

    const errDesc =
      parsed.searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      parsed.searchParams.get('error') ||
      hashParams.get('error');
    if (errDesc) {
      return { ok: false, error: decodeURIComponent(errDesc.replace(/\+/g, ' ')) };
    }

    const code = parsed.searchParams.get('code') || hashParams.get('code');
    if (code) {
      if (processedAuthCodes.has(code)) {
        return { ok: true };
      }
      processedAuthCodes.add(code);
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        processedAuthCodes.delete(code);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    }

    const accessToken =
      hashParams.get('access_token') || parsed.searchParams.get('access_token');
    const refreshToken =
      hashParams.get('refresh_token') || parsed.searchParams.get('refresh_token');
    if (accessToken && refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }

    return { ok: false, error: 'Missing authentication code in redirect callback.' };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid authentication redirect URL.',
    };
  }
}

export async function checkGoogleProviderEnabled(options?: {
  fetchImpl?: typeof fetch;
  supabaseConfig?: { url: string; anonKey: string };
  timeoutMs?: number;
}): Promise<boolean> {
  const cfg = options?.supabaseConfig ?? getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return true;

  const fetchFn =
    options?.fetchImpl ??
    (typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined);
  if (!fetchFn) return true;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 2500);
  try {
    const res = await fetchFn(`${cfg.url.replace(/\/+$/, '')}/auth/v1/settings`, {
      method: 'GET',
      headers: { apikey: cfg.anonKey },
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return true;
    const data = (await res.json()) as { external?: { google?: boolean } };
    if (data?.external?.google === false) {
      return false;
    }
    return true;
  } catch {
    return true;
  } finally {
    clearTimeout(timer);
  }
}

export async function performGoogleOAuthSignIn(
  supabase: SupabaseClient,
  options?: {
    fetchImpl?: typeof fetch;
    supabaseConfig?: { url: string; anonKey: string };
    skipProviderCheck?: boolean;
  }
): Promise<{ ok: boolean; error?: string }> {
  if (!options?.skipProviderCheck) {
    const googleEnabled = await checkGoogleProviderEnabled({
      fetchImpl: options?.fetchImpl,
      supabaseConfig: options?.supabaseConfig,
    });
    if (!googleEnabled) {
      return { ok: false, error: GOOGLE_DISABLED_ERROR };
    }
  }

  const platform = getPlatformKind();

  if (platform === 'electron') {
    const bridge = getDesktopBridge()!;
    const redirectTo = await bridge.getOAuthRedirectUrl();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });
    if (error) return { ok: false, error: error.message };
    if (!data?.url) return { ok: false, error: 'Missing OAuth URL from Supabase.' };
    try {
      await bridge.openExternal(data.url);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to open browser for Google Sign-In.',
      };
    }
    return { ok: true };
  }

  if (platform === 'capacitor') {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: ANDROID_OAUTH_REDIRECT,
        skipBrowserRedirect: true,
      },
    });
    if (error) return { ok: false, error: error.message };
    if (!data?.url) return { ok: false, error: 'Missing OAuth URL from Supabase.' };
    try {
      const { Browser } = await import('@capacitor/browser');
      await Browser.open({ url: data.url });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to open Google Sign-In tab.',
      };
    }
    return { ok: true };
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo:
        typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
