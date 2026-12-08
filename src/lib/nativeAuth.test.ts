import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  GOOGLE_DISABLED_ERROR,
  handleSupabaseRedirectCallback,
  performGoogleOAuthSignIn,
} from './nativeAuth';

describe('Native OAuth redirect callback handler', () => {
  it('exchanges PKCE authorization code once and deduplicates repeated intents', async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null });
    const mockClient = {
      auth: {
        exchangeCodeForSession,
        setSession: vi.fn(),
      },
    } as unknown as SupabaseClient;

    const url = 'com.vantage.habittracker://auth/callback?code=pkce-abc-123';
    const first = await handleSupabaseRedirectCallback(mockClient, url);
    const second = await handleSupabaseRedirectCallback(mockClient, url);

    expect(first).toEqual({ ok: true });
    expect(second).toEqual({ ok: true });
    expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(exchangeCodeForSession).toHaveBeenCalledWith('pkce-abc-123');
  });

  it('supports fallback implicit hash token redirects cleanly', async () => {
    const setSession = vi.fn().mockResolvedValue({ error: null });
    const mockClient = {
      auth: {
        exchangeCodeForSession: vi.fn(),
        setSession,
      },
    } as unknown as SupabaseClient;

    const url =
      'http://127.0.0.1:48215/auth/callback#access_token=at_1&refresh_token=rt_1';
    const res = await handleSupabaseRedirectCallback(mockClient, url);

    expect(res).toEqual({ ok: true });
    expect(setSession).toHaveBeenCalledWith({
      access_token: 'at_1',
      refresh_token: 'rt_1',
    });
  });

  it('surfaces OAuth error descriptions clearly without throwing', async () => {
    const mockClient = {
      auth: {
        exchangeCodeForSession: vi.fn(),
        setSession: vi.fn(),
      },
    } as unknown as SupabaseClient;

    const res = await handleSupabaseRedirectCallback(
      mockClient,
      'com.vantage.habittracker://auth/callback?error=access_denied&error_description=User+cancelled+login'
    );
    expect(res).toEqual({ ok: false, error: 'User cancelled login' });
  });

  it('blocks launching external OAuth when Supabase reports Google provider disabled', async () => {
    const signInWithOAuth = vi.fn();
    const mockClient = {
      auth: { signInWithOAuth },
    } as unknown as SupabaseClient;

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ external: { email: true, google: false } }),
    }) as unknown as typeof fetch;

    const res = await performGoogleOAuthSignIn(mockClient, {
      fetchImpl: mockFetch,
      supabaseConfig: {
        url: 'https://example.supabase.co',
        anonKey: 'anon-key-placeholder-123456',
      },
    });

    expect(res).toEqual({ ok: false, error: GOOGLE_DISABLED_ERROR });
    expect(signInWithOAuth).not.toHaveBeenCalled();
  });

  it('proceeds with Google OAuth when enabled or settings check fails open', async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({ error: null });
    const mockClient = {
      auth: { signInWithOAuth },
    } as unknown as SupabaseClient;

    const enabledFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ external: { email: true, google: true } }),
    }) as unknown as typeof fetch;

    const enabledRes = await performGoogleOAuthSignIn(mockClient, {
      fetchImpl: enabledFetch,
      supabaseConfig: {
        url: 'https://example.supabase.co',
        anonKey: 'anon-key-placeholder-123456',
      },
    });
    expect(enabledRes).toEqual({ ok: true });
    expect(signInWithOAuth).toHaveBeenCalledTimes(1);

    const failingFetch = vi
      .fn()
      .mockRejectedValue(new Error('network timeout')) as unknown as typeof fetch;
    const failOpenRes = await performGoogleOAuthSignIn(mockClient, {
      fetchImpl: failingFetch,
      supabaseConfig: {
        url: 'https://example.supabase.co',
        anonKey: 'anon-key-placeholder-123456',
      },
    });
    expect(failOpenRes).toEqual({ ok: true });
    expect(signInWithOAuth).toHaveBeenCalledTimes(2);
  });
});
