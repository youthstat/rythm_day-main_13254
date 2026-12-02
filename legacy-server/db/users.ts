import { db } from './index.ts';
import { users } from './schema.ts';
import { eq } from 'drizzle-orm';

export const DEFAULT_SCHEDULE = [
  { id: 'yoga', time: '07:30', title: 'Йога (відмітка дня)', duration: 'щодня', track: 'yoga' },
  { id: 'english', time: '09:00', title: 'Англійська B2→C1 · Нові та повторювані слова, текст, питання й фрази', duration: '45 хв', track: 'english' },
  { id: 'debates', time: '14:00', title: 'Дебати · 1 год спілкування та інсайти', duration: '60 хв', track: 'debates' },
  { id: 'self_dev', time: '19:00', title: 'Щось нове · Нотатка дня', duration: 'щодня', track: 'self_dev' },
  { id: 'screenwriting', time: '20:30', title: 'Сценаристика · Розбір відомих фільмів', duration: '40 хв', track: 'screenwriting' },
];

export const DEFAULT_ADAPTIVE_SETTINGS = {
  requestRetention: 0.9,
  highAccuracyNewLimit: 9,
  midAccuracyNewLimit: 6,
  pauseQueueThreshold: 60,
  telegramReminderTime: '20:00',
};

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    // Claim pre-created Telegram owner account if matching email exists with pending uid
    if (email) {
      const byEmail = await db.select().from(users).where(eq(users.email, email));
      const pending = byEmail.find((u) => u.uid.startsWith('tg_pending_'));
      if (pending && !byEmail.some((u) => u.uid === uid)) {
        const [claimed] = await db
          .update(users)
          .set({
            uid,
            displayName: displayName || pending.displayName || email.split('@')[0],
          })
          .where(eq(users.id, pending.id))
          .returning();
        return claimed;
      }
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0],
        englishLevel: 'B2',
        placementTestDone: true,
        scheduleJson: DEFAULT_SCHEDULE,
        adaptiveSettingsJson: DEFAULT_ADAPTIVE_SETTINGS,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
        },
      })
      .returning();

    const user = result[0];
    if (!user.scheduleJson || !user.adaptiveSettingsJson || !user.placementTestDone) {
      const updated = await db
        .update(users)
        .set({
          englishLevel: user.englishLevel === 'A1' ? 'B2' : user.englishLevel,
          placementTestDone: true,
          scheduleJson: user.scheduleJson || DEFAULT_SCHEDULE,
          adaptiveSettingsJson: user.adaptiveSettingsJson || DEFAULT_ADAPTIVE_SETTINGS,
        })
        .where(eq(users.id, user.id))
        .returning();
      return updated[0];
    }
    return user;
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Не вдалося завантажити профіль користувачки.', { cause: error });
  }
}
