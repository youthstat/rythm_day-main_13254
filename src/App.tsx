import { useCallback, useEffect, useRef, useState } from 'react';
import { signInOwner } from './lib/ownerAuth.ts';
import { apiFetch, speakEnglishWord } from './lib/api.ts';
import { hydrateLocalStoreFromCloud } from './lib/localStore.ts';
import { ensurePushRegistered, isPushActive } from './lib/push.ts';
import { isIOSDeviceClient, isStandalonePwaClient } from './lib/notifications.ts';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  dispatchWordReminderNotification,
  getBrowserNotificationPermission,
  isIntervalElapsed,
  isWithinActiveHours,
  normalizeNotificationSettings,
  pickNextReminderWord,
} from './lib/notifications.ts';
import type { DashboardResponse, NotificationSettings, WordItem } from './types/app.ts';
import { AuthScreen, isUnlocked } from './components/AuthScreen.tsx';
import { TodayView } from './components/TodayView.tsx';
import {
  EnglishWorkspace,
  type EnglishOuterTab,
  type EnglishTab,
  type EnglishTaskMode,
} from './components/EnglishWorkspace.tsx';
import { YogaWorkspace } from './components/YogaWorkspace.tsx';
import { DebatesWorkspace } from './components/DebatesWorkspace.tsx';
import { SelfDevWorkspace } from './components/SelfDevWorkspace.tsx';
import { ScreenwritingWorkspace } from './components/ScreenwritingWorkspace.tsx';
import { ProgressView } from './components/ProgressView.tsx';
import { NotesView } from './components/NotesView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { DeveloperWindowModal } from './components/DeveloperWindowModal.tsx';
import { OfflineIndicator } from './hooks/usePWAInstall.tsx';
import {
  ArrowRight,
  Bell,
  BellRing,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Feather,
  FileText,
  Home,
  RotateCw,
  Settings,
  TrendingUp,
  Volume2,
  X,
} from 'lucide-react';

type ActiveModule = 'home' | 'english' | 'screenwriting' | 'notes' | 'progress' | 'settings';
type HomeSubTrack = 'yoga' | 'debates' | 'self_dev' | null;

export default function App() {
  const [unlocked, setUnlocked] = useState<boolean>(() => isUnlocked());
  const [cloud, setCloud] = useState<'connecting' | 'online' | 'offline'>('connecting');
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);

  const [activeModule, setActiveModule] = useState<ActiveModule>('home');
  const [homeSubTrack, setHomeSubTrack] = useState<HomeSubTrack>(null);
  const [englishOuterTab, setEnglishOuterTab] = useState<EnglishOuterTab>('tasks');
  const [englishTaskMode, setEnglishTaskMode] = useState<EnglishTaskMode>('swipes');
  const [englishInnerTab, setEnglishInnerTab] = useState<EnglishTab>('daily');
  const [deepLinkLessonId, setDeepLinkLessonId] = useState<number | null>(null);
  const [focusedWordId, setFocusedWordId] = useState<number | null>(null);

  const [devWindowOpen, setDevWindowOpen] = useState(false);

  const [inAppReminder, setInAppReminder] = useState<{
    word: WordItem;
    showTranslation: boolean;
  } | null>(null);
  const [allWordsDoneNotice, setAllWordsDoneNotice] = useState(false);
  const [showNotifQuickModal, setShowNotifQuickModal] = useState(false);
  const [notifConnecting, setNotifConnecting] = useState(false);
  const [notifQuickStatus, setNotifQuickStatus] = useState<string | null>(null);
  const [processingReminderWord, setProcessingReminderWord] = useState(false);
  const schedulingLockRef = useRef(false);
  const [pushActive, setPushActive] = useState<boolean>(() => isPushActive());

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const openWordFromNotification = useCallback((wordId: number) => {
    if (!Number.isFinite(wordId) || wordId <= 0) return;
    setFocusedWordId(wordId);
    setHomeSubTrack(null);
    setActiveModule('english');
    setEnglishOuterTab('tasks');
    setEnglishTaskMode('swipes');
    setInAppReminder(null);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const repeatParam = Number(params.get('repeatWordId'));
    if (Number.isFinite(repeatParam) && repeatParam > 0) {
      openWordFromNotification(repeatParam);
      params.delete('repeatWordId');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      history.replaceState(null, '', nextUrl);
    }

    const checkHash = () => {
      const m = window.location.hash.match(/lesson=(\d+)/);
      if (m) {
        setDeepLinkLessonId(Number(m[1]));
        setHomeSubTrack(null);
        setActiveModule('english');
        setEnglishOuterTab('grammar');
        setEnglishInnerTab('weekly');
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);

    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OPEN_REPEAT_WORD' && event.data?.wordId) {
        openWordFromNotification(Number(event.data.wordId));
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      window.removeEventListener('hashchange', checkHash);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, [openWordFromNotification]);

  const fetchDashboard = useCallback(async () => {
    setLoadingDash(true);
    setDashError(null);
    try {
      const data = await apiFetch<DashboardResponse>('/api/me');
      setDashboard(data);
    } catch (err: unknown) {
      setDashError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    if (!unlocked) {
      setDashboard(null);
      return;
    }

    let cancelled = false;
    (async () => {
      setCloud('connecting');
      const user = await signInOwner();
      if (cancelled) return;
      if (user) {
        try {
          await hydrateLocalStoreFromCloud(user);
          if (!cancelled) setCloud('online');
        } catch (err) {
          console.error('Failed to sync from Firestore:', err);
          if (!cancelled) setCloud('offline');
        }
      } else {
        setCloud('offline');
      }
      if (!cancelled) {
        await fetchDashboard();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [unlocked, fetchDashboard]);

  const runReminderCheck = useCallback(
    async (forceTest = false, overrideSettings?: NotificationSettings) => {
      if (!dashboard || schedulingLockRef.current) return;
      const settings = normalizeNotificationSettings(
        overrideSettings || dashboard.user.notificationSettingsJson || DEFAULT_NOTIFICATION_SETTINGS
      );

      if (!forceTest) {
        if (!settings.enabled) return;
        if (!isWithinActiveHours(settings, dashboard.user.timezone)) return;
        if (!isIntervalElapsed(settings)) return;
      }

      schedulingLockRef.current = true;
      try {
        const words = await apiFetch<WordItem[]>('/api/words');
        const { word, nextShownIds } = pickNextReminderWord(
          words,
          settings.shownWordIds,
          dashboard.today
        );

        if (!word) {
          if (forceTest) {
            setAllWordsDoneNotice(true);
          }
          return;
        }

        setAllWordsDoneNotice(false);
        const nowIso = new Date().toISOString();
        const updatedSettings: NotificationSettings = {
          ...settings,
          lastNotificationAt: nowIso,
          shownWordIds: nextShownIds,
        };

        await apiFetch('/api/me', {
          method: 'PATCH',
          body: JSON.stringify({ notificationSettingsJson: updatedSettings }),
        });

        setDashboard((prev) =>
          prev
            ? {
                ...prev,
                user: { ...prev.user, notificationSettingsJson: updatedSettings },
              }
            : prev
        );

        // Коли працює push із сервера, системні сповіщення шле він (щоб не було дублів);
        // локально тоді показуємо лише картку в застосунку. Тест завжди йде в систему.
        if (forceTest || !pushActive) {
          const channel = await dispatchWordReminderNotification(
            word,
            settings.showTranslationInNotification,
            openWordFromNotification
          );
          if (forceTest) {
            setNotifQuickStatus(
              channel === 'system'
                ? 'Test sent — check the notification panel of your phone.'
                : isIOSDeviceClient() && !isStandalonePwaClient()
                  ? 'On iPhone, system notifications work only after "Add to Home Screen" — open the app from its icon.'
                  : 'System notification is not allowed — enable notifications for this app in phone settings.'
            );
          }
        }

        setInAppReminder({
          word,
          showTranslation: settings.showTranslationInNotification,
        });
      } finally {
        schedulingLockRef.current = false;
      }
    },
    [dashboard, openWordFromNotification, pushActive]
  );

  const currentNotifSettings = normalizeNotificationSettings(
    dashboard?.user.notificationSettingsJson || DEFAULT_NOTIFICATION_SETTINGS
  );

  const updateQuickNotifSettings = async (
    patch: Partial<NotificationSettings>,
    triggerImmediateWord = false
  ) => {
    if (!dashboard) return;
    setNotifConnecting(true);
    setNotifQuickStatus(null);
    try {
      const next: NotificationSettings = normalizeNotificationSettings({
        ...currentNotifSettings,
        ...patch,
      });

      if (next.enabled && typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'default') {
          try {
            await Notification.requestPermission();
          } catch {
            // In-app reminders remain active
          }
        }
      }

      await apiFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({ notificationSettingsJson: next }),
      });

      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, notificationSettingsJson: next },
            }
          : prev
      );

      if (next.enabled) {
        const perm = getBrowserNotificationPermission();
        let pushNote = '';
        if (perm === 'granted') {
          const pushResult = await ensurePushRegistered();
          setPushActive(pushResult.ok);
          pushNote = pushResult.ok
            ? ' Background push is on: words arrive in the notification panel even when the app is closed.'
            : ` Background push is off: ${pushResult.message}`;
        } else if (isIOSDeviceClient() && !isStandalonePwaClient()) {
          pushNote = ' On iPhone add the app to the Home Screen and open it from the icon to allow notifications.';
        }
        setNotifQuickStatus(
          perm === 'granted'
            ? `Notifications active — about every ${next.intervalMinutes}m.${pushNote}`
            : `In-app word pop-ups active — every ${next.intervalMinutes}m.${pushNote}`
        );
        if (triggerImmediateWord) {
          await runReminderCheck(true, next);
        }
      } else {
        setNotifQuickStatus('Word reminders paused.');
      }
    } finally {
      setNotifConnecting(false);
    }
  };

  const handleReminderWordAction = async (rating: 1 | 4) => {
    if (!inAppReminder || processingReminderWord) return;
    setProcessingReminderWord(true);
    try {
      await apiFetch(`/api/cards/${inAppReminder.word.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating }),
      });
      await fetchDashboard();
      if (rating === 1) {
        // Pop up next word to repeat right away
        await runReminderCheck(true);
      } else {
        setInAppReminder(null);
      }
    } finally {
      setProcessingReminderWord(false);
    }
  };

  const remindersEnabled = currentNotifSettings.enabled;
  useEffect(() => {
    // Підписка могла змінитись (оновлення iOS/Safari) — тихо оновлюємо її при запуску.
    if (!unlocked || cloud !== 'online' || !remindersEnabled) return;
    if (getBrowserNotificationPermission() !== 'granted') return;
    void ensurePushRegistered().then((r) => setPushActive(r.ok));
  }, [unlocked, cloud, remindersEnabled]);

  useEffect(() => {
    if (!unlocked || !dashboard) return;
    void runReminderCheck(false);

    const intervalId = window.setInterval(() => {
      void runReminderCheck(false);
    }, 30_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runReminderCheck(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [unlocked, dashboard, runReminderCheck]);

  if (!unlocked) {
    return <AuthScreen onUnlock={() => setUnlocked(true)} />;
  }

  const navigateModule = (mod: ActiveModule) => {
    setActiveModule(mod);
    setHomeSubTrack(null);
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname);
    }
  };

  const openTrackFromHome = (
    target: 'yoga' | 'english' | 'debates' | 'self_dev' | 'screenwriting' | 'progress' | 'notes',
    englishTab: EnglishTab = 'daily'
  ) => {
    if (target === 'progress') {
      navigateModule('progress');
      return;
    }
    if (target === 'notes') {
      navigateModule('notes');
      return;
    }
    if (target === 'screenwriting') {
      navigateModule('screenwriting');
      return;
    }
    if (target === 'english') {
      setHomeSubTrack(null);
      setActiveModule('english');
      if (englishTab === 'tutor_feedback' || englishTab === 'mistakes') {
        setEnglishOuterTab('feedback');
        setEnglishInnerTab(englishTab);
      } else if (englishTab === 'grammar' || englishTab === 'grammar_practice' || englishTab === 'weekly') {
        setEnglishOuterTab('grammar');
        setEnglishInnerTab(englishTab);
      } else {
        setEnglishOuterTab('tasks');
        if (englishTab === 'words_practice') {
          setEnglishTaskMode('word_practice');
        } else if (englishTab === 'translation') {
          setEnglishTaskMode('translation');
        } else if (englishTab === 'phrases') {
          setEnglishTaskMode('links_tasks');
        } else {
          setEnglishTaskMode('swipes');
        }
      }
      return;
    }
    setActiveModule('home');
    setHomeSubTrack(target);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-24 lg:pb-8">
      {/* Top Bar: Plain App Title + Desktop Nav + Notifications Bell */}
      <header className="pt-safe sticky top-0 z-30 border-b border-slate-800 bg-slate-900/95 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigateModule('home')}
            className="flex items-center gap-2 text-left shrink-0"
          >
            <span className="text-base font-bold tracking-tight text-slate-50">
              Daily Rhythm
            </span>
          </button>

          {/* Desktop Navigation Bar */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigateModule('home')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors ${
                activeModule === 'home'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              <span>Home</span>
            </button>

            <button
              type="button"
              onClick={() => navigateModule('english')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors ${
                activeModule === 'english'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>English</span>
            </button>

            <button
              type="button"
              onClick={() => navigateModule('screenwriting')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors ${
                activeModule === 'screenwriting'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <Feather className="h-3.5 w-3.5" />
              <span>Screenwriting</span>
            </button>

            <button
              type="button"
              onClick={() => navigateModule('notes')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors ${
                activeModule === 'notes'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Notes</span>
            </button>

            <button
              type="button"
              onClick={() => navigateModule('progress')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors ${
                activeModule === 'progress'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Progress</span>
            </button>
          </nav>

          {/* Right: Notifications Bell + Cloud sync dot + Desktop Gear icon */}
          <div className="flex items-center gap-2 shrink-0">
            {dashboard && (
              <button
                type="button"
                onClick={() => {
                  setNotifQuickStatus(null);
                  setShowNotifQuickModal(true);
                }}
                aria-label="Word reminders & notifications"
                title="Word reminders"
                className={`relative min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                  currentNotifSettings.enabled
                    ? 'border-emerald-700/70 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/50'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Bell className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">
                  {currentNotifSettings.enabled ? 'Alerts On' : 'Alerts'}
                </span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    currentNotifSettings.enabled ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              </button>
            )}

            <span
              title={
                cloud === 'online'
                  ? 'Firebase cloud sync active'
                  : cloud === 'connecting'
                    ? 'Connecting...'
                    : 'Offline local mode'
              }
              className={`h-2 w-2 rounded-full ${
                cloud === 'online'
                  ? 'bg-emerald-400'
                  : cloud === 'connecting'
                    ? 'bg-slate-400'
                    : 'bg-amber-400'
              }`}
            />
            <button
              type="button"
              onClick={() => navigateModule('settings')}
              aria-label="Settings"
              title="Settings"
              className={`hidden lg:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl transition-colors ${
                activeModule === 'settings'
                  ? 'bg-slate-800 text-emerald-400'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Interactive Word-to-Repeat Pop-Up Card */}
      {inAppReminder && (
        <div className="mx-auto max-w-7xl px-3 sm:px-6 pt-3">
          <div className="rounded-2xl border border-emerald-600/70 bg-slate-900 p-3.5 sm:p-4 shadow-xl space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
                  <BellRing className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    Word to Repeat
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                    <p className="text-base sm:text-lg font-bold text-white break-words">
                      {inAppReminder.word.en}
                    </p>
                    {inAppReminder.word.ipa && (
                      <span className="font-mono-script text-xs sm:text-sm text-emerald-300">
                        {inAppReminder.word.ipa}
                      </span>
                    )}
                  </div>
                  {inAppReminder.showTranslation ? (
                    <p className="mt-1 text-sm font-medium text-slate-200 break-words">
                      {inAppReminder.word.uk}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setInAppReminder((prev) =>
                          prev ? { ...prev, showTranslation: true } : prev
                        )
                      }
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                    >
                      <Eye className="h-3.5 w-3.5 text-emerald-400" />
                      Show translation
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    speakEnglishWord(
                      inAppReminder.word.en,
                      dashboard?.user.accent || 'US',
                      inAppReminder.word.audioUrl
                    )
                  }
                  aria-label={`Speak ${inAppReminder.word.en}`}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-emerald-400"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setInAppReminder(null)}
                  aria-label="Dismiss reminder"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={processingReminderWord}
                onClick={() => void handleReminderWordAction(1)}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-amber-700/70 bg-amber-950/40 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-900/50 disabled:opacity-50"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Repeat later · Next
              </button>
              <button
                type="button"
                disabled={processingReminderWord}
                onClick={() => void handleReminderWordAction(4)}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                Got it
              </button>
              <button
                type="button"
                onClick={() => openWordFromNotification(inAppReminder.word.id)}
                className="ml-auto min-h-[36px] inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Open Card
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {allWordsDoneNotice && (
        <div className="mx-auto max-w-7xl px-3 sm:px-6 pt-2.5">
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-slate-200">
            <span>All words reviewed today — add or unmark words to trigger repeat reminders.</span>
            <button
              type="button"
              onClick={() => setAllWordsDoneNotice(false)}
              className="text-slate-400 hover:text-white"
              aria-label="Close notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-3 sm:px-6 py-3 sm:py-5">
        {dashError && (
          <div className="mb-4 rounded-xl border border-rose-900 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
            {dashError}
          </div>
        )}

        {loadingDash && !dashboard ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-xs text-slate-400">
            Loading daily plan...
          </div>
        ) : dashboard ? (
          <>
            {activeModule === 'home' && !homeSubTrack && (
              <TodayView
                dashboard={dashboard}
                onOpenTrack={openTrackFromHome}
                onRefresh={fetchDashboard}
                onOpenDeveloperWindow={() => setDevWindowOpen(true)}
              />
            )}

            {activeModule === 'home' && homeSubTrack === 'yoga' && (
              <YogaWorkspace
                dashboard={dashboard}
                onBack={() => setHomeSubTrack(null)}
                onRefresh={fetchDashboard}
              />
            )}

            {activeModule === 'home' && homeSubTrack === 'debates' && (
              <DebatesWorkspace
                dashboard={dashboard}
                onBack={() => setHomeSubTrack(null)}
                onRefresh={fetchDashboard}
              />
            )}

            {activeModule === 'home' && homeSubTrack === 'self_dev' && (
              <SelfDevWorkspace
                dashboard={dashboard}
                onBack={() => setHomeSubTrack(null)}
                onRefresh={fetchDashboard}
              />
            )}

            {activeModule === 'english' && (
              <EnglishWorkspace
                dashboard={dashboard}
                initialOuterTab={englishOuterTab}
                initialTaskMode={englishTaskMode}
                focusedWordId={focusedWordId}
                onClearFocusedWord={() => setFocusedWordId(null)}
                initialLessonId={deepLinkLessonId}
                initialTab={englishInnerTab}
                onRefresh={fetchDashboard}
              />
            )}

            {activeModule === 'screenwriting' && (
              <ScreenwritingWorkspace
                dashboard={dashboard}
                onRefresh={fetchDashboard}
              />
            )}

            {activeModule === 'notes' && <NotesView />}

            {activeModule === 'progress' && (
              <ProgressView dashboard={dashboard} onRefresh={fetchDashboard} />
            )}

            {activeModule === 'settings' && (
              <SettingsView
                dashboard={dashboard}
                onRefresh={fetchDashboard}
                onOpenDeveloperWindow={() => setDevWindowOpen(true)}
                onTestNotification={(settings) => runReminderCheck(true, settings)}
                onSignOut={() => {
                  setUnlocked(false);
                  setDashboard(null);
                }}
              />
            )}
          </>
        ) : null}
      </main>

      {/* Quick Word Reminders Modal */}
      {showNotifQuickModal && dashboard && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                  <Bell className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-50">Word Reminders</h2>
                  <p className="text-xs text-slate-400">
                    Pop up priority words to repeat on schedule
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNotifQuickModal(false)}
                aria-label="Close reminders modal"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div>
                <p className="text-sm font-semibold text-slate-100">
                  {currentNotifSettings.enabled ? 'Reminders Connected' : 'Connect Reminders'}
                </p>
                <p className="text-xs text-slate-400">
                  Browser permission: {getBrowserNotificationPermission()}
                </p>
              </div>
              <button
                type="button"
                disabled={notifConnecting}
                onClick={() =>
                  void updateQuickNotifSettings(
                    { enabled: !currentNotifSettings.enabled },
                    !currentNotifSettings.enabled
                  )
                }
                className={`min-h-[38px] rounded-xl px-4 text-xs font-bold transition-colors shrink-0 ${
                  currentNotifSettings.enabled
                    ? 'bg-emerald-700 text-white hover:bg-emerald-600'
                    : 'bg-slate-100 text-slate-900 hover:bg-white'
                }`}
              >
                {currentNotifSettings.enabled ? 'On' : 'Enable'}
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-300">Interval</p>
              <div className="grid grid-cols-4 gap-1.5">
                {[15, 30, 60, 120].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    disabled={notifConnecting}
                    onClick={() =>
                      void updateQuickNotifSettings({ intervalMinutes: mins, enabled: true })
                    }
                    className={`min-h-[36px] rounded-xl text-xs font-semibold tabular-nums transition-colors ${
                      currentNotifSettings.intervalMinutes === mins
                        ? 'bg-emerald-700 text-white'
                        : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={notifConnecting}
              onClick={() =>
                void updateQuickNotifSettings({
                  showTranslationInNotification:
                    !currentNotifSettings.showTranslationInNotification,
                })
              }
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-left"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-200">
                {currentNotifSettings.showTranslationInNotification ? (
                  <Eye className="h-4 w-4 text-emerald-400" />
                ) : (
                  <EyeOff className="h-4 w-4 text-slate-400" />
                )}
                Show translation immediately
              </span>
              <span className="text-xs font-bold text-emerald-400">
                {currentNotifSettings.showTranslationInNotification ? 'On' : 'Hidden'}
              </span>
            </button>

            {notifQuickStatus && (
              <p className="text-xs font-medium text-emerald-400">{notifQuickStatus}</p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  setShowNotifQuickModal(false);
                  await runReminderCheck(true);
                }}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-600"
              >
                <BellRing className="h-4 w-4" />
                Pop Up Word Now
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNotifQuickModal(false);
                  navigateModule('settings');
                }}
                className="min-h-[42px] rounded-xl border border-slate-700 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                More Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile & Tablet Bottom Tab Bar */}
      <nav
        aria-label="Bottom tab bar"
        className="fixed bottom-0 left-0 right-0 z-50 lg:hidden border-t border-slate-700/80 bg-slate-900/95 backdrop-blur-lg shadow-[0_-6px_24px_rgba(0,0,0,0.45)] pb-safe"
      >
        <div className="grid grid-cols-6 h-16 px-1.5 items-center">
          <button
            type="button"
            onClick={() => navigateModule('home')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-semibold transition-colors ${
              activeModule === 'home' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center rounded-xl px-2.5 py-1 transition-colors ${
                activeModule === 'home'
                  ? 'bg-emerald-500/20 border border-emerald-500/35 text-emerald-300'
                  : ''
              }`}
            >
              <Home className="h-5 w-5" />
            </span>
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => navigateModule('english')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-semibold transition-colors ${
              activeModule === 'english' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center rounded-xl px-2.5 py-1 transition-colors ${
                activeModule === 'english'
                  ? 'bg-emerald-500/20 border border-emerald-500/35 text-emerald-300'
                  : ''
              }`}
            >
              <BookOpen className="h-5 w-5" />
            </span>
            <span>English</span>
          </button>

          <button
            type="button"
            onClick={() => navigateModule('screenwriting')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-semibold transition-colors ${
              activeModule === 'screenwriting'
                ? 'text-emerald-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center rounded-xl px-2.5 py-1 transition-colors ${
                activeModule === 'screenwriting'
                  ? 'bg-emerald-500/20 border border-emerald-500/35 text-emerald-300'
                  : ''
              }`}
            >
              <Feather className="h-5 w-5" />
            </span>
            <span>Script</span>
          </button>

          <button
            type="button"
            onClick={() => navigateModule('notes')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-semibold transition-colors ${
              activeModule === 'notes' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center rounded-xl px-2.5 py-1 transition-colors ${
                activeModule === 'notes'
                  ? 'bg-emerald-500/20 border border-emerald-500/35 text-emerald-300'
                  : ''
              }`}
            >
              <FileText className="h-5 w-5" />
            </span>
            <span>Notes</span>
          </button>

          <button
            type="button"
            onClick={() => navigateModule('progress')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-semibold transition-colors ${
              activeModule === 'progress' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center rounded-xl px-2.5 py-1 transition-colors ${
                activeModule === 'progress'
                  ? 'bg-emerald-500/20 border border-emerald-500/35 text-emerald-300'
                  : ''
              }`}
            >
              <TrendingUp className="h-5 w-5" />
            </span>
            <span>Progress</span>
          </button>

          <button
            type="button"
            onClick={() => navigateModule('settings')}
            aria-label="Settings"
            title="Settings"
            className={`flex items-center justify-center min-h-[48px] transition-colors ${
              activeModule === 'settings' ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center rounded-xl p-2 transition-colors ${
                activeModule === 'settings'
                  ? 'bg-emerald-500/20 border border-emerald-500/35 text-emerald-300'
                  : ''
              }`}
            >
              <Settings className="h-5 w-5" />
            </span>
          </button>
        </div>
      </nav>

      <DeveloperWindowModal
        isOpen={devWindowOpen}
        onClose={() => setDevWindowOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
