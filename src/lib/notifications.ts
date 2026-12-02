import type { NotificationSettings, WordItem } from '../types/app.ts';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  intervalMinutes: 60,
  activeStartTime: '09:00',
  activeEndTime: '21:00',
  showTranslationInNotification: false,
  lastNotificationAt: null,
  shownWordIds: [],
};

export function normalizeNotificationSettings(
  raw?: Partial<NotificationSettings> | null
): NotificationSettings {
  return {
    enabled: Boolean(raw?.enabled),
    intervalMinutes:
      typeof raw?.intervalMinutes === 'number' && raw.intervalMinutes >= 1
        ? Math.round(raw.intervalMinutes)
        : 60,
    activeStartTime: raw?.activeStartTime || '09:00',
    activeEndTime: raw?.activeEndTime || '21:00',
    showTranslationInNotification: Boolean(raw?.showTranslationInNotification),
    lastNotificationAt: raw?.lastNotificationAt ?? null,
    shownWordIds: Array.isArray(raw?.shownWordIds)
      ? raw.shownWordIds.map(Number).filter(Number.isFinite)
      : [],
  };
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isIOSDeviceClient(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isStandalonePwaClient(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function parseMinutesOfDay(hhmm: string): number {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 9 * 60;
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

export function getMinutesNowInTimezone(timezone: string, now = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'Europe/Kyiv',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? now.getHours());
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? now.getMinutes());
    return hour * 60 + minute;
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

export function isWithinActiveHours(
  settings: NotificationSettings,
  timezone: string,
  now = new Date()
): boolean {
  const start = parseMinutesOfDay(settings.activeStartTime);
  const end = parseMinutesOfDay(settings.activeEndTime);
  const current = getMinutesNowInTimezone(timezone, now);
  if (start <= end) {
    return current >= start && current <= end;
  }
  // Overnight window (e.g. 22:00 -> 08:00)
  return current >= start || current <= end;
}

export function isWordInTodayRepeat(w: WordItem, todayIso: string): boolean {
  if (w.isInTodayRepeat) return true;
  if (w.status === 'не знаю') return true;
  const reviewAt = w.nextReviewAt || w.card?.due;
  if (!reviewAt) return false;
  const reviewDate = reviewAt.slice(0, 10);
  if (reviewDate <= todayIso && w.status !== 'вивчила' && w.status !== 'знаю') {
    return true;
  }
  // Also due if scheduled for today even after prior study
  if (reviewDate <= todayIso && (w.card?.reps ?? 0) > 0) {
    return new Date(reviewAt).getTime() <= Date.now();
  }
  return false;
}

export function isWordEligibleForReminder(w: WordItem, todayIso: string): boolean {
  if (w.notificationEnabled === false) return false;
  if (isWordInTodayRepeat(w, todayIso)) return true;
  return w.status === 'нове' || w.status === 'не знаю' || w.status === 'вчу' || w.status === 'повторюю';
}

export function pickNextReminderWord(
  words: WordItem[],
  shownWordIds: number[],
  todayIso: string
): { word: WordItem | null; nextShownIds: number[] } {
  const eligible = words.filter((w) => isWordEligibleForReminder(w, todayIso));
  if (eligible.length === 0) {
    return { word: null, nextShownIds: [] };
  }

  // Prioritize: 1) Повторюю сьогодні, 2) нове / не знаю, 3) вчу
  const ordered = [...eligible].sort((a, b) => {
    const score = (w: WordItem) => {
      if (isWordInTodayRepeat(w, todayIso)) return 0;
      if (w.status === 'нове' || w.status === 'не знаю') return 1;
      return 2;
    };
    const diff = score(a) - score(b);
    if (diff !== 0) return diff;
    return (a.repetitionCount ?? 0) - (b.repetitionCount ?? 0);
  });

  const shownSet = new Set(shownWordIds.filter((id) => eligible.some((w) => w.id === id)));
  let candidate = ordered.find((w) => !shownSet.has(w.id)) || null;
  let nextShownIds: number[];

  if (!candidate) {
    // All eligible words have been shown once — start fresh cycle without repeating the last word immediately if > 1 exist
    const lastId = shownWordIds[shownWordIds.length - 1];
    candidate = ordered.find((w) => w.id !== lastId) || ordered[0];
    nextShownIds = [candidate.id];
  } else {
    nextShownIds = [...Array.from(shownSet), candidate.id];
  }

  return { word: candidate, nextShownIds };
}

export function isIntervalElapsed(
  settings: NotificationSettings,
  nowMs = Date.now()
): boolean {
  if (!settings.lastNotificationAt) return true;
  const lastMs = new Date(settings.lastNotificationAt).getTime();
  if (!Number.isFinite(lastMs)) return true;
  const intervalMs = Math.max(1, settings.intervalMinutes) * 60 * 1000;
  return nowMs - lastMs >= intervalMs;
}

async function getReadyRegistration(timeoutMs = 4000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
  } catch {
    return null;
  }
}

/**
 * Показує системне сповіщення (панель сповіщень телефону) через service worker.
 * Повертає 'system', якщо сповіщення показано, і 'in_app', якщо системне недоступне
 * (немає дозволу / iOS не у режимі «на головному екрані» / SW не готовий).
 */
export async function dispatchWordReminderNotification(
  word: WordItem,
  showTranslation: boolean,
  onClickWord: (wordId: number) => void
): Promise<'system' | 'in_app'> {
  const title = showTranslation ? `${word.en} — ${word.uk}` : word.en;
  const body = 'Tap to repeat this word';

  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return 'in_app';
  }

  try {
    const reg = await getReadyRegistration();
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(title, {
        body,
        icon: './pwa-192x192.png',
        badge: './pwa-192x192.png',
        tag: 'rytm-word-reminder',
        renotify: true,
        data: { wordId: word.id },
      } as NotificationOptions);
      return 'system';
    }
  } catch {
    // нижче спробуємо звичайний Notification (працює на десктопі)
  }

  // На iOS конструктор Notification недоступний — там працює лише showNotification через SW.
  if (!isIOSDeviceClient()) {
    try {
      const notif = new Notification(title, {
        body,
        icon: './pwa-192x192.png',
        tag: 'rytm-word-reminder',
      });
      notif.onclick = () => {
        window.focus();
        notif.close();
        onClickWord(word.id);
      };
      return 'system';
    } catch {
      /* in-app */
    }
  }
  return 'in_app';
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes('.') && !/^[a-z]+:/i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
