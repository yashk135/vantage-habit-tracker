import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Flame,
  Keyboard,
  LogOut,
  Palette,
  PictureInPicture2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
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
import { exportAllDataJSON, generateId, resetAllLocalData } from '../../lib/storage';
import { isSupabaseReady } from '../../lib/supabase';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface SettingsPageProps {
  profile: Profile;
  settings: AppSettings;
  challenges: Challenge[];
  authMode: 'supabase' | 'local';
  onUpdateProfile: (patch: Partial<Profile>) => Promise<void>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateWidget: (patch: Partial<AppSettings['widget']>) => void;
  onDeleteChallenge: (id: string) => Promise<void>;
  onLoadSampleArena: () => Promise<void>;
  onTriggerQuote: () => void;
  onSignOut: () => Promise<void>;
  onDataReset: () => Promise<void>;
}

type SettingsSection = 'profile' | 'appearance' | 'quotes' | 'widget' | 'data';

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
  onUpdateProfile,
  onUpdateSettings,
  onUpdateWidget,
  onDeleteChallenge,
  onLoadSampleArena,
  onTriggerQuote,
  onSignOut,
  onDataReset,
}) => {
  const [section, setSection] = useState<SettingsSection>('profile');
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [oath, setOath] = useState(profile.oath);
  const [isPublic, setIsPublic] = useState(profile.is_public);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[var(--text-ink)]">
        Settings
      </h1>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'profile', label: 'Profile', icon: User },
            { id: 'appearance', label: 'Appearance', icon: Palette },
            { id: 'quotes', label: 'Quotes', icon: Flame },
            { id: 'widget', label: 'Widget & Shortcuts', icon: PictureInPicture2 },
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
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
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

      {/* 5. Data, Archive & Account (Full-Width 2-Column Layout) */}
      {section === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 space-y-6 flex flex-col justify-between">
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-4">
              <h3 className="text-base font-bold">Export & Sample Data</h3>
              <div className="flex flex-wrap gap-2.5">
                <Button variant="secondary" size="sm" onClick={handleExportJSON}>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON Backup</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={onLoadSampleArena}>
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Load 60-Day Sample</span>
                </Button>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-1">
                <h3 className="text-base font-bold">Account</h3>
                <div className="text-xs text-[var(--text-muted)]">
                  {profile.email} ·{' '}
                  <span className="font-semibold text-[var(--text-ink)]">
                    {authMode === 'supabase' && isSupabaseReady
                      ? 'Supabase Cloud Sync'
                      : 'Local-First Storage'}
                  </span>
                </div>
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
                  <span>Log Out</span>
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
