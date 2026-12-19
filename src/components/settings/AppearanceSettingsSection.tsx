import React from 'react';
import { Check } from 'lucide-react';
import type { AccentTint, AppSettings, ThemeMode } from '../../types';

interface AppearanceSettingsSectionProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

const THEMES: {
  id: ThemeMode;
  name: string;
  desc: string;
  leftBg: string;
  rightBg: string;
  cardBg: string;
}[] = [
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
];

const ACCENTS: { id: AccentTint; label: string; swatch: string }[] = [
  { id: 'sage', label: 'Muted Sage', swatch: '#6B8F74' },
  { id: 'slate', label: 'Quiet Slate', swatch: '#647B8C' },
  { id: 'stone', label: 'Warm Stone', swatch: '#78716C' },
  { id: 'ochre', label: 'Muted Ochre', swatch: '#A4824F' },
];

export const AppearanceSettingsSection: React.FC<AppearanceSettingsSectionProps> = ({
  settings,
  onUpdateSettings,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 sm:p-7 shadow-[var(--shadow-card)] space-y-7 flex flex-col justify-between">
        <div className="space-y-4">
          <h3 className="text-base font-bold text-[var(--text-ink)]">Surface Theme</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {THEMES.map((t) => {
              const selected = settings.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onUpdateSettings({ theme: t.id })}
                  className={`p-4 rounded-2xl border text-left transition-[border-color,background-color] duration-150 cursor-pointer space-y-3 ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
                      : 'border-[var(--border-stone)] bg-[var(--bg-surface-muted)] hover:border-[var(--border-stone-strong)]'
                  }`}
                >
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
            {ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={settings.accent === a.id}
                onClick={() => onUpdateSettings({ accent: a.id })}
                className={`flex items-center gap-2.5 p-3.5 rounded-xl text-xs font-semibold border transition-[border-color,background-color] duration-150 cursor-pointer ${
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
  );
};
