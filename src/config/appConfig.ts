import config from '../../config.json';

/**
 * Усі налаштування застосунку беруться з config.json у корені репозиторію.
 * Це статична збірка для GitHub Pages — усе тут публічне, секретів (токен бота) тут немає.
 */
const fb = config.firebase;

export const APP_CONFIG = {
  appName: config.app.name,
  ownerEmail: config.owner.email,
  defaultLevel: config.app.defaultLevel as 'B2',
  targetLevelLabel: config.app.targetLevelLabel,
  timezone: config.app.timezone,
  basePath: import.meta.env.BASE_URL || './',
  /** Адреса сайту (визначається автоматично). */
  webAppUrl:
    typeof window !== 'undefined'
      ? String(import.meta.env.VITE_APP_URL || window.location.origin + window.location.pathname)
      : String(import.meta.env.VITE_APP_URL || ''),
  /** Пароль входу (перевіряється в браузері — захист «для показу»). */
  passcode: config.auth.passcode,
  developerPasscode: config.auth.developerPasscode,
  owner: config.owner,
  /** Firebase вмикається, коли в config.json: enabled=true і заповнені apiKey та projectId. */
  firebaseEnabled: Boolean(fb.enabled && fb.apiKey && fb.projectId),
  firebase: fb,
  /** Публічний VAPID-ключ для push-сповіщень у фоні (порожній = push вимкнено). */
  vapidPublicKey: String((config as { push?: { vapidPublicKey?: string } }).push?.vapidPublicKey || '').trim(),
};
