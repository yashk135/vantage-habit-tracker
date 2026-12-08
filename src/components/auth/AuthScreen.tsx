import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cloud,
  KeyRound,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';
import {
  clearRuntimeSupabaseConfig,
  getSupabaseConfig,
  saveRuntimeSupabaseConfig,
} from '../../lib/supabase';

interface AuthScreenProps {
  error: string | null;
  notice?: string | null;
  onClearFeedback?: () => void;
  onSignIn: (email: string, pw: string) => Promise<boolean>;
  onSignUp: (email: string, pw: string, name: string) => Promise<boolean>;
  onGoogle: () => Promise<boolean>;
  onLocalPreview: (name?: string) => Promise<void>;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  error,
  notice,
  onClearFeedback,
  onSignIn,
  onSignUp,
  onGoogle,
  onLocalPreview,
}) => {
  const initialConfig = getSupabaseConfig();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('Yash');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [cloudOpen, setCloudOpen] = useState(false);
  const [cloudUrl, setCloudUrl] = useState(initialConfig.url);
  const [cloudKey, setCloudKey] = useState(initialConfig.anonKey);
  const [cloudMsg, setCloudMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const supabaseConfig = getSupabaseConfig();
  const cloudReady = supabaseConfig.configured;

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

  const handleSaveCloudConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveRuntimeSupabaseConfig(cloudUrl, cloudKey);
    if (!res.ok) {
      setCloudMsg({ type: 'err', text: res.error ?? 'Invalid configuration.' });
      return;
    }
    setCloudMsg({
      type: 'ok',
      text: 'Cloud sync connected. Sign in or create an account above.',
    });
    setCloudOpen(false);
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2 bg-[#111113]">
      {/* Left: Matte Obsidian Editorial Arena */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-[#111113] text-[#F4F4F5] border-r border-white/10">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="VANTAGE" className="w-8 h-8 rounded-lg" />
          <span className="font-display text-sm font-bold tracking-tight text-[#FAF9F7]">
            VANTAGE
          </span>
        </div>

        <div className="max-w-lg space-y-6">
          <h1 className="font-display text-4xl sm:text-5xl leading-[1.08] font-bold tracking-tight text-[#FAF9F7]">
            Beat yesterday. Every single day.
          </h1>
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            N-day habit matrix, GitHub execution heatmap, focus timer, and floating progress widget.
          </p>

          <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/10">
            {[
              { k: 'N-DAY MATRIX', v: 'Any Duration' },
              { k: 'HEATMAP', v: 'Live Proof' },
              { k: 'CLOUD SYNC', v: 'Multi-Device' },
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

        <div className="text-xs text-[#71717A] flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#84A98C]" />
          <span>Installable PWA across Laptop, Android & iOS</span>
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

          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#18181B]">
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </h2>
              <p className="text-sm text-[#71717A] mt-1">
                {cloudReady
                  ? 'Synced in real time across Laptop & Phone.'
                  : 'Offline-first mode ready. Connect Supabase for multi-device sync.'}
              </p>
            </div>
            {cloudReady && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#84A98C]/15 text-[#2F5239] text-[11px] font-semibold shrink-0 mt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3F6B4B]" />
                Cloud Ready
              </span>
            )}
          </div>

          {/* Quick Local Entry Card */}
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3F5E47]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Quick Local Entry</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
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
              Or {cloudReady ? 'Cloud Account' : 'Offline Profile Login'}
            </span>
            <div className="flex-grow border-t border-[#E7E5E4]" />
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EFECE6] text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                onClearFeedback?.();
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#18181B] shadow-xs'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                onClearFeedback?.();
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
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
                <User className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" />
                <input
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
              <Mail className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" />
              <input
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
              <Lock className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3" />
              <input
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
              <div className="rounded-xl px-3.5 py-2.5 text-xs bg-[#84A98C]/15 text-[#2F5239] border border-[#84A98C]/30 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div className="rounded-xl px-3.5 py-2.5 text-xs bg-[#B4534A]/10 text-[#B4534A] border border-[#B4534A]/20">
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
                ? cloudReady
                  ? 'Sign In & Sync'
                  : 'Sign In Offline'
                : 'Create Challenger Account'}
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

          {/* Runtime Cloud Connection Helper */}
          {!supabaseConfig.envLocked && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  setCloudOpen((o) => !o);
                  setCloudMsg(null);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[#52525B] hover:text-[#18181B] hover:bg-[#EFECE6]/70 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#6B8F74]" />
                  <span>
                    {cloudReady
                      ? 'Supabase Project Connected (Browser)'
                      : 'Connect Supabase Cloud Project'}
                  </span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    cloudOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {cloudOpen && (
                <form
                  onSubmit={handleSaveCloudConfig}
                  className="mt-2 p-3.5 rounded-2xl border border-[#E7E5E4] bg-white space-y-2.5 shadow-sm"
                >
                  <div className="text-[11px] text-[#71717A] leading-relaxed">
                    Paste your Supabase Project URL and Anon Key (also configurable anytime in Settings).
                  </div>
                  <input
                    type="url"
                    value={cloudUrl}
                    onChange={(e) => setCloudUrl(e.target.value)}
                    placeholder="https://your-project.supabase.co"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#D6D3D1] bg-[#FAF9F7] focus:outline-none focus:border-[#6B8F74]"
                    required
                  />
                  <input
                    type="password"
                    value={cloudKey}
                    onChange={(e) => setCloudKey(e.target.value)}
                    placeholder="Supabase Anon / Publishable Key"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#D6D3D1] bg-[#FAF9F7] focus:outline-none focus:border-[#6B8F74]"
                    required
                  />
                  {cloudMsg && (
                    <div
                      className={`text-[11px] px-2.5 py-1.5 rounded-lg ${
                        cloudMsg.type === 'ok'
                          ? 'bg-[#84A98C]/15 text-[#2F5239]'
                          : 'bg-[#B4534A]/10 text-[#B4534A]'
                      }`}
                    >
                      {cloudMsg.text}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    {cloudReady ? (
                      <button
                        type="button"
                        onClick={() => {
                          clearRuntimeSupabaseConfig();
                          setCloudUrl('');
                          setCloudKey('');
                          setCloudMsg({ type: 'ok', text: 'Cloud config cleared.' });
                        }}
                        className="text-xs text-[#B4534A] hover:underline cursor-pointer"
                      >
                        Disconnect
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-xl bg-[#18181B] text-white text-xs font-medium hover:opacity-90 cursor-pointer"
                    >
                      Save & Connect
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="pt-2 text-center">
            <a
              href="/privacy.html"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-[#78716C] hover:text-[#18181B] underline underline-offset-2"
            >
              Privacy Policy
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
