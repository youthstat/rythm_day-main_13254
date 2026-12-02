import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { APP_CONFIG } from '../config/appConfig.ts';
import { auth, db } from './firebase.ts';

const PUSH_ACTIVE_KEY = 'rytm_push_active_v1';

export type PushSetupResult =
  | { ok: true }
  | { ok: false; reason: 'unsupported' | 'no_key' | 'no_cloud' | 'denied' | 'error'; message: string };

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/** Чи підписка вже відправлена на сервер (запам'ятовується локально). */
export function isPushActive(): boolean {
  try {
    return window.localStorage.getItem(PUSH_ACTIVE_KEY) === '1';
  } catch {
    return false;
  }
}

function setPushActive(value: boolean) {
  try {
    if (value) window.localStorage.setItem(PUSH_ACTIVE_KEY, '1');
    else window.localStorage.removeItem(PUSH_ACTIVE_KEY);
  } catch {
    /* ignore */
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing?.active) return existing;
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
  ]);
}

/**
 * Підписує пристрій на push і зберігає підписку у Firestore (users/{uid}/push/subscription),
 * звідки її бере серверний скрипт (GitHub Actions). Викликати після дозволу на сповіщення.
 */
export async function ensurePushRegistered(): Promise<PushSetupResult> {
  if (!isPushSupported()) {
    return { ok: false, reason: 'unsupported', message: 'Цей браузер не підтримує push-сповіщення.' };
  }
  if (!APP_CONFIG.vapidPublicKey) {
    return {
      ok: false,
      reason: 'no_key',
      message: 'Push у фоні ще не налаштований (порожній push.vapidPublicKey у config.json).',
    };
  }
  if (!APP_CONFIG.firebaseEnabled || !auth.currentUser) {
    return {
      ok: false,
      reason: 'no_cloud',
      message: 'Для push потрібна хмара (Firebase) і вхід в акаунт.',
    };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, reason: 'denied', message: 'Немає дозволу на сповіщення.' };
  }

  try {
    const reg = await getRegistration();
    if (!reg) {
      return { ok: false, reason: 'error', message: 'Service worker ще не готовий. Спробуйте за хвилину.' };
    }
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(APP_CONFIG.vapidPublicKey),
      });
    }
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { ok: false, reason: 'error', message: 'Підписка неповна. Спробуйте ще раз.' };
    }
    await setDoc(doc(db, 'users', auth.currentUser.uid, 'push', 'subscription'), {
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      userAgent: navigator.userAgent.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    setPushActive(true);
    return { ok: true };
  } catch (err) {
    setPushActive(false);
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Не вдалося підписатися на push.',
    };
  }
}
