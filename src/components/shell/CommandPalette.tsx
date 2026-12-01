import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  CheckSquare,
  Command,
  Flame,
  LayoutDashboard,
  LayoutGrid,
  PanelLeft,
  PictureInPicture2,
  Settings,
  Table2,
  Timer,
} from 'lucide-react';
import type { AppTab, ChallengeSubTab } from '../../types';

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: AppTab) => void;
  onNavigateChallengeSub: (sub: ChallengeSubTab) => void;
  onToggleSidebar: () => void;
  onQuickCheck: () => void;
  onTriggerQuote: () => void;
  onToggleWidget: () => void;
  onQuickTimer: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  onNavigateChallengeSub,
  onToggleSidebar,
  onQuickCheck,
  onTriggerQuote,
  onToggleWidget,
  onQuickTimer,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: 'check',
        label: 'Check Off Next Habit for Today',
        hint: 'Alt+H',
        icon: <CheckSquare className="w-4 h-4 text-[var(--accent)]" />,
        run: () => {
          onQuickCheck();
          onClose();
        },
      },
      {
        id: 'sidebar',
        label: 'Toggle Left Sliding Side Panel',
        hint: 'Ctrl+B',
        icon: <PanelLeft className="w-4 h-4" />,
        run: () => {
          onToggleSidebar();
          onClose();
        },
      },
      {
        id: 'timer-go',
        label: 'Start / Open Lock-In Timer',
        hint: 'Alt+T',
        icon: <Timer className="w-4 h-4" />,
        run: () => {
          onQuickTimer();
          onClose();
        },
      },
      {
        id: 'quote',
        label: 'Trigger Brutal / Rage Quote Screen',
        hint: 'Alt+Q',
        icon: <Flame className="w-4 h-4 text-[var(--amber)]" />,
        run: () => {
          onClose();
          onTriggerQuote();
        },
      },
      {
        id: 'widget',
        label: 'Toggle Always-On Floating Widget',
        hint: 'Alt+W',
        icon: <PictureInPicture2 className="w-4 h-4" />,
        run: () => {
          onToggleWidget();
          onClose();
        },
      },
      {
        id: 'nav-dash',
        label: 'Go to Dashboard',
        hint: 'Tab',
        icon: <LayoutDashboard className="w-4 h-4" />,
        run: () => {
          onNavigate('dashboard');
          onClose();
        },
      },
      {
        id: 'nav-matrix',
        label: 'Challenge → Spreadsheet Matrix',
        hint: 'Sub-tab',
        icon: <Table2 className="w-4 h-4 text-[var(--accent)]" />,
        run: () => {
          onNavigate('challenge');
          onNavigateChallengeSub('matrix');
          onClose();
        },
      },
      {
        id: 'nav-heatmap',
        label: 'Challenge → GitHub Heatmap',
        hint: 'Sub-tab',
        icon: <LayoutGrid className="w-4 h-4 text-[var(--accent)]" />,
        run: () => {
          onNavigate('challenge');
          onNavigateChallengeSub('heatmap');
          onClose();
        },
      },
      {
        id: 'nav-daily',
        label: 'Go to Daily Challenge (Calendar Heatmap)',
        hint: 'Tab',
        icon: <CalendarCheck2 className="w-4 h-4 text-[var(--accent)]" />,
        run: () => {
          onNavigate('daily_challenge');
          onClose();
        },
      },
      {
        id: 'nav-set',
        label: 'Go to Settings & Appearance',
        hint: 'Tab',
        icon: <Settings className="w-4 h-4" />,
        run: () => {
          onNavigate('settings');
          onClose();
        },
      },
    ],
    [
      onClose,
      onNavigate,
      onNavigateChallengeSub,
      onQuickCheck,
      onQuickTimer,
      onToggleSidebar,
      onToggleWidget,
      onTriggerQuote,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q)
    );
  }, [items, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] text-[var(--text-ink)] border border-[var(--border-stone-strong)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-stone)]">
          <Command className="w-4 h-4 text-[var(--text-muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                e.preventDefault();
                filtered[0].run();
              }
            }}
            placeholder="Type a command or jump anywhere..."
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-[var(--text-subtle)]"
          />
          <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono-num border border-[var(--border-stone)] text-[var(--text-muted)]">
            ESC
          </kbd>
        </div>

        <div className="p-2 max-h-80 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No matching command.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.run}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm text-left hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                <kbd className="px-2 py-0.5 rounded-md text-[11px] font-mono-num bg-[var(--bg-surface-muted)] border border-[var(--border-stone)] text-[var(--text-muted)]">
                  {item.hint}
                </kbd>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
