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
  getPasswordRecoveryRedirectTarget,
  getPlatformKind,
  handleSupabaseRedirectCallback,
  performGoogleOAuthSignIn,
} from '../lib/nativeAuth';
import { LOCAL_LAST_SYNCED_AT_KEY } from '../lib/sync';
import {
  checkRateLimit,
  formatRetryWait,
  recordRateLimitAttempt,
  resetRateLimit,
} from '../lib/rateLimit';
import { maskEmailForLog, recordSecurityEvent } from '../lib/securityLog';
import {
  MAX_PASSWORD_LENGTH,
  sanitizeEmail,
  sanitizeHandle,
  sanitizeText,
  validatePasswordPolicy,
} from '../lib/validation';
import type { Profile } from '../types';

export interface AuthState {
  loading: boolean;
  authenticated: boolean;
  passwordRecovery: boolean;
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
    passwordRecovery: false,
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
  const recoveryRef = useRef(false);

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
      passwordRecovery: false,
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
      const metaName = sanitizeText(
        user.user_metadata?.full_name ?? user.user_metadata?.name ?? '',
        80,
        ''
      );
      const metaAvatar = sanitizeText(user.user_metadata?.avatar_url ?? '', 500, '');
      const email = user.email ?? '';

      const base = await getProfile(user.id);
      const patched: Profile = {
        ...base,
        id: user.id,
        email: email || base.email,
        display_name:
          base.display_name === 'Challenger' && metaName
            ? metaName
            : sanitizeText(base.display_name, 80, 'Challenger'),
        handle:
          base.handle === 'challenger' && email
            ? sanitizeHandle(email.split('@')[0], 'challenger')
            : sanitizeHandle(base.handle, 'challenger'),
        avatar_url: base.avatar_url || metaAvatar || '',
      };

      localStorage.removeItem(LOCAL_AUTH_MODE_KEY);
      setState((prev) => ({
        loading: false,
        authenticated: true,
        passwordRecovery: recoveryRef.current || prev.passwordRecovery,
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
      }));
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    async function init() {
      const supabase = getSupabaseClient();
      const localFlag = localStorage.getItem(LOCAL_AUTH_MODE_KEY);

      // Detect recovery flow in URL hash/query on initial load
      if (typeof window !== 'undefined') {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(
          window.location.hash.startsWith('#')
            ? window.location.hash.slice(1)
            : window.location.hash
        );
        if (
          searchParams.get('type') === 'recovery' ||
          hashParams.get('type') === 'recovery'
        ) {
          recoveryRef.current = true;
        }
      }

      if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          if (cancelled) return;
          let activeSession = data.session;

          // Explicitly verify session expiry; attempt token refresh if stale
          if (activeSession?.expires_at) {
            const expiresMs = activeSession.expires_at * 1000;
            if (expiresMs <= Date.now() + 15_000) {
              const refreshed = await supabase.auth.refreshSession().catch(() => null);
              if (cancelled) return;
              if (refreshed?.data?.session) {
                activeSession = refreshed.data.session;
              } else {
                recordSecurityEvent({
                  eventType: 'auth.session_expired',
                  userId: activeSession.user?.id,
                  message: 'Stored cloud session expired; signed out cleanly.',
                  skipCloud: true,
                });
                await supabase.auth.signOut().catch(() => undefined);
                activeSession = null;
              }
            }
          }

          if (activeSession?.user) {
            await hydrateCloudUser(activeSession.user);
          } else if (localFlag === '1') {
            await hydrateLocal();
          } else {
            setState({
              loading: false,
              authenticated: false,
              passwordRecovery: false,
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
          async (event, session) => {
            if (cancelled) return;
            if (event === 'PASSWORD_RECOVERY') {
              recoveryRef.current = true;
              setState((s) => ({ ...s, passwordRecovery: true, error: null }));
            }
            if (session?.user) {
              await hydrateCloudUser(session.user);
            } else if (localStorage.getItem(LOCAL_AUTH_MODE_KEY) === '1') {
              await hydrateLocal();
            } else {
              recoveryRef.current = false;
              setState({
                loading: false,
                authenticated: false,
                passwordRecovery: false,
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
            passwordRecovery: false,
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

    // Periodic cloud session expiry check when tab regains focus
    const verifySessionFreshness = async () => {
      if (cancelled) return;
      const cur = stateRef.current;
      if (!cur.authenticated || cur.mode !== 'supabase' || cur.userId === 'local-challenger') {
        return;
      }
      const supabase = getSupabaseClient();
      if (!supabase) return;
      try {
        const { data } = await supabase.auth.getSession();
        const sess = data.session;
        if (!sess || (sess.expires_at && sess.expires_at * 1000 <= Date.now())) {
          const refreshed = await supabase.auth.refreshSession().catch(() => null);
          if (!refreshed?.data?.session && !cancelled) {
            recordSecurityEvent({
              eventType: 'auth.session_expired',
              userId: cur.userId,
              message: 'Cloud session expired while idle.',
              skipCloud: true,
            });
            await supabase.auth.signOut().catch(() => undefined);
            setState({
              loading: false,
              authenticated: false,
              passwordRecovery: false,
              mode: 'supabase',
              userId: 'local-challenger',
              profile: DEFAULT_PROFILE,
              error: null,
              notice: 'Your session expired for security. Please sign in again.',
            });
          }
        }
      } catch {
        // Ignore transient offline errors
      }
    };

    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void verifySessionFreshness();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    return () => {
      cancelled = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      unsubscribe?.();
    };
  }, [configRevision, hydrateCloudUser, hydrateLocal]);

  const signInWithEmail = useCallback(
    async (emailInput: string, password: string): Promise<boolean> => {
      setState((s) => ({ ...s, error: null, notice: null }));
      const emailCheck = sanitizeEmail(emailInput);
      if (!emailCheck.valid) {
        recordSecurityEvent({
          eventType: 'validation.rejected',
          message: 'Rejected malformed email on sign-in.',
        });
        setState((s) => ({ ...s, error: emailCheck.error ?? 'Invalid email address.' }));
        return false;
      }

      if (!password || password.length > MAX_PASSWORD_LENGTH) {
        setState((s) => ({
          ...s,
          error:
            password.length > MAX_PASSWORD_LENGTH
              ? `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`
              : 'Enter your password.',
        }));
        return false;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        await hydrateLocal(emailCheck.email.split('@')[0] || 'Challenger', emailCheck.email);
        return true;
      }

      const rateStatus = checkRateLimit('auth_signin', { subject: emailCheck.email });
      if (!rateStatus.allowed) {
        const waitStr = formatRetryWait(rateStatus.retryAfterMs);
        recordSecurityEvent({
          eventType: 'abuse.rate_limited',
          message: 'Sign-in temporarily locked after repeated failures.',
          meta: { email: maskEmailForLog(emailCheck.email), wait: waitStr },
        });
        setState((s) => ({
          ...s,
          error: `Too many sign-in attempts. Wait ${waitStr} before trying again.`,
        }));
        return false;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailCheck.email,
        password,
      });
      if (error) {
        const attempt = recordRateLimitAttempt('auth_signin', { subject: emailCheck.email });
        recordSecurityEvent({
          eventType: 'auth.signin_failed',
          message: error.message || 'Sign-in failed.',
          meta: {
            email: maskEmailForLog(emailCheck.email),
            blocked: !attempt.allowed,
          },
        });
        const rateHint = !attempt.allowed
          ? ` Too many attempts — locked for ${formatRetryWait(attempt.retryAfterMs)}.`
          : '';
        setState((s) => ({ ...s, error: `${error.message}${rateHint}` }));
        return false;
      }

      resetRateLimit('auth_signin', { subject: emailCheck.email });
      recordSecurityEvent({
        eventType: 'auth.signin_success',
        userId: data.user?.id,
        message: 'Email sign-in succeeded.',
        meta: { email: maskEmailForLog(emailCheck.email) },
      });
      return true;
    },
    [hydrateLocal]
  );

  const signUpWithEmail = useCallback(
    async (
      emailInput: string,
      password: string,
      displayName: string
    ): Promise<boolean> => {
      setState((s) => ({ ...s, error: null, notice: null }));
      const emailCheck = sanitizeEmail(emailInput);
      if (!emailCheck.valid) {
        recordSecurityEvent({
          eventType: 'validation.rejected',
          message: 'Rejected malformed email on sign-up.',
        });
        setState((s) => ({ ...s, error: emailCheck.error ?? 'Invalid email address.' }));
        return false;
      }

      const pwCheck = validatePasswordPolicy(password, {
        email: emailCheck.email,
        requireStrong: true,
      });
      if (!pwCheck.valid) {
        recordSecurityEvent({
          eventType: 'validation.rejected',
          message: 'Rejected weak password on sign-up.',
          meta: { email: maskEmailForLog(emailCheck.email) },
        });
        setState((s) => ({ ...s, error: pwCheck.error ?? 'Choose a stronger password.' }));
        return false;
      }

      const cleanName = sanitizeText(displayName, 80, 'Challenger');
      const supabase = getSupabaseClient();
      if (!supabase) {
        await hydrateLocal(
          cleanName || emailCheck.email.split('@')[0] || 'Challenger',
          emailCheck.email
        );
        return true;
      }

      const rateCheck = recordRateLimitAttempt('auth_signup', {
        subject: emailCheck.email,
      });
      if (!rateCheck.allowed) {
        const waitStr = formatRetryWait(rateCheck.retryAfterMs);
        recordSecurityEvent({
          eventType: 'abuse.rate_limited',
          message: 'Account creation throttled.',
          meta: { email: maskEmailForLog(emailCheck.email), wait: waitStr },
        });
        setState((s) => ({
          ...s,
          error: `Too many sign-up attempts. Please wait ${waitStr}.`,
        }));
        return false;
      }

      const { data, error } = await supabase.auth.signUp({
        email: emailCheck.email,
        password,
        options: {
          data: { full_name: cleanName },
          emailRedirectTo: getEmailRedirectTarget(),
        },
      });
      if (error) {
        recordSecurityEvent({
          eventType: 'auth.signup_failed',
          message: error.message || 'Sign-up error.',
          meta: { email: maskEmailForLog(emailCheck.email) },
        });
        setState((s) => ({ ...s, error: error.message }));
        return false;
      }
      // Supabase returns empty identities when account already exists (with enumeration protection)
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        recordSecurityEvent({
          eventType: 'auth.signup_failed',
          message: 'Signup attempted for existing email.',
          meta: { email: maskEmailForLog(emailCheck.email) },
        });
        setState((s) => ({
          ...s,
          error: 'An account with this email already exists. Switch to Sign In instead.',
        }));
        return false;
      }
      recordSecurityEvent({
        eventType: 'auth.signup_success',
        userId: data.user?.id,
        message: 'Account registered (verification requested).',
        meta: { email: maskEmailForLog(emailCheck.email) },
      });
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

  const requestPasswordReset = useCallback(
    async (emailInput: string): Promise<boolean> => {
      setState((s) => ({ ...s, error: null, notice: null }));
      const emailCheck = sanitizeEmail(emailInput);
      if (!emailCheck.valid) {
        setState((s) => ({
          ...s,
          error: emailCheck.error ?? 'Enter a valid email address.',
        }));
        return false;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        setState((s) => ({
          ...s,
          error: 'Password reset requires a connected cloud account.',
        }));
        return false;
      }

      const rateStatus = recordRateLimitAttempt('auth_reset', {
        subject: emailCheck.email,
      });
      if (!rateStatus.allowed) {
        const waitStr = formatRetryWait(rateStatus.retryAfterMs);
        recordSecurityEvent({
          eventType: 'abuse.rate_limited',
          message: 'Password reset request throttled.',
          meta: { email: maskEmailForLog(emailCheck.email), wait: waitStr },
        });
        setState((s) => ({
          ...s,
          error: `Too many reset requests. Wait ${waitStr} before requesting another link.`,
        }));
        return false;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(emailCheck.email, {
        redirectTo: getPasswordRecoveryRedirectTarget(),
      });

      recordSecurityEvent({
        eventType: 'auth.password_reset_requested',
        message: error ? `Reset attempt logged: ${error.message}` : 'Password reset link issued.',
        meta: { email: maskEmailForLog(emailCheck.email) },
      });

      if (error && error.status === 429) {
        setState((s) => ({
          ...s,
          error: 'Too many reset emails requested recently. Please wait before trying again.',
        }));
        return false;
      }

      // OWASP Forgot Password Cheat Sheet: always show uniform non-enumerating message
      setState((s) => ({
        ...s,
        error: null,
        notice:
          'If an account matches this email, a single-use password reset link has been sent (links expire automatically).',
      }));
      return true;
    },
    []
  );

  const completePasswordReset = useCallback(
    async (newPassword: string, confirmPassword: string): Promise<boolean> => {
      setState((s) => ({ ...s, error: null, notice: null }));
      if (newPassword !== confirmPassword) {
        setState((s) => ({ ...s, error: 'Passwords do not match.' }));
        return false;
      }

      const pwCheck = validatePasswordPolicy(newPassword, {
        email: stateRef.current.profile.email,
        requireStrong: true,
      });
      if (!pwCheck.valid) {
        setState((s) => ({
          ...s,
          error: pwCheck.error ?? 'Choose a stronger password.',
        }));
        return false;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        setState((s) => ({
          ...s,
          error: 'Cloud connection unavailable for password update.',
        }));
        return false;
      }

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        recordSecurityEvent({
          eventType: 'auth.signin_failed',
          userId: stateRef.current.userId,
          message: `Password reset update failed: ${error.message}`,
        });
        setState((s) => ({
          ...s,
          error: error.message.toLowerCase().includes('expired')
            ? 'Your reset link has expired. Request a new password reset email.'
            : error.message,
        }));
        return false;
      }

      recordSecurityEvent({
        eventType: 'auth.password_reset_completed',
        userId: stateRef.current.userId,
        message: 'Password updated successfully; rotating active sessions.',
      });

      // OWASP Forgot Password Cheat Sheet: invalidate existing sessions and require fresh sign-in
      recoveryRef.current = false;
      await supabase.auth.signOut({ scope: 'global' }).catch(() => supabase.auth.signOut());

      if (typeof window !== 'undefined' && window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname);
      }

      setState({
        loading: false,
        authenticated: false,
        passwordRecovery: false,
        mode: 'supabase',
        userId: 'local-challenger',
        profile: DEFAULT_PROFILE,
        error: null,
        notice: 'Password updated cleanly! Sign in with your new password.',
      });
      return true;
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setState((s) => ({ ...s, error: null, notice: null }));
    const supabase = getSupabaseClient();
    if (!supabase) {
      setState((s) => ({
        ...s,
        error:
          'Google Sign-In is unavailable offline. Continue as Guest or sign in with Email.',
      }));
      return false;
    }

    const rateCheck = recordRateLimitAttempt('oauth_signin', { subject: 'google' });
    if (!rateCheck.allowed) {
      const waitStr = formatRetryWait(rateCheck.retryAfterMs);
      recordSecurityEvent({
        eventType: 'abuse.rate_limited',
        message: 'Google OAuth start throttled.',
      });
      setState((s) => ({
        ...s,
        error: `Please wait ${waitStr} before starting another Google sign-in.`,
      }));
      return false;
    }

    recordSecurityEvent({
      eventType: 'auth.oauth_started',
      message: 'Google OAuth sign-in initiated.',
    });
    const res = await performGoogleOAuthSignIn(supabase);
    if (!res.ok) {
      recordSecurityEvent({
        eventType: 'auth.oauth_failed',
        message: res.error ?? 'Google OAuth start failed.',
      });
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
      await hydrateLocal(sanitizeText(displayName, 80, 'Challenger'));
    },
    [hydrateLocal]
  );

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    const cleanPatch: Partial<Profile> = {
      ...(patch.display_name !== undefined
        ? { display_name: sanitizeText(patch.display_name, 80, 'Challenger') }
        : {}),
      ...(patch.handle !== undefined
        ? { handle: sanitizeHandle(patch.handle, 'challenger') }
        : {}),
      ...(patch.bio !== undefined
        ? { bio: sanitizeText(patch.bio, 400, '', { preserveNewlines: true }) }
        : {}),
      ...(patch.oath !== undefined
        ? { oath: sanitizeText(patch.oath, 240, '') }
        : {}),
      ...(typeof patch.is_public === 'boolean' ? { is_public: patch.is_public } : {}),
    };
    const updated: Profile = { ...profileRef.current, ...cleanPatch };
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

    recordSecurityEvent({
      eventType: 'auth.signout',
      userId: wasCloud ? prev.userId : undefined,
      message: wasCloud ? 'User signed out of cloud session.' : 'User exited guest mode.',
      skipCloud: true,
    });

    recoveryRef.current = false;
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
      passwordRecovery: false,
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
    requestPasswordReset,
    completePasswordReset,
    signInWithGoogle,
    enterLocalPreview,
    updateProfile,
    applySyncedProfile,
    clearFeedback,
    signOut,
  };
}
