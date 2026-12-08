import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  Flame,
  Keyboard,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  PictureInPicture2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  User,
  Users,
} from 'lucide-react';
import type {
  AccentTint,
  AppSettings,
  Challenge,
  Profile,
  Quote,
  QuoteCategory,
  QuoteFilter,
  ShortcutAction,
  ThemeMode,
} from '../../types';
import { BUILTIN_QUOTES, CATEGORY_LABELS, getNextQuote } from '../../lib/quotes';
import {
  buildNightPreviewMessage,
  buildReminderMessage,
  checkNotificationPermissionAsync,
  formatTimeDisplay,
  getNotificationPermission,
  requestNotificationPermission,
  showAppNotification,
  type NotificationPermissionState,
  type ReminderContext,
} from '../../lib/notifications';
import {
  exportAllDataJSON,
  generateId,
  importAllDataJSON,
  resetAllLocalData,
} from '../../lib/storage';
import {
  clearRuntimeSupabaseConfig,
  getSupabaseConfig,
  saveRuntimeSupabaseConfig,
} from '../../lib/supabase';
import type { CloudSyncStatus } from '../../hooks/useCloudSync';
import schemaSql from '../../../supabase/schema.sql?raw';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface SettingsPageProps {
  profile: Profile;
  settings: AppSettings;
  challenges: Challenge[];
  authMode: 'supabase' | 'local';
  syncStatus?: CloudSyncStatus;
  onUpdateProfile: (patch: Partial<Profile>) => Promise<void>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateWidget: (patch: Partial<AppSettings['widget']>) => void;
  onUpdateReminders: (patch: Partial<AppSettings['reminders']>) => void;
  reminderContext: ReminderContext;
  onDeleteChallenge: (id: string) => Promise<void>;
  onLoadSampleArena: () => Promise<void>;
  onTriggerQuote: () => void;
  onSignOut: () => Promise<void>;
  onDataReset: () => Promise<void>;
  onDataImported?: (summary: string) => Promise<void>;
}

type SettingsSection =
  | 'profile'
  | 'appearance'
  | 'quotes'
  | 'widget'
  | 'reminders'
  | 'data';

const SHORTCUT_DESCRIPTIONS: Record<ShortcutAction, string> = {
  command_palette: 'Command Palette',
  toggle_sidebar: 'Toggle Left Side Panel',
  quick_check: 'Check Next Habit Today',
  quick_timer: 'Open Focus Timer',
  trigger_quote: 'Launch Quote Screen',
  toggle_widget: 'Toggle Floating Widget',
};

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  settings,
  challenges,
  authMode,
  syncStatus,
  onUpdateProfile,
  onUpdateSettings,
  onUpdateWidget,
  onUpdateReminders,
  reminderContext,
  onDeleteChallenge,
  onLoadSampleArena,
  onTriggerQuote,
  onSignOut,
  onDataReset,
  onDataImported,
}) => {
  const [section, setSection] = useState<SettingsSection>('profile');
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [notifPermission, setNotifPermission] =
    useState<NotificationPermissionState>(() => getNotificationPermission());
  const [notifFeedback, setNotifFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [oath, setOath] = useState(profile.oath);
  const [isPublic, setIsPublic] = useState(profile.is_public);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const supabaseConfig = getSupabaseConfig();
  const [showCloudConfig, setShowCloudConfig] = useState(false);
  const [cloudUrl, setCloudUrl] = useState(supabaseConfig.url);
  const [cloudKey, setCloudKey] = useState(supabaseConfig.anonKey);
  const [cloudFeedback, setCloudFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [schemaCopied, setSchemaCopied] = useState(false);

  const copySqlSchema = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(schemaSql);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = schemaSql;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setSchemaCopied(true);
    setTimeout(() => setSchemaCopied(false), 2400);
  };

  useEffect(() => {
    void checkNotificationPermissionAsync().then(setNotifPermission);
  }, [section]);

  useEffect(() => {
    setDisplayName(profile.display_name);
    setHandle(profile.handle);
    setBio(profile.bio);
    setOath(profile.oath);
    setIsPublic(profile.is_public);
  }, [profile]);

  const [newQuoteText, setNewQuoteText] = useState('');
  const [newQuoteCat, setNewQuoteCat] = useState<QuoteCategory>('no_mercy');
  const [previewQuote, setPreviewQuote] = useState<Quote>(() =>
    getNextQuote(settings.quote_filter, settings.custom_quotes)
  );

  const quotePoolCount = useMemo(() => {
    const all = [...settings.custom_quotes, ...BUILTIN_QUOTES];
    if (settings.quote_filter === 'all') return all.length;
    return all.filter((q) => q.category === settings.quote_filter).length;
  }, [settings.quote_filter, settings.custom_quotes]);

  const saveProfileForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({
      display_name: displayName.trim() || 'Challenger',
      handle: handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || 'challenger',
      bio: bio.trim(),
      oath: oath.trim(),
      is_public: isPublic,
    });
    setSavedMsg('Saved');
    setTimeout(() => setSavedMsg(null), 2200);
  };

  const handleAddCustomQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuoteText.trim()) return;
    const quote: Quote = {
      id: `custom-${generateId()}`,
      text: newQuoteText.trim(),
      category: newQuoteCat,
      author: profile.display_name,
      isCustom: true,
    };
    onUpdateSettings({
      custom_quotes: [quote, ...settings.custom_quotes],
    });
    setPreviewQuote(quote);
    setNewQuoteText('');
  };

  const handleExportJSON = async () => {
    const json = await exportAllDataJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vantage-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportFeedback(null);
    try {
      const text = await file.text();
      const res = await importAllDataJSON(text, profile.id);
      const summary = `Restored ${res.challengesCount} challenge(s), ${res.tasksCount} daily task(s), ${res.sessionsCount} session(s).`;
      setImportFeedback({ type: 'ok', text: summary });
      await onDataImported?.(summary);
    } catch (err) {
      setImportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to import JSON backup.',
      });
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-ink)]">
        Settings
      </h1>

      {/* Section Tabs (single-row scroll on mobile, wrap on desktop) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible">
        {(
          [
            { id: 'profile', label: 'Profile', icon: User },
            { id: 'appearance', label: 'Appearance', icon: Palette },
            { id: 'quotes', label: 'Quotes', icon: Flame },
            { id: 'widget', label: 'Widget & Shortcuts', icon: PictureInPicture2 },
            { id: 'reminders', label: 'Reminders', icon: Bell },
            { id: 'data', label: 'Data & Account', icon: Database },
          ] as {
            id: SettingsSection;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
          }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`shrink-0 inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'bg-[#111113] text-[#FAF9F7] border-[#111113]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-stone)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Profile */}
      {section === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <form
            onSubmit={saveProfileForm}
            className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-5 flex flex-col justify-between"
          >
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Display Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <Input
                  label="Handle"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase block">
                  Personal Motto
                </label>
                <input
                  type="text"
                  value={oath}
                  onChange={(e) => setOath(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone-strong)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium tracking-wide text-[var(--text-muted)] uppercase block">
                  Bio
                </label>
                <textarea
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone-strong)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span className="text-xs font-semibold">
                  Public Challenger Profile (Social Leaderboard Ready)
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[var(--accent-text)] font-semibold">
                {savedMsg ?? ''}
              </span>
              <Button type="submit" variant="primary">
                Save Profile
              </Button>
            </div>
          </form>

          {/* Right: Live Profile Card & Future Social Preview */}
          <div className="lg:col-span-5 rounded-2xl bg-[#111113] text-[#FAF9F7] border border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-[#84A98C]">
                  <Users className="w-4 h-4" />
                  <span>Public Card Preview</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono-num uppercase bg-white/10 text-[#D4D4D8]">
                  {profile.subscription_tier}
                </span>
              </div>

              <div className="flex items-center gap-4 pt-2">
                <div className="w-14 h-14 rounded-2xl bg-[#1C1C20] border border-white/15 flex items-center justify-center font-display text-2xl font-bold text-[#84A98C]">
                  {(displayName || 'C').slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="font-display text-2xl font-bold">{displayName || 'Challenger'}</div>
                  <div className="font-mono-num text-xs text-[#A1A1AA]">
                    @{handle || 'challenger'} · {isPublic ? 'Public' : 'Private'}
                  </div>
                </div>
              </div>

              <p className="text-sm text-[#D4D4D8] leading-relaxed">
                {bio || 'Add your bio on the left to show competitors who you are.'}
              </p>

              <div className="rounded-xl bg-[#18181B] border border-white/10 p-4 text-xs text-[#A1A1AA]">
                “{oath || 'No shortcuts.'}”
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs text-[#71717A] font-mono-num">
              <span>Social Competition Ready</span>
              <span>{challenges.length} Challenge(s)</span>
            </div>
          </div>
        </div>
      )}

      {/* 2. Appearance (Full-Width Grid + Visual Live Theme Preview) */}
      {section === 'appearance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 sm:p-7 shadow-[var(--shadow-card)] space-y-7 flex flex-col justify-between">
            <div className="space-y-4">
              <h3 className="text-base font-bold text-[var(--text-ink)]">Surface Theme</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(
                  [
                    {
                      id: 'hybrid',
                      name: 'Hybrid',
                      desc: 'Dark sidebar + light cards',
                      leftBg: '#111113',
                      rightBg: '#F6F4EF',
                      cardBg: '#FFFFFF',
                    },
                    {
                      id: 'obsidian',
                      name: 'Obsidian Dark',
                      desc: 'Full matte charcoal',
                      leftBg: '#0D0D0F',
                      rightBg: '#111113',
                      cardBg: '#18181B',
                    },
                    {
                      id: 'alabaster',
                      name: 'Alabaster Light',
                      desc: 'Warm stone light',
                      leftBg: '#EFECE6',
                      rightBg: '#FAF9F7',
                      cardBg: '#FFFFFF',
                    },
                  ] as {
                    id: ThemeMode;
                    name: string;
                    desc: string;
                    leftBg: string;
                    rightBg: string;
                    cardBg: string;
                  }[]
                ).map((t) => {
                  const selected = settings.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: t.id })}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer space-y-3 ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
                          : 'border-[var(--border-stone)] bg-[var(--bg-surface-muted)] hover:border-[var(--border-stone-strong)]'
                      }`}
                    >
                      {/* Miniature Visual Theme Preview */}
                      <div className="h-20 rounded-xl overflow-hidden border border-black/10 flex">
                        <div className="w-1/4 h-full" style={{ background: t.leftBg }} />
                        <div
                          className="w-3/4 h-full p-2 flex flex-col gap-1.5"
                          style={{ background: t.rightBg }}
                        >
                          <div className="h-3 w-2/3 rounded" style={{ background: t.cardBg }} />
                          <div className="flex-1 rounded" style={{ background: t.cardBg }} />
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[var(--text-ink)]">
                          {t.name}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] mt-0.5">
                          {t.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[var(--border-stone)] pt-6 space-y-4">
              <h3 className="text-base font-bold text-[var(--text-ink)]">Accent Palette</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(
                  [
                    { id: 'sage', label: 'Muted Sage', swatch: '#6B8F74' },
                    { id: 'slate', label: 'Quiet Slate', swatch: '#647B8C' },
                    { id: 'stone', label: 'Warm Stone', swatch: '#78716C' },
                    { id: 'ochre', label: 'Muted Ochre', swatch: '#A4824F' },
                  ] as { id: AccentTint; label: string; swatch: string }[]
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onUpdateSettings({ accent: a.id })}
                    className={`flex items-center gap-2.5 p-3.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      settings.accent === a.id
                        ? 'border-[var(--text-ink)] bg-[var(--bg-surface-muted)] shadow-xs'
                        : 'border-[var(--border-stone)] bg-[var(--bg-surface)] hover:border-[var(--border-stone-strong)]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0"
                      style={{ backgroundColor: a.swatch }}
                    />
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Full Live Workspace Preview Card */}
          <div className="lg:col-span-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 sm:p-7 shadow-[var(--shadow-card)] flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--text-ink)]">
                  Live Surface Preview
                </h3>
                <span className="px-2.5 py-0.5 rounded-full font-mono-num text-[11px] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold capitalize">
                  {settings.theme} · {settings.accent}
                </span>
              </div>

              {/* Sample Card Mockup reflecting active theme tokens */}
              <div className="rounded-2xl bg-[var(--bg-workspace)] border border-[var(--border-stone)] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-display text-lg font-bold text-[var(--text-ink)]">
                      60-Day Sprint
                    </div>
                    <div className="font-mono-num text-xs text-[var(--text-muted)]">
                      Day 18 of 60
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-full border-4 border-[var(--accent)] flex items-center justify-center font-mono-num text-xs font-bold">
                    88%
                  </div>
                </div>

                {/* Mini Checklist Sample */}
                <div className="space-y-2">
                  {['Morning Conditioning', '90m Deep Work', 'Zero Sugar'].map((label, idx) => {
                    const checked = idx < 2;
                    return (
                      <div
                        key={label}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs border ${
                          checked
                            ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--text-ink)]'
                            : 'bg-[var(--bg-surface)] border-[var(--border-stone)] text-[var(--text-muted)]'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-md flex items-center justify-center ${
                            checked
                              ? 'bg-[var(--accent)] text-white'
                              : 'border border-[var(--border-stone-strong)]'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </span>
                        <span className={checked ? 'font-semibold' : ''}>{label}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Sample Heatmap Squares */}
                <div className="grid grid-cols-10 gap-1.5 pt-1">
                  {[100, 100, 75, 100, 100, 50, 100, 100, 90, 0].map((v, i) => (
                    <div
                      key={i}
                      className={`h-4 rounded-xs ${
                        v >= 80
                          ? 'bg-[var(--accent)]'
                          : v > 0
                          ? 'bg-[var(--accent)]/45'
                          : 'bg-[var(--bg-surface)] border border-[var(--border-stone)]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-stone)] flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Font: Classic Minimal (Inter)</span>
              <span className="font-mono-num">Saved automatically</span>
            </div>
          </div>
        </div>
      )}

      {/* 3. Quotes Engine (Full-Width 2-Column Layout) */}
      {section === 'quotes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 sm:p-7 shadow-[var(--shadow-card)] space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">Quote Intensity Filter</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {quotePoolCount} active quotes in rotation
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={onTriggerQuote}>
                <Flame className="w-3.5 h-3.5 text-[var(--amber)]" />
                <span>Open Fullscreen</span>
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'all', label: 'All Mixed' },
                  { id: 'no_mercy', label: 'No Mercy' },
                  { id: 'rage', label: 'Controlled Rage' },
                  { id: 'brutal', label: 'Brutal Truth' },
                  { id: 'revenge', label: 'Silent Revenge' },
                  { id: 'stoic', label: 'Stoic Resolve' },
                ] as { id: QuoteFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ quote_filter: f.id });
                    setPreviewQuote(getNextQuote(f.id, settings.custom_quotes));
                  }}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer text-left transition-all ${
                    settings.quote_filter === f.id
                      ? 'bg-[#111113] text-[#FAF9F7] border-[#111113]'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)] border-[var(--border-stone)] hover:text-[var(--text-ink)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={settings.show_quote_on_launch}
                onChange={(e) =>
                  onUpdateSettings({ show_quote_on_launch: e.target.checked })
                }
                className="accent-[var(--accent)]"
              />
              <span>Show quote screen on every launch</span>
            </label>

            <form
              onSubmit={handleAddCustomQuote}
              className="space-y-3 pt-4 border-t border-[var(--border-stone)]"
            >
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Your Custom Quotes ({settings.custom_quotes.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newQuoteText}
                  onChange={(e) => setNewQuoteText(e.target.value)}
                  placeholder="Write your own quote..."
                  className="flex-1 min-w-[220px] px-3.5 py-2 text-sm rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
                />
                <select
                  value={newQuoteCat}
                  onChange={(e) => setNewQuoteCat(e.target.value as QuoteCategory)}
                  className="px-3 py-2 text-xs rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)]"
                >
                  <option value="no_mercy">No Mercy</option>
                  <option value="rage">Rage</option>
                  <option value="brutal">Brutal</option>
                  <option value="revenge">Revenge</option>
                  <option value="stoic">Stoic</option>
                </select>
                <Button type="submit" variant="primary" size="sm">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </Button>
              </div>

              {settings.custom_quotes.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {settings.custom_quotes.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs"
                    >
                      <span>“{q.text}”</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            custom_quotes: settings.custom_quotes.filter(
                              (x) => x.id !== q.id
                            ),
                          })
                        }
                        className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>

          {/* Right: Live Quote Preview Stage */}
          <div className="lg:col-span-5 rounded-2xl bg-[#111113] text-[#FAF9F7] border border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[11px] uppercase tracking-widest text-[#84A98C]">
                {CATEGORY_LABELS[previewQuote.category]}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPreviewQuote(
                    getNextQuote(settings.quote_filter, settings.custom_quotes)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Next</span>
              </button>
            </div>

            <blockquote className="font-display text-2xl sm:text-3xl font-bold leading-snug text-[#FAF9F7] my-auto">
              “{previewQuote.text}”
            </blockquote>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-mono-num text-[#71717A]">
              <span>{previewQuote.author ? `— ${previewQuote.author}` : 'Original Pool'}</span>
              <span>Non-repeating cycle</span>
            </div>
          </div>
        </div>
      )}

      {/* 4. Floating Widget & Shortcut Keys */}
      {section === 'widget' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-5 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold">Floating Widget Size</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Also resizable via the widget corner handle
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.widget.visible}
                    onChange={(e) => onUpdateWidget({ visible: e.target.checked })}
                    className="accent-[var(--accent)]"
                  />
                  <span>Visible</span>
                </label>
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <div className="flex justify-between font-mono-num mb-1">
                    <span>Width (Breadth)</span>
                    <span className="font-semibold">{settings.widget.width}px</span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={460}
                    value={settings.widget.width}
                    onChange={(e) => onUpdateWidget({ width: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)]"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-mono-num mb-1">
                    <span>Height (Length)</span>
                    <span className="font-semibold">{settings.widget.height}px</span>
                  </div>
                  <input
                    type="range"
                    min={108}
                    max={300}
                    value={settings.widget.height}
                    onChange={(e) => onUpdateWidget({ height: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)]"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-mono-num mb-1">
                    <span>Opacity</span>
                    <span className="font-semibold">
                      {Math.round(settings.widget.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={100}
                    value={Math.round(settings.widget.opacity * 100)}
                    onChange={(e) =>
                      onUpdateWidget({ opacity: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-stone)] flex items-center justify-between gap-3">
              <span className="font-mono-num text-xs text-[var(--text-muted)]">
                {settings.widget.width} × {settings.widget.height}px
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  onUpdateWidget({
                    visible: true,
                    x: -1,
                    y: -1,
                    width: 276,
                    height: 124,
                    opacity: 0.96,
                  })
                }
              >
                Reset Position & Size
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-[var(--accent)]" />
                <h3 className="text-base font-bold">Keyboard Shortcuts</h3>
              </div>

              <div className="space-y-2.5">
                {(Object.keys(settings.shortcuts) as ShortcutAction[]).map((action) => (
                  <div
                    key={action}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs font-medium"
                  >
                    <span>{SHORTCUT_DESCRIPTIONS[action]}</span>
                    <kbd className="px-2.5 py-1 rounded-md font-mono-num text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-stone-strong)]">
                      {settings.shortcuts[action]}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-stone)] text-xs text-[var(--text-muted)]">
              Shortcuts work globally across Dashboard, Challenge, Daily Challenge, and Timer.
            </div>
          </div>
        </div>
      )}

      {/* 5. Custom Morning / Night Reminders & Midnight Streak Alert */}
      {section === 'reminders' && (() => {
        const previewNight = buildNightPreviewMessage(
          settings.reminders,
          reminderContext
        );
        const previewMorning = buildReminderMessage(
          'morning',
          settings.reminders.morning_time,
          8 * 60,
          reminderContext.totalToday > 0
            ? reminderContext
            : {
                activeDayIndex: 18,
                totalDays: 60,
                winThreshold: 80,
                doneToday: 0,
                totalToday: 6,
                completionPct: 0,
                todayStatus: 'today',
                nextHabitName: 'Wake at 05:30 AM',
                pendingDailyTasksCount: 0,
              }
        );
        const previewStreak = buildReminderMessage(
          'streak',
          settings.reminders.streak_alert_time,
          23 * 60 + 15,
          reminderContext.totalToday > 0
            ? {
                ...reminderContext,
                doneToday:
                  reminderContext.doneToday >= reminderContext.totalToday
                    ? Math.max(0, reminderContext.totalToday - 2)
                    : reminderContext.doneToday,
              }
            : {
                activeDayIndex: 18,
                totalDays: 60,
                winThreshold: 80,
                doneToday: 3,
                totalToday: 6,
                completionPct: 50,
                todayStatus: 'today',
                nextHabitName: null,
                pendingDailyTasksCount: 0,
              }
        );

        const handleEnablePermission = async () => {
          setNotifFeedback(null);
          const nextPerm = await requestNotificationPermission();
          setNotifPermission(nextPerm);
          if (nextPerm === 'granted') {
            onUpdateReminders({ enabled: true });
            setNotifFeedback({
              type: 'ok',
              text: 'Browser notifications enabled! Reminders will trigger on your chosen schedule.',
            });
          } else if (nextPerm === 'denied') {
            setNotifFeedback({
              type: 'err',
              text: 'Permission denied. Allow notifications in your browser site settings (lock icon near URL).',
            });
          } else if (nextPerm === 'unsupported') {
            setNotifFeedback({
              type: 'err',
              text: 'Notifications are unavailable in this browser view. On iPhone/iPad, install VANTAGE via Share -> Add to Home Screen first.',
            });
          }
        };

        const handleSendTestNotification = async () => {
          setNotifFeedback(null);
          let perm = await checkNotificationPermissionAsync();
          setNotifPermission(perm);
          if (perm === 'default') {
            perm = await requestNotificationPermission();
            setNotifPermission(perm);
          }
          if (perm === 'granted') {
            const dispatched = await showAppNotification(
              previewNight.title,
              previewNight.body,
              'vantage-test-ping'
            );
            setNotifFeedback(
              dispatched
                ? {
                    type: 'ok',
                    text: `Test ping sent: "${previewNight.title} — ${previewNight.body}"`,
                  }
                : {
                    type: 'err',
                    text: 'Notification API rejected the request in this browser environment.',
                  }
            );
          } else {
            setNotifFeedback({
              type: 'err',
              text:
                perm === 'denied'
                  ? 'Notifications are blocked for this site. Re-enable them in browser permissions to receive test alerts.'
                  : 'Browser notifications are unavailable here.',
            });
          }
        };

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-5 flex flex-col justify-between">
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[var(--accent)]" />
                      <h3 className="text-base font-bold text-[var(--text-ink)]">
                        PWA Reminders &amp; Streak Alerts
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Scheduled browser &amp; installed-app alerts aligned with your active challenge win rule.
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full font-mono-num text-[11px] font-semibold ${
                      notifPermission === 'granted'
                        ? 'bg-[#84A98C]/18 text-[#3F6B4B]'
                        : notifPermission === 'denied'
                        ? 'bg-[#B4534A]/12 text-[#B4534A]'
                        : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)] border border-[var(--border-stone)]'
                    }`}
                  >
                    {notifPermission === 'granted'
                      ? 'Notifications Granted'
                      : notifPermission === 'denied'
                      ? 'Permission Blocked'
                      : notifPermission === 'unsupported'
                      ? 'Not Supported'
                      : 'Permission Needed'}
                  </span>
                </div>

                {/* Master Toggle + Permission Action */}
                <div className="p-4 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.reminders.enabled}
                      onChange={async (e) => {
                        const checked = e.target.checked;
                        const curPerm = await checkNotificationPermissionAsync();
                        if (checked && curPerm === 'default') {
                          const perm = await requestNotificationPermission();
                          setNotifPermission(perm);
                        } else {
                          setNotifPermission(curPerm);
                        }
                        onUpdateReminders({ enabled: checked });
                      }}
                      className="w-4 h-4 accent-[var(--accent)]"
                    />
                    <div>
                      <div className="text-sm font-semibold text-[var(--text-ink)]">
                        Enable Daily Reminders
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Syncs schedule across your Laptop &amp; Phone
                      </div>
                    </div>
                  </label>

                  {notifPermission !== 'granted' && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleEnablePermission}
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>Allow Notifications</span>
                    </Button>
                  )}
                </div>

                {/* 3 Configurable Schedules */}
                <div className="space-y-3">
                  {/* Morning Kickoff */}
                  <div className="p-4 rounded-xl border border-[var(--border-stone)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label className="flex items-start gap-3 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={settings.reminders.morning_enabled}
                        onChange={(e) =>
                          onUpdateReminders({ morning_enabled: e.target.checked })
                        }
                        className="mt-1 w-4 h-4 accent-[var(--accent)]"
                      />
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-ink)]">
                          <Sun className="w-3.5 h-3.5 text-[#A4824F]" />
                          <span>Morning Kickoff</span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          Lists today&apos;s habit count and next unchecked habit to execute first.
                        </p>
                      </div>
                    </label>
                    <input
                      type="time"
                      aria-label="Morning Kickoff Time"
                      value={settings.reminders.morning_time}
                      onChange={(e) =>
                        onUpdateReminders({
                          morning_time: e.target.value || '08:00',
                        })
                      }
                      className="px-3 py-2 text-xs font-mono-num rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  {/* Night Check-In */}
                  <div className="p-4 rounded-xl border border-[var(--border-stone)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label className="flex items-start gap-3 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={settings.reminders.night_enabled}
                        onChange={(e) =>
                          onUpdateReminders({ night_enabled: e.target.checked })
                        }
                        className="mt-1 w-4 h-4 accent-[var(--accent)]"
                      />
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-ink)]">
                          <Moon className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Night Win-Rule Check</span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          Tells you exactly how many habits remain to hit your challenge threshold.
                        </p>
                      </div>
                    </label>
                    <input
                      type="time"
                      aria-label="Night Check-In Time"
                      value={settings.reminders.night_time}
                      onChange={(e) =>
                        onUpdateReminders({
                          night_time: e.target.value || '20:00',
                        })
                      }
                      className="px-3 py-2 text-xs font-mono-num rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  {/* Midnight Streak Alert */}
                  <div className="p-4 rounded-xl border border-[var(--border-stone)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label className="flex items-start gap-3 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={settings.reminders.streak_alert_enabled}
                        onChange={(e) =>
                          onUpdateReminders({
                            streak_alert_enabled: e.target.checked,
                          })
                        }
                        className="mt-1 w-4 h-4 accent-[var(--accent)]"
                      />
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-ink)]">
                          <ShieldAlert className="w-3.5 h-3.5 text-[#B4534A]" />
                          <span>Midnight Streak Alert</span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          Only alerts before midnight if your win rule isn&apos;t locked in yet.
                        </p>
                      </div>
                    </label>
                    <input
                      type="time"
                      aria-label="Midnight Streak Alert Time"
                      value={settings.reminders.streak_alert_time}
                      onChange={(e) =>
                        onUpdateReminders({
                          streak_alert_time: e.target.value || '23:00',
                        })
                      }
                      className="px-3 py-2 text-xs font-mono-num rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border-stone)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleSendTestNotification}
                  >
                    <BellRing className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Send Test Notification</span>
                  </Button>
                  <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    Active schedule: {formatTimeDisplay(settings.reminders.morning_time)} ·{' '}
                    {formatTimeDisplay(settings.reminders.night_time)} ·{' '}
                    {formatTimeDisplay(settings.reminders.streak_alert_time)}
                  </span>
                </div>

                {notifFeedback && (
                  <div
                    className={`rounded-xl px-3.5 py-2 text-xs ${
                      notifFeedback.type === 'ok'
                        ? 'bg-[#84A98C]/15 text-[#3F6B4B]'
                        : 'bg-[#B4534A]/10 text-[#B4534A]'
                    }`}
                  >
                    {notifFeedback.text}
                  </div>
                )}
              </div>
            </div>

            {/* Right Card: Live Notification Previews */}
            <div className="lg:col-span-5 rounded-2xl bg-[#111113] text-[#FAF9F7] p-6 sm:p-7 flex flex-col justify-between gap-6 border border-white/10">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[11px] uppercase tracking-widest text-[#A1A1AA]">
                    Live Alert Preview
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono-num bg-white/10 text-[#84A98C]">
                    {settings.reminders.enabled ? 'Active' : 'Paused'}
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="rounded-xl bg-[#18181B] border border-white/10 p-4 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-[#A1A1AA]">
                      <span>{previewMorning.title}</span>
                      <span>{formatTimeDisplay(settings.reminders.morning_time)}</span>
                    </div>
                    <p className="text-xs text-[#E4E4E7] leading-relaxed">
                      {previewMorning.body}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#18181B] border border-[#84A98C]/35 p-4 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-[#84A98C]">
                      <span>{previewNight.title}</span>
                      <span>{formatTimeDisplay(settings.reminders.night_time)}</span>
                    </div>
                    <p className="text-xs text-[#FAF9F7] leading-relaxed font-medium">
                      {previewNight.body}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#18181B] border border-[#B4534A]/35 p-4 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-[#F2A7A0]">
                      <span>{previewStreak.title}</span>
                      <span>{formatTimeDisplay(settings.reminders.streak_alert_time)}</span>
                    </div>
                    <p className="text-xs text-[#E4E4E7] leading-relaxed">
                      {previewStreak.body}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 text-[11px] text-[#71717A] leading-relaxed">
                Alerts fire once per day per slot while VANTAGE is open or running as an installed PWA background tab. Once you hit 100% (or hit your win threshold for the Streak Alert), unnecessary pings are skipped automatically.
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. Data, Archive & Account (Full-Width 2-Column Layout) */}
      {section === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 space-y-6 flex flex-col justify-between">
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4">
              <h3 className="text-base font-bold">Backup & Sample Data</h3>
              <div className="flex flex-wrap gap-2.5">
                <Button variant="secondary" size="sm" onClick={handleExportJSON}>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON Backup</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Import JSON Backup</span>
                </Button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportJSON}
                  className="hidden"
                />
                <Button variant="secondary" size="sm" onClick={onLoadSampleArena}>
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Load 60-Day Sample</span>
                </Button>
              </div>
              {importFeedback && (
                <div
                  className={`rounded-xl px-3.5 py-2 text-xs ${
                    importFeedback.type === 'ok'
                      ? 'bg-[#84A98C]/15 text-[#3F6B4B]'
                      : 'bg-[#B4534A]/10 text-[#B4534A]'
                  }`}
                >
                  {importFeedback.text}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold">Account & Cloud Sync</h3>
                  {syncStatus?.isCloudActive ? (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        !syncStatus.online
                          ? 'bg-[#B08949]/15 text-[#B08949]'
                          : syncStatus.syncError
                          ? 'bg-[#B4534A]/15 text-[#B4534A]'
                          : 'bg-[#84A98C]/15 text-[#3F6B4B]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          !syncStatus.online
                            ? 'bg-[#B08949]'
                            : syncStatus.syncError
                            ? 'bg-[#B4534A]'
                            : 'bg-[#3F6B4B]'
                        } ${syncStatus.syncing ? 'animate-pulse' : ''}`}
                      />
                      {!syncStatus.online
                        ? 'Offline (Queued)'
                        : syncStatus.syncing
                        ? 'Syncing...'
                        : syncStatus.syncError
                        ? 'Sync Needs Attention'
                        : 'Cloud Synced'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--bg-surface-muted)] text-[var(--text-muted)]">
                      {supabaseConfig.configured
                        ? 'Cloud Ready (Signed Out)'
                        : 'Local-First Only'}
                    </span>
                  )}
                </div>

                <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{profile.email}</span>
                  <span>·</span>
                  <span className="font-semibold text-[var(--text-ink)]">
                    {authMode === 'supabase' && supabaseConfig.configured
                      ? 'Supabase Multi-Device Sync'
                      : 'Local-First Storage'}
                  </span>
                  {syncStatus?.lastSyncedAt && syncStatus.isCloudActive && (
                    <>
                      <span>·</span>
                      <span className="font-mono-num">
                        Last synced{' '}
                        {new Date(syncStatus.lastSyncedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </>
                  )}
                </div>

                {syncStatus?.syncError && (
                  <div className="rounded-xl px-3.5 py-2.5 text-xs bg-[#B4534A]/10 text-[#B4534A] border border-[#B4534A]/20">
                    {syncStatus.syncError}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {syncStatus?.isCloudActive && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={syncStatus.syncing}
                      onClick={() => void syncStatus.triggerSync(true)}
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          syncStatus.syncing ? 'animate-spin text-[var(--accent)]' : ''
                        }`}
                      />
                      <span>{syncStatus.syncing ? 'Syncing...' : 'Sync Now'}</span>
                    </Button>
                  )}

                  {!supabaseConfig.envLocked && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setShowCloudConfig((v) => !v);
                        setCloudFeedback(null);
                      }}
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>
                        {supabaseConfig.configured
                          ? 'Cloud Project Keys'
                          : 'Connect Supabase'}
                      </span>
                    </Button>
                  )}

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void copySqlSchema()}
                  >
                    {schemaCopied ? (
                      <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{schemaCopied ? 'SQL Copied!' : 'Copy SQL Schema'}</span>
                  </Button>
                </div>

                {showCloudConfig && !supabaseConfig.envLocked && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const res = saveRuntimeSupabaseConfig(cloudUrl, cloudKey);
                      if (!res.ok) {
                        setCloudFeedback({
                          type: 'err',
                          text: res.error ?? 'Invalid configuration.',
                        });
                        return;
                      }
                      setCloudFeedback({
                        type: 'ok',
                        text:
                          authMode === 'local'
                            ? 'Connected! Click "Sign In to Sync" below to link your account.'
                            : 'Updated Supabase configuration.',
                      });
                    }}
                    className="rounded-xl border border-[var(--border-stone)] bg-[var(--bg-surface-muted)] p-3.5 space-y-2.5"
                  >
                    <Input
                      label="Supabase Project URL"
                      type="url"
                      value={cloudUrl}
                      onChange={(e) => setCloudUrl(e.target.value)}
                      placeholder="https://your-project.supabase.co"
                      required
                    />
                    <Input
                      label="Supabase Anon Public Key"
                      type="password"
                      value={cloudKey}
                      onChange={(e) => setCloudKey(e.target.value)}
                      placeholder="eyJ..."
                      required
                    />
                    {cloudFeedback && (
                      <div
                        className={`text-xs px-3 py-2 rounded-lg ${
                          cloudFeedback.type === 'ok'
                            ? 'bg-[#84A98C]/15 text-[#3F6B4B]'
                            : 'bg-[#B4534A]/10 text-[#B4534A]'
                        }`}
                      >
                        {cloudFeedback.text}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      {supabaseConfig.configured ? (
                        <button
                          type="button"
                          onClick={() => {
                            clearRuntimeSupabaseConfig();
                            setCloudUrl('');
                            setCloudKey('');
                            setCloudFeedback({
                              type: 'ok',
                              text: 'Browser Supabase configuration removed.',
                            });
                          }}
                          className="text-xs text-[#B4534A] hover:underline cursor-pointer"
                        >
                          Disconnect Cloud
                        </button>
                      ) : (
                        <span />
                      )}
                      <Button variant="primary" size="sm" type="submit">
                        <Cloud className="w-3.5 h-3.5" />
                        <span>Save Keys</span>
                      </Button>
                    </div>
                  </form>
                )}
              </div>

              <div className="flex flex-wrap gap-2.5 pt-4 border-t border-[var(--border-stone)]">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    if (window.confirm('Clear all local challenges, daily tasks, and focus sessions?')) {
                      await resetAllLocalData();
                      await onDataReset();
                    }
                  }}
                >
                  Reset Local Data
                </Button>
                <Button variant="secondary" size="sm" onClick={onSignOut}>
                  <LogOut className="w-3.5 h-3.5" />
                  <span>
                    {authMode === 'local' && supabaseConfig.configured
                      ? 'Sign In to Cloud'
                      : 'Log Out'}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                Saved Challenges ({challenges.length})
              </h3>
              <span className="font-mono-num text-xs text-[var(--text-muted)]">
                IndexedDB v2
              </span>
            </div>

            {challenges.length === 0 ? (
              <div className="py-12 text-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-stone-strong)] rounded-xl">
                No challenges created yet.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {challenges.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[var(--text-ink)] truncate">
                        {c.name}
                      </div>
                      <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-0.5">
                        {c.total_days}d · {c.habits.length} habits · {c.status} · {c.start_date}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteChallenge(c.id)}
                      className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer shrink-0"
                      title="Delete challenge"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
