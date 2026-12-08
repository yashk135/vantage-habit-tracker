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
import { useChallengeData } from './hooks/useChallengeData';
import { useDailyTasks } from './hooks/useDailyTasks';
import { useCloudSync } from './hooks/useCloudSync';
import { useReminders } from './hooks/useReminders';
import { useTimer } from './hooks/useTimer';
import { useKeyboard } from './hooks/useKeyboard';
import { AppShell } from './components/shell/AppShell';
import { CommandPalette } from './components/shell/CommandPalette';
import { FloatingWidget } from './components/widget/FloatingWidget';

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

const AuthScreen = preloadableLazy(() =>
  import('./components/auth/AuthScreen').then((m) => m.AuthScreen)
);
const QuoteIntro = preloadableLazy(() =>
  import('./components/quote/QuoteIntro').then((m) => m.QuoteIntro)
);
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

  // Pre-warm tab chunks in background once authenticated so tab switches have 0ms Suspense delay
  useEffect(() => {
    if (!auth.authenticated) return;
    void Dashboard.preload();
    void ChallengePage.preload();
    void DailyChallengePage.preload();
    void TimerPage.preload();
    void SettingsPage.preload();
  }, [auth.authenticated]);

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

  const updateWidget = useCallback(
    (patch: Partial<AppSettings['widget']>) => {
      const next: AppSettings = {
        ...settingsRef.current,
        widget: { ...settingsRef.current.widget, ...patch },
      };
      settingsRef.current = next;
      saveSettings(next);
      setSettings(next);
      if (
        (patch.visible !== undefined || patch.opacity !== undefined) &&
        auth.authenticated &&
        auth.mode === 'supabase' &&
        auth.userId !== 'local-challenger'
      ) {
        touchLocalSettingsUpdatedAt();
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

  const shortcutHandlers = useMemo<Partial<Record<ShortcutAction, () => void>>>(
    () => ({
      command_palette: () => setPaletteOpen((o) => !o),
      toggle_sidebar: () => setSidebarOpen((o) => !o),
      quick_check: () => {
        void handleQuickCheck();
      },
      quick_timer: () => {
        setActiveTab('timer');
        if (timer.phase === 'idle') timer.start();
      },
      trigger_quote: () => setShowQuoteIntro(true),
      toggle_widget: () => updateWidget({ visible: !settings.widget.visible }),
    }),
    [handleQuickCheck, settings.widget.visible, timer, updateWidget]
  );

  useKeyboard(settings.shortcuts, shortcutHandlers, auth.authenticated);

  // Compute next unchecked habit today unconditionally so reminder hook stays above early returns
  const todayIdx = data.analytics?.activeDayIndex ?? 1;
  const completedTodayIds = new Set(
    data.logs
      .filter((l) => l.day_index === todayIdx && l.completed)
      .map((l) => l.habit_id)
  );
  const nextHabit = data.activeChallenge?.habits
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .find((h) => !completedTodayIds.has(h.id));

  useReminders({
    enabled: auth.authenticated,
    reminders: settings.reminders,
    activeChallenge: data.activeChallenge,
    todayAnalysis: data.analytics?.todayAnalysis ?? null,
    nextHabitName: nextHabit?.name ?? null,
    dailyTasks: daily.tasks,
    onNotificationFired: flashToast,
  });

  // Loading state
  if (auth.loading) {
    return (
      <div className="min-h-screen bg-[#111113] text-[#FAF9F7] flex items-center justify-center text-sm font-medium">
        Loading VANTAGE...
      </div>
    );
  }

  // Auth Gate
  if (!auth.authenticated) {
    return (
      <Suspense fallback={<ScreenLoading dark />}>
        <AuthScreen
          error={auth.error}
          notice={auth.notice}
          onClearFeedback={auth.clearFeedback}
          onSignIn={async (email, pw) => {
            hasAutoRoutedRef.current = false;
            return auth.signInWithEmail(email, pw);
          }}
          onSignUp={async (email, pw, name) => {
            hasAutoRoutedRef.current = false;
            return auth.signUpWithEmail(email, pw, name);
          }}
          onGoogle={async () => {
            hasAutoRoutedRef.current = false;
            return auth.signInWithGoogle();
          }}
          onLocalPreview={async (name) => {
            hasAutoRoutedRef.current = false;
            await auth.enterLocalPreview(name);
            setShowQuoteIntro(settings.show_quote_on_launch);
          }}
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

  return (
    <>
      <AppShell
        activeTab={activeTab}
        challengeSubTab={challengeSubTab}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onSelectTab={setActiveTab}
        onSelectChallengeSubTab={(sub) => {
          setChallengeSubTab(sub);
          setCreatingChallenge(false);
        }}
        profile={auth.profile}
        activeChallengeName={data.activeChallenge?.name}
        dayProgressLabel={
          data.activeChallenge && data.analytics
            ? `DAY ${data.analytics.activeDayIndex}/${data.activeChallenge.total_days} · ${data.analytics.todayAnalysis?.completion_pct ?? 0
            }%`
            : undefined
        }
        widgetVisible={settings.widget.visible}
        onToggleWidget={() => updateWidget({ visible: !settings.widget.visible })}
        onTriggerQuote={() => setShowQuoteIntro(true)}
        onOpenPalette={() => setPaletteOpen(true)}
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
        onSyncNow={() => {
          void cloudSync.triggerSync(true);
        }}
      >
        <Suspense fallback={<ScreenLoading />}>
          {activeTab === 'dashboard' && (
            <Dashboard
              profile={auth.profile}
              challenge={data.activeChallenge}
              logs={data.logs}
              analytics={data.analytics}
              onToggleHabitDay={data.toggleHabitDay}
              onGoToChallenge={(sub) => {
                if (sub) setChallengeSubTab(sub);
                setCreatingChallenge(!data.activeChallenge);
                setActiveTab('challenge');
              }}
              onLoadSampleArena={async () => {
                await data.loadSampleArena();
                void cloudSync.triggerSync(true);
                setChallengeSubTab('matrix');
                setActiveTab('challenge');
                flashToast('Sample Protocol created — opened in Challenge Arena.');
              }}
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
            onCreateChallenge={async (input) => {
              const ch = await data.createChallenge(input);
              setCreatingChallenge(false);
              setChallengeSubTab('matrix');
              setActiveTab('challenge');
              return ch;
            }}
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
              onCopyFromPreviousDay={async (dt) => {
                const count = await daily.copyFromPreviousDay(dt);
                if (count > 0) {
                  flashToast(`Copied ${count} task(s) from previous day.`);
                } else {
                  flashToast('No uncopied tasks on previous day.');
                }
                return count;
              }}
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
            onUpdateProfile={auth.updateProfile}
            onUpdateSettings={updateSettings}
            onUpdateWidget={updateWidget}
            onUpdateReminders={updateReminders}
            reminderContext={{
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
            }}
            onDeleteChallenge={data.removeChallenge}
            onLoadSampleArena={async () => {
              await data.loadSampleArena();
              void cloudSync.triggerSync(true);
              setChallengeSubTab('matrix');
              setActiveTab('challenge');
              flashToast('Loaded 60-Day Sample Protocol.');
            }}
            onTriggerQuote={() => setShowQuoteIntro(true)}
            onSignOut={async () => {
              hasAutoRoutedRef.current = false;
              setActiveTab('dashboard');
              await auth.signOut();
            }}
            onDataReset={async () => {
              await Promise.all([data.reload(), daily.reload()]);
              setActiveTab('dashboard');
              flashToast('Local arena data cleared.');
            }}
            onDataImported={async (summary) => {
              const reloadedSettings = loadSettings();
              settingsRef.current = reloadedSettings;
              setSettings(reloadedSettings);
              touchLocalSettingsUpdatedAt();
              await Promise.all([data.reload(), daily.reload()]);
              void cloudSync.triggerSync(true);
              flashToast(summary);
            }}
          />
        )}
        </Suspense>
      </AppShell>

      {/* Wispr Flow / Duolingo Style Always-On Resizable Floating Widget */}
      <FloatingWidget
        config={settings.widget}
        onUpdateConfig={updateWidget}
        challengeName={data.activeChallenge?.name}
        dayIndex={todayIdx}
        totalDays={data.activeChallenge?.total_days ?? 0}
        todayPct={data.analytics?.todayAnalysis?.completion_pct ?? 0}
        nextHabitName={nextHabit?.name ?? null}
        timerRemainingSeconds={
          timer.phase === 'overtime' ? timer.overtimeSeconds : timer.remainingSeconds
        }
        timerActive={
          timer.phase === 'running' ||
          timer.phase === 'paused' ||
          timer.phase === 'overtime'
        }
        onQuickCheck={handleQuickCheck}
        onOpenTimer={() => setActiveTab('timer')}
      />

      {/* Command Palette (Ctrl/Cmd + K) */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveTab}
        onNavigateChallengeSub={setChallengeSubTab}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onQuickCheck={() => {
          void handleQuickCheck();
        }}
        onTriggerQuote={() => setShowQuoteIntro(true)}
        onToggleWidget={() => updateWidget({ visible: !settings.widget.visible })}
        onQuickTimer={() => {
          setActiveTab('timer');
          if (timer.phase === 'idle') timer.start();
        }}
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
