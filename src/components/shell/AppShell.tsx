import React, { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  ChevronDown,
  Command,
  Flame,
  Grid3x3,
  LayoutDashboard,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  PictureInPicture2,
  RefreshCw,
  Settings,
  Table2,
  Timer,
} from 'lucide-react';
import type { AppTab, ChallengeSubTab, Profile } from '../../types';

interface AppShellProps {
  activeTab: AppTab;
  challengeSubTab: ChallengeSubTab;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onSelectTab: (tab: AppTab) => void;
  onSelectChallengeSubTab: (sub: ChallengeSubTab) => void;
  profile: Profile;
  activeChallengeName?: string;
  dayProgressLabel?: string;
  widgetVisible: boolean;
  onToggleWidget: () => void;
  onTriggerQuote: () => void;
  onOpenPalette: () => void;
  syncState?: 'synced' | 'syncing' | 'offline' | 'error' | 'local';
  onSyncNow?: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'challenge', label: 'Challenge', icon: Grid3x3 },
  { id: 'daily_challenge', label: 'Daily Challenge', icon: CalendarCheck2 },
  { id: 'timer', label: 'Timer', icon: Timer },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  challengeSubTab,
  sidebarOpen,
  onToggleSidebar,
  onSelectTab,
  onSelectChallengeSubTab,
  profile,
  activeChallengeName,
  dayProgressLabel,
  widgetVisible,
  onToggleWidget,
  onTriggerQuote,
  onOpenPalette,
  syncState = 'local',
  onSyncNow,
  children,
}) => {
  const [challengeMenuOpen, setChallengeMenuOpen] = useState<boolean>(
    () => activeTab === 'challenge'
  );

  // Slide down sub-menu automatically whenever navigating to Challenge from outside
  useEffect(() => {
    if (activeTab === 'challenge') {
      setChallengeMenuOpen(true);
    }
  }, [activeTab]);

  const handleTabClick = (tab: AppTab) => {
    if (tab === 'challenge') {
      if (activeTab === 'challenge') {
        setChallengeMenuOpen((prev) => !prev);
      } else {
        onSelectTab('challenge');
        setChallengeMenuOpen(true);
      }
      return;
    }

    onSelectTab(tab);
    if (window.innerWidth < 768 && sidebarOpen) {
      onToggleSidebar();
    }
  };

  const handleSubTabClick = (sub: ChallengeSubTab) => {
    onSelectTab('challenge');
    onSelectChallengeSubTab(sub);
    if (window.innerWidth < 768 && sidebarOpen) {
      onToggleSidebar();
    }
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-workspace)] text-[var(--text-ink)]">
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          onClick={onToggleSidebar}
          className="md:hidden fixed inset-0 z-30 bg-black/55 backdrop-blur-xs transition-opacity"
        />
      )}

      {/* Left Sliding Sidebar Panel */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 flex flex-col bg-[var(--bg-chrome)] text-[var(--text-chrome)] border-r border-[var(--border-chrome)] shadow-2xl md:shadow-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Brand + Side Panel Controls */}
        <div
          className="px-4 pt-5 pb-4 flex items-center justify-between border-b border-[var(--border-chrome)]"
          style={{ paddingTop: 'max(1.25rem, env(safe-area-inset-top))' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icon.svg" alt="VANTAGE" className="w-7 h-7 rounded-lg shrink-0" />
            <span className="font-display text-base font-bold tracking-tight truncate">
              VANTAGE
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenPalette}
              title="Command Palette (Ctrl+K)"
              className="p-1.5 rounded-lg text-[var(--text-chrome-muted)] hover:text-[var(--text-chrome)] hover:bg-white/8 transition-colors cursor-pointer"
            >
              <Command className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleSidebar}
              title="Close Side Panel (Ctrl+B)"
              className="p-1.5 rounded-lg text-[var(--text-chrome-muted)] hover:text-[var(--text-chrome)] hover:bg-white/8 transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active Challenge Summary Pill */}
        {activeChallengeName && (
          <div className="px-4 pt-4">
            <div className="rounded-xl p-3 bg-[var(--bg-chrome-elevated)] border border-[var(--border-chrome)]">
              <div className="text-xs font-semibold text-[var(--text-chrome)] truncate">
                {activeChallengeName}
              </div>
              {dayProgressLabel && (
                <div className="font-mono-num text-[11px] text-[#84A98C] mt-1">
                  {dayProgressLabel}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Navigation Tabs + Smooth Down-Slide Challenge Sub-Tabs */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isChallenge = item.id === 'challenge';

            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => handleTabClick(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-white/10 text-[var(--text-chrome)] shadow-xs'
                      : 'text-[var(--text-chrome-muted)] hover:text-[var(--text-chrome)] hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#84A98C]' : ''}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isChallenge && (
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[var(--text-chrome-muted)] transition-transform duration-200 ${
                        challengeMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </button>

                {/* Animated Accordion Down-Slide for Spreadsheet Matrix & GitHub Heatmap */}
                {isChallenge && (
                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                      challengeMenuOpen
                        ? 'grid-rows-[1fr] opacity-100 mt-1'
                        : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="ml-5 pl-3 border-l border-white/10 space-y-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => handleSubTabClick('matrix')}
                          className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                            active && challengeSubTab === 'matrix'
                              ? 'bg-[#84A98C]/15 text-[#FAF9F7] font-semibold'
                              : 'text-[var(--text-chrome-muted)] hover:text-[var(--text-chrome)] hover:bg-white/5'
                          }`}
                        >
                          <Table2 className="w-3.5 h-3.5 text-[#84A98C]" />
                          <span>Spreadsheet Matrix</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSubTabClick('heatmap')}
                          className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                            active && challengeSubTab === 'heatmap'
                              ? 'bg-[#84A98C]/15 text-[#FAF9F7] font-semibold'
                              : 'text-[var(--text-chrome-muted)] hover:text-[var(--text-chrome)] hover:bg-white/5'
                          }`}
                        >
                          <LayoutGrid className="w-3.5 h-3.5 text-[#84A98C]" />
                          <span>GitHub Heatmap</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Actions: Quote + Widget + Profile */}
        <div
          className="p-4 space-y-2 border-t border-[var(--border-chrome)]"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onTriggerQuote}
              title="Trigger Quote (Alt+Q)"
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium bg-[var(--bg-chrome-elevated)] text-[var(--text-chrome-muted)] hover:text-[var(--text-chrome)] border border-[var(--border-chrome)] transition-colors cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5 text-[#B08949]" />
              <span>Quote</span>
            </button>
            <button
              type="button"
              onClick={onToggleWidget}
              title="Floating Widget (Alt+W)"
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                widgetVisible
                  ? 'bg-[#84A98C]/15 text-[#84A98C] border-[#84A98C]/30'
                  : 'bg-[var(--bg-chrome-elevated)] text-[var(--text-chrome-muted)] border-[var(--border-chrome)] hover:text-[var(--text-chrome)]'
              }`}
            >
              <PictureInPicture2 className="w-3.5 h-3.5" />
              <span>Widget</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleTabClick('settings')}
              className="flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-white/5 transition-colors cursor-pointer text-left"
            >
              <div className="w-8 h-8 rounded-full bg-[var(--bg-chrome-elevated)] border border-[var(--border-chrome)] flex items-center justify-center text-xs font-bold text-[#84A98C] shrink-0">
                {(profile.display_name || 'C').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[var(--text-chrome)] truncate">
                  {profile.display_name}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-[var(--text-chrome-muted)] truncate">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      syncState === 'synced' || syncState === 'syncing'
                        ? 'bg-[#84A98C]'
                        : syncState === 'offline'
                        ? 'bg-[#B08949]'
                        : syncState === 'error'
                        ? 'bg-[#B4534A]'
                        : 'bg-[#71717A]'
                    } ${syncState === 'syncing' ? 'animate-pulse' : ''}`}
                  />
                  <span className="truncate">
                    {syncState === 'synced'
                      ? 'Cloud Synced'
                      : syncState === 'syncing'
                      ? 'Syncing...'
                      : syncState === 'offline'
                      ? 'Offline'
                      : syncState === 'error'
                      ? 'Sync Error'
                      : `@${profile.handle}`}
                  </span>
                </div>
              </div>
            </button>
            {syncState !== 'local' && onSyncNow && (
              <button
                type="button"
                onClick={onSyncNow}
                title="Sync Now"
                className="p-2 rounded-xl text-[var(--text-chrome-muted)] hover:text-[var(--text-chrome)] hover:bg-white/5 transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncState === 'syncing' ? 'animate-spin text-[#84A98C]' : ''}`}
                />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-screen transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarOpen ? 'md:pl-64' : 'md:pl-0'
        }`}
      >
        <header
          className={`sticky top-0 z-20 flex items-center justify-between px-4 sm:px-8 py-3 border-b border-[var(--border-stone)] bg-[var(--bg-workspace)]/90 backdrop-blur-md ${
            sidebarOpen ? 'md:hidden' : 'flex'
          }`}
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onToggleSidebar}
              title="Open Sliding Side Panel (Ctrl+B)"
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)] text-[var(--text-ink)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer shadow-2xs"
              aria-label="Toggle Left Side Panel"
            >
              <PanelLeftOpen className="w-4 h-4 text-[var(--accent)]" />
              <span className="text-xs font-semibold hidden sm:inline">Menu</span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <img src="/icon.svg" alt="VANTAGE" className="w-5 h-5 rounded-md shrink-0" />
              <span className="font-display text-sm font-bold tracking-tight">VANTAGE</span>
              {dayProgressLabel && (
                <span className="font-mono-num text-[11px] text-[var(--accent-text)] truncate hidden sm:inline">
                  · {dayProgressLabel}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTriggerQuote}
              title="Trigger Quote (Alt+Q)"
              className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)] text-[var(--amber)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              aria-label="Daily Quote"
            >
              <Flame className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleWidget}
              title="Toggle Widget (Alt+W)"
              className={`p-2 rounded-xl border cursor-pointer ${
                widgetVisible
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent-text)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-stone)] text-[var(--text-muted)]'
              }`}
              aria-label="Toggle Floating Widget"
            >
              <PictureInPicture2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenPalette}
              title="Command Palette (Ctrl+K)"
              className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-stone)] text-[var(--text-muted)] hover:text-[var(--text-ink)] cursor-pointer"
              aria-label="Command Palette"
            >
              <Command className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1">
          <div
            className={`max-w-[1440px] mx-auto px-3.5 sm:px-8 pt-4 sm:pt-8 ${
              widgetVisible ? 'pb-36 md:pb-44' : 'pb-24 md:pb-10'
            }`}
          >
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb-friendly 6-way navigation; hidden on md+ desktop) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-stone)] bg-[var(--bg-workspace)]/95 backdrop-blur-md px-1 py-1.5 grid grid-cols-6 gap-0.5"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
      >
        {(
          [
            {
              key: 'dashboard',
              label: 'Home',
              aria: 'Dashboard',
              icon: LayoutDashboard,
              active: activeTab === 'dashboard',
              onClick: () => handleTabClick('dashboard'),
            },
            {
              key: 'matrix',
              label: 'Matrix',
              aria: 'Spreadsheet Matrix',
              icon: Table2,
              active: activeTab === 'challenge' && challengeSubTab === 'matrix',
              onClick: () => handleSubTabClick('matrix'),
            },
            {
              key: 'heatmap',
              label: 'Heatmap',
              aria: 'GitHub Heatmap',
              icon: LayoutGrid,
              active: activeTab === 'challenge' && challengeSubTab === 'heatmap',
              onClick: () => handleSubTabClick('heatmap'),
            },
            {
              key: 'daily',
              label: 'Daily',
              aria: 'Daily Challenge',
              icon: CalendarCheck2,
              active: activeTab === 'daily_challenge',
              onClick: () => handleTabClick('daily_challenge'),
            },
            {
              key: 'timer',
              label: 'Timer',
              aria: 'Timer',
              icon: Timer,
              active: activeTab === 'timer',
              onClick: () => handleTabClick('timer'),
            },
            {
              key: 'settings',
              label: 'Settings',
              aria: 'Settings',
              icon: Settings,
              active: activeTab === 'settings',
              onClick: () => handleTabClick('settings'),
            },
          ] as {
            key: string;
            label: string;
            aria: string;
            icon: React.ComponentType<{ className?: string }>;
            active: boolean;
            onClick: () => void;
          }[]
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={`mob-${item.key}`}
              type="button"
              aria-label={item.aria}
              onClick={item.onClick}
              className={`flex flex-col items-center justify-center gap-0.5 px-0.5 py-1 rounded-xl text-[10px] leading-tight font-medium transition-colors cursor-pointer min-w-0 ${
                item.active
                  ? 'text-[var(--accent-text)] bg-[var(--accent-soft)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-ink)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
