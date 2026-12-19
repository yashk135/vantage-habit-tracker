import React from 'react';
import { Keyboard } from 'lucide-react';
import type { AppSettings, ShortcutAction } from '../../types';

interface ShortcutsSettingsSectionProps {
  shortcuts: AppSettings['shortcuts'];
}

const SHORTCUT_DESCRIPTIONS: Record<ShortcutAction, string> = {
  command_palette: 'Command Palette',
  toggle_sidebar: 'Toggle Left Side Panel',
  quick_check: 'Check Next Habit Today',
  quick_timer: 'Open Focus Timer',
  trigger_quote: 'Launch Quote Screen',
};

export const ShortcutsSettingsSection: React.FC<ShortcutsSettingsSectionProps> = ({
  shortcuts,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-stone)] p-6 shadow-[var(--shadow-card)] space-y-4 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[var(--accent)]" />
            <h3 className="text-base font-bold">Keyboard Shortcuts</h3>
          </div>

          <div className="space-y-2.5">
            {(Object.keys(SHORTCUT_DESCRIPTIONS) as ShortcutAction[]).map((action) => (
              <div
                key={action}
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-xs font-medium"
              >
                <span>{SHORTCUT_DESCRIPTIONS[action]}</span>
                <kbd className="px-2.5 py-1 rounded-md font-mono-num text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-stone-strong)]">
                  {shortcuts[action]}
                </kbd>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--border-stone)] text-xs text-[var(--text-muted)]">
          Shortcuts work globally across Dashboard, Challenge, Daily Challenge, and Timer.
        </div>
      </div>

      <div className="lg:col-span-5 rounded-2xl bg-[#111113] text-[#FAF9F7] border border-white/10 p-6 sm:p-7 flex flex-col justify-between gap-6">
        <div className="space-y-4">
          <span className="font-mono-num text-[11px] uppercase tracking-widest text-[#84A98C]">
            Fast Execution
          </span>
          <h3 className="font-display text-2xl font-bold leading-snug">
            Navigate &amp; check habits without touching your mouse.
          </h3>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            Press{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[#FAF9F7] font-mono-num">
              {shortcuts.command_palette}
            </kbd>{' '}
            anywhere on desktop or web to jump between Matrix, Heatmap, Daily Challenge, and Lock-In Timer, or press{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-[#FAF9F7] font-mono-num">
              {shortcuts.quick_check}
            </kbd>{' '}
            to mark your next daily habit complete.
          </p>
        </div>
        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-mono-num text-[#71717A]">
          <span>Active Lock-In Timer shows in nav</span>
          <span>Always synced</span>
        </div>
      </div>
    </div>
  );
};
