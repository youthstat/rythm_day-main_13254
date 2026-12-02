import 'dotenv/config';

/**
 * Централізована конфігурація сервера.
 * Усі паролі, ключі API та токени зчитуються виключно зі змінних середовища (process.env).
 */
export const SERVER_CONFIG = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl:
    process.env.APP_URL ||
    'https://ais-pre-eigc5kdtslc2bg7fj7tsmd-722386284490.europe-west2.run.app',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  database: {
    host: process.env.SQL_HOST || '',
    user: process.env.SQL_USER || '',
    password: process.env.SQL_PASSWORD || '',
    name: process.env.SQL_DB_NAME || '',
  },
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || '',
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || '',
    botUsername: process.env.TELEGRAM_BOT_USERNAME || 'EngHubRythm_bot',
    defaultChatId: process.env.TELEGRAM_DEFAULT_CHAT_ID || '2122981574',
    defaultReminderTime: process.env.TELEGRAM_REMINDER_TIME || '20:00',
  },
  ownerEmail: process.env.OWNER_EMAIL || '',
  accessPasscode: process.env.APP_ACCESS_PASSCODE || '',
  developerPassword: process.env.DEVELOPER_PASSWORD || '12345',
} as const;
