import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearAllUserStores,
  clearSyncTombstones,
  DEFAULT_PROFILE,
  getProfile,
  LOCAL_AUTH_MODE_KEY,
  saveProfile,
} from '../lib/storage';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  onSupabaseConfigChange,
} from '../lib/supabase';
import {
  getDesktopBridge,
  getEmailRedirectTarget,
  getPlatformKind,
  handleSupabaseRedirectCallback,
  performGoogleOAuthSignIn,
} from '../lib/nativeAuth';
import { LOCAL_LAST_SYNCED_AT_KEY } from '../lib/sync';
import type { Profile } from '../types';

export interface AuthState {
  loading: boolean;
  authenticated: boolean;
  mode: 'supabase' | 'local';
  userId: string;
  profile: Profile;
  error: string | null;
  notice: string | null;
  authMeta?: {
    email?: string;
    displayName?: string;
    avatarUrl?: string;
  };
}

export function useAuth() {
  const [configRevision, setConfigRevision] = useState(0);
  const [state, setState] = useState<AuthState>({
    loading: true,
    authenticated: false,
    mode: isSupabaseConfigured() ? 'supabase' : 'local',
    userId: 'local-challenger',
    profile: DEFAULT_PROFILE,
    error: null,
    notice: null,
  });

  const profileRef = useRef(state.profile);
  profileRef.current = state.profile;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    return onSupabaseConfigChange(() => {
      setConfigRevision((n) => n + 1);
    });
  }, []);

  const hydrateLocal = useCallback(async (displayName?: string, email?: string) => {
    const existing = await getProfile('local-challenger');
    const cleanName = displayName?.trim();
    const derivedHandle = cleanName
      ? cleanName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'challenger'
      : existing.handle;
    const updated: Profile = {
      ...existing,
      id: 'local-challenger',
      display_name: cleanName || existing.display_name,
      email: email?.trim() || existing.email,
      handle:
        existing.handle === 'challenger' && cleanName
          ? derivedHandle
          : existing.handle,
    };
    await saveProfile(updated);
    localStorage.setItem(LOCAL_AUTH_MODE_KEY, '1');
    setState({
      loading: false,
      authenticated: true,
      mode: 'local',
      userId: 'local-challenger',
      profile: updated,
      error: null,
      notice: null,
    });
  }, []);

  const hydrateCloudUser = useCallback(
    async (user: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
    }) => {
      const metaName = String(
        user.user_metadata?.full_name ?? user.user_metadata?.name ?? ''
      ).trim();
      const metaAvatar = String(user.user_metadata?.avatar_url ?? '').trim();
      const email = user.email ?? '';

      const base = await getProfile(user.id);
      const patched: Profile = {
        ...base,
        id: user.id,
        email: email || base.email,
        display_name:
          base.display_name === 'Challenger' && metaName
            ? metaName
            : base.display_name,
        handle:
          base.handle === 'challenger' && email
            ? email
                .split('@')[0]
                .toLowerCase()
                .replace(/[^a-z0-9_]/g, '') || 'challenger'
            : base.handle,
        avatar_url: base.avatar_url || metaAvatar || '',
      };

      localStorage.removeItem(LOCAL_AUTH_MODE_KEY);
      setState({
        loading: false,
        authenticated: true,
        mode: 'supabase',
        userId: user.id,
        profile: patched,
        error: null,
        notice: null,
        authMeta: {
          email,
          displayName: metaName || patched.display_name,
          avatarUrl: metaAvatar || patched.avatar_url,
        },
      });
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    async function init() {
      const supabase = getSupabaseClient();
      const localFlag = localStorage.getItem(LOCAL_AUTH_MODE_KEY);

      if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          if (cancelled) return;
          if (data.session?.user) {
            await hydrateCloudUser(data.session.user);
          } else if (localFlag === '1') {
            await hydrateLocal();
          } else {
            setState({
              loading: false,
              authenticated: false,
              mode: 'supabase',
              userId: 'local-challenger',
              profile: DEFAULT_PROFILE,
              error: null,
              notice: null,
            });
          }
        } catch {
          if (!cancelled) {
            if (localFlag === '1') {
              await hydrateLocal();
            } else {
              setState((s) => ({
                ...s,
                loading: false,
                mode: 'supabase',
              }));
            }
          }
        }

        const { data: sub } = supabase.auth.onAuthStateChange(
          async (_event, session) => {
            if (cancelled) return;
            if (session?.user) {
              await hydrateCloudUser(session.user);
            } else if (localStorage.getItem(LOCAL_AUTH_MODE_KEY) === '1') {
              await hydrateLocal();
            } else {
              setState({
                loading: false,
                authenticated: false,
                mode: 'supabase',
                userId: 'local-challenger',
                profile: DEFAULT_PROFILE,
                error: null,
                notice: null,
              });
            }
          }
        );

        let removeNativeListeners: (() => void) | undefined;
        const platform = getPlatformKind();
        if (platform === 'electron') {
          const bridge = getDesktopBridge();
          if (bridge) {
            removeNativeListeners = bridge.onAuthCallback((callbackUrl) => {
              void handleSupabaseRedirectCallback(supabase, callbackUrl).then(
                (res) => {
                  if (!res.ok && res.error && !cancelled) {
                    setState((s) => ({ ...s, error: res.error ?? null }));
                  }
                }
              );
            });
          }
        } else if (platform === 'capacitor') {
          void (async () => {
            try {
              const { App: CapApp } = await import('@capacitor/app');
              const { Browser } = await import('@capacitor/browser');
              const processNativeUrl = async (url?: string) => {
                if (!url || !url.startsWith('com.vantage.habittracker://auth')) {
                  return;
                }
                await Browser.close().catch(() => undefined);
                const res = await handleSupabaseRedirectCallback(supabase, url);
                if (!res.ok && res.error && !cancelled) {
                  setState((s) => ({ ...s, error: res.error ?? null }));
                }
              };
              const listener = await CapApp.addListener(
                'appUrlOpen',
                ({ url }) => {
                  void processNativeUrl(url);
                }
              );
              const launch = await CapApp.getLaunchUrl().catch(() => undefined);
              if (!cancelled && launch?.url) {
                await processNativeUrl(launch.url);
              }
              if (cancelled) {
                await listener.remove();
              } else {
                removeNativeListeners = () => {
                  void listener.remove();
                };
              }
            } catch {
              // Non-fatal fallback
            }
          })();
        }

        unsubscribe = () => {
          sub.subscription.unsubscribe();
          removeNativeListeners?.();
        };
      } else {
        if (localFlag === '1') {
          await hydrateLocal();
        } else {
          setState({
            loading: false,
            authenticated: false,
            mode: 'local',
            userId: 'local-challenger',
            profile: DEFAULT_PROFILE,
            error: null,
            notice: null,
          });
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [configRevision, hydrateCloudUser, hydrateLocal]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setState((s) => ({ ...s, error: null, notice: null }));
      const supabase = getSupabaseClient();
      if (!supabase) {
        await hydrateLocal(email.split('@')[0] || 'Challenger', email);
        return true;
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setState((s) => ({ ...s, error: error.message }));
        return false;
      }
      return true;
    },
    [hydrateLocal]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string): Promise<boolean> => {
      setState((s) => ({ ...s, error: null, notice: null }));
      const supabase = getSupabaseClient();
      if (!supabase) {
        await hydrateLocal(displayName || email.split('@')[0] || 'Challenger', email);
        return true;
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: displayName.trim() || undefined },
          emailRedirectTo: getEmailRedirectTarget(),
        },
      });
      if (error) {
        setState((s) => ({ ...s, error: error.message }));
        return false;
      }
      // Supabase returns empty identities when account already exists (with enumeration protection)
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setState((s) => ({
          ...s,
          error: 'An account with this email already exists. Switch to Sign In instead.',
        }));
        return false;
      }
      if (data.user && !data.session) {
        setState((s) => ({
          ...s,
          error: null,
          notice:
            'Verification email sent! Click the confirmation link in your inbox, then sign in.',
        }));
        return true;
      }
      return true;
    },
    [hydrateLocal]
  );

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setState((s) => ({ ...s, error: null, notice: null }));
    const supabase = getSupabaseClient();
    if (!supabase) {
      setState((s) => ({
        ...s,
        error:
          'Configure your Supabase URL & Anon Key first to enable Google Sign-In, or use Offline Workspace below.',
      }));
      return false;
    }
    const res = await performGoogleOAuthSignIn(supabase);
    if (!res.ok) {
      setState((s) => ({
        ...s,
        error: res.error ?? 'Google Sign-In failed to start.',
      }));
      return false;
    }
    return true;
  }, []);

  const enterLocalPreview = useCallback(
    async (displayName?: string) => {
      await hydrateLocal(displayName);
    },
    [hydrateLocal]
  );

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    const updated: Profile = { ...profileRef.current, ...patch };
    profileRef.current = updated;
    setState((s) => ({ ...s, profile: updated }));
    await saveProfile(updated);
  }, []);

  const applySyncedProfile = useCallback((cloudProfile: Profile) => {
    profileRef.current = cloudProfile;
    setState((s) => ({ ...s, profile: cloudProfile }));
  }, []);

  const clearFeedback = useCallback(() => {
    setState((s) =>
      s.error || s.notice ? { ...s, error: null, notice: null } : s
    );
  }, []);

  const signOut = useCallback(async () => {
    const prev = stateRef.current;
    const wasCloud =
      prev.mode === 'supabase' &&
      prev.authenticated &&
      prev.userId !== 'local-challenger';

    localStorage.removeItem(LOCAL_AUTH_MODE_KEY);
    localStorage.removeItem(LOCAL_LAST_SYNCED_AT_KEY);
    clearSyncTombstones();

    if (wasCloud) {
      await clearAllUserStores();
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }

    setState({
      loading: false,
      authenticated: false,
      mode: isSupabaseConfigured() ? 'supabase' : 'local',
      userId: 'local-challenger',
      profile: DEFAULT_PROFILE,
      error: null,
      notice: null,
    });
  }, []);

  return {
    ...state,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    enterLocalPreview,
    updateProfile,
    applySyncedProfile,
    clearFeedback,
    signOut,
  };
}
