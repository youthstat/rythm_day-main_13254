import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase.ts';
import { apiFetch } from '../lib/api.ts';
import { UNLOCK_KEY } from './AuthScreen.tsx';
import { exportLocalBackupJson, importLocalBackupJson } from '../lib/localStore.ts';
import { PWAInstallButton } from '../hooks/usePWAInstall.tsx';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  getBrowserNotificationPermission,
  isIOSDeviceClient,
  isStandalonePwaClient,
  normalizeNotificationSettings,
} from '../lib/notifications.ts';
import type { DashboardResponse, NotificationSettings, ScheduleItem } from '../types/app.ts';
import { Bell, BellRing, Code2, Download, LogOut, Smartphone, Upload } from 'lucide-react';

interface SettingsViewProps {
  dashboard: DashboardResponse;
  onRefresh: () => void;
  onSignOut?: () => void;
  onOpenDeveloperWindow?: () => void;
  onTestNotification?: (settings: NotificationSettings) => Promise<void> | void;
}

const INTERVAL_PRESETS = [15, 30, 60, 120, 240];

export const SettingsView: React.FC<SettingsViewProps> = ({
  dashboard,
  onRefresh,
  onSignOut,
  onOpenDeveloperWindow,
  onTestNotification,
}) => {
  const [accent, setAccent] = useState<'US' | 'UK'>(dashboard.user.accent);
  const [schedule, setSchedule] = useState<ScheduleItem[]>(dashboard.user.scheduleJson || []);
  const [retention, setRetention] = useState(
    dashboard.user.adaptiveSettingsJson?.requestRetention ?? 0.9
  );
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() =>
    normalizeNotificationSettings(
      dashboard.user.notificationSettingsJson || DEFAULT_NOTIFICATION_SETTINGS
    )
  );
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [notifStatusMsg, setNotifStatusMsg] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [importMsg, setImportMsg] = useState<string | null>(null);

  const handleRequestPermission = async () => {
    setNotifStatusMsg(null);
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionState('unsupported');
      const next = { ...notifSettings, enabled: true };
      setNotifSettings(next);
      await apiFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({ notificationSettingsJson: next }),
      });
      setNotifStatusMsg(
        'In-app word reminders enabled. On iOS Safari, add to Home Screen for system alerts.'
      );
      onRefresh();
      await onTestNotification?.(next);
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermissionState(result);
      if (result === 'granted') {
        const next = { ...notifSettings, enabled: true };
        setNotifSettings(next);
        await apiFetch('/api/me', {
          method: 'PATCH',
          body: JSON.stringify({ notificationSettingsJson: next }),
        });
        setNotifStatusMsg('Notifications connected! Word reminders are active.');
        onRefresh();
        await onTestNotification?.(next);
      } else if (result === 'denied') {
        setNotifStatusMsg(
          'Browser alerts are blocked, but in-app word pop-ups will still remind you while using the app.'
        );
      }
    } catch {
      setNotifStatusMsg('Could not request browser permission; in-app reminders still work.');
    }
  };

  const handleToggleReminders = async () => {
    const nextEnabled = !notifSettings.enabled;
    const next = { ...notifSettings, enabled: nextEnabled };
    setNotifSettings(next);
    setNotifStatusMsg(null);

    if (nextEnabled && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        const result = await Notification.requestPermission();
        setPermissionState(result);
      } catch {
        // fallback to in-app
      }
    }

    await apiFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({ notificationSettingsJson: next }),
    });
    setNotifStatusMsg(
      nextEnabled
        ? `Reminders turned On (every ${next.intervalMinutes}m).`
        : 'Reminders turned Off.'
    );
    onRefresh();
    if (nextEnabled) {
      await onTestNotification?.(next);
    }
  };

  const handleSavePrefs = async () => {
    setSaveMessage(null);
    await apiFetch('/api/me', {
      method: 'PATCH',
      body: JSON.stringify({
        accent,
        scheduleJson: schedule,
        adaptiveSettingsJson: {
          ...(dashboard.user.adaptiveSettingsJson || {
            highAccuracyNewLimit: 9,
            midAccuracyNewLimit: 6,
            pauseQueueThreshold: 60,
          }),
          requestRetention: retention,
        },
        notificationSettingsJson: notifSettings,
      }),
    });
    setSaveMessage('Settings saved');
    onRefresh();
  };

  const iosDevice = isIOSDeviceClient();
  const standalonePwa = isStandalonePwaClient();

  const handleDownloadBackup = () => {
    const jsonText = exportLocalBackupJson();
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-rhythm-backup-${dashboard.today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportLocalBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importLocalBackupJson(text);
      setImportMsg('Backup imported to local storage.');
      onRefresh();
    } catch {
      setImportMsg('Failed to read JSON backup file.');
    }
  };

  const handleSignOut = async () => {
    try {
      window.localStorage.removeItem(UNLOCK_KEY);
    } catch {
      // ignore
    }
    if (auth.currentUser) {
      await signOut(auth);
    }
    onSignOut?.();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-50">
            Settings
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {dashboard.user.email} · Level B2 → C1 · {dashboard.user.timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Learning, Schedule & Reminders */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-100">Learning & Schedule</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Default Accent</label>
                <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800">
                  {(['US', 'UK'] as const).map((a) => (
                    <button
                      key={a}
                      onClick={() => setAccent(a)}
                      className={`flex-1 min-h-[34px] rounded-lg text-xs font-semibold ${
                        accent === a
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 tabular-nums">
                  FSRS Target Retention: {Math.round(retention * 100)}%
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={0.95}
                  step={0.01}
                  value={retention}
                  onChange={(e) => setRetention(Number(e.target.value))}
                  className="w-full mt-2 accent-emerald-600"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-slate-400">Daily Schedule</p>
              {schedule.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="time"
                    value={item.time}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[idx] = { ...item, time: e.target.value };
                      setSchedule(next);
                    }}
                    className="col-span-4 sm:col-span-3 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100 tabular-nums"
                  />
                  <input
                    value={item.title}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[idx] = { ...item, title: e.target.value };
                      setSchedule(next);
                    }}
                    className="col-span-8 sm:col-span-6 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100"
                  />
                  <input
                    value={item.duration}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[idx] = { ...item, duration: e.target.value };
                      setSchedule(next);
                    }}
                    className="col-span-12 sm:col-span-3 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-2 text-xs text-slate-100"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleSavePrefs}
                className="min-h-[40px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600"
              >
                Save Settings
              </button>
              {saveMessage && (
                <span className="text-xs font-medium text-emerald-400">{saveMessage}</span>
              )}
            </div>
          </div>

          {/* Reminders & PWA Notifications Section */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-emerald-400 shrink-0" />
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-100">Word Review Reminders</h2>
                  <p className="text-xs text-slate-400">
                    Pops up words to repeat and opens the exact word card.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifSettings.enabled}
                onClick={() => void handleToggleReminders()}
                className={`min-h-[36px] rounded-xl px-4 text-xs font-bold transition-colors shrink-0 ${
                  notifSettings.enabled
                    ? 'bg-emerald-700 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {notifSettings.enabled ? 'On' : 'Off'}
              </button>
            </div>

            {/* Permission Prompt & iOS Safari PWA Guide */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-300">
                  Permission:{' '}
                  <strong
                    className={
                      permissionState === 'granted'
                        ? 'text-emerald-400'
                        : permissionState === 'denied'
                          ? 'text-rose-400'
                          : 'text-amber-300'
                    }
                  >
                    {permissionState === 'granted'
                      ? 'Granted'
                      : permissionState === 'denied'
                        ? 'Blocked'
                        : permissionState === 'unsupported'
                          ? 'Unsupported in tab'
                          : 'Not requested'}
                  </strong>
                </div>

                {permissionState !== 'granted' && (
                  <button
                    type="button"
                    onClick={handleRequestPermission}
                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    <BellRing className="h-3.5 w-3.5" />
                    Enable Alerts
                  </button>
                )}
              </div>

              {(iosDevice || !standalonePwa || permissionState === 'denied' || permissionState === 'unsupported') && (
                <div className="flex items-start gap-2 text-xs text-slate-400 leading-relaxed">
                  <Smartphone className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
                  <p>
                    For iPhone / Safari: open <strong>Share</strong> →{' '}
                    <strong>Add to Home Screen</strong> and launch from the Home Screen.
                    If blocked: go to <strong>iPhone Settings → Notifications → Daily Rhythm</strong>.
                    In-app word pop-ups also appear automatically while open.
                  </p>
                </div>
              )}

              {notifStatusMsg && (
                <p className="text-xs font-medium text-emerald-400">{notifStatusMsg}</p>
              )}
            </div>

            {/* Interval Presets & Custom Minutes */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">
                Reminder Interval (default 60m)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {INTERVAL_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      setNotifSettings((prev) => ({ ...prev, intervalMinutes: mins }))
                    }
                    className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold tabular-nums transition-colors ${
                      notifSettings.intervalMinutes === mins
                        ? 'bg-emerald-700 text-white'
                        : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                  </button>
                ))}
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={notifSettings.intervalMinutes}
                    onChange={(e) =>
                      setNotifSettings((prev) => ({
                        ...prev,
                        intervalMinutes: Math.max(1, Number(e.target.value) || 60),
                      }))
                    }
                    aria-label="Custom interval in minutes"
                    className="w-16 min-h-[36px] rounded-xl border border-slate-700 bg-slate-950 px-2 text-center text-xs font-semibold text-slate-100 tabular-nums"
                  />
                  <span className="text-xs text-slate-400">m</span>
                </div>
              </div>
            </div>

            {/* Active Hours */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Active From</label>
                <input
                  type="time"
                  value={notifSettings.activeStartTime}
                  onChange={(e) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      activeStartTime: e.target.value || '09:00',
                    }))
                  }
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Active Until</label>
                <input
                  type="time"
                  value={notifSettings.activeEndTime}
                  onChange={(e) =>
                    setNotifSettings((prev) => ({
                      ...prev,
                      activeEndTime: e.target.value || '21:00',
                    }))
                  }
                  className="min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-100 tabular-nums"
                />
              </div>
            </div>

            {/* Show Translation Toggle */}
            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 cursor-pointer">
              <div>
                <span className="block text-xs font-semibold text-slate-200">
                  Show translation in notification
                </span>
                <span className="block text-[11px] text-slate-400">
                  Off by default to encourage active recall.
                </span>
              </div>
              <input
                type="checkbox"
                checked={notifSettings.showTranslationInNotification}
                onChange={(e) =>
                  setNotifSettings((prev) => ({
                    ...prev,
                    showTranslationInNotification: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSavePrefs}
                className="min-h-[40px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600"
              >
                Save Reminders
              </button>
              {onTestNotification && (
                <button
                  type="button"
                  onClick={() => void onTestNotification(notifSettings)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                >
                  <BellRing className="h-3.5 w-3.5 text-emerald-400" />
                  Send Test Now
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Backup + Account */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
            <h2 className="text-sm font-bold text-slate-100">Backup & Account</h2>
            <button
              onClick={handleDownloadBackup}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export Full Backup (JSON)
            </button>

            <label className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              Import Backup JSON
              <input
                type="file"
                accept="application/json"
                onChange={handleImportLocalBackup}
                className="sr-only"
              />
            </label>
            {importMsg && (
              <p className="text-xs font-medium text-emerald-400">{importMsg}</p>
            )}

            {onOpenDeveloperWindow && (
              <button
                onClick={onOpenDeveloperWindow}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-700/60 bg-emerald-950/30 text-xs font-semibold text-emerald-300 hover:bg-emerald-950/60"
              >
                <Code2 className="h-3.5 w-3.5" />
                Open Developer Window
              </button>
            )}

            <button
              onClick={handleSignOut}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-rose-900 text-xs font-medium text-rose-400 hover:bg-rose-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
