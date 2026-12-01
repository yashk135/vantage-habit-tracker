import { useCallback, useEffect, useState } from 'react';
import type { Profile } from '../types';
import { isSupabaseReady, supabase } from '../lib/supabase';
import {
  DEFAULT_PROFILE,
  getProfile,
  LOCAL_AUTH_MODE_KEY,
  saveProfile,
} from '../lib/storage';

export interface AuthState {
  loading: boolean;
  authenticated: boolean;
  mode: 'supabase' | 'local';
  userId: string;
  profile: Profile;
  error: string | null;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    loading: true,
    authenticated: false,
    mode: isSupabaseReady ? 'supabase' : 'local',
    userId: 'local-challenger',
    profile: DEFAULT_PROFILE,
    error: null,
  });

  const hydrateLocal = useCallback(async (displayName?: string, email?: string) => {
    const existing = await getProfile('local-challenger');
    const merged: Profile = {
      ...existing,
      id: 'local-challenger',
      display_name: displayName?.trim() || existing.display_name || 'Challenger',
      email: email?.trim() || existing.email || 'challenger@vantage.local',
      handle:
        (displayName?.trim() || existing.handle || 'challenger')
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '') || 'challenger',
    };
    await saveProfile(merged);
    localStorage.setItem(LOCAL_AUTH_MODE_KEY, 'active');
    setState({
      loading: false,
      authenticated: true,
      mode: 'local',
      userId: 'local-challenger',
      profile: merged,
      error: null,
    });
  }, []);

  useEffect(() => {
    let active = true;

    async function init() {
      if (isSupabaseReady && supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          if (!active) return;
          if (data.session?.user) {
            const u = data.session.user;
            const prof = await getProfile(u.id);
            const enriched: Profile = {
              ...prof,
              id: u.id,
              email: u.email ?? prof.email,
              display_name:
                (u.user_metadata?.full_name as string | undefined) ||
                prof.display_name ||
                'Challenger',
            };
            await saveProfile(enriched);
            if (!active) return;
            setState({
              loading: false,
              authenticated: true,
              mode: 'supabase',
              userId: u.id,
              profile: enriched,
              error: null,
            });
            return;
          }
        } catch {
          // Fall through to check local session
        }
      }

      try {
        const localActive = localStorage.getItem(LOCAL_AUTH_MODE_KEY) === 'active';
        if (localActive) {
          const prof = await getProfile('local-challenger');
          if (!active) return;
          setState({
            loading: false,
            authenticated: true,
            mode: 'local',
            userId: 'local-challenger',
            profile: prof,
            error: null,
          });
          return;
        }
      } catch {
        // Fallback safely even if IDB fails/blocks
        if (!active) return;
        setState({
          loading: false,
          authenticated: true,
          mode: 'local',
          userId: 'local-challenger',
          profile: DEFAULT_PROFILE,
          error: null,
        });
        return;
      }

      if (active) {
        setState((prev) => ({ ...prev, loading: false }));
      }
    }

    init();

    if (isSupabaseReady && supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
        if (!active) return;
        if (session?.user) {
          const u = session.user;
          const prof = await getProfile(u.id);
          setState({
            loading: false,
            authenticated: true,
            mode: 'supabase',
            userId: u.id,
            profile: { ...prof, id: u.id, email: u.email ?? prof.email },
            error: null,
          });
        }
      });
      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setState((s) => ({ ...s, error: null }));
    if (!isSupabaseReady || !supabase) {
      await hydrateLocal(email.split('@')[0], email);
      return true;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setState((s) => ({ ...s, error: error.message }));
      return false;
    }
    return true;
  }, [hydrateLocal]);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      setState((s) => ({ ...s, error: null }));
      if (!isSupabaseReady || !supabase) {
        await hydrateLocal(displayName || email.split('@')[0], email);
        return true;
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: displayName } },
      });
      if (error) {
        setState((s) => ({ ...s, error: error.message }));
        return false;
      }
      if (data.user) {
        await saveProfile({
          ...DEFAULT_PROFILE,
          id: data.user.id,
          email,
          display_name: displayName || 'Challenger',
          handle: displayName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'challenger',
        });
      }
      return true;
    },
    [hydrateLocal]
  );

  const signInWithGoogle = useCallback(async () => {
    setState((s) => ({ ...s, error: null }));
    if (!isSupabaseReady || !supabase) {
      setState((s) => ({
        ...s,
        error: 'Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env to enable Google OAuth, or enter Instant Preview Mode below.',
      }));
      return false;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      setState((s) => ({ ...s, error: error.message }));
      return false;
    }
    return true;
  }, []);

  const enterLocalPreview = useCallback(
    async (name = 'Yash') => {
      await hydrateLocal(name, 'challenger@vantage.local');
    },
    [hydrateLocal]
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      const updated = { ...state.profile, ...patch };
      setState((prev) => ({ ...prev, profile: updated }));
      await saveProfile(updated).catch(() => undefined);
    },
    [state.profile]
  );

  const signOut = useCallback(async () => {
    localStorage.removeItem(LOCAL_AUTH_MODE_KEY);
    if (isSupabaseReady && supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    setState((prev) => ({
      ...prev,
      authenticated: false,
      error: null,
    }));
  }, []);

  return {
    ...state,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    enterLocalPreview,
    updateProfile,
    signOut,
  };
}
