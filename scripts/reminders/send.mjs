/**
 * Надсилає push-нагадування про слова (Web Push) усім користувачам, які підключили сповіщення.
 * Запускається за розкладом із GitHub Actions (.github/workflows/word-reminders.yml).
 *
 * Потрібні змінні оточення (GitHub Secrets):
 *   FIREBASE_SERVICE_ACCOUNT — JSON сервісного акаунта Firebase (весь вміст файлу)
 *   VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY — пара ключів (npx web-push generate-vapid-keys)
 *   VAPID_SUBJECT — необов'язково, напр. mailto:you@example.com
 *
 * Логіка вибору слова — така сама, як у src/lib/notifications.ts.
 */
import admin from 'firebase-admin';
import webpush from 'web-push';

const { FIREBASE_SERVICE_ACCOUNT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;

if (!FIREBASE_SERVICE_ACCOUNT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  console.error('Не задано FIREBASE_SERVICE_ACCOUNT / VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY.');
  process.exit(1);
}

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT)) });
webpush.setVapidDetails(VAPID_SUBJECT || 'mailto:noreply@example.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
const db = admin.firestore();

// GitHub cron може запускатися з відхиленням у кілька хвилин — даємо запас.
const TOLERANCE_MS = 3 * 60 * 1000;

function parseMinutes(hhmm) {
  const [h, m] = String(hhmm || '09:00').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 9 * 60;
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

function minutesNow(tz, now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz || 'Europe/Kyiv',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    return Number(parts.find((p) => p.type === 'hour')?.value) * 60 + Number(parts.find((p) => p.type === 'minute')?.value);
  } catch {
    return now.getUTCHours() * 60 + now.getUTCMinutes();
  }
}

function withinActiveHours(settings, tz) {
  const start = parseMinutes(settings.activeStartTime);
  const end = parseMinutes(settings.activeEndTime);
  const cur = minutesNow(tz);
  return start <= end ? cur >= start && cur <= end : cur >= start || cur <= end;
}

function todayIso(tz) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz || 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function inTodayRepeat(w, today) {
  if (w.isInTodayRepeat) return true;
  if (w.status === 'не знаю') return true;
  const reviewAt = w.nextReviewAt || w.card?.due;
  if (!reviewAt) return false;
  const reviewDate = String(reviewAt).slice(0, 10);
  if (reviewDate <= today && w.status !== 'вивчила' && w.status !== 'знаю') return true;
  if (reviewDate <= today && (w.card?.reps ?? 0) > 0) return new Date(reviewAt).getTime() <= Date.now();
  return false;
}

function eligible(w, today) {
  if (w.notificationEnabled === false) return false;
  if (inTodayRepeat(w, today)) return true;
  return ['нове', 'не знаю', 'вчу', 'повторюю'].includes(w.status);
}

function pickWord(words, shownIds, today) {
  const pool = words.filter((w) => eligible(w, today));
  if (pool.length === 0) return { word: null, nextShown: [] };
  const score = (w) => (inTodayRepeat(w, today) ? 0 : w.status === 'нове' || w.status === 'не знаю' ? 1 : 2);
  const ordered = [...pool].sort((a, b) => score(a) - score(b) || (a.repetitionCount ?? 0) - (b.repetitionCount ?? 0));
  const shown = new Set(shownIds.filter((id) => pool.some((w) => w.id === id)));
  let candidate = ordered.find((w) => !shown.has(w.id));
  if (!candidate) {
    const lastId = shownIds[shownIds.length - 1];
    candidate = ordered.find((w) => w.id !== lastId) || ordered[0];
    return { word: candidate, nextShown: [candidate.id] };
  }
  return { word: candidate, nextShown: [...shown, candidate.id] };
}

async function processUser(userRef) {
  const subSnap = await userRef.collection('push').doc('subscription').get();
  if (!subSnap.exists) return;

  const stateSnap = await userRef.collection('appState').doc('main').get();
  const state = stateSnap.exists ? stateSnap.data()?.state : null;
  const settings = state?.user?.notificationSettingsJson;
  if (!settings?.enabled) return;

  const tz = state?.user?.timezone || 'Europe/Kyiv';
  if (!withinActiveHours(settings, tz)) return;

  const pushStateRef = userRef.collection('push').doc('state');
  const pushState = (await pushStateRef.get()).data() || {};
  const intervalMs = Math.max(1, Number(settings.intervalMinutes) || 60) * 60 * 1000;
  const lastMs = pushState.lastSentAt ? Date.parse(pushState.lastSentAt) : 0;
  if (lastMs && Date.now() - lastMs < intervalMs - TOLERANCE_MS) return;

  const groups = await userRef.collection('wordGroups').get();
  const words = groups.docs.flatMap((d) => d.data().words || []);
  const today = todayIso(tz);
  const { word, nextShown } = pickWord(words, pushState.shownWordIds || [], today);
  if (!word) {
    console.log(`[${userRef.id}] немає слів для нагадування`);
    return;
  }

  const showTr = Boolean(settings.showTranslationInNotification);
  const payload = JSON.stringify({
    title: showTr ? `${word.en} — ${word.uk}` : word.en,
    body: 'Tap to repeat this word',
    wordId: word.id,
    tag: 'rytm-word-reminder',
  });

  try {
    await webpush.sendNotification(subSnap.data(), payload, { TTL: 60 * 60 });
    await pushStateRef.set({ lastSentAt: new Date().toISOString(), shownWordIds: nextShown });
    console.log(`[${userRef.id}] надіслано: ${word.en}`);
  } catch (err) {
    if (err?.statusCode === 404 || err?.statusCode === 410) {
      await userRef.collection('push').doc('subscription').delete();
      console.log(`[${userRef.id}] підписка недійсна — видалено (відкрийте застосунок, щоб підписатися знову)`);
    } else {
      console.error(`[${userRef.id}] помилка відправки:`, err?.statusCode, err?.body || err?.message);
    }
  }
}

const users = await db.collection('users').listDocuments();
for (const ref of users) {
  try {
    await processUser(ref);
  } catch (err) {
    console.error(`[${ref.id}]`, err);
  }
}
