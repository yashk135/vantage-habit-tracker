import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';
import { getSupabaseConfig } from '../../lib/supabase';
import { APP_VERSION } from '../../lib/version';
import { gsap, MOTION_EASE, MOTION_TIMING, useGSAP, useReducedMotion } from '../../lib/motion';

interface AuthScreenProps {
  error: string | null;
  notice?: string | null;
  onClearFeedback?: () => void;
  onSignIn: (email: string, pw: string) => Promise<boolean>;
  onSignUp: (email: string, pw: string, name: string) => Promise<boolean>;
  onGoogle: () => Promise<boolean>;
  onLocalPreview: (name?: string) => Promise<void>;
  onBackToWebsite?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  error,
  notice,
  onClearFeedback,
  onSignIn,
  onSignUp,
  onGoogle,
  onLocalPreview,
  onBackToWebsite,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('Yash');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !heroRef.current) return;
      gsap.fromTo(
        '[data-auth-item]',
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: MOTION_TIMING.standard * 1.4,
          stagger: 0.06,
          ease: MOTION_EASE,
          force3D: true,
          clearProps: 'transform,opacity',
        }
      );
    },
    { scope: heroRef, dependencies: [reducedMotion] }
  );

  const cloudReady = getSupabaseConfig().configured;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try {
      if (mode === 'login') {
        await onSignIn(email.trim(), password);
      } else {
        await onSignUp(email.trim(), password, name.trim() || 'Challenger');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    if (busy || googleBusy) return;
    setGoogleBusy(true);
    try {
      await onGoogle();
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2 bg-[#111113]">
      {/* Left: Matte Obsidian Editorial Arena */}
      <div
        ref={heroRef}
        className="relative overflow-hidden hidden lg:flex flex-col justify-between p-12 bg-[#111113] text-[#F4F4F5] border-r border-white/10"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 360 360"
          className="auth-orbit-svg animate-orbit-slow pointer-events-none absolute -right-24 -bottom-24 w-[380px] h-[380px] opacity-[0.09]"
        >
          <circle
            cx="180"
            cy="180"
            r="150"
            fill="none"
            stroke="#84A98C"
            strokeWidth="1.2"
            strokeDasharray="6 10"
          />
          <circle
            cx="180"
            cy="180"
            r="105"
            fill="none"
            stroke="#FAF9F7"
            strokeWidth="0.9"
            strokeDasharray="2 12"
          />
          <circle cx="180" cy="30" r="4" fill="#84A98C" />
        </svg>

        <div data-auth-item className="relative z-10 flex items-center gap-3">
          <img src="/icon.svg" alt="VANTAGE" className="w-8 h-8 rounded-lg" />
          <span className="font-display text-sm font-bold tracking-tight text-[#FAF9F7]">
            VANTAGE
          </span>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1
            data-auth-item
            className="font-display text-4xl sm:text-5xl leading-[1.08] font-bold tracking-tight text-[#FAF9F7]"
          >
            Beat yesterday. Every single day.
          </h1>
          <p data-auth-item className="text-sm text-[#A1A1AA] leading-relaxed">
            N-day habit matrix, execution heatmap, lock-in focus timer, and automatic cross-device sync.
          </p>

          <div data-auth-item className="pt-4 grid grid-cols-3 gap-4 border-t border-white/10">
            {[
              { k: 'N-DAY MATRIX', v: 'Any Duration' },
              { k: 'HEATMAP', v: 'Live Proof' },
              { k: 'CROSS-DEVICE', v: 'Auto Backup' },
            ].map((item) => (
              <div key={item.k}>
                <div className="font-mono-num text-[10px] tracking-widest text-[#71717A]">
                  {item.k}
                </div>
                <div className="text-sm font-medium text-[#E4E4E7] mt-1">{item.v}</div>
              </div>
            ))}
          </div>
        </div>

        <div data-auth-item className="relative z-10 text-xs text-[#71717A] flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#84A98C]" />
          <span>Available on Web, Android & Windows Desktop · v{APP_VERSION}</span>
        </div>
      </div>

      {/* Right: Warm Alabaster Sign-In Surface */}
      <div
        className="flex items-center justify-center p-6 sm:p-10 bg-[#FAF9F7] text-[#18181B]"
        style={{
          paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
          paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="w-full max-w-md space-y-5">
          <div className="lg:hidden flex items-center gap-2.5 mb-1">
            <img src="/icon.svg" alt="VANTAGE" className="w-7 h-7 rounded-md" />
            <span className="text-xs font-semibold tracking-wider uppercase text-[#52525B]">
              VANTAGE
            </span>
          </div>

          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#18181B]">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h2>
            <p className="text-sm text-[#71717A] mt-1">
              Keep your challenges, streaks, and focus sessions synced across your devices.
            </p>
          </div>

          {/* Guest Mode Entry Card */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3F5E47]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Continue as Guest</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Guest display name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name (e.g. Yash)"
                className="flex-1 px-3 py-2 text-sm rounded-xl border border-[#D6D3D1] bg-[#FAF9F7] text-[#18181B] focus:outline-none focus:border-[#6B8F74]"
              />
              <button
                type="button"
                onClick={() => onLocalPreview(name || 'Challenger')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111113] text-[#FAF9F7] text-sm font-medium hover:bg-[#27272A] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Enter Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-[#E7E5E4]" />
            <span className="mx-3 text-[11px] font-mono-num uppercase tracking-widest text-[#A1A1AA]">
              Or Account Sign-In
            </span>
            <div className="flex-grow border-t border-[#E7E5E4]" />
          </div>

          {/* Mode Toggle */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 p-1 rounded-xl bg-[#EFECE6] text-xs font-medium"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                onClearFeedback?.();
              }}
              className={`py-2 rounded-lg transition-[background-color,color,box-shadow] cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                onClearFeedback?.();
              }}
              className={`py-2 rounded-lg transition-[background-color,color,box-shadow] cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' && (
              <div className="relative">
                <User className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" aria-hidden="true" />
                <input
                  id="auth-name"
                  aria-label="Display Name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Display Name"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6D3D1] bg-white focus:outline-none focus:border-[#6B8F74]"
                  required
                />
              </div>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" aria-hidden="true" />
              <input
                id="auth-email"
                aria-label="Email address"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'auth-form-error' : undefined}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6D3D1] bg-white focus:outline-none focus:border-[#6B8F74]"
                required
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" aria-hidden="true" />
              <input
                id="auth-password"
                aria-label="Password"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'auth-form-error' : undefined}
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                minLength={cloudReady ? 6 : undefined}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[#D6D3D1] bg-white focus:outline-none focus:border-[#6B8F74]"
                required={cloudReady}
              />
            </div>

            {notice && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl px-3.5 py-2.5 text-xs bg-[#84A98C]/15 text-[#2F5239] border border-[#84A98C]/30 flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div
                id="auth-form-error"
                role="alert"
                className="rounded-xl px-3.5 py-2.5 text-xs bg-[#B4534A]/10 text-[#B4534A] border border-[#B4534A]/20"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || googleBusy}
              className="w-full py-2.5 px-4 rounded-xl bg-[#18181B] text-white text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            >
              {busy
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => void handleGoogle()}
            disabled={busy || googleBusy}
            className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#D6D3D1] text-[#18181B] text-sm font-medium hover:bg-[#F5F3EE] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Cloud className="w-4 h-4 text-[#6B8F74]" />
            <span>{googleBusy ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

          <div className="pt-2 flex items-center justify-center gap-4 text-[11px] text-[#78716C]">
            {onBackToWebsite && (
              <button
                type="button"
                onClick={onBackToWebsite}
                className="hover:text-[#18181B] underline underline-offset-2 cursor-pointer"
              >
                Back to Website
              </button>
            )}
            <a
              href="/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#18181B] underline underline-offset-2"
            >
              Privacy Policy
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
