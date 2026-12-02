import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { db, isDatabaseConfigured } from './src/db/index.ts';
import {
  users,
  words,
  categories,
  wordCategories,
  synonyms,
  cards,
  reviews,
  lessons,
  lessonProgress,
  attempts,
  mistakes,
  dailyPlans,
  notes,
  telegramLinks,
  personalTasks,
  debates,
  selfDevEntries,
  screenplayAnalysisNotes,
  storyIdeas,
  tutorFeedbacks,
  developerProposals,
} from './src/db/schema.ts';
import { eq, and, desc, asc, gte, inArray } from 'drizzle-orm';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { enrichWord } from './src/server/dictionary.ts';
import {
  createNewDbCardData,
  scheduleFsrsReview,
  computeNextWordStatus,
  computeAdaptivePlan,
} from './src/server/fsrsService.ts';
import {
  ensureLessonsSeeded,
} from './src/server/curriculum.ts';
import {
  RECOMMENDED_FILMS_TO_WATCH,
  DEFAULT_CUSTOM_SECTIONS,
} from './src/data/curriculumData.ts';
import { DEFAULT_DEVELOPER_PROPOSALS } from './src/data/grammarData.ts';
import {
  checkTranslationWithAi,
  generateUkPassageForTranslation,
  generateReversePassageEn,
  evaluateFreeSentenceOrContext,
  generateInterrogativeDrillExercise,
  checkSingleQuestionOrPhraseTranslation,
  generatePhraseDrillsExercise,
} from './src/server/aiExercises.ts';
import {
  analyzeAndApplyTutorFeedback,
  getDailyEnglishPackForUser,
  attachReadablePhonetics,
} from './src/server/tutorFeedbackService.ts';
import {
  generateTelegramLinkForUser,
  handleTelegramWebhookPayload,
  buildDailyScheduleAndDeadlinesDigest,
  sendTelegramMessage,
  runScheduledTelegramDigests,
  ensureOwnerTelegramLink,
  startTelegramBotPolling,
} from './src/server/telegram.ts';
import { getKyivToday } from './src/server/wordfreq.ts';
import { SERVER_CONFIG } from './src/server/config.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

// CORS for optional GitHub Pages static frontend connecting to hosted backend
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    databaseConfigured: isDatabaseConfigured,
    telegramBotConfigured: Boolean(SERVER_CONFIG.telegram.botToken),
  });
});

let cachedBotUsername: { value: string; fetchedAt: number } | null = null;

async function getLiveTelegramBotUsername(): Promise<string> {
  const fallback = SERVER_CONFIG.telegram.botUsername || 'EngHubRythm_bot';
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token) return fallback;
  if (cachedBotUsername && Date.now() - cachedBotUsername.fetchedAt < 10 * 60_000) {
    return cachedBotUsername.value;
  }
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    if (r.ok) {
      const data = (await r.json()) as { ok?: boolean; result?: { username?: string } };
      if (data.ok && data.result?.username) {
        cachedBotUsername = { value: data.result.username, fetchedAt: Date.now() };
        return data.result.username;
      }
    }
  } catch {
    // ignore network error
  }
  return fallback;
}

async function verifyFirebaseBearer(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Необхідно увійти в акаунт' });
  }
  const token = authHeader.split('Bearer ')[1];
  try {
    await adminAuth.verifyIdToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Сесія недійсна, увійдіть знову' });
  }
}

app.get('/api/telegram/proxy/status', verifyFirebaseBearer, async (_req, res) => {
  const botUsername = await getLiveTelegramBotUsername();
  res.json({
    botConfigured: Boolean(SERVER_CONFIG.telegram.botToken),
    botUsername,
    webAppUrl: SERVER_CONFIG.appUrl,
  });
});

app.post('/api/telegram/proxy/check-link', verifyFirebaseBearer, async (req, res) => {
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token) {
    return res.json({
      connected: false,
      botConfigured: false,
      message: 'Додайте TELEGRAM_BOT_TOKEN у Secrets середовища.',
    });
  }
  const linkCode = String(req.body?.linkCode || '').trim();
  if (!/^[a-zA-Z0-9_-]{4,48}$/.test(linkCode)) {
    return res.status(400).json({ error: 'Некоректний код прив’язки' });
  }
  try {
    const updRes = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=40`);
    if (!updRes.ok) {
      return res.status(502).json({ error: 'Telegram API тимчасово недоступний' });
    }
    const updData = (await updRes.json()) as {
      ok?: boolean;
      result?: Array<{
        update_id: number;
        message?: {
          chat?: { id: number };
          from?: { id: number; username?: string };
          text?: string;
        };
      }>;
    };
    const list = Array.isArray(updData.result) ? updData.result : [];
    const matched = list.find((u) => {
      const text = (u.message?.text || '').trim();
      return text === `/start ${linkCode}` || text.endsWith(` ${linkCode}`);
    });
    if (!matched || !matched.message?.chat?.id) {
      return res.json({ connected: false, botConfigured: true });
    }
    const chatId = String(matched.message.chat.id);
    const username = matched.message.from?.username || null;
    await sendTelegramMessage(
      chatId,
      `✅ Telegram успішно прив’язано до твого акаунта «Ритм Дня»! Тепер можеш отримувати нагадування та писати боту слова, завдання або фідбек.\n\n🌐 Вебзастосунок: ${SERVER_CONFIG.appUrl}`,
      {
        inline_keyboard: [[{ text: '🚀 Відкрити «Ритм Дня»', url: SERVER_CONFIG.appUrl }]],
      }
    );
    res.json({
      connected: true,
      botConfigured: true,
      telegramUserId: chatId,
      telegramUsername: username,
      latestUpdateId: matched.update_id,
    });
  } catch (err) {
    console.error('Telegram check-link error:', err);
    res.status(500).json({ error: 'Не вдалося перевірити підключення Telegram' });
  }
});

app.post('/api/telegram/proxy/send-digest', verifyFirebaseBearer, async (req, res) => {
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token) {
    return res.json({ sent: false, botConfigured: false });
  }
  const chatId = String(req.body?.chatId || '').trim();
  const text = String(req.body?.text || '').trim();
  if (!/^-?\d{1,24}$/.test(chatId) || !text || text.length > 8000) {
    return res.status(400).json({ error: 'Некоректні параметри повідомлення' });
  }
  const sent = await sendTelegramMessage(chatId, text, {
    inline_keyboard: [[{ text: '🌐 Відкрити «Ритм Дня»', url: SERVER_CONFIG.appUrl }]],
  });
  res.json({ sent, botConfigured: true });
});

let webhookClearedOnce = false;

async function ensurePollingReady(token: string) {
  if (webhookClearedOnce) return;
  webhookClearedOnce = true;
  try {
    await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ drop_pending_updates: false }),
    });
  } catch {
    // ignore
  }
}

async function fetchTelegramDocumentText(
  token: string,
  docInfo: { file_id?: string; file_name?: string; mime_type?: string; file_size?: number }
): Promise<{ fileName: string; content: string } | null> {
  if (!docInfo.file_id) return null;
  if (docInfo.file_size && docInfo.file_size > 512 * 1024) return null;
  const fileName = String(docInfo.file_name || 'file.txt').trim();
  const isTextLike =
    /\.(md|markdown|txt|csv|log)$/i.test(fileName) ||
    /^(text\/|application\/(json|csv))/i.test(docInfo.mime_type || '');
  if (!isTextLike) return null;

  try {
    const gfRes = await fetch(
      `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(docInfo.file_id)}`
    );
    if (!gfRes.ok) return null;
    const gfData = (await gfRes.json()) as { ok?: boolean; result?: { file_path?: string } };
    const filePath = gfData.result?.file_path;
    if (!filePath || filePath.includes('..') || !/^[a-zA-Z0-9_./-]+$/.test(filePath)) {
      return null;
    }
    const dlRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
    if (!dlRes.ok) return null;
    const content = await dlRes.text();
    return { fileName, content: content.slice(0, 200_000) };
  } catch {
    return null;
  }
}

app.post('/api/telegram/proxy/poll-updates', verifyFirebaseBearer, async (req, res) => {
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token) {
    return res.json({ updates: [], botConfigured: false });
  }
  const chatId = String(req.body?.chatId || '').trim();
  const offset = Number(req.body?.offset || 0);
  if (!/^-?\d{1,24}$/.test(chatId)) {
    return res.status(400).json({ error: 'Некоректний chatId' });
  }
  try {
    await ensurePollingReady(token);
    const safeOffset = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
    const updRes = await fetch(
      `https://api.telegram.org/bot${token}/getUpdates?offset=${safeOffset}&limit=25`
    );
    if (!updRes.ok) {
      return res.json({ updates: [], botConfigured: true });
    }
    const data = (await updRes.json()) as {
      ok?: boolean;
      result?: Array<{
        update_id: number;
        message?: {
          chat?: { id: number };
          from?: { id: number };
          text?: string;
          caption?: string;
          document?: {
            file_id?: string;
            file_name?: string;
            mime_type?: string;
            file_size?: number;
          };
        };
      }>;
    };
    const all = Array.isArray(data.result) ? data.result : [];
    const matchingRaw = all.filter(
      (u) =>
        (u.message?.text || u.message?.document) &&
        (String(u.message.chat?.id) === chatId || String(u.message.from?.id) === chatId)
    );

    const updates: Array<{
      updateId: number;
      text: string;
      fileName?: string;
      documentText?: string;
      caption?: string;
    }> = [];

    for (const u of matchingRaw) {
      let fileName: string | undefined;
      let documentText: string | undefined;
      if (u.message?.document) {
        const fetched = await fetchTelegramDocumentText(token, u.message.document);
        if (fetched) {
          fileName = fetched.fileName;
          documentText = fetched.content;
        }
      }
      updates.push({
        updateId: u.update_id,
        text: (u.message?.text || u.message?.caption || '').trim(),
        ...(fileName ? { fileName } : {}),
        ...(documentText ? { documentText } : {}),
        ...(u.message?.caption ? { caption: u.message.caption.trim() } : {}),
      });
    }

    const maxId = all.reduce((m, u) => Math.max(m, u.update_id), 0);
    res.json({
      botConfigured: true,
      updates,
      nextOffset: maxId > 0 ? maxId + 1 : safeOffset,
    });
  } catch {
    res.json({ updates: [], botConfigured: true });
  }
});

app.post('/api/telegram/proxy/reply', verifyFirebaseBearer, async (req, res) => {
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token) return res.json({ sent: false, botConfigured: false });
  const chatId = String(req.body?.chatId || '').trim();
  const text = String(req.body?.text || '').trim();
  const includeWebAppButton = Boolean(req.body?.includeWebAppButton);
  if (!/^-?\d{1,24}$/.test(chatId) || !text || text.length > 8000) {
    return res.status(400).json({ error: 'Некоректні параметри відповіді' });
  }
  const sent = await sendTelegramMessage(
    chatId,
    text,
    includeWebAppButton
      ? {
          inline_keyboard: [[{ text: '🚀 Відкрити вебзастосунок «Ритм Дня»', url: SERVER_CONFIG.appUrl }]],
        }
      : undefined
  );
  res.json({ sent, botConfigured: true });
});

app.use('/api', (req, res, next) => {
  if (!isDatabaseConfigured) {
    return res.status(503).json({
      error: 'База даних не підключена в цьому середовищі.',
      databaseOffline: true,
    });
  }
  next();
});

app.post('/api/telegram/webhook', async (req, res) => {
  try {
    const expectedSecret = SERVER_CONFIG.telegram.webhookSecret;
    if (expectedSecret) {
      const provided = req.headers['x-telegram-bot-api-secret-token'];
      if (provided !== expectedSecret) {
        return res.status(403).json({ error: 'Invalid webhook secret' });
      }
    }
    const result = await handleTelegramWebhookPayload(req.body || {});
    res.json(result);
  } catch (err) {
    console.error('Telegram webhook error:', err);
    res.status(500).json({ error: 'Webhook processing error' });
  }
});

function calculateStreak(plans: Array<{ date: string; done: boolean }>, today: string): number {
  const doneSet = new Set(plans.filter((p) => p.done).map((p) => p.date));
  let streak = 0;
  let cursor = new Date(`${today}T12:00:00Z`);
  if (!doneSet.has(today)) {
    cursor = new Date(cursor.getTime() - 86400000);
  }
  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (doneSet.has(key)) {
      streak += 1;
      cursor = new Date(cursor.getTime() - 86400000);
    } else {
      break;
    }
  }
  return streak;
}

async function getOrCreateTodayPlan(userId: number, today: string) {
  const rows = await db
    .select()
    .from(dailyPlans)
    .where(and(eq(dailyPlans.userId, userId), eq(dailyPlans.date, today)));
  if (rows[0]) return rows[0];
  const [inserted] = await db
    .insert(dailyPlans)
    .values({ userId, date: today })
    .returning();
  return inserted;
}

// ---------------- DASHBOARD & PROFILE ----------------

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureLessonsSeeded();
    const userId = req.dbUserId!;
    const today = getKyivToday();

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    const todayPlan = await getOrCreateTodayPlan(userId, today);
    const allPlans = await db
      .select()
      .from(dailyPlans)
      .where(eq(dailyPlans.userId, userId))
      .orderBy(desc(dailyPlans.date))
      .limit(90);

    const now = new Date();
    const userCards = await db.select().from(cards).where(eq(cards.userId, userId));
    const dueCardsCount = userCards.filter((c) => new Date(c.due) <= now).length;

    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);
    const recentAttempts = await db
      .select()
      .from(attempts)
      .where(and(eq(attempts.userId, userId), gte(attempts.createdAt, sevenDaysAgo)));
    const accuracy7d =
      recentAttempts.length > 0
        ? Math.round(
            (recentAttempts.filter((a) => a.isCorrect).length / recentAttempts.length) * 100
          )
        : 88;

    const lastCompletedPlan = allPlans.find(
      (p) =>
        p.englishDone ||
        p.yogaDone ||
        p.debatesDone ||
        p.selfDevDone ||
        p.scriptDone
    );
    const daysSinceLastActivity = lastCompletedPlan
      ? Math.max(
          0,
          Math.floor(
            (new Date(`${today}T12:00:00Z`).getTime() -
              new Date(`${lastCompletedPlan.date}T12:00:00Z`).getTime()) /
              86400000
          )
        )
      : 0;

    const adaptive = computeAdaptivePlan({
      accuracy7d,
      dueQueueCount: dueCardsCount,
      daysSinceLastActivity,
      highAccuracyLimit: user.adaptiveSettingsJson?.highAccuracyNewLimit,
      midAccuracyLimit: user.adaptiveSettingsJson?.midAccuracyNewLimit,
      pauseThreshold: user.adaptiveSettingsJson?.pauseQueueThreshold,
    });

    const allLessons = await db.select().from(lessons).orderBy(asc(lessons.orderNum));
    const progressRows = await db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, userId));
    const completedSet = new Set(
      progressRows.filter((p) => p.completedAt).map((p) => p.lessonId)
    );
    const currentLesson =
      allLessons.find((l) => !completedSet.has(l.id)) || allLessons[allLessons.length - 1];

    const userTasks = await db
      .select()
      .from(personalTasks)
      .where(eq(personalTasks.userId, userId))
      .orderBy(asc(personalTasks.scheduledDate), asc(personalTasks.deadlineAt));

    const todayDebates = await db
      .select()
      .from(debates)
      .where(and(eq(debates.userId, userId), eq(debates.date, today)));
    const todaySelfDev = await db
      .select()
      .from(selfDevEntries)
      .where(and(eq(selfDevEntries.userId, userId), eq(selfDevEntries.date, today)));

    const streaks = {
      english: calculateStreak(
        allPlans.map((p) => ({ date: p.date, done: p.englishDone })),
        today
      ),
      yoga: calculateStreak(
        allPlans.map((p) => ({ date: p.date, done: p.yogaDone })),
        today
      ),
      debates: calculateStreak(
        allPlans.map((p) => ({ date: p.date, done: p.debatesDone })),
        today
      ),
      selfDev: calculateStreak(
        allPlans.map((p) => ({ date: p.date, done: p.selfDevDone || p.readingDone })),
        today
      ),
      screenwriting: calculateStreak(
        allPlans.map((p) => ({ date: p.date, done: p.scriptDone })),
        today
      ),
    };

    const dailyPack = await getDailyEnglishPackForUser(userId);

    res.json({
      user: {
        ...user,
        customSectionsJson:
          user.customSectionsJson && user.customSectionsJson.length > 0
            ? user.customSectionsJson
            : DEFAULT_CUSTOM_SECTIONS,
        watchedFilmsJson: user.watchedFilmsJson || [],
        grammarCompletedIdsJson: user.grammarCompletedIdsJson || [],
      },
      today,
      todayPlan,
      streaks,
      dueCardsCount,
      accuracy7d,
      adaptive,
      currentLesson,
      tasks: userTasks,
      todayDebatesCount: todayDebates.length,
      todayDebatesMinutes: todayDebates.reduce((s, d) => s + d.durationMinutes, 0),
      todaySelfDevCount: todaySelfDev.length,
      newWordsCount: dailyPack.newWords.length,
      reviewWordsCount: dailyPack.reviewWords.length,
      phrasesCount: dailyPack.phrases.length,
      latestTutorFeedback: dailyPack.latestTutorFeedback,
      screenplayCount: RECOMMENDED_FILMS_TO_WATCH.length,
    });
  } catch (err) {
    console.error('Error in GET /api/me:', err);
    res.status(500).json({ error: 'Не вдалося завантажити дані дня' });
  }
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const body = req.body || {};
    const updates: Record<string, unknown> = {};
    if (body.accent === 'US' || body.accent === 'UK') updates.accent = body.accent;
    if (Array.isArray(body.scheduleJson)) updates.scheduleJson = body.scheduleJson;
    if (Array.isArray(body.customSectionsJson)) updates.customSectionsJson = body.customSectionsJson;
    if (Array.isArray(body.watchedFilmsJson)) updates.watchedFilmsJson = body.watchedFilmsJson;
    if (body.adaptiveSettingsJson && typeof body.adaptiveSettingsJson === 'object') {
      updates.adaptiveSettingsJson = body.adaptiveSettingsJson;
    }
    if (typeof body.displayName === 'string') updates.displayName = body.displayName.slice(0, 60);

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, userId))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Error in PATCH /api/me:', err);
    res.status(500).json({ error: 'Не вдалося оновити налаштування' });
  }
});

// Simple one-tap Yoga check-in toggle
app.post('/api/yoga/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const today = getKyivToday();
    const plan = await getOrCreateTodayPlan(userId, today);
    const nextDone =
      typeof req.body?.done === 'boolean' ? req.body.done : !plan.yogaDone;
    const [updated] = await db
      .update(dailyPlans)
      .set({ yogaDone: nextDone, updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Error in POST /api/yoga/toggle:', err);
    res.status(500).json({ error: 'Не вдалося змінити статус йоги' });
  }
});

// Simple one-tap "Щось нове" check-in toggle
app.post('/api/self-dev/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const today = getKyivToday();
    const plan = await getOrCreateTodayPlan(userId, today);
    const nextDone =
      typeof req.body?.done === 'boolean' ? req.body.done : !plan.selfDevDone;
    const [updated] = await db
      .update(dailyPlans)
      .set({ selfDevDone: nextDone, readingDone: nextDone, updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Error in POST /api/self-dev/toggle:', err);
    res.status(500).json({ error: 'Не вдалося змінити статус розділу «Щось нове»' });
  }
});

app.post('/api/daily/minimal-day', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const today = getKyivToday();
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

    const recentPlans = await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, userId), gte(dailyPlans.date, sevenDaysAgo)));
    const minimalCount = recentPlans.filter((p) => p.isMinimalDay && p.date !== today).length;

    if (minimalCount >= 2) {
      return res.status(400).json({
        error: 'Мінімальний день доступний не більше 2 разів на тиждень.',
      });
    }

    const plan = await getOrCreateTodayPlan(userId, today);
    const [updated] = await db
      .update(dailyPlans)
      .set({
        isMinimalDay: true,
        yogaDone: true,
        debatesDone: true,
        selfDevDone: true,
        readingDone: true,
        scriptDone: true,
        englishDone: true,
        updatedAt: new Date(),
      })
      .where(eq(dailyPlans.id, plan.id))
      .returning();

    res.json(updated);
  } catch (err) {
    console.error('Error in minimal-day:', err);
    res.status(500).json({ error: 'Не вдалося активувати мінімальний день' });
  }
});

// ---------------- PERSONAL TASKS & DEADLINES ----------------

app.get('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db
      .select()
      .from(personalTasks)
      .where(eq(personalTasks.userId, userId))
      .orderBy(asc(personalTasks.scheduledDate), asc(personalTasks.deadlineAt));
    res.json(rows);
  } catch (err) {
    console.error('Error in GET /api/tasks:', err);
    res.status(500).json({ error: 'Не вдалося завантажити завдання' });
  }
});

app.post('/api/tasks', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const scheduledDate = String(b.scheduledDate || getKyivToday()).trim();
    const deadlineAt = String(b.deadlineAt || '').trim();
    const track = String(b.track || 'general').trim();
    const note = b.note ? String(b.note).trim() : null;

    if (!title) {
      return res.status(400).json({ error: 'Вкажіть назву завдання' });
    }
    if (!deadlineAt) {
      return res.status(400).json({ error: 'Дедлайн є обов’язковим для кожного завдання' });
    }

    const [created] = await db
      .insert(personalTasks)
      .values({
        userId,
        title,
        track,
        scheduledDate,
        deadlineAt,
        note,
        completed: false,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    console.error('Error in POST /api/tasks:', err);
    res.status(500).json({ error: 'Не вдалося додати завдання' });
  }
});

app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const id = Number(req.params.id);
    const b = req.body || {};
    const updates: Record<string, unknown> = {};
    if (typeof b.completed === 'boolean') updates.completed = b.completed;
    if (typeof b.title === 'string' && b.title.trim()) updates.title = b.title.trim();
    if (typeof b.scheduledDate === 'string' && b.scheduledDate.trim()) {
      updates.scheduledDate = b.scheduledDate.trim();
    }
    if (typeof b.deadlineAt === 'string' && b.deadlineAt.trim()) {
      updates.deadlineAt = b.deadlineAt.trim();
    }
    if (typeof b.note === 'string') updates.note = b.note.trim() || null;

    const [updated] = await db
      .update(personalTasks)
      .set(updates)
      .where(and(eq(personalTasks.id, id), eq(personalTasks.userId, userId)))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Error in PATCH /api/tasks/:id:', err);
    res.status(500).json({ error: 'Не вдалося оновити завдання' });
  }
});

app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db
      .delete(personalTasks)
      .where(and(eq(personalTasks.id, Number(req.params.id)), eq(personalTasks.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Error in DELETE /api/tasks/:id:', err);
    res.status(500).json({ error: 'Не вдалося видалити завдання' });
  }
});

// ---------------- DEBATES (1 HOUR SPEAKING + INSIGHTS) ----------------

app.get('/api/debates', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db
      .select()
      .from(debates)
      .where(eq(debates.userId, userId))
      .orderBy(desc(debates.date), desc(debates.createdAt))
      .limit(60);
    res.json(rows);
  } catch (err) {
    console.error('Error in GET /api/debates:', err);
    res.status(500).json({ error: 'Не вдалося завантажити дебати' });
  }
});

app.post('/api/debates', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const date = String(b.date || getKyivToday());
    const topic = String(b.topic || '').trim();
    const insights = String(b.insights || '').trim();
    const durationMinutes = Math.max(10, Math.min(240, Number(b.durationMinutes || 60)));

    if (!topic || !insights) {
      return res.status(400).json({ error: 'Заповніть тему дебатів та головні інсайти' });
    }

    const [created] = await db
      .insert(debates)
      .values({
        userId,
        date,
        topic,
        partnerOrFormat: b.partnerOrFormat ? String(b.partnerOrFormat).trim() : null,
        durationMinutes,
        insights,
        newPhrases: b.newPhrases ? String(b.newPhrases).trim() : null,
        completed: true,
      })
      .returning();

    const plan = await getOrCreateTodayPlan(userId, date);
    await db
      .update(dailyPlans)
      .set({ debatesDone: true, updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id));

    await db.insert(notes).values({
      userId,
      date,
      track: 'debates',
      title: `Дебати (${durationMinutes} хв): ${topic}`,
      content: `${insights}${b.newPhrases ? `\n\nКлючові фрази: ${b.newPhrases}` : ''}`,
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('Error in POST /api/debates:', err);
    res.status(500).json({ error: 'Не вдалося зберегти сесію дебатів' });
  }
});

app.delete('/api/debates/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db
      .delete(debates)
      .where(and(eq(debates.id, Number(req.params.id)), eq(debates.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося видалити запис' });
  }
});

// ---------------- SELF-DEVELOPMENT & INSIGHTS ----------------

app.get('/api/self-dev', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db
      .select()
      .from(selfDevEntries)
      .where(eq(selfDevEntries.userId, userId))
      .orderBy(desc(selfDevEntries.date), desc(selfDevEntries.createdAt))
      .limit(80);
    res.json(rows);
  } catch (err) {
    console.error('Error in GET /api/self-dev:', err);
    res.status(500).json({ error: 'Не вдалося завантажити записи саморозвитку' });
  }
});

app.post('/api/self-dev', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const date = String(b.date || getKyivToday());
    const insight = String(b.insight || '').trim();
    const title = String(b.title || '').trim() || 'Щось нове';
    if (!insight) {
      return res.status(400).json({ error: 'Напиши коротку нотатку для розділу «Щось нове»' });
    }

    const [created] = await db
      .insert(selfDevEntries)
      .values({
        userId,
        date,
        title,
        category: String(b.category || 'щось нове'),
        insight,
        actionStep: b.actionStep ? String(b.actionStep).trim() : null,
        sourceRef: b.sourceRef ? String(b.sourceRef).trim() : null,
      })
      .returning();

    const plan = await getOrCreateTodayPlan(userId, date);
    await db
      .update(dailyPlans)
      .set({ selfDevDone: true, readingDone: true, updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id));

    await db.insert(notes).values({
      userId,
      date,
      track: 'self_dev',
      title,
      content: `${insight}${b.actionStep ? `\n\nНаступний крок: ${b.actionStep}` : ''}`,
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('Error in POST /api/self-dev:', err);
    res.status(500).json({ error: 'Не вдалося зберегти нотатку в «Щось нове»' });
  }
});

app.delete('/api/self-dev/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db
      .delete(selfDevEntries)
      .where(and(eq(selfDevEntries.id, Number(req.params.id)), eq(selfDevEntries.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося видалити запис' });
  }
});

// ---------------- DICTIONARY & FSRS (100% MANUAL WORD ADDING) ----------------

app.get('/api/words', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const userWords = await db
      .select()
      .from(words)
      .where(eq(words.userId, userId))
      .orderBy(desc(words.createdAt));
    const userCards = await db.select().from(cards).where(eq(cards.userId, userId));
    const allCats = await db.select().from(categories);
    const allWordCats = await db.select().from(wordCategories);
    const allSyns = await db.select().from(synonyms);

    const cardByWord = new Map(userCards.map((c) => [c.wordId, c]));
    const catById = new Map(allCats.map((c) => [c.id, c]));

    const enriched = userWords.map((w) => {
      const catIds = allWordCats.filter((wc) => wc.wordId === w.id).map((wc) => wc.categoryId);
      const wordCats = catIds.map((id) => catById.get(id)).filter(Boolean);
      const wordSyns = allSyns.filter((s) => s.wordId === w.id);
      return {
        ...attachReadablePhonetics(w),
        card: cardByWord.get(w.id) || null,
        categories: wordCats,
        synonyms: wordSyns,
      };
    });

    res.json(enriched);
  } catch (err) {
    console.error('Error in GET /api/words:', err);
    res.status(500).json({ error: 'Не вдалося завантажити словник' });
  }
});

app.post('/api/words/preview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const en = String(req.body?.en || '').trim();
    const uk = String(req.body?.uk || '').trim();
    if (!en || !uk) {
      return res.status(400).json({ error: 'Заповніть поля «Англійською» та «Українською»' });
    }

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    const existingWords = await db.select().from(words).where(eq(words.userId, userId));
    const duplicate = existingWords.find((w) => w.en.toLowerCase() === en.toLowerCase()) || null;

    const preview = await enrichWord({
      en,
      uk,
      accent: user.accent === 'UK' ? 'UK' : 'US',
      userKey: String(userId),
      dateStr: getKyivToday(),
    });

    res.json({ duplicate, preview });
  } catch (err) {
    console.error('Error in POST /api/words/preview:', err);
    res.status(500).json({ error: 'Не вдалося підготувати картку слова' });
  }
});

app.post('/api/words', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const en = String(b.en || '').trim();
    const uk = String(b.uk || '').trim();
    if (!en || !uk) {
      return res.status(400).json({ error: 'Обов’язкові поля: англійською та українською' });
    }

    const existingWords = await db.select().from(words).where(eq(words.userId, userId));
    const duplicate = existingWords.find((w) => w.en.toLowerCase() === en.toLowerCase());
    if (duplicate && !b.allowAppendMeaning) {
      return res.status(409).json({
        error: `Слово «${duplicate.en}» вже є у словнику (${duplicate.uk}).`,
        duplicate,
      });
    }
    if (duplicate && b.allowAppendMeaning) {
      const mergedUk = duplicate.uk.includes(uk) ? duplicate.uk : `${duplicate.uk}; ${uk}`;
      const [updated] = await db
        .update(words)
        .set({ uk: mergedUk })
        .where(eq(words.id, duplicate.id))
        .returning();
      return res.json(updated);
    }

    const ipaVal = b.ipa ? String(b.ipa).trim() : null;
    const readingUkVal = '';

    const [created] = await db
      .insert(words)
      .values({
        userId,
        en,
        uk,
        whereFound: b.whereFound ? String(b.whereFound).trim() : null,
        ipa: ipaVal,
        readingUk: readingUkVal,
        audioUrl: b.audioUrl ? String(b.audioUrl).trim() : null,
        partOfSpeech: b.partOfSpeech ? String(b.partOfSpeech).trim() : null,
        examplesJson: Array.isArray(b.examples) ? b.examples : [],
        collocationsJson: Array.isArray(b.collocations) ? b.collocations : [],
        antonymsJson: Array.isArray(b.antonyms) ? b.antonyms : [],
        similarMistakesJson: Array.isArray(b.similarMistakes) ? b.similarMistakes : [],
        zipfScore: typeof b.zipfScore === 'number' ? b.zipfScore : null,
        frequencyLabel: b.frequencyLabel || 'Інколи',
        isNgsl: Boolean(b.isNgsl),
        spokenUsage: b.spokenUsage || 'інколи',
        isAiEstimated: Boolean(b.isAiEstimated),
        isIpaAiGenerated: Boolean(b.isIpaAiGenerated),
        needsReview: Boolean(b.needsReview),
        register: b.register || 'нейтральне',
        dataSource: b.dataSource || 'manual',
        status: b.status || 'нове',
        correctDaysJson: [],
        recentErrorDatesJson: [],
      })
      .returning();

    await db.insert(cards).values({
      userId,
      wordId: created.id,
      ...createNewDbCardData(),
    });

    const catsInput = Array.isArray(b.categories) ? b.categories : [];
    for (const c of catsInput) {
      if (!c?.name || !c?.type) continue;
      let [catRow] = await db
        .select()
        .from(categories)
        .where(and(eq(categories.name, c.name), eq(categories.type, c.type)));
      if (!catRow) {
        [catRow] = await db
          .insert(categories)
          .values({ userId, name: c.name, type: c.type })
          .returning();
      }
      await db.insert(wordCategories).values({ wordId: created.id, categoryId: catRow.id });
    }

    const synsInput = Array.isArray(b.synonyms) ? b.synonyms : [];
    for (const s of synsInput) {
      if (!s?.synonymEn) continue;
      await db.insert(synonyms).values({
        wordId: created.id,
        synonymEn: String(s.synonymEn),
        translationUk: String(s.translationUk || ''),
        frequencyLabel: String(s.frequencyLabel || 'Інколи'),
        nuanceUk: String(s.nuanceUk || ''),
      });
    }

    res.status(201).json(created);
  } catch (err) {
    console.error('Error in POST /api/words:', err);
    res.status(500).json({ error: 'Не вдалося зберегти слово' });
  }
});

app.delete('/api/words/clear', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db.delete(words).where(eq(words.userId, userId));
    res.json({ ok: true });
  } catch (err) {
    console.error('Error in DELETE /api/words/clear:', err);
    res.status(500).json({ error: 'Не вдалося очистити словник' });
  }
});

app.post('/api/words/bulk-delete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map((x: unknown) => Number(x)).filter((n: number) => Number.isFinite(n) && n > 0)
      : [];
    if (ids.length > 0) {
      await db.delete(words).where(and(eq(words.userId, userId), inArray(words.id, ids)));
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Error in POST /api/words/bulk-delete:', err);
    res.status(500).json({ error: 'Не вдалося видалити вибрані слова' });
  }
});

app.patch('/api/words/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const wordId = Number(req.params.id);
    const b = req.body || {};

    const existing = await db
      .select()
      .from(words)
      .where(and(eq(words.id, wordId), eq(words.userId, userId)));
    if (!existing[0]) return res.status(404).json({ error: 'Слово не знайдено' });

    const updates: Record<string, unknown> = { needsReview: false };
    if (typeof b.en === 'string' && b.en.trim()) updates.en = b.en.trim();
    if (typeof b.uk === 'string' && b.uk.trim()) updates.uk = b.uk.trim();
    if (typeof b.whereFound === 'string') updates.whereFound = b.whereFound.trim();
    if (typeof b.ipa === 'string') updates.ipa = b.ipa.trim();
    updates.readingUk = '';
    if (typeof b.partOfSpeech === 'string') updates.partOfSpeech = b.partOfSpeech.trim();
    if (typeof b.register === 'string') updates.register = b.register;
    if (typeof b.spokenUsage === 'string') updates.spokenUsage = b.spokenUsage;
    if (typeof b.frequencyLabel === 'string') updates.frequencyLabel = b.frequencyLabel;
    if (typeof b.status === 'string') updates.status = b.status;
    if (Array.isArray(b.examplesJson)) updates.examplesJson = b.examplesJson;
    if (Array.isArray(b.collocationsJson)) updates.collocationsJson = b.collocationsJson;
    if (Array.isArray(b.antonymsJson)) updates.antonymsJson = b.antonymsJson;
    if (Array.isArray(b.similarMistakesJson)) updates.similarMistakesJson = b.similarMistakesJson;

    const [updated] = await db
      .update(words)
      .set(updates)
      .where(and(eq(words.id, wordId), eq(words.userId, userId)))
      .returning();

    if (Array.isArray(b.categories)) {
      await db.delete(wordCategories).where(eq(wordCategories.wordId, wordId));
      for (const c of b.categories) {
        if (!c?.name || !c?.type) continue;
        let [catRow] = await db
          .select()
          .from(categories)
          .where(and(eq(categories.name, c.name), eq(categories.type, c.type)));
        if (!catRow) {
          [catRow] = await db
            .insert(categories)
            .values({ userId, name: c.name, type: c.type })
            .returning();
        }
        await db.insert(wordCategories).values({ wordId, categoryId: catRow.id });
      }
    }

    res.json(updated);
  } catch (err) {
    console.error('Error in PATCH /api/words/:id:', err);
    res.status(500).json({ error: 'Не вдалося оновити слово' });
  }
});

app.delete('/api/words/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const wordId = Number(req.params.id);
    await db.delete(words).where(and(eq(words.id, wordId), eq(words.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Error in DELETE /api/words/:id:', err);
    res.status(500).json({ error: 'Не вдалося видалити слово' });
  }
});

app.get('/api/words/export-csv', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db.select().from(words).where(eq(words.userId, userId));
    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };
    const header = ['en', 'uk', 'ipa', 'partOfSpeech', 'frequencyLabel', 'register', 'status', 'whereFound'].join(',');
    const lines = rows.map((w) =>
      [w.en, w.uk, w.ipa, w.partOfSpeech, w.frequencyLabel, w.register, w.status, w.whereFound]
        .map(escapeCsv)
        .join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="dictionary.csv"');
    res.send([header, ...lines].join('\n'));
  } catch (err) {
    console.error('CSV export error:', err);
    res.status(500).json({ error: 'Помилка експорту CSV' });
  }
});

app.post('/api/words/import-csv', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const csvText = String(req.body?.csv || '');
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return res.status(400).json({ error: 'Порожній CSV' });

    const existingWords = await db.select().from(words).where(eq(words.userId, userId));
    const existingSet = new Set(existingWords.map((w) => w.en.toLowerCase()));

    let importedCount = 0;
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i]
        .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
        .map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim());
      if (i === 0 && cols[0]?.toLowerCase() === 'en') continue;
      const en = cols[0];
      const uk = cols[1];
      if (!en || !uk || existingSet.has(en.toLowerCase())) continue;

      const [created] = await db
        .insert(words)
        .values({
          userId,
          en,
          uk,
          ipa: cols[2] || null,
          readingUk: '',
          partOfSpeech: cols[3] || null,
          frequencyLabel: cols[4] || 'Інколи',
          register: cols[5] || 'нейтральне',
          status: cols[6] || 'нове',
          whereFound: cols[7] || null,
          dataSource: 'manual',
          correctDaysJson: [],
          recentErrorDatesJson: [],
        })
        .returning();

      await db.insert(cards).values({
        userId,
        wordId: created.id,
        ...createNewDbCardData(),
      });
      existingSet.add(en.toLowerCase());
      importedCount += 1;
    }

    res.json({ importedCount });
  } catch (err) {
    console.error('CSV import error:', err);
    res.status(500).json({ error: 'Помилка імпорту CSV' });
  }
});

// Due flashcards & FSRS review (ONLY user's manually added words)
app.get('/api/cards/due', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const now = new Date();
    const userWords = await db.select().from(words).where(eq(words.userId, userId));
    const userCards = await db.select().from(cards).where(eq(cards.userId, userId));
    const allSyns = await db.select().from(synonyms);
    const cardByWord = new Map(userCards.map((c) => [c.wordId, c]));

    const dueList = userWords
      .map((w) => ({
        word: {
          ...attachReadablePhonetics(w),
          synonyms: allSyns.filter((s) => s.wordId === w.id),
        },
        card: cardByWord.get(w.id),
      }))
      .filter((item) => item.card && new Date(item.card.due) <= now)
      .sort((a, b) => {
        if (a.word.status === 'не знаю' && b.word.status !== 'не знаю') return -1;
        if (b.word.status === 'не знаю' && a.word.status !== 'не знаю') return 1;
        return new Date(a.card!.due).getTime() - new Date(b.card!.due).getTime();
      });

    res.json(dueList.slice(0, 35));
  } catch (err) {
    console.error('Error in GET /api/cards/due:', err);
    res.status(500).json({ error: 'Не вдалося завантажити картки для повторення' });
  }
});

app.post('/api/cards/:wordId/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const wordId = Number(req.params.wordId);
    const rating = Number(req.body?.rating) as 1 | 2 | 3 | 4;
    if (![1, 2, 3, 4].includes(rating)) {
      return res.status(400).json({ error: 'Оцінка має бути від 1 до 4' });
    }

    const [word] = await db
      .select()
      .from(words)
      .where(and(eq(words.id, wordId), eq(words.userId, userId)));
    const [card] = await db
      .select()
      .from(cards)
      .where(and(eq(cards.wordId, wordId), eq(cards.userId, userId)));

    if (!word || !card) return res.status(404).json({ error: 'Картку не знайдено' });

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    const retention = user?.adaptiveSettingsJson?.requestRetention ?? 0.9;

    const nextCard = scheduleFsrsReview(card, rating, retention);
    const [updatedCard] = await db
      .update(cards)
      .set(nextCard)
      .where(eq(cards.id, card.id))
      .returning();

    await db.insert(reviews).values({ userId, wordId, rating });

    const isCorrect = rating >= 2;
    await db.insert(attempts).values({
      userId,
      wordId,
      exerciseType: 'flashcard',
      userAnswer: String(rating),
      isCorrect,
    });

    const nextStatusInfo = computeNextWordStatus({
      currentStatus: word.status,
      isCorrect,
      scheduledDays: nextCard.scheduledDays,
      correctDays: word.correctDaysJson || [],
      sentenceSuccessCount: word.sentenceSuccessCount,
      recentErrorDates: word.recentErrorDatesJson || [],
    });

    const [updatedWord] = await db
      .update(words)
      .set({
        status: nextStatusInfo.status,
        correctDaysJson: nextStatusInfo.correctDays,
        recentErrorDatesJson: nextStatusInfo.recentErrorDates,
      })
      .where(eq(words.id, wordId))
      .returning();

    res.json({ card: updatedCard, word: updatedWord });
  } catch (err) {
    console.error('Error in POST /api/cards/:wordId/review:', err);
    res.status(500).json({ error: 'Помилка збереження повторення' });
  }
});

// ---------------- B2 -> C1 WEEKLY LESSONS (NO AUTO WORD ADDING) ----------------

app.get('/api/lessons', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureLessonsSeeded();
    const userId = req.dbUserId!;
    const allLessons = await db.select().from(lessons).orderBy(asc(lessons.orderNum));
    const progressRows = await db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, userId));
    const progressMap = new Map(progressRows.map((p) => [p.lessonId, p]));

    const result = allLessons.map((lesson) => {
      const prog = progressMap.get(lesson.id) || null;
      return {
        ...lesson,
        progress: prog,
        completed: Boolean(prog?.completedAt),
        locked: false,
      };
    });

    res.json(result);
  } catch (err) {
    console.error('Error in GET /api/lessons:', err);
    res.status(500).json({ error: 'Не вдалося завантажити тижневі теми' });
  }
});

app.post('/api/lessons/:id/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const lessonId = Number(req.params.id);

    const existing = await db
      .select()
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)));

    const steps = {
      review: true,
      grammar: true,
      words: true,
      exercises: true,
      translation: true,
      dialogue: true,
    };

    let updatedProg;
    if (existing[0]) {
      [updatedProg] = await db
        .update(lessonProgress)
        .set({
          stepsCompletedJson: steps,
          completedAt: new Date(),
          accuracy: typeof req.body?.accuracy === 'number' ? req.body.accuracy : 92,
        })
        .where(eq(lessonProgress.id, existing[0].id))
        .returning();
    } else {
      [updatedProg] = await db
        .insert(lessonProgress)
        .values({
          userId,
          lessonId,
          stepsCompletedJson: steps,
          completedAt: new Date(),
          accuracy: typeof req.body?.accuracy === 'number' ? req.body.accuracy : 92,
        })
        .returning();
    }

    const today = getKyivToday();
    const plan = await getOrCreateTodayPlan(userId, today);
    await db
      .update(dailyPlans)
      .set({ englishDone: true, updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id));

    res.json({ progress: updatedProg, englishDone: true });
  } catch (err) {
    console.error('Error in POST /api/lessons/:id/complete:', err);
    res.status(500).json({ error: 'Не вдалося завершити тему тижня' });
  }
});

// ---------------- EXERCISES, TRANSLATION CHECK & MISTAKES ----------------

app.post('/api/exercises/attempt', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const wordId = typeof b.wordId === 'number' && b.wordId > 0 ? b.wordId : null;
    const isCorrect = Boolean(b.isCorrect);
    const exerciseType = String(b.exerciseType || 'word_drill');

    await db.insert(attempts).values({
      userId,
      wordId,
      exerciseType,
      userAnswer: String(b.userAnswer || ''),
      isCorrect,
    });

    if (wordId) {
      const [word] = await db
        .select()
        .from(words)
        .where(and(eq(words.id, wordId), eq(words.userId, userId)));
      const [card] = await db
        .select()
        .from(cards)
        .where(and(eq(cards.wordId, wordId), eq(cards.userId, userId)));
      if (word) {
        const nextStatusInfo = computeNextWordStatus({
          currentStatus: word.status,
          isCorrect,
          scheduledDays: card?.scheduledDays ?? 0,
          correctDays: word.correctDaysJson || [],
          sentenceSuccessCount: word.sentenceSuccessCount,
          recentErrorDates: word.recentErrorDatesJson || [],
        });
        await db
          .update(words)
          .set({
            status: nextStatusInfo.status,
            correctDaysJson: nextStatusInfo.correctDays,
            recentErrorDatesJson: nextStatusInfo.recentErrorDates,
          })
          .where(eq(words.id, wordId));
      }
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Error in POST /api/exercises/attempt:', err);
    res.status(500).json({ error: 'Помилка збереження спроби' });
  }
});

app.post('/api/exercises/check-sentence', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const result = await evaluateFreeSentenceOrContext({
      mode: b.mode || 'own_sentence',
      targetWord: String(b.targetWord || ''),
      promptText: String(b.promptText || ''),
      userAnswer: String(b.userAnswer || ''),
      level: 'B2→C1',
      userKey: String(userId),
      dateStr: getKyivToday(),
    });
    res.json(result);
  } catch (err) {
    console.error('Error in check-sentence:', err);
    res.status(500).json({ error: 'Помилка перевірки речення' });
  }
});

app.get('/api/english/daily-pack', requireAuth, async (req: AuthRequest, res) => {
  try {
    const pack = await getDailyEnglishPackForUser(req.dbUserId!);
    res.json(pack);
  } catch (err) {
    console.error('Error in GET /api/english/daily-pack:', err);
    res.status(500).json({ error: 'Не вдалося завантажити слова дня' });
  }
});

app.post('/api/exercises/generate-passage', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const direction = req.body?.direction === 'en_to_uk' ? 'en_to_uk' : 'uk_to_en';
    const pack = await getDailyEnglishPackForUser(userId);
    const topic = String(
      req.body?.topic ||
        pack.latestTutorFeedback?.nextLessonTopicUk ||
        'мікс часів, дебати та щось нове'
    );

    const newPairs = pack.newWords.map((w) => ({ en: w.en, uk: w.uk }));
    const reviewPairs = pack.reviewWords.slice(0, 6).map((w) => ({ en: w.en, uk: w.uk }));

    if (direction === 'uk_to_en') {
      const passage = await generateUkPassageForTranslation({
        newWords: newPairs,
        reviewWords: reviewPairs,
        level: 'B2→C1',
        topic,
        tutorNextTopicUk: pack.latestTutorFeedback?.nextLessonTopicUk || null,
        tutorRules: pack.latestTutorFeedback?.rulesJson || null,
        userKey: String(userId),
        dateStr: getKyivToday(),
      });
      return res.json(passage);
    } else {
      const passage = await generateReversePassageEn({
        words: [...newPairs, ...reviewPairs],
        level: 'B2→C1',
        topic,
        userKey: String(userId),
        dateStr: getKyivToday(),
      });
      return res.json(passage);
    }
  } catch (err) {
    console.error('Error in generate-passage:', err);
    res.status(500).json({ error: 'Не вдалося згенерувати текст' });
  }
});

app.post('/api/exercises/generate-question-drill', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const pack = await getDailyEnglishPackForUser(userId);
    const wordsForQ = [...pack.newWords, ...pack.reviewWords.slice(0, 6)].map((w) => ({
      en: w.en,
      uk: w.uk,
    }));
    const result = await generateInterrogativeDrillExercise({
      words: wordsForQ,
      tutorFocusUk: pack.latestTutorFeedback?.nextLessonTopicUk || null,
      tutorRules: pack.latestTutorFeedback?.rulesJson || null,
      userKey: String(userId),
      dateStr: getKyivToday(),
    });
    res.json(result);
  } catch (err) {
    console.error('Error in generate-question-drill:', err);
    res.status(500).json({ error: 'Не вдалося згенерувати питальні речення' });
  }
});

app.post('/api/exercises/check-question', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const promptUk = String(b.promptUk || '').trim();
    const idealEn = String(b.idealEn || '').trim();
    const userAnswer = String(b.userAnswer || '').trim();
    if (!promptUk || !userAnswer) {
      return res.status(400).json({ error: 'Введіть свій переклад питання англійською' });
    }
    const result = await checkSingleQuestionOrPhraseTranslation({
      promptUk,
      idealEn,
      userAnswer,
      targetHint: b.grammarFocusUk ? String(b.grammarFocusUk) : undefined,
      mode: 'question',
      userKey: String(userId),
      dateStr: getKyivToday(),
    });

    await db.insert(attempts).values({
      userId,
      exerciseType: 'question_translation',
      userAnswer,
      isCorrect: result.isCorrect,
      feedbackJson: result,
    });

    if (!result.isCorrect) {
      await db.insert(mistakes).values({
        userId,
        originalText: promptUk.slice(0, 220),
        userFragment: userAnswer,
        correction: result.correctedEn,
        explanationUk: result.explanationUk,
        ruleUk: result.ruleUk,
      });
    }

    res.json(result);
  } catch (err) {
    console.error('Error in check-question:', err);
    res.status(500).json({ error: 'Не вдалося перевірити переклад питання' });
  }
});

app.post('/api/exercises/generate-phrase-drill', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const pack = await getDailyEnglishPackForUser(userId);
    const result = await generatePhraseDrillsExercise({
      userPhrases: pack.phrases.map((p) => ({
        en: p.en,
        uk: p.uk,
        ipa: p.ipa,
        readingUk: p.readingUk,
      })),
      tutorFocusUk: pack.latestTutorFeedback?.nextLessonTopicUk || null,
      userKey: String(userId),
      dateStr: getKyivToday(),
    });
    res.json(result);
  } catch (err) {
    console.error('Error in generate-phrase-drill:', err);
    res.status(500).json({ error: 'Не вдалося згенерувати вправи з фраз' });
  }
});

app.post('/api/exercises/check-phrase', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const promptUk = String(b.promptUk || '').trim();
    const idealEn = String(b.idealEn || '').trim();
    const userAnswer = String(b.userAnswer || '').trim();
    const phraseEn = String(b.phraseEn || '').trim();
    if (!promptUk || !userAnswer) {
      return res.status(400).json({ error: 'Введіть речення з цією фразою англійською' });
    }
    const result = await checkSingleQuestionOrPhraseTranslation({
      promptUk,
      idealEn,
      userAnswer,
      targetHint: phraseEn,
      mode: 'phrase',
      userKey: String(userId),
      dateStr: getKyivToday(),
    });

    await db.insert(attempts).values({
      userId,
      exerciseType: 'phrase_drill',
      userAnswer,
      isCorrect: result.isCorrect,
      feedbackJson: result,
    });

    if (!result.isCorrect) {
      await db.insert(mistakes).values({
        userId,
        originalText: `${phraseEn}: ${promptUk}`.slice(0, 220),
        userFragment: userAnswer,
        correction: result.correctedEn,
        explanationUk: result.explanationUk,
        ruleUk: result.ruleUk,
      });
    }

    res.json(result);
  } catch (err) {
    console.error('Error in check-phrase:', err);
    res.status(500).json({ error: 'Не вдалося перевірити вживання фрази' });
  }
});

app.post('/api/exercises/check-translation', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const sourceText = String(req.body?.sourceText || '').trim();
    const userTranslation = String(req.body?.userTranslation || '').trim();
    const direction = req.body?.direction === 'en_to_uk' ? 'en_to_uk' : 'uk_to_en';
    const disagreeReason = req.body?.disagreeReason ? String(req.body.disagreeReason) : undefined;

    if (!sourceText || !userTranslation) {
      return res.status(400).json({ error: 'Введіть текст і переклад для перевірки' });
    }

    const result = await checkTranslationWithAi({
      sourceText,
      userTranslation,
      direction,
      level: 'B2→C1',
      disagreeReason,
      userKey: String(userId),
      dateStr: getKyivToday(),
    });

    const hasSevereError = result.sentences.some((s) => s.status === 'red');
    await db.insert(attempts).values({
      userId,
      exerciseType: direction === 'uk_to_en' ? 'text_translation' : 'reverse_translation',
      userAnswer: userTranslation,
      isCorrect: !hasSevereError,
      feedbackJson: result,
    });

    if (!disagreeReason) {
      for (const s of result.sentences) {
        if (s.status === 'yellow' || s.status === 'red') {
          await db.insert(mistakes).values({
            userId,
            originalText: sourceText.slice(0, 220),
            userFragment: s.original,
            correction: s.correction,
            explanationUk: s.explanation_uk,
            ruleUk: s.rule,
          });
        }
      }
    }

    res.json(result);
  } catch (err) {
    console.error('Error in check-translation:', err);
    res.status(500).json({ error: 'Не вдалося перевірити переклад' });
  }
});

app.get('/api/mistakes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db
      .select()
      .from(mistakes)
      .where(eq(mistakes.userId, userId))
      .orderBy(desc(mistakes.createdAt))
      .limit(50);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося завантажити помилки' });
  }
});

app.patch('/api/mistakes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const id = Number(req.params.id);
    const [updated] = await db
      .update(mistakes)
      .set({ resolved: Boolean(req.body?.resolved ?? true) })
      .where(and(eq(mistakes.id, id), eq(mistakes.userId, userId)))
      .returning();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося оновити помилку' });
  }
});

// ---------------- TUTOR FEEDBACK ANALYZER ----------------

app.get('/api/tutor-feedback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db
      .select()
      .from(tutorFeedbacks)
      .where(eq(tutorFeedbacks.userId, userId))
      .orderBy(desc(tutorFeedbacks.createdAt))
      .limit(30);
    res.json(rows);
  } catch (err) {
    console.error('Error in GET /api/tutor-feedback:', err);
    res.status(500).json({ error: 'Не вдалося завантажити фідбеки репетитора' });
  }
});

app.post('/api/tutor-feedback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rawText = String(req.body?.rawText || '').trim();
    if (!rawText) {
      return res.status(400).json({ error: 'Вставте текст фідбеку від репетитора' });
    }
    const result = await analyzeAndApplyTutorFeedback({
      userId,
      rawText,
      source: 'web',
    });
    res.status(201).json(result);
  } catch (err) {
    console.error('Error in POST /api/tutor-feedback:', err);
    res.status(500).json({ error: 'Не вдалося проаналізувати фідбек репетитора' });
  }
});

app.delete('/api/tutor-feedback/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db
      .delete(tutorFeedbacks)
      .where(and(eq(tutorFeedbacks.id, Number(req.params.id)), eq(tutorFeedbacks.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося видалити фідбек' });
  }
});

// ---------------- SCREENWRITING (DAILY 5+ PAGES, USER FILM Q&A, RECOMMENDATIONS, STORY IDEAS) ----------------

app.get('/api/screenwriting', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const today = getKyivToday();
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    const watchedFilms = user?.watchedFilmsJson || [];
    const watchedSet = new Set(watchedFilms.map((f) => f.trim().toLowerCase()));

    const analysisNotes = await db
      .select()
      .from(screenplayAnalysisNotes)
      .where(eq(screenplayAnalysisNotes.userId, userId))
      .orderBy(desc(screenplayAnalysisNotes.date), desc(screenplayAnalysisNotes.createdAt))
      .limit(60);

    const ideas = await db
      .select()
      .from(storyIdeas)
      .where(eq(storyIdeas.userId, userId))
      .orderBy(desc(storyIdeas.updatedAt), desc(storyIdeas.createdAt))
      .limit(100);

    const recommendedFilms = RECOMMENDED_FILMS_TO_WATCH.filter(
      (f) => !watchedSet.has(f.title.trim().toLowerCase())
    ).slice(0, 8);

    const todayNotes = analysisNotes.filter((n) => n.date === today);
    const pagesToday = todayNotes.reduce((sum, n) => sum + (Number(n.pagesWritten) || 0), 0);
    const todayPlan = await getOrCreateTodayPlan(userId, today);

    res.json({
      recommendedFilms,
      watchedFilms,
      analysisNotes,
      storyIdeas: ideas,
      todayChecklist: {
        date: today,
        didWriteToday: todayPlan.scriptDone || pagesToday >= 5 || todayNotes.some((n) => n.didWriteToday),
        analyzedAndRead: todayPlan.scriptDone || todayNotes.some((n) => n.analyzedAndRead),
        pagesWritten: pagesToday,
        scriptDone: todayPlan.scriptDone,
      },
    });
  } catch (err) {
    console.error('Error in GET /api/screenwriting:', err);
    res.status(500).json({ error: 'Не вдалося завантажити дані сценаристики' });
  }
});

app.post('/api/screenwriting/watch-film', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const filmTitle = String(req.body?.filmTitle || '').trim();
    if (!filmTitle) {
      return res.status(400).json({ error: 'Вкажіть назву фільму' });
    }
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    const currentWatched = user?.watchedFilmsJson || [];
    const nextWatched = currentWatched.some((f) => f.toLowerCase() === filmTitle.toLowerCase())
      ? currentWatched
      : [...currentWatched, filmTitle];

    await db
      .update(users)
      .set({ watchedFilmsJson: nextWatched })
      .where(eq(users.id, userId));

    const watchedSet = new Set(nextWatched.map((f) => f.trim().toLowerCase()));
    const recommendedFilms = RECOMMENDED_FILMS_TO_WATCH.filter(
      (f) => !watchedSet.has(f.title.trim().toLowerCase())
    ).slice(0, 8);

    res.json({ watchedFilms: nextWatched, recommendedFilms });
  } catch (err) {
    console.error('Error in POST /api/screenwriting/watch-film:', err);
    res.status(500).json({ error: 'Не вдалося оновити список переглянутих фільмів' });
  }
});

app.post('/api/screenwriting/daily-check', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const today = getKyivToday();
    const pagesWritten = Number(req.body?.pagesWritten || 0);
    const didWriteToday = Boolean(req.body?.didWriteToday);
    const analyzedAndRead = Boolean(req.body?.analyzedAndRead);
    const markDone =
      typeof req.body?.done === 'boolean'
        ? req.body.done
        : (didWriteToday && analyzedAndRead && pagesWritten >= 5);

    const plan = await getOrCreateTodayPlan(userId, today);
    const [updated] = await db
      .update(dailyPlans)
      .set({ scriptDone: markDone, updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id))
      .returning();

    res.json({ plan: updated, pagesWritten, didWriteToday, analyzedAndRead });
  } catch (err) {
    console.error('Error in POST /api/screenwriting/daily-check:', err);
    res.status(500).json({ error: 'Не вдалося зберегти чекліст сценаристики' });
  }
});

app.post('/api/screenwriting/analysis-note', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const date = String(b.date || getKyivToday());
    const filmTitle = String(b.filmTitle || '').trim();
    const answersJson =
      b.answersJson && typeof b.answersJson === 'object' ? (b.answersJson as Record<string, string>) : null;
    const rawObservations = String(b.observations || '').trim();
    const builtFromAnswers = answersJson
      ? Object.entries(answersJson)
          .filter(([, v]) => String(v || '').trim())
          .map(([, v]) => String(v).trim())
          .join('\n\n')
      : '';
    const observations = rawObservations || builtFromAnswers;
    const keyTakeaway = b.keyTakeaway ? String(b.keyTakeaway).trim() : null;
    const pagesWritten = Math.max(0, Number(b.pagesWritten || 0));
    const didWriteToday = Boolean(b.didWriteToday ?? pagesWritten >= 5);
    const analyzedAndRead = Boolean(b.analyzedAndRead ?? true);

    if (!filmTitle || (!observations && !keyTakeaway)) {
      return res.status(400).json({ error: 'Вкажіть назву фільму та ваші відповіді чи інсайти' });
    }

    const [created] = await db
      .insert(screenplayAnalysisNotes)
      .values({
        userId,
        filmTitle,
        date,
        observations: observations || keyTakeaway || '',
        keyTakeaway,
        answersJson,
        pagesWritten,
        didWriteToday,
        analyzedAndRead,
      })
      .returning();

    const plan = await getOrCreateTodayPlan(userId, date);
    await db
      .update(dailyPlans)
      .set({ scriptDone: true, updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id));

    await db.insert(notes).values({
      userId,
      date,
      track: 'screenwriting',
      title: `Сценарій: ${filmTitle}${pagesWritten ? ` (${pagesWritten} стор.)` : ''}`,
      content: `${observations}${keyTakeaway ? `\n\nГоловний інсайт: ${keyTakeaway}` : ''}`,
    });

    res.status(201).json(created);
  } catch (err) {
    console.error('Error in POST /api/screenwriting/analysis-note:', err);
    res.status(500).json({ error: 'Не вдалося зберегти розбір сценарію' });
  }
});

app.delete('/api/screenwriting/analysis-note/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db
      .delete(screenplayAnalysisNotes)
      .where(
        and(
          eq(screenplayAnalysisNotes.id, Number(req.params.id)),
          eq(screenplayAnalysisNotes.userId, userId)
        )
      );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося видалити нотатку розбору' });
  }
});

// ---------------- STORY IDEAS ("МОЇ ІДЕЇ") ----------------

app.get('/api/story-ideas', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db
      .select()
      .from(storyIdeas)
      .where(eq(storyIdeas.userId, userId))
      .orderBy(desc(storyIdeas.updatedAt), desc(storyIdeas.createdAt));
    res.json(rows);
  } catch (err) {
    console.error('Error in GET /api/story-ideas:', err);
    res.status(500).json({ error: 'Не вдалося завантажити ідеї' });
  }
});

app.post('/api/story-ideas', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const shortPlot = String(b.shortPlot || '').trim();
    if (!title || !shortPlot) {
      return res.status(400).json({ error: 'Вкажіть назву ідеї та короткий сюжет' });
    }
    const [created] = await db
      .insert(storyIdeas)
      .values({
        userId,
        title,
        shortPlot,
        genreOrFormat: b.genreOrFormat ? String(b.genreOrFormat).trim() : null,
        notes: b.notes ? String(b.notes).trim() : null,
        status: String(b.status || 'нова'),
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    console.error('Error in POST /api/story-ideas:', err);
    res.status(500).json({ error: 'Не вдалося зберегти ідею' });
  }
});

app.patch('/api/story-ideas/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const id = Number(req.params.id);
    const b = req.body || {};
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (typeof b.title === 'string' && b.title.trim()) updates.title = b.title.trim();
    if (typeof b.shortPlot === 'string' && b.shortPlot.trim()) updates.shortPlot = b.shortPlot.trim();
    if (typeof b.genreOrFormat === 'string') updates.genreOrFormat = b.genreOrFormat.trim() || null;
    if (typeof b.notes === 'string') updates.notes = b.notes.trim() || null;
    if (typeof b.status === 'string') updates.status = b.status;

    const [updated] = await db
      .update(storyIdeas)
      .set(updates)
      .where(and(eq(storyIdeas.id, id), eq(storyIdeas.userId, userId)))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Error in PATCH /api/story-ideas/:id:', err);
    res.status(500).json({ error: 'Не вдалося оновити ідею' });
  }
});

app.delete('/api/story-ideas/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db
      .delete(storyIdeas)
      .where(and(eq(storyIdeas.id, Number(req.params.id)), eq(storyIdeas.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Error in DELETE /api/story-ideas/:id:', err);
    res.status(500).json({ error: 'Не вдалося видалити ідею' });
  }
});

// ---------------- GRAMMAR COMPLETION & DEVELOPER WINDOW PROPOSALS ----------------

app.post('/api/grammar/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const ruleId = String(req.body?.ruleId || '').trim();
    if (!ruleId) return res.status(400).json({ error: 'Не вказано правило' });

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    const currentSet = new Set(user?.grammarCompletedIdsJson || []);
    const shouldComplete =
      typeof req.body?.completed === 'boolean' ? req.body.completed : !currentSet.has(ruleId);
    if (shouldComplete) {
      currentSet.add(ruleId);
      const today = getKyivToday();
      const plan = await getOrCreateTodayPlan(userId, today);
      await db
        .update(dailyPlans)
        .set({ englishDone: true, updatedAt: new Date() })
        .where(eq(dailyPlans.id, plan.id));
    } else {
      currentSet.delete(ruleId);
    }
    const nextList = Array.from(currentSet);
    await db
      .update(users)
      .set({ grammarCompletedIdsJson: nextList })
      .where(eq(users.id, userId));
    res.json({ grammarCompletedIdsJson: nextList });
  } catch (err) {
    console.error('Error in POST /api/grammar/complete:', err);
    res.status(500).json({ error: 'Не вдалося оновити прогрес граматики' });
  }
});

app.post('/api/developer/verify', requireAuth, async (req: AuthRequest, res) => {
  const entered = String(req.body?.password || '').trim();
  if (entered !== SERVER_CONFIG.developerPassword) {
    return res.status(403).json({ error: 'Невірний пароль розробника' });
  }
  res.json({ ok: true });
});

app.get('/api/developer/proposals', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    let rows = await db
      .select()
      .from(developerProposals)
      .where(eq(developerProposals.userId, userId))
      .orderBy(desc(developerProposals.createdAt));

    if (rows.length === 0) {
      for (const p of DEFAULT_DEVELOPER_PROPOSALS) {
        await db.insert(developerProposals).values({
          userId,
          title: p.title,
          category: p.category,
          details: p.details,
          source: p.source,
          status: 'pending',
        });
      }
      rows = await db
        .select()
        .from(developerProposals)
        .where(eq(developerProposals.userId, userId))
        .orderBy(desc(developerProposals.createdAt));
    }

    res.json(rows);
  } catch (err) {
    console.error('Error in GET /api/developer/proposals:', err);
    res.status(500).json({ error: 'Не вдалося завантажити пропозиції розробника' });
  }
});

app.post('/api/developer/proposals', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const title = String(req.body?.title || '').trim();
    if (!title) {
      return res.status(400).json({ error: 'Вкажіть назву блоку або правила' });
    }
    const [created] = await db
      .insert(developerProposals)
      .values({
        userId,
        title,
        category: String(req.body?.category || 'Граматика').trim(),
        details: req.body?.details ? String(req.body.details).trim() : null,
        source: String(req.body?.source || 'user'),
        status: 'pending',
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    console.error('Error in POST /api/developer/proposals:', err);
    res.status(500).json({ error: 'Не вдалося зберегти пропозицію' });
  }
});

app.patch('/api/developer/proposals/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const id = Number(req.params.id);
    const b = req.body || {};
    const updates: Record<string, unknown> = {};
    if (typeof b.title === 'string' && b.title.trim()) updates.title = b.title.trim();
    if (typeof b.details === 'string') updates.details = b.details.trim() || null;
    if (b.status === 'pending' || b.status === 'done') updates.status = b.status;

    const [updated] = await db
      .update(developerProposals)
      .set(updates)
      .where(and(eq(developerProposals.id, id), eq(developerProposals.userId, userId)))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Error in PATCH /api/developer/proposals/:id:', err);
    res.status(500).json({ error: 'Не вдалося оновити пропозицію' });
  }
});

app.delete('/api/developer/proposals/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db
      .delete(developerProposals)
      .where(and(eq(developerProposals.id, Number(req.params.id)), eq(developerProposals.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    console.error('Error in DELETE /api/developer/proposals/:id:', err);
    res.status(500).json({ error: 'Не вдалося видалити пропозицію' });
  }
});

// ---------------- NOTES, PROGRESS & BACKUP ----------------

app.get('/api/notes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db
      .select()
      .from(notes)
      .where(eq(notes.userId, userId))
      .orderBy(desc(notes.createdAt))
      .limit(120);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося завантажити нотатки' });
  }
});

app.post('/api/notes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const content = String(req.body?.content || '').trim();
    if (!content) return res.status(400).json({ error: 'Текст нотатки порожній' });
    const [created] = await db
      .insert(notes)
      .values({
        userId,
        date: req.body?.date || getKyivToday(),
        track: req.body?.track || 'general',
        title: req.body?.title ? String(req.body.title).trim() : null,
        content,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося зберегти нотатку' });
  }
});

app.delete('/api/notes/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    await db
      .delete(notes)
      .where(and(eq(notes.id, Number(req.params.id)), eq(notes.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося видалити нотатку' });
  }
});

app.get('/api/progress', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const today = getKyivToday();
    const plans = await db
      .select()
      .from(dailyPlans)
      .where(eq(dailyPlans.userId, userId))
      .orderBy(desc(dailyPlans.date))
      .limit(35);

    const userWords = await db.select().from(words).where(eq(words.userId, userId));
    const userAttempts = await db
      .select()
      .from(attempts)
      .where(eq(attempts.userId, userId))
      .orderBy(desc(attempts.createdAt))
      .limit(200);
    const userLessons = await db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, userId));
    const userDebates = await db
      .select()
      .from(debates)
      .where(eq(debates.userId, userId))
      .orderBy(desc(debates.date))
      .limit(30);
    const userSelfDev = await db
      .select()
      .from(selfDevEntries)
      .where(eq(selfDevEntries.userId, userId))
      .orderBy(desc(selfDevEntries.date))
      .limit(30);
    const userScriptNotes = await db
      .select()
      .from(screenplayAnalysisNotes)
      .where(eq(screenplayAnalysisNotes.userId, userId));
    const userTasks = await db
      .select()
      .from(personalTasks)
      .where(eq(personalTasks.userId, userId));

    const statusCounts = {
      нове: 0,
      'не знаю': 0,
      вчу: 0,
      вивчила: 0,
      знаю: 0,
    };
    for (const w of userWords) {
      const k = w.status as keyof typeof statusCounts;
      if (k in statusCounts) statusCounts[k] += 1;
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);
    const newWordsWeek = userWords.filter(
      (w) => w.createdAt && new Date(w.createdAt) >= sevenDaysAgo
    ).length;

    const byType: Record<string, { total: number; correct: number }> = {};
    for (const a of userAttempts) {
      if (!byType[a.exerciseType]) byType[a.exerciseType] = { total: 0, correct: 0 };
      byType[a.exerciseType].total += 1;
      if (a.isCorrect) byType[a.exerciseType].correct += 1;
    }
    const accuracyByType = Object.entries(byType).map(([type, stats]) => ({
      type,
      total: stats.total,
      accuracy: Math.round((stats.correct / stats.total) * 100),
    }));

    const hardestWords = userWords
      .filter((w) => w.status === 'не знаю' || (w.recentErrorDatesJson?.length ?? 0) > 0)
      .slice(0, 8);

    res.json({
      today,
      plans,
      statusCounts,
      newWordsWeek,
      lessonsCompleted: userLessons.filter((l) => l.completedAt).length,
      accuracyByType,
      hardestWords,
      debates: {
        totalMinutes: userDebates.reduce((s, d) => s + d.durationMinutes, 0),
        sessionsCount: userDebates.length,
        recent: userDebates.slice(0, 6),
      },
      selfDev: {
        entriesCount: userSelfDev.length,
        recent: userSelfDev.slice(0, 6),
      },
      screenwriting: {
        analysesCount: userScriptNotes.length,
      },
      tasksCompleted: userTasks.filter((t) => t.completed).length,
      tasksOpen: userTasks.filter((t) => !t.completed).length,
    });
  } catch (err) {
    console.error('Error in GET /api/progress:', err);
    res.status(500).json({ error: 'Не вдалося завантажити аналітику прогресу' });
  }
});

app.get('/api/backup', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    const userWords = await db.select().from(words).where(eq(words.userId, userId));
    const userTasks = await db.select().from(personalTasks).where(eq(personalTasks.userId, userId));
    const userDebates = await db.select().from(debates).where(eq(debates.userId, userId));
    const userSelfDev = await db.select().from(selfDevEntries).where(eq(selfDevEntries.userId, userId));
    const userScriptNotes = await db
      .select()
      .from(screenplayAnalysisNotes)
      .where(eq(screenplayAnalysisNotes.userId, userId));
    const userNotes = await db.select().from(notes).where(eq(notes.userId, userId));
    const userPlans = await db.select().from(dailyPlans).where(eq(dailyPlans.userId, userId));

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rytm-dnya-backup.json"');
    res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          user,
          words: userWords,
          personalTasks: userTasks,
          debates: userDebates,
          selfDevEntries: userSelfDev,
          screenplayAnalysisNotes: userScriptNotes,
          notes: userNotes,
          dailyPlans: userPlans,
        },
        null,
        2
      )
    );
  } catch (err) {
    console.error('Backup export error:', err);
    res.status(500).json({ error: 'Помилка створення резервної копії' });
  }
});

// ---------------- TELEGRAM SETTINGS, DIGEST & SIMULATION ----------------

app.get('/api/telegram/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    let rows = await db
      .select()
      .from(telegramLinks)
      .where(eq(telegramLinks.userId, userId));
    if (!rows[0]?.telegramUserId && SERVER_CONFIG.telegram.defaultChatId) {
      const [user] = await db.select().from(users).where(eq(users.id, userId));
      const allUsers = await db.select().from(users);
      if (
        user &&
        (allUsers.length === 1 ||
          !SERVER_CONFIG.ownerEmail ||
          user.email.toLowerCase() === SERVER_CONFIG.ownerEmail.toLowerCase())
      ) {
        const linked = await ensureOwnerTelegramLink(userId);
        if (linked) rows = [linked];
      }
    }
    const digestPreview = await buildDailyScheduleAndDeadlinesDigest(userId);
    res.json({
      link: rows[0] || null,
      botUsername: SERVER_CONFIG.telegram.botUsername || 'EngHubRythm_bot',
      webhookConfigured: Boolean(SERVER_CONFIG.telegram.botToken),
      digestPreview,
    });
  } catch (err) {
    res.status(500).json({ error: 'Помилка статусу Telegram' });
  }
});

app.post('/api/telegram/send-digest', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const rows = await db
      .select()
      .from(telegramLinks)
      .where(eq(telegramLinks.userId, userId));
    const link = rows[0];
    const targetChat = link?.telegramUserId || SERVER_CONFIG.telegram.defaultChatId;
    const digest = await buildDailyScheduleAndDeadlinesDigest(userId);

    if (!SERVER_CONFIG.telegram.botToken || !targetChat) {
      return res.json({
        sent: false,
        previewOnly: true,
        digest,
        message: 'Бот ще не підключений токеном на сервері — ось точний текст сповіщення.',
      });
    }

    const ok = await sendTelegramMessage(targetChat, digest);
    res.json({ sent: ok, digest });
  } catch (err) {
    console.error('Error in send-digest:', err);
    res.status(500).json({ error: 'Не вдалося надіслати дайджест у Telegram' });
  }
});

app.post('/api/telegram/link', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const link = await generateTelegramLinkForUser(userId);
    const botUsername = SERVER_CONFIG.telegram.botUsername;
    const deepLink = botUsername ? `https://t.me/${botUsername}?start=${link.linkCode}` : null;
    res.json({ link, deepLink });
  } catch (err) {
    res.status(500).json({ error: 'Не вдалося згенерувати код прив’язки' });
  }
});

app.post('/api/telegram/reminder', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const reminderTime = String(req.body?.reminderTime || '20:00');
    const existing = await db
      .select()
      .from(telegramLinks)
      .where(eq(telegramLinks.userId, userId));
    if (existing[0]) {
      const [updated] = await db
        .update(telegramLinks)
        .set({ reminderTime })
        .where(eq(telegramLinks.id, existing[0].id))
        .returning();
      return res.json(updated);
    }
    const [created] = await db
      .insert(telegramLinks)
      .values({ userId, reminderTime, processedUpdatesJson: [] })
      .returning();
    res.json(created);
  } catch (err) {
    res.status(500).json({ error: 'Помилка збереження часу нагадування' });
  }
});

app.post('/api/telegram/simulate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUserId!;
    const text = String(req.body?.text || '').trim();
    if (!text) return res.status(400).json({ error: 'Введіть повідомлення для бота' });

    let [link] = await db
      .select()
      .from(telegramLinks)
      .where(eq(telegramLinks.userId, userId));
    if (!link || !link.telegramUserId) {
      if (!link) {
        [link] = await db
          .insert(telegramLinks)
          .values({
            userId,
            telegramUserId: `web_${userId}`,
            telegramUsername: 'local_preview',
            connectedAt: new Date(),
            processedUpdatesJson: [],
          })
          .returning();
      } else {
        [link] = await db
          .update(telegramLinks)
          .set({
            telegramUserId: `web_${userId}`,
            telegramUsername: 'local_preview',
            connectedAt: new Date(),
          })
          .where(eq(telegramLinks.id, link.id))
          .returning();
      }
    }

    const numericTgId = Number((link.telegramUserId || '').replace(/\D/g, '')) || userId;
    const result = await handleTelegramWebhookPayload({
      update_id: Date.now(),
      message: {
        chat: { id: numericTgId },
        from: {
          id: numericTgId,
          username: link.telegramUsername || 'student',
        },
        text,
      },
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Помилка симуляції бота' });
  }
});

// Graceful fallback for unexpected database connection errors
app.use('/api', (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : String(err);
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|connection/i.test(message)) {
    return res.status(503).json({
      error: 'База даних тимчасово недоступна.',
      databaseOffline: true,
    });
  }
  next(err);
});

// ---------------- VITE / STATIC SERVING ----------------

async function startServer() {
  const PORT = SERVER_CONFIG.port;

  if (SERVER_CONFIG.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
    // Start Telegram Bot long polling (works without external webhook URL)
    startTelegramBotPolling().catch(console.error);
    // Run Telegram schedule/deadlines reminder check every 60 seconds
    setInterval(() => {
      runScheduledTelegramDigests().catch(console.error);
    }, 60_000);
  });
}

startServer();
