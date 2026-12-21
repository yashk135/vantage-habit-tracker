import {
  createElement,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from 'react';
import type {
  AppSettings,
  AppTab,
  ChallengeSubTab,
  ShortcutAction,
} from './types';
import { formatDateISO, loadSettings, saveSettings } from './lib/storage';
import {
  pushSettingsToCloud,
  touchLocalSettingsUpdatedAt,
} from './lib/sync';
import { useAuth } from './hooks/useAuth';
import { useAppUpdate } from './hooks/useAppUpdate';
import { useChallengeData } from './hooks/useChallengeData';
import { useDailyTasks } from './hooks/useDailyTasks';
import { useCloudSync } from './hooks/useCloudSync';
import { useReminders } from './hooks/useReminders';
import { formatClock, useTimer } from './hooks/useTimer';
import { useKeyboard } from './hooks/useKeyboard';
import { AppShell } from './components/shell/AppShell';
import { CommandPalette } from './components/shell/CommandPalette';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AuthScreen } from './components/auth/AuthScreen';
import { QuoteIntro } from './components/quote/QuoteIntro';
import { getPlatformKind } from './lib/nativeAuth';
import {
  isExplicitLandingPath,
  resolveInitialWebView,
  syncBrowserPath,
  type WebEntryView,
} from './lib/routing';

function preloadableLazy<TProps extends object>(
  loader: () => Promise<ComponentType<TProps>>
) {
  let Resolved: ComponentType<TProps> | null = null;
  let pending: Promise<ComponentType<TProps>> | null = null;

  const preload = () => {
    if (!pending) {
      pending = loader().then((comp) => {
        Resolved = comp;
        return comp;
      });
    }
    return pending;
  };

  const Lazy = lazy(() =>
    preload().then((comp) => ({ default: comp }))
  );

  function Preloaded(props: TProps) {
    return Resolved
      ? createElement(Resolved, props)
      : createElement(Lazy as ComponentType<TProps>, props);
  }
  Preloaded.preload = preload;
  return Preloaded;
}

const Dashboard = preloadableLazy(() =>
  import('./components/dashboard/Dashboard').then((m) => m.Dashboard)
);
const ChallengePage = preloadableLazy(() =>
  import('./components/challenge/ChallengePage').then((m) => m.ChallengePage)
);
const DailyChallengePage = preloadableLazy(() =>
  import('./components/daily/DailyChallengePage').then((m) => m.DailyChallengePage)
);
const TimerPage = preloadableLazy(() =>
  import('./components/timer/TimerPage').then((m) => m.TimerPage)
);
const SettingsPage = preloadableLazy(() =>
  import('./components/settings/SettingsPage').then((m) => m.SettingsPage)
);
const LandingSite = preloadableLazy(() =>
  import('./components/landing/LandingSite').then((m) => m.LandingSite)
);

function ScreenLoading({ dark = false }: { dark?: boolean }) {
  return (
    <div
      className={`min-h-[45vh] flex items-center justify-center text-xs font-mono-num ${dark ? 'min-h-screen bg-[#111113] text-[#A1A1AA]' : 'text-[var(--text-muted)]'
        }`}
    >
      Loading view...
    </div>
  );
}

export function App() {
  const auth = useAuth();
  const data = useChallengeData(auth.userId);
  const daily = useDailyTasks(auth.userId);
  const platform = getPlatformKind();
  const appUpdate = useAppUpdate(auth.authenticated && !auth.passwordRecovery);

  const [entryView, setEntryView] = useState<WebEntryView>(() =>
    resolveInitialWebView({
      platform,
      authenticated: false,
      pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
      search: typeof window !== 'undefined' ? window.location.search : '',
      hash: typeof window !== 'undefined' ? window.location.hash : '',
    })
  );

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [challengeSubTab, setChallengeSubTab] =
    useState<ChallengeSubTab>('matrix');
  const [creatingChallenge, setCreatingChallenge] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [showQuoteIntro, setShowQuoteIntro] = useState<boolean>(
    () => loadSettings().show_quote_on_launch
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const hasAutoRoutedRef = useRef(false);

  const { applySyncedProfile } = auth;
  const { applySyncedWorkspace } = data;
  const { applySyncedTasks } = daily;

  const cloudSync = useCloudSync({
    userId: auth.userId,
    mode: auth.mode,
    authenticated: auth.authenticated,
    settings,
    authMeta: auth.authMeta,
    onDataSynced: useCallback(
      (result) => {
        applySyncedProfile(result.profile);
        applySyncedWorkspace({
          challenges: result.challenges,
          logs: result.logs,
          sessions: result.sessions,
        });
        applySyncedTasks(result.dailyTasks);
      },
      [applySyncedProfile, applySyncedWorkspace, applySyncedTasks]
    ),
    onSettingsPulled: useCallback((nextSettings) => {
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
    }, []),
  });

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Auto-open Challenge tab on login / app open whenever a challenge already exists;
  // otherwise keep landing on Dashboard.
  const initialCloudSettled =
    !cloudSync.isCloudActive ||
    data.activeChallenge !== null ||
    (!cloudSync.syncing &&
      (cloudSync.lastSyncedAt !== null ||
        cloudSync.syncError !== null ||
        !cloudSync.online));

  useEffect(() => {
    if (
      auth.authenticated &&
      !data.loading &&
      initialCloudSettled &&
      !hasAutoRoutedRef.current
    ) {
      hasAutoRoutedRef.current = true;
      if (data.activeChallenge) {
        setActiveTab('challenge');
      } else {
        setActiveTab('dashboard');
      }
    }
  }, [
    auth.authenticated,
    data.loading,
    data.activeChallenge,
    initialCloudSettled,
  ]);

  // Apply theme + accent to root HTML element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-accent', settings.accent);
  }, [settings.theme, settings.accent]);

  // Pre-warm primary workspace tabs after QuoteIntro finishes or during browser idle so launch stays 60fps
  useEffect(() => {
    if (!auth.authenticated || showQuoteIntro) return;
    let cancelled = false;
    const warm = () => {
      if (cancelled) return;
      void Dashboard.preload();
      void ChallengePage.preload();
      window.setTimeout(() => {
        if (cancelled) return;
        void DailyChallengePage.preload();
        void TimerPage.preload();
        void SettingsPage.preload();
      }, 250);
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warm, { timeout: 600 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(id);
      };
    }
    const tid = window.setTimeout(warm, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(tid);
    };
  }, [auth.authenticated, showQuoteIntro]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      const next: AppSettings = { ...settingsRef.current, ...patch };
      settingsRef.current = next;
      saveSettings(next);
      touchLocalSettingsUpdatedAt();
      setSettings(next);
      if (
        auth.authenticated &&
        auth.mode === 'supabase' &&
        auth.userId !== 'local-challenger'
      ) {
        void pushSettingsToCloud(auth.userId, next);
      }
    },
    [auth.authenticated, auth.mode, auth.userId]
  );

  const updateReminders = useCallback(
    (patch: Partial<AppSettings['reminders']>) => {
      const next: AppSettings = {
        ...settingsRef.current,
        reminders: { ...settingsRef.current.reminders, ...patch },
      };
      settingsRef.current = next;
      saveSettings(next);
      touchLocalSettingsUpdatedAt();
      setSettings(next);
      if (
        auth.authenticated &&
        auth.mode === 'supabase' &&
        auth.userId !== 'local-challenger'
      ) {
        void pushSettingsToCloud(auth.userId, next);
      }
    },
    [auth.authenticated, auth.mode, auth.userId]
  );

  const bestGhostSeconds = useMemo(() => {
    const conquered = data.sessions.filter((s) => s.status === 'conquered');
    if (conquered.length === 0) return 0;
    return Math.max(...conquered.map((s) => s.actual_seconds));
  }, [data.sessions]);

  const timer = useTimer({
    soundscape: settings.soundscape,
    bestGhostSeconds,
    onSessionFinished: data.recordFocusSession,
  });
  const timerRef = useRef(timer);
  timerRef.current = timer;

  const handleQuickCheck = useCallback(async () => {
    const checkedName = await data.toggleNextUncheckedToday();
    if (checkedName) {
      flashToast(`Checked off: ${checkedName}`);
    } else if (data.activeChallenge) {
      flashToast('All habits completed for today.');
    } else {
      flashToast('Create or load a challenge first.');
      setActiveTab('challenge');
    }
  }, [data, flashToast]);

  const handleToggleSidebar = useCallback(() => {
    setSidebarOpen((o) => !o);
  }, []);

  const handleSelectChallengeSubTab = useCallback((sub: ChallengeSubTab) => {
    setChallengeSubTab(sub);
    setCreatingChallenge(false);
  }, []);

  const handleTriggerQuote = useCallback(() => {
    setShowQuoteIntro(true);
  }, []);

  const handleOpenPalette = useCallback(() => {
    setPaletteOpen(true);
  }, []);

  const handleClosePalette = useCallback(() => {
    setPaletteOpen(false);
  }, []);

  const handleQuickTimer = useCallback(() => {
    setActiveTab('timer');
    if (timerRef.current.phase === 'idle') timerRef.current.start();
  }, []);

  const shortcutHandlers = useMemo<Partial<Record<ShortcutAction, () => void>>>(
    () => ({
      command_palette: () => setPaletteOpen((o) => !o),
      toggle_sidebar: handleToggleSidebar,
      quick_check: () => {
        void handleQuickCheck();
      },
      quick_timer: handleQuickTimer,
      trigger_quote: handleTriggerQuote,
    }),
    [handleQuickCheck, handleQuickTimer, handleToggleSidebar, handleTriggerQuote]
  );

  useKeyboard(settings.shortcuts, shortcutHandlers, auth.authenticated);

  // Memoize next unchecked habit & reminder context so 1s Timer ticks never re-compute arrays
  const todayIdx = data.analytics?.activeDayIndex ?? 1;
  const nextHabit = useMemo(() => {
    const habits = data.activeChallenge?.habits;
    if (!habits || habits.length === 0) return undefined;
    const completedTodayIds = new Set<string>();
    for (const l of data.logs) {
      if (l.day_index === todayIdx && l.completed) {
        completedTodayIds.add(l.habit_id);
      }
    }
    return habits
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .find((h) => !completedTodayIds.has(h.id));
  }, [data.activeChallenge, data.logs, todayIdx]);

  const reminderContext = useMemo(
    () => ({
      activeDayIndex: data.analytics?.activeDayIndex,
      totalDays: data.activeChallenge?.total_days,
      winThreshold: data.activeChallenge?.win_threshold ?? 80,
      doneToday: data.analytics?.todayAnalysis?.habits_done ?? 0,
      totalToday: data.analytics?.todayAnalysis?.habits_total ?? 0,
      completionPct: data.analytics?.todayAnalysis?.completion_pct ?? 0,
      todayStatus: data.analytics?.todayAnalysis?.status,
      nextHabitName: nextHabit?.name ?? null,
      pendingDailyTasksCount: daily.tasks.filter(
        (t) => t.date === formatDateISO(new Date()) && !t.completed
      ).length,
    }),
    [data.analytics, data.activeChallenge, nextHabit, daily.tasks]
  );

  const dayProgressLabel = useMemo(
    () =>
      data.activeChallenge && data.analytics
        ? `DAY ${data.analytics.activeDayIndex}/${data.activeChallenge.total_days} · ${
            data.analytics.todayAnalysis?.completion_pct ?? 0
          }%`
        : undefined,
    [data.activeChallenge, data.analytics]
  );

  const handleGoToChallenge = useCallback(
    (sub?: 'matrix' | 'heatmap') => {
      if (sub) setChallengeSubTab(sub);
      setCreatingChallenge(!data.activeChallenge);
      setActiveTab('challenge');
    },
    [data.activeChallenge]
  );

  const handleLoadSampleDashboard = useCallback(async () => {
    await data.loadSampleArena();
    void cloudSync.triggerSync(true);
    setChallengeSubTab('matrix');
    setActiveTab('challenge');
    flashToast('Sample Protocol created — opened in Challenge Arena.');
  }, [data, cloudSync, flashToast]);

  const handleLoadSampleSettings = useCallback(async () => {
    await data.loadSampleArena();
    void cloudSync.triggerSync(true);
    setChallengeSubTab('matrix');
    setActiveTab('challenge');
    flashToast('Loaded 60-Day Sample Protocol.');
  }, [data, cloudSync, flashToast]);

  const handleCreateChallenge = useCallback(
    async (input: Parameters<typeof data.createChallenge>[0]) => {
      const ch = await data.createChallenge(input);
      setCreatingChallenge(false);
      setChallengeSubTab('matrix');
      setActiveTab('challenge');
      return ch;
    },
    [data]
  );

  const handleCopyFromPreviousDay = useCallback(
    async (dt: string) => {
      const count = await daily.copyFromPreviousDay(dt);
      if (count > 0) {
        flashToast(`Copied ${count} task(s) from previous day.`);
      } else {
        flashToast('No uncopied tasks on previous day.');
      }
      return count;
    },
    [daily, flashToast]
  );

  const handleSignOutApp = useCallback(async () => {
    hasAutoRoutedRef.current = false;
    setActiveTab('dashboard');
    await auth.signOut();
  }, [auth]);

  const handleDataResetApp = useCallback(async () => {
    await Promise.all([data.reload(), daily.reload()]);
    setActiveTab('dashboard');
    flashToast('Local arena data cleared.');
  }, [data, daily, flashToast]);

  const handleDataImportedApp = useCallback(
    async (summary: string) => {
      const reloadedSettings = loadSettings();
      settingsRef.current = reloadedSettings;
      setSettings(reloadedSettings);
      touchLocalSettingsUpdatedAt();
      await Promise.all([data.reload(), daily.reload()]);
      void cloudSync.triggerSync(true);
      flashToast(summary);
    },
    [data, daily, cloudSync, flashToast]
  );

  useReminders({
    enabled: auth.authenticated,
    reminders: settings.reminders,
    activeChallenge: data.activeChallenge,
    todayAnalysis: data.analytics?.todayAnalysis ?? null,
    nextHabitName: nextHabit?.name ?? null,
    dailyTasks: daily.tasks,
    onNotificationFired: flashToast,
  });

  useEffect(() => {
    if (platform !== 'web') return;
    if (auth.authenticated && !isExplicitLandingPath(window.location.pathname)) {
      setEntryView('app');
    }
  }, [platform, auth.authenticated]);

  useEffect(() => {
    if (platform !== 'web') return;
    const onPopState = () => {
      setEntryView(
        resolveInitialWebView({
          platform,
          authenticated: auth.authenticated,
          pathname: window.location.pathname,
          search: window.location.search,
          hash: window.location.hash,
        })
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [platform, auth.authenticated]);

  const handleOpenWebApp = useCallback(() => {
    setEntryView('app');
    syncBrowserPath('app');
    window.scrollTo({ top: 0 });
  }, []);

  const handleBackToWebsite = useCallback(() => {
    setEntryView('landing');
    syncBrowserPath('landing');
    window.scrollTo({ top: 0 });
  }, []);

  // Web Landing Website (only shown in standard web browsers on / or /download, never during recovery)
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const showLandingSite =
    !auth.passwordRecovery &&
    platform === 'web' &&
    entryView === 'landing' &&
    (isExplicitLandingPath(pathname) || (!auth.loading && !auth.authenticated));

  if (showLandingSite) {
    return (
      <Suspense fallback={<ScreenLoading dark />}>
        <LandingSite onOpenApp={handleOpenWebApp} />
      </Suspense>
    );
  }

  // Loading state
  if (auth.loading) {
    return (
      <div className="min-h-screen bg-[#111113] text-[#FAF9F7] flex items-center justify-center text-sm font-medium">
        Loading VANTAGE...
      </div>
    );
  }

  // Auth Gate (includes mandatory Password Recovery reset form when linked from email)
  if (!auth.authenticated || auth.passwordRecovery) {
    return (
      <Suspense fallback={<ScreenLoading dark />}>
        <AuthScreen
          error={auth.error}
          notice={auth.notice}
          passwordRecovery={auth.passwordRecovery}
          onClearFeedback={auth.clearFeedback}
          onSignIn={async (email, pw) => {
            hasAutoRoutedRef.current = false;
            return auth.signInWithEmail(email, pw);
          }}
          onSignUp={async (email, pw, name) => {
            hasAutoRoutedRef.current = false;
            return auth.signUpWithEmail(email, pw, name);
          }}
          onRequestPasswordReset={auth.requestPasswordReset}
          onCompletePasswordReset={auth.completePasswordReset}
          onGoogle={async () => {
            hasAutoRoutedRef.current = false;
            return auth.signInWithGoogle();
          }}
          onLocalPreview={async (name) => {
            hasAutoRoutedRef.current = false;
            await auth.enterLocalPreview(name);
            setShowQuoteIntro(settings.show_quote_on_launch);
          }}
          onBackToWebsite={platform === 'web' ? handleBackToWebsite : undefined}
        />
      </Suspense>
    );
  }

  // Kinetic Quote Entry Screen (on app launch or Alt+Q)
  if (showQuoteIntro) {
    return (
      <Suspense fallback={<ScreenLoading dark />}>
        <QuoteIntro
          filter={settings.quote_filter}
          customQuotes={settings.custom_quotes}
          dayNumber={data.analytics?.activeDayIndex}
          totalDays={data.activeChallenge?.total_days}
          challengeName={data.activeChallenge?.name}
          onContinue={() => setShowQuoteIntro(false)}
        />
      </Suspense>
    );
  }

  const activeTimerLabel =
    timer.phase === 'overtime'
      ? `+${formatClock(timer.overtimeSeconds)}`
      : timer.phase === 'running' || timer.phase === 'paused'
      ? formatClock(timer.remainingSeconds)
      : undefined;

  return (
    <>
      <AppShell
        activeTab={activeTab}
        challengeSubTab={challengeSubTab}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        onSelectTab={setActiveTab}
        onSelectChallengeSubTab={handleSelectChallengeSubTab}
        profile={auth.profile}
        activeChallengeName={data.activeChallenge?.name}
        dayProgressLabel={dayProgressLabel}
        activeTimerLabel={activeTimerLabel}
        onTriggerQuote={handleTriggerQuote}
        onOpenPalette={handleOpenPalette}
        updateNotice={
          appUpdate.availableUpdate
            ? {
                version: appUpdate.availableUpdate.version,
                notes: appUpdate.availableUpdate.notes,
                actionLabel:
                  appUpdate.availableUpdate.platform === 'web'
                    ? 'Refresh Now'
                    : appUpdate.availableUpdate.platform === 'electron'
                      ? 'Download Installer'
                      : 'Download APK',
                onApply: () => {
                  void appUpdate.installUpdate();
                },
                onDismiss: appUpdate.dismissUpdate,
              }
            : null
        }
        syncState={
          !cloudSync.isCloudActive
            ? 'local'
            : !cloudSync.online
              ? 'offline'
              : cloudSync.syncing
                ? 'syncing'
                : cloudSync.syncError
                  ? 'error'
                  : 'synced'
        }
      >
        <ErrorBoundary>
          <Suspense fallback={<ScreenLoading />}>
            {activeTab === 'dashboard' && (
            <Dashboard
              profile={auth.profile}
              challenge={data.activeChallenge}
              logs={data.logs}
              analytics={data.analytics}
              onToggleHabitDay={data.toggleHabitDay}
              onGoToChallenge={handleGoToChallenge}
              onLoadSampleArena={handleLoadSampleDashboard}
            />
          )}

        {activeTab === 'challenge' && (
          <ChallengePage
            challenges={data.challenges}
            activeChallenge={data.activeChallenge}
            logs={data.logs}
            analytics={data.analytics}
            subTab={challengeSubTab}
            isCreating={creatingChallenge}
            onChangeCreating={setCreatingChallenge}
            onChangeSubTab={setChallengeSubTab}
            onSelectChallenge={data.selectChallenge}
            onCreateChallenge={handleCreateChallenge}
            onToggleHabitDay={data.toggleHabitDay}
            onAddHabit={data.addHabitToActive}
            onUpdateHabit={data.updateHabitInActive}
            onReorderHabit={data.reorderHabitInActive}
            onRemoveHabit={data.removeHabitFromActive}
            onCompleteChallenge={data.completeActiveChallenge}
          />
        )}

          {activeTab === 'daily_challenge' && (
            <DailyChallengePage
              tasks={daily.tasks}
              tasksByDate={daily.tasksByDate}
              onAddTask={daily.addTask}
              onToggleTask={daily.toggleTask}
              onRenameTask={daily.renameTask}
              onDeleteTask={daily.deleteTask}
              onCopyFromPreviousDay={handleCopyFromPreviousDay}
            />
          )}

          {activeTab === 'timer' && (
            <TimerPage
              challenge={data.activeChallenge}
              sessions={data.sessions}
              soundscape={settings.soundscape}
              onChangeSoundscape={(s) => updateSettings({ soundscape: s })}
              onSessionFinished={data.recordFocusSession}
              timerController={timer}
            />
          )}

        {activeTab === 'settings' && (
          <SettingsPage
            profile={auth.profile}
            settings={settings}
            challenges={data.challenges}
            authMode={auth.mode}
            syncStatus={cloudSync}
            updateState={{
              availableVersion: appUpdate.availableUpdate?.version,
              checking: appUpdate.checking,
              feedback: appUpdate.checkFeedback,
              onCheckNow: () => {
                void appUpdate.checkNow();
              },
              onInstallUpdate: () => {
                void appUpdate.installUpdate();
              },
            }}
            onUpdateProfile={auth.updateProfile}
            onUpdateSettings={updateSettings}
            onUpdateReminders={updateReminders}
            reminderContext={reminderContext}
            onDeleteChallenge={data.removeChallenge}
            onLoadSampleArena={handleLoadSampleSettings}
            onTriggerQuote={handleTriggerQuote}
            onSignOut={handleSignOutApp}
            onDataReset={handleDataResetApp}
            onDataImported={handleDataImportedApp}
          />
        )}
          </Suspense>
        </ErrorBoundary>
      </AppShell>

      {/* Command Palette (Ctrl/Cmd + K) */}
      <CommandPalette
        open={paletteOpen}
        onClose={handleClosePalette}
        onNavigate={setActiveTab}
        onNavigateChallengeSub={setChallengeSubTab}
        onToggleSidebar={handleToggleSidebar}
        onQuickCheck={() => {
          void handleQuickCheck();
        }}
        onTriggerQuote={handleTriggerQuote}
        onQuickTimer={handleQuickTimer}
      />

      {/* Crisp Floating Toast */}
      {toast && (
        <div className="fixed top-[calc(env(safe-area-inset-top)+4rem)] md:top-5 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] text-center px-4 py-2 rounded-xl bg-[#111113] text-[#FAF9F7] border border-white/15 shadow-xl text-xs font-medium">
          {toast}
        </div>
      )}
    </>
  );
}

export default App;
