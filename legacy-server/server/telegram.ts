import { db, isDatabaseConfigured } from '../db/index.ts';
import {
  words,
  cards,
  categories,
  wordCategories,
  synonyms,
  telegramLinks,
  personalTasks,
  users,
} from '../db/schema.ts';
import { eq, and, desc, asc } from 'drizzle-orm';
import { enrichWord } from './dictionary.ts';
import { createNewDbCardData } from './fsrsService.ts';
import { getKyivToday } from './wordfreq.ts';
import { SERVER_CONFIG } from './config.ts';
import { DEFAULT_ADAPTIVE_SETTINGS, DEFAULT_SCHEDULE } from '../db/users.ts';
import { analyzeAndApplyTutorFeedback } from './tutorFeedbackService.ts';
import crypto from 'crypto';

type ReplyMarkup =
  | { inline_keyboard: Array<Array<{ text: string; callback_data?: string; url?: string }>> }
  | { keyboard: Array<Array<{ text: string }>>; resize_keyboard: boolean; is_persistent?: boolean };

function getWebAppUrl(): string {
  return (
    SERVER_CONFIG.appUrl ||
    'https://ais-pre-eigc5kdtslc2bg7fj7tsmd-722386284490.europe-west2.run.app'
  );
}

function getWebAppInlineKeyboard(): ReplyMarkup {
  return {
    inline_keyboard: [[{ text: '🚀 Відкрити вебзастосунок «Ритм Дня»', url: getWebAppUrl() }]],
  };
}

const MAIN_REPLY_KEYBOARD: ReplyMarkup = {
  keyboard: [
    [{ text: '📅 Розклад і завдання' }, { text: '🗓 На завтра' }],
    [{ text: '⏰ Усі дедлайни' }, { text: '📚 Мої слова' }],
    [{ text: '📝 Фідбек репетитора' }, { text: '🌐 Відкрити сайт' }],
    [{ text: '➕ Допомога' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

function splitTelegramMessage(text: string, maxLen = 3900): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > maxLen) {
    let splitAt = remaining.lastIndexOf('\n', maxLen);
    if (splitAt < Math.floor(maxLen * 0.4)) {
      splitAt = remaining.lastIndexOf(' ', maxLen);
    }
    if (splitAt <= 0) splitAt = maxLen;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  replyMarkup?: ReplyMarkup
): Promise<boolean> {
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token || !chatId) return false;
  const chunks = splitTelegramMessage(text, 3900);
  let allOk = true;
  for (let i = 0; i < chunks.length; i++) {
    const isLast = i === chunks.length - 1;
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: chunks[i],
          reply_markup: isLast ? replyMarkup : undefined,
        }),
      });
      if (!res.ok) {
        allOk = false;
        const errBody = await res.text().catch(() => '');
        console.error('Telegram sendMessage error:', res.status, errBody);
      }
    } catch (err) {
      allOk = false;
      console.error('Telegram sendMessage failed:', err);
    }
  }
  return allOk;
}

async function answerCallbackQuery(callbackQueryId: string, text?: string) {
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token || !callbackQueryId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callback_query_id: callbackQueryId, text }),
    });
  } catch {
    // ignore
  }
}

export function getKyivTimeString(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Kyiv',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

function addDaysIso(baseIso: string, offsetDays: number): string {
  const d = new Date(`${baseIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function getKyivTomorrow(): string {
  return addDaysIso(getKyivToday(), 1);
}

function formatDeadlineShort(deadlineAt: string): string {
  return deadlineAt.replace('T', ' ');
}

export async function buildDailyScheduleAndDeadlinesDigest(
  userId: number,
  focus: 'all' | 'today' | 'tomorrow' | 'deadlines' = 'all'
): Promise<string> {
  const today = getKyivToday();
  const tomorrow = getKyivTomorrow();

  const [user] = await db.select().from(users).where(eq(users.id, userId));
  const tasks = await db
    .select()
    .from(personalTasks)
    .where(and(eq(personalTasks.userId, userId), eq(personalTasks.completed, false)))
    .orderBy(asc(personalTasks.deadlineAt));

  const todayTasks = tasks.filter((t) => t.scheduledDate === today);
  const tomorrowTasks = tasks.filter((t) => t.scheduledDate === tomorrow);
  const upcomingOther = tasks.filter((t) => t.scheduledDate > tomorrow).slice(0, 8);
  const overdueTasks = tasks.filter((t) => t.scheduledDate < today);

  const lines: string[] = [];

  if (focus === 'tomorrow') {
    lines.push(`🗓 План на завтра (${tomorrow})`, '');
    if (tomorrowTasks.length > 0) {
      for (const t of tomorrowTasks) {
        lines.push(
          `• ${t.title} — Дедлайн: ${formatDeadlineShort(t.deadlineAt)}${t.note ? ` (${t.note})` : ''}`
        );
      }
    } else {
      lines.push('На завтра особистих завдань поки немає.');
      lines.push('Можеш додати прямо тут: «завдання на завтра: ... до 19:00».');
    }
    const schedule = user?.scheduleJson || [];
    if (schedule.length > 0) {
      lines.push('', '🌿 Щоденний ритм:');
      for (const s of schedule) {
        lines.push(`• ${s.time} — ${s.title}`);
      }
    }
    return lines.join('\n').trim();
  }

  if (focus === 'deadlines') {
    lines.push(`⏰ Усі активні завдання й дедлайни (${tasks.length})`, '');
    if (tasks.length === 0) {
      lines.push('Усі завдання виконано або список поки порожній.');
      return lines.join('\n');
    }
    if (overdueTasks.length > 0) {
      lines.push('⚠️ Прострочені:');
      for (const t of overdueTasks) {
        lines.push(`• [${t.scheduledDate}] ${t.title} — Дедлайн: ${formatDeadlineShort(t.deadlineAt)}`);
      }
      lines.push('');
    }
    for (const t of [...todayTasks, ...tomorrowTasks, ...upcomingOther]) {
      lines.push(`• [${t.scheduledDate}] ${t.title} — Дедлайн: ${formatDeadlineShort(t.deadlineAt)}`);
    }
    lines.push('', 'Щоб позначити виконаним, напиши: /done частина назви');
    return lines.join('\n').trim();
  }

  lines.push(`📅 Ритм Дня · Розклад і дедлайни (${today})`, '');

  if (overdueTasks.length > 0) {
    lines.push('⚠️ Прострочені дедлайни (варто закрити найперше):');
    for (const t of overdueTasks) {
      lines.push(`• ${t.title} — Дедлайн: ${formatDeadlineShort(t.deadlineAt)}`);
    }
    lines.push('');
  }

  if (todayTasks.length > 0) {
    lines.push(`📌 Сьогодні (${today}) ти маєш зробити:`);
    for (const t of todayTasks) {
      lines.push(
        `• ${t.title} — Дедлайн: ${formatDeadlineShort(t.deadlineAt)}${t.note ? ` (${t.note})` : ''}`
      );
    }
    lines.push('');
  } else {
    lines.push(`📌 На сьогодні (${today}) відкритих особистих завдань немає.`, '');
  }

  if (tomorrowTasks.length > 0) {
    lines.push(`🗓 Завтра (${tomorrow}) заплановано:`);
    for (const t of tomorrowTasks) {
      lines.push(
        `• ${t.title} — Дедлайн: ${formatDeadlineShort(t.deadlineAt)}${t.note ? ` (${t.note})` : ''}`
      );
    }
    lines.push('');
  }

  if (upcomingOther.length > 0 && focus === 'all') {
    lines.push('⏳ Найближчі наступні дедлайни:');
    for (const t of upcomingOther.slice(0, 5)) {
      lines.push(`• [${t.scheduledDate}] ${t.title} — Дедлайн: ${formatDeadlineShort(t.deadlineAt)}`);
    }
    lines.push('');
  }

  const schedule = user?.scheduleJson || [];
  if (schedule.length > 0) {
    lines.push('🌿 Щоденний ритм:');
    for (const s of schedule) {
      lines.push(`• ${s.time} — ${s.title}`);
    }
  }

  lines.push('', `🌐 Відкрити вебзастосунок: ${getWebAppUrl()}`);
  return lines.join('\n').trim();
}

export async function ensureOwnerTelegramLink(userId: number) {
  if (!isDatabaseConfigured) return null;
  const defaultChat = SERVER_CONFIG.telegram.defaultChatId;
  if (!defaultChat) return null;

  const existingForUser = await db
    .select()
    .from(telegramLinks)
    .where(eq(telegramLinks.userId, userId));
  if (existingForUser[0]?.telegramUserId) return existingForUser[0];

  const existingByChat = await db
    .select()
    .from(telegramLinks)
    .where(eq(telegramLinks.telegramUserId, defaultChat));
  if (existingByChat[0]) {
    return existingByChat[0];
  }

  if (existingForUser[0]) {
    const [updated] = await db
      .update(telegramLinks)
      .set({
        telegramUserId: defaultChat,
        telegramUsername: SERVER_CONFIG.telegram.botUsername || null,
        connectedAt: new Date(),
      })
      .where(eq(telegramLinks.id, existingForUser[0].id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(telegramLinks)
    .values({
      userId,
      telegramUserId: defaultChat,
      telegramUsername: SERVER_CONFIG.telegram.botUsername || null,
      connectedAt: new Date(),
      reminderTime: SERVER_CONFIG.telegram.defaultReminderTime || '20:00',
      processedUpdatesJson: [],
    })
    .returning();
  return created;
}

async function resolveOrAutoLinkTelegramUser(tgUserId: string, username?: string) {
  const existing = await db
    .select()
    .from(telegramLinks)
    .where(eq(telegramLinks.telegramUserId, tgUserId));
  if (existing[0]) return existing[0];

  const allowedOwnerChat = SERVER_CONFIG.telegram.defaultChatId;
  if (!allowedOwnerChat || tgUserId !== allowedOwnerChat) {
    return null;
  }

  const allUsers = await db.select().from(users).orderBy(asc(users.id));
  let ownerUser = allUsers.find(
    (u) => SERVER_CONFIG.ownerEmail && u.email.toLowerCase() === SERVER_CONFIG.ownerEmail.toLowerCase()
  );
  if (!ownerUser && allUsers.length === 1) {
    ownerUser = allUsers[0];
  }
  if (!ownerUser) {
    const ownerEmail = SERVER_CONFIG.ownerEmail || 'poimaropolmk@gmail.com';
    const [insertedUser] = await db
      .insert(users)
      .values({
        uid: `tg_pending_${tgUserId}`,
        email: ownerEmail,
        displayName: 'Особистий кабінет',
        englishLevel: 'B2',
        placementTestDone: true,
        scheduleJson: DEFAULT_SCHEDULE,
        adaptiveSettingsJson: DEFAULT_ADAPTIVE_SETTINGS,
      })
      .returning();
    ownerUser = insertedUser;
  }

  if (!ownerUser?.id) {
    return null;
  }

  const existingForOwner = await db
    .select()
    .from(telegramLinks)
    .where(eq(telegramLinks.userId, ownerUser.id));

  if (existingForOwner[0]) {
    const [updated] = await db
      .update(telegramLinks)
      .set({
        telegramUserId: tgUserId,
        telegramUsername: username || existingForOwner[0].telegramUsername || null,
        connectedAt: new Date(),
      })
      .where(eq(telegramLinks.id, existingForOwner[0].id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(telegramLinks)
    .values({
      userId: ownerUser.id,
      telegramUserId: tgUserId,
      telegramUsername: username || null,
      connectedAt: new Date(),
      reminderTime: SERVER_CONFIG.telegram.defaultReminderTime || '20:00',
      processedUpdatesJson: [],
    })
    .returning();
  return created;
}

function detectTrackFromText(
  text: string
): 'english' | 'yoga' | 'debates' | 'self_dev' | 'screenwriting' | 'general' {
  const low = text.toLowerCase();
  if (/англійськ|слов|граматик|артик|прийменник|речен|фраз|репетитор|english/.test(low)) return 'english';
  if (/йог|yoga/.test(low)) return 'yoga';
  if (/дебат|спілкуван|тез/.test(low)) return 'debates';
  if (/сценарі|фільм|сцен|кіно/.test(low)) return 'screenwriting';
  if (/щось\s+нове|відео|саморозвит|інсайт|лекці|подкаст|нотатк/.test(low)) return 'self_dev';
  return 'general';
}

interface ParsedTaskInput {
  title: string;
  scheduledDate: string;
  deadlineAt: string;
  track: 'english' | 'yoga' | 'debates' | 'self_dev' | 'screenwriting' | 'general';
}

function parseNaturalUkrainianTask(rawText: string, today: string): ParsedTaskInput | null {
  let cleaned = rawText.trim();

  // Strict /add format with pipe: "/add 2026-12-01 | Назва | 2026-12-01 19:00"
  if (cleaned.startsWith('/add') || cleaned.startsWith('/task')) {
    cleaned = cleaned.replace(/^\/(add|task)\s*/i, '').trim();
    if (!cleaned) return null;
    if (cleaned.includes('|')) {
      const parts = cleaned.split('|').map((s) => s.trim());
      const hasLeadingDate = /^\d{4}-\d{2}-\d{2}$/.test(parts[0] || '');
      const scheduledDate = hasLeadingDate ? parts[0] : today;
      const title = hasLeadingDate ? parts[1] || '' : parts[0] || '';
      let deadlineRaw = hasLeadingDate ? parts[2] || '' : parts[1] || '';
      if (!deadlineRaw) {
        deadlineRaw = `${scheduledDate}T20:00`;
      } else if (/^\d{1,2}:\d{2}$/.test(deadlineRaw)) {
        deadlineRaw = `${scheduledDate}T${deadlineRaw.padStart(5, '0')}`;
      } else {
        deadlineRaw = deadlineRaw.replace(' ', 'T');
      }
      if (!title) return null;
      return {
        title,
        scheduledDate,
        deadlineAt: deadlineRaw,
        track: detectTrackFromText(title),
      };
    }
  }

  // Strip natural task prefixes
  cleaned = cleaned
    .replace(/^(додати\s+завдання|додай\s+завдання|нове\s+завдання|завдання|задача|треба\s+зробити|зробити|нагадай|нагадування)\s*:?\s*/i, '')
    .trim();

  if (!cleaned) return null;

  let scheduledDate = today;
  let explicitDeadlineDate: string | null = null;
  let explicitTime = '20:00';
  let foundTime = false;

  // Date words
  if (/\bпіслязавтра\b/i.test(cleaned)) {
    scheduledDate = addDaysIso(today, 2);
    cleaned = cleaned.replace(/\b(на\s+)?післязавтра\b/gi, ' ');
  } else if (/\bзавтра\b/i.test(cleaned)) {
    scheduledDate = addDaysIso(today, 1);
    cleaned = cleaned.replace(/\b(на\s+)?завтра\b/gi, ' ');
  } else if (/\bсьогодні\b/i.test(cleaned)) {
    scheduledDate = today;
    cleaned = cleaned.replace(/\b(на\s+)?сьогодні\b/gi, ' ');
  }

  // ISO date YYYY-MM-DD
  const isoMatches = [...cleaned.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)];
  if (isoMatches.length > 0) {
    scheduledDate = isoMatches[0][1];
    explicitDeadlineDate = isoMatches[isoMatches.length - 1][1];
    cleaned = cleaned.replace(/\b(до|на)?\s*\d{4}-\d{2}-\d{2}\b/gi, ' ');
  } else {
    // DD.MM.YYYY or DD.MM
    const dotMatches = [...cleaned.matchAll(/\b(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\b/g)];
    if (dotMatches.length > 0) {
      const m = dotMatches[dotMatches.length - 1];
      const dd = m[1].padStart(2, '0');
      const mm = m[2].padStart(2, '0');
      const yyyy = m[3] || today.slice(0, 4);
      const parsed = `${yyyy}-${mm}-${dd}`;
      scheduledDate = parsed;
      explicitDeadlineDate = parsed;
      cleaned = cleaned.replace(/\b(до|на)?\s*\d{1,2}\.\d{1,2}(?:\.\d{4})?\b/gi, ' ');
    }
  }

  // Time HH:MM (e.g. "до 19:00", "о 18:30", "дедлайн 21:00", or bare "19:00")
  const timeMatch = cleaned.match(/(?:\b(?:до|о|об|на|дедлайн)\s*)?(\d{1,2}):(\d{2})\b/i);
  if (timeMatch) {
    const hh = Number(timeMatch[1]);
    const min = Number(timeMatch[2]);
    if (hh >= 0 && hh <= 23 && min >= 0 && min <= 59) {
      explicitTime = `${String(hh).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      foundTime = true;
      cleaned = cleaned.replace(timeMatch[0], ' ');
    }
  }

  // Time like "до 19" or "до 18 год"
  if (!foundTime) {
    const hourOnlyMatch = cleaned.match(/\b(?:до|о|об)\s+(\d{1,2})(?:\s*(?:год|годин[иа]?))?\b/i);
    if (hourOnlyMatch) {
      const hh = Number(hourOnlyMatch[1]);
      if (hh >= 0 && hh <= 23) {
        explicitTime = `${String(hh).padStart(2, '0')}:00`;
        foundTime = true;
        cleaned = cleaned.replace(hourOnlyMatch[0], ' ');
      }
    }
  }

  // Clean dangling prepositions / connectors
  cleaned = cleaned
    .replace(/[,;]\s*дедлайн\s*:?/gi, ' ')
    .replace(/\bдедлайн\s*:?/gi, ' ')
    .replace(/^[:\-–—,\s]+|[:\-–—,\s]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned) return null;

  const deadlineDate = explicitDeadlineDate || scheduledDate;
  return {
    title: cleaned,
    scheduledDate,
    deadlineAt: `${deadlineDate}T${explicitTime}`,
    track: detectTrackFromText(cleaned),
  };
}

function looksLikeNaturalTaskMessage(text: string): boolean {
  const low = text.toLowerCase().trim();
  if (/^\/(add|task)\b/.test(low)) return true;
  if (/^(завдання|задача|додати\s+завдання|додай\s+завдання|треба\s+зробити|зробити|нагадай|нагадування)\b/.test(low)) {
    return true;
  }
  // Has Cyrillic AND either a deadline keyword or explicit time/date
  const hasCyrillic = /[а-яіїєґ]/i.test(text);
  const hasWordPairDash = /^.+?\s*[-–—]\s*.+$/.test(text) && /^[a-zA-Z\s'-]+$/.test(text.split(/[-–—]/)[0].trim());
  if (hasCyrillic && !hasWordPairDash) {
    if (/\b(дедлайн|до\s+\d{1,2}(:\d{2})?|сьогодні|завтра|післязавтра|\d{1,2}\.\d{1,2})\b/i.test(low)) {
      return true;
    }
  }
  return false;
}

function looksLikeTutorFeedbackMessage(text: string): boolean {
  const trimmed = text.trim();
  const low = trimmed.toLowerCase();
  if (/^(\/feedback|фідбек|репетитор|відгук|feedback)\b[:\s]/i.test(low)) return true;
  if (/^(\/feedback|фідбек|репетитор)\s+/i.test(low)) return true;
  if (trimmed.startsWith('/')) return false;
  if (looksLikeNaturalTaskMessage(trimmed)) return false;
  if (/^(слово|слова)\s*:/i.test(low)) return false;

  const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
  const allWordPairs = lines.every((l) => /^[a-zA-Z0-9\s'’.-]+\s*[-–—]\s*.+$/.test(l));
  if (allWordPairs) return false;

  // Long multi-word / multi-sentence message (e.g., forwarded tutor feedback in EN/UK)
  const wordCount = trimmed.split(/\s+/).length;
  return trimmed.length >= 60 && wordCount >= 9;
}

const HELP_MESSAGE = [
  '👋 Привіт! Я твій бот «Ритм Дня» (@EngHubRythm_bot).',
  '',
  `🌐 Посилання на вебзастосунок: ${getWebAppUrl()}`,
  '• Команда /web або кнопка «🌐 Відкрити сайт» — швидкий перехід у застосунок.',
  '',
  '📝 Фідбек від репетитора (.md / текст):',
  '• Просто надішли сюди .md / .txt файл або текст фідбеку репетитора (або «фідбек: ...»).',
  '• Я автоматично зберу нові слова з IPA, правила тижня й повідомлю, скільки опрацьовано.',
  '',
  '📌 Як додати завдання з дедлайном:',
  '• завдання: розібрати 5 фраз з англійської до 19:00',
  '• завдання на завтра: підготувати тези дебатів до 18:30',
  '• /add 2026-12-05 | Назва завдання | 2026-12-05 20:00',
  '',
  '📅 Розклад, завдання й дедлайни:',
  '• /today або «розклад» — план на сьогодні і дедлайни',
  '• /tomorrow або «завтра» — план на завтра',
  '• /deadlines або «дедлайни» — усі активні дедлайни',
  '• /done назва — позначити завдання виконаним',
  '',
  '📚 Додати слово у словник:',
  '• resilient - стійкий (одразу додає англійську IPA-транскрипцію та приклади)',
  '• /list — останні 10 слів · /undo — скасувати останнє',
].join('\n');

export async function runScheduledTelegramDigests(): Promise<void> {
  if (!isDatabaseConfigured || !SERVER_CONFIG.telegram.botToken) return;
  try {
    const today = getKyivToday();
    const nowTime = getKyivTimeString();
    const links = await db.select().from(telegramLinks);

    for (const link of links) {
      const targetChat = link.telegramUserId || SERVER_CONFIG.telegram.defaultChatId;
      if (!targetChat) continue;
      if (link.lastDigestSentDate === today) continue;
      const reminder = link.reminderTime || SERVER_CONFIG.telegram.defaultReminderTime || '20:00';
      if (nowTime >= reminder) {
        const digest = await buildDailyScheduleAndDeadlinesDigest(link.userId, 'all');
        const sent = await sendTelegramMessage(targetChat, digest, MAIN_REPLY_KEYBOARD);
        if (sent) {
          await db
            .update(telegramLinks)
            .set({ lastDigestSentDate: today })
            .where(eq(telegramLinks.id, link.id));
        }
      }
    }
  } catch (err) {
    console.error('Telegram digest scheduler error:', err);
  }
}

export async function generateTelegramLinkForUser(userId: number) {
  const code = crypto.randomBytes(6).toString('hex');
  const existing = await db
    .select()
    .from(telegramLinks)
    .where(eq(telegramLinks.userId, userId));

  if (existing[0]) {
    const updated = await db
      .update(telegramLinks)
      .set({ linkCode: code })
      .where(eq(telegramLinks.userId, userId))
      .returning();
    return updated[0];
  }

  const inserted = await db
    .insert(telegramLinks)
    .values({
      userId,
      linkCode: code,
      processedUpdatesJson: [],
    })
    .returning();
  return inserted[0];
}

async function downloadTelegramDocText(docInfo?: {
  file_id?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}): Promise<{ fileName: string; content: string } | null> {
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token || !docInfo?.file_id) return null;
  if (docInfo.file_size && docInfo.file_size > 512 * 1024) return null;
  const fileName = String(docInfo.file_name || 'file.txt').trim();
  if (!/\.(md|markdown|txt|csv|log)$/i.test(fileName) && !(docInfo.mime_type || '').startsWith('text/')) {
    return null;
  }
  try {
    const gf = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(docInfo.file_id)}`);
    if (!gf.ok) return null;
    const data = (await gf.json()) as { ok?: boolean; result?: { file_path?: string } };
    const fp = data.result?.file_path;
    if (!fp || fp.includes('..') || !/^[a-zA-Z0-9_./-]+$/.test(fp)) return null;
    const fileRes = await fetch(`https://api.telegram.org/file/bot${token}/${fp}`);
    if (!fileRes.ok) return null;
    return { fileName, content: (await fileRes.text()).slice(0, 200_000) };
  } catch {
    return null;
  }
}

export async function handleTelegramWebhookPayload(payload: {
  update_id?: number;
  message?: {
    chat?: { id: number };
    from?: { id: number; username?: string };
    text?: string;
    caption?: string;
    document?: {
      file_id?: string;
      file_name?: string;
      mime_type?: string;
      file_size?: number;
    };
  };
  callback_query?: {
    id: string;
    from?: { id: number };
    data?: string;
    message?: { chat?: { id: number } };
  };
}): Promise<{ ok: boolean; replies: string[] }> {
  const replies: string[] = [];

  if (!isDatabaseConfigured) {
    const rawMsg = payload.message;
    const rawChatId = String(rawMsg?.chat?.id || rawMsg?.from?.id || '').trim();
    const rawText = String(rawMsg?.text || rawMsg?.caption || '').trim();
    const low = rawText.toLowerCase();
    if (
      rawChatId &&
      (rawText.startsWith('/start') ||
        rawText === '/help' ||
        low === 'допомога' ||
        rawText === '➕ Допомога')
    ) {
      replies.push(HELP_MESSAGE);
      await sendTelegramMessage(rawChatId, HELP_MESSAGE, MAIN_REPLY_KEYBOARD);
      await sendTelegramMessage(
        rawChatId,
        '🌐 Натисни кнопку нижче, щоб одразу увійти у вебзастосунок «Ритм Дня»:',
        getWebAppInlineKeyboard()
      );
    } else if (
      rawChatId &&
      (rawText === '/web' ||
        rawText === '/app' ||
        rawText === '/site' ||
        rawText === '🌐 Відкрити сайт' ||
        /^(сайт|відкрити\s+сайт|вебзастосунок|застосунок|посилання)$/i.test(low))
    ) {
      const webMsg = `🌐 Посилання для входу у вебзастосунок «Ритм Дня»:\n${getWebAppUrl()}`;
      replies.push(webMsg);
      await sendTelegramMessage(rawChatId, webMsg, getWebAppInlineKeyboard());
    } else if (payload.callback_query?.id) {
      await answerCallbackQuery(
        payload.callback_query.id,
        'Відкрий вебзастосунок для синхронізації'
      );
    }
    return { ok: true, replies };
  }

  if (payload.callback_query?.data && payload.callback_query.from?.id) {
    const tgUserId = String(payload.callback_query.from.id);
    const chatId = String(payload.callback_query.message?.chat?.id || tgUserId);
    const link = await resolveOrAutoLinkTelegramUser(tgUserId);
    if (!link) {
      await answerCallbackQuery(payload.callback_query.id, 'Акаунт не прив’язано');
      return { ok: true, replies: ['Акаунт не прив’язано.'] };
    }

    const [action, idStr] = payload.callback_query.data.split(':');
    const entityId = Number(idStr);
    if (action === 'task_done' && entityId) {
      await db
        .update(personalTasks)
        .set({ completed: true })
        .where(and(eq(personalTasks.id, entityId), eq(personalTasks.userId, link.userId)));
      const msg = '✅ Завдання позначено як виконане!';
      replies.push(msg);
      await answerCallbackQuery(payload.callback_query.id, 'Виконано ✓');
      await sendTelegramMessage(chatId, msg);
    } else if (action === 'task_del' && entityId) {
      await db
        .delete(personalTasks)
        .where(and(eq(personalTasks.id, entityId), eq(personalTasks.userId, link.userId)));
      const msg = '🗑 Завдання видалено.';
      replies.push(msg);
      await answerCallbackQuery(payload.callback_query.id, 'Видалено');
      await sendTelegramMessage(chatId, msg);
    } else if (action === 'delete' && entityId) {
      await db
        .delete(words)
        .where(and(eq(words.id, entityId), eq(words.userId, link.userId)));
      const msg = 'Слово видалено зі словника.';
      replies.push(msg);
      await answerCallbackQuery(payload.callback_query.id, 'Видалено');
      await sendTelegramMessage(chatId, msg);
    } else if (action === 'edit' && entityId) {
      const msg =
        'Щоб змінити переклад, відредагуйте картку у вкладці «Словник» на сайті.';
      replies.push(msg);
      await answerCallbackQuery(payload.callback_query.id);
      await sendTelegramMessage(chatId, msg);
    }
    return { ok: true, replies };
  }

  const message = payload.message;
  if ((!message?.text && !message?.document) || !message.from?.id) {
    return { ok: true, replies };
  }

  const tgUserId = String(message.from.id);
  const chatId = String(message.chat?.id || tgUserId);
  let docDownloaded: { fileName: string; content: string } | null = null;
  if (message.document) {
    docDownloaded = await downloadTelegramDocText(message.document);
  }
  const text = (docDownloaded ? `фідбек: ${docDownloaded.content}` : message.text || message.caption || '').trim();
  if (!text) {
    const msg = 'Файл прочитати не вдалося: підтримуються текстові файли .md, .txt, .csv до 512 КБ.';
    replies.push(msg);
    await sendTelegramMessage(chatId, msg);
    return { ok: true, replies };
  }
  const lowText = text.toLowerCase();
  const updateIdStr = payload.update_id ? String(payload.update_id) : null;

  if (text.startsWith('/start')) {
    const parts = text.split(/\s+/);
    const code = parts[1];
    if (code) {
      const codeRows = await db
        .select()
        .from(telegramLinks)
        .where(eq(telegramLinks.linkCode, code));
      if (!codeRows[0]) {
        const msg = 'Одноразовий код не знайдено або він застарів. Згенеруйте новий у Налаштуваннях.';
        replies.push(msg);
        await sendTelegramMessage(chatId, msg);
        return { ok: true, replies };
      }
      await db
        .update(telegramLinks)
        .set({
          telegramUserId: tgUserId,
          telegramUsername: message.from.username || null,
          connectedAt: new Date(),
          linkCode: null,
        })
        .where(eq(telegramLinks.id, codeRows[0].id));
    } else {
      const autoLink = await resolveOrAutoLinkTelegramUser(tgUserId, message.from.username);
      if (!autoLink) {
        const msg = 'Натисніть «Підключити Telegram» у Налаштуваннях сайту, щоб отримати код прив’язки.';
        replies.push(msg);
        await sendTelegramMessage(chatId, msg);
        return { ok: true, replies };
      }
    }

    replies.push(HELP_MESSAGE);
    await sendTelegramMessage(chatId, HELP_MESSAGE, MAIN_REPLY_KEYBOARD);
    await sendTelegramMessage(
      chatId,
      '🌐 Натисни кнопку нижче, щоб одразу увійти у вебзастосунок «Ритм Дня»:',
      getWebAppInlineKeyboard()
    );
    return { ok: true, replies };
  }

  const link = await resolveOrAutoLinkTelegramUser(tgUserId, message.from.username);
  if (!link) {
    const msg = 'Доступ заборонено: спершу прив’яжіть Telegram на сайті у вкладці Налаштування.';
    replies.push(msg);
    await sendTelegramMessage(chatId, msg);
    return { ok: false, replies };
  }

  const processed = link.processedUpdatesJson || [];
  if (updateIdStr && processed.includes(updateIdStr)) {
    return { ok: true, replies: [] };
  }
  if (updateIdStr) {
    await db
      .update(telegramLinks)
      .set({ processedUpdatesJson: [...processed.slice(-99), updateIdStr] })
      .where(eq(telegramLinks.id, link.id));
  }

  // Web App direct link / button
  if (
    text === '/web' ||
    text === '/app' ||
    text === '/site' ||
    text === '🌐 Відкрити сайт' ||
    /^(сайт|відкрити\s+сайт|вебзастосунок|застосунок|посилання)$/i.test(lowText)
  ) {
    const webMsg = `🌐 Посилання для входу у вебзастосунок «Ритм Дня»:\n${getWebAppUrl()}`;
    replies.push(webMsg);
    await sendTelegramMessage(chatId, webMsg, getWebAppInlineKeyboard());
    return { ok: true, replies };
  }

  // Help / How-to
  if (
    text === '/help' ||
    lowText === 'допомога' ||
    text === '➕ Допомога' ||
    text === '➕ Як додати завдання / слово'
  ) {
    replies.push(HELP_MESSAGE);
    await sendTelegramMessage(chatId, HELP_MESSAGE, MAIN_REPLY_KEYBOARD);
    await sendTelegramMessage(
      chatId,
      '🌐 Швидкий перехід у вебзастосунок:',
      getWebAppInlineKeyboard()
    );
    return { ok: true, replies };
  }

  if (text === '📝 Фідбек репетитора') {
    const promptMsg =
      '📝 Надішли або перешли сюди повідомлення з новим фідбеком від репетитора (можна англійською чи українською).\n\nЯ автоматично:\n1) візьму слова й вирази з нового фідбеку (без обмеження кількості і без повторів із попередніх),\n2) створю нові граматичні правила та дрили у стилі репетитора,\n3) додам слова з англійською IPA-транскрипцією в ігри й переклад,\n4) наприкінці точно покажу, скільки слів знайдено й скільки опрацьовано.';
    replies.push(promptMsg);
    await sendTelegramMessage(chatId, promptMsg, MAIN_REPLY_KEYBOARD);
    return { ok: true, replies };
  }

  // Today / Schedule / Tasks for today
  if (
    text === '/today' ||
    text === '/schedule' ||
    text === '📅 Розклад і завдання' ||
    /^(розклад|сьогодні|на сьогодні|план|завдання на сьогодні|що сьогодні|що на сьогодні)$/i.test(
      lowText
    )
  ) {
    const digest = await buildDailyScheduleAndDeadlinesDigest(link.userId, 'today');
    replies.push(digest);
    await sendTelegramMessage(chatId, digest, MAIN_REPLY_KEYBOARD);
    return { ok: true, replies };
  }

  // Tomorrow
  if (
    text === '/tomorrow' ||
    text === '🗓 На завтра' ||
    /^(завтра|на завтра|завдання на завтра|що завтра)$/i.test(lowText)
  ) {
    const digest = await buildDailyScheduleAndDeadlinesDigest(link.userId, 'tomorrow');
    replies.push(digest);
    await sendTelegramMessage(chatId, digest, MAIN_REPLY_KEYBOARD);
    return { ok: true, replies };
  }

  // All deadlines / tasks
  if (
    text === '/deadlines' ||
    text === '⏰ Усі дедлайни' ||
    /^(дедлайни|усі дедлайни|всі дедлайни|усі завдання|всі завдання|завдання)$/i.test(lowText)
  ) {
    const digest = await buildDailyScheduleAndDeadlinesDigest(link.userId, 'deadlines');
    replies.push(digest);
    await sendTelegramMessage(chatId, digest, MAIN_REPLY_KEYBOARD);
    return { ok: true, replies };
  }

  // Complete a task by partial title: "/done тези" or "виконано тези"
  if (/^(\/done|виконано|готово)\s+/i.test(text)) {
    const query = text.replace(/^(\/done|виконано|готово)\s+/i, '').trim().toLowerCase();
    const openTasks = await db
      .select()
      .from(personalTasks)
      .where(and(eq(personalTasks.userId, link.userId), eq(personalTasks.completed, false)))
      .orderBy(asc(personalTasks.deadlineAt));

    const match = openTasks.find((t) => t.title.toLowerCase().includes(query));
    if (!match) {
      const msg = `Не знайшла відкритого завдання за запитом «${query}». Переглянь /deadlines`;
      replies.push(msg);
      await sendTelegramMessage(chatId, msg);
      return { ok: true, replies };
    }
    await db
      .update(personalTasks)
      .set({ completed: true })
      .where(eq(personalTasks.id, match.id));
    const msg = `✅ Позначено виконаним: «${match.title}»`;
    replies.push(msg);
    await sendTelegramMessage(chatId, msg, MAIN_REPLY_KEYBOARD);
    return { ok: true, replies };
  }

  // Tutor Feedback Analyzer (prefixed or natural multi-sentence note)
  if (looksLikeTutorFeedbackMessage(text)) {
    const rawFeedback = text
      .replace(/^(\/feedback|фідбек|репетитор|відгук|feedback)\s*:?\s*/i, '')
      .trim();
    if (!rawFeedback) {
      const msg = 'Напиши або встав текст фідбеку після «фідбек: ...».';
      replies.push(msg);
      await sendTelegramMessage(chatId, msg, MAIN_REPLY_KEYBOARD);
      return { ok: true, replies };
    }

    const result = await analyzeAndApplyTutorFeedback({
      userId: link.userId,
      rawText: rawFeedback,
      source: 'telegram',
    });

    const fb = result.feedback;
    const linesOut: string[] = [
      '🧠 Аналіз нового фідбеку репетитора збережено!',
      '',
      `📌 Короткий висновок: ${fb.summaryUk}`,
      `🎯 Наступний урок: ${fb.nextLessonTopicUk}`,
    ];

    if (result.rules.length > 0) {
      linesOut.push('', '📏 Нові правила за стилем репетитора:');
      for (const rule of result.rules) {
        linesOut.push(`• ${rule.titleUk}`);
        if (rule.wrongEn && rule.wrongEn !== '—') {
          linesOut.push(`  ✗ ${rule.wrongEn} → ✓ ${rule.betterEn}`);
        }
        if (rule.ruleUk) {
          linesOut.push(`  Чому: ${rule.ruleUk}`);
        }
        if (rule.drillEn) {
          linesOut.push(`  Drill: ${rule.drillEn}`);
        }
      }
    }

    if (fb.recommendationsJson && fb.recommendationsJson.length > 0) {
      linesOut.push('', '💡 Рекомендації репетитора:');
      for (const r of fb.recommendationsJson) {
        linesOut.push(`• ${r}`);
      }
    }

    if (result.addedWords.length > 0) {
      linesOut.push('', `✨ Слова й вирази з цього фідбеку (${result.addedWords.length}):`);
      for (const aw of result.addedWords) {
        linesOut.push(
          `• ${aw.en}${aw.ipa ? ` ${aw.ipa}` : ''} — ${aw.uk}${aw.exampleEn ? ` | Приклад: ${aw.exampleEn}` : ''}`
        );
      }
    }

    linesOut.push(
      '',
      `📊 Знайдено у фідбеку: ${result.foundCount} · Опрацьовано (з нового фідбеку, без повтору попередніх): ${result.processedCount}${
        result.skippedPreviousCount > 0
          ? ` (пропущено вже відомих із попередніх: ${result.skippedPreviousCount})`
          : ''
      }.`
    );

    const finalMsg = linesOut.join('\n').trim();
    replies.push(finalMsg);
    await sendTelegramMessage(chatId, finalMsg, MAIN_REPLY_KEYBOARD);
    return { ok: true, replies };
  }

  // Add Task (either /add or natural Ukrainian like "завдання: ... до 19:00")
  if (looksLikeNaturalTaskMessage(text)) {
    const today = getKyivToday();
    const parsed = parseNaturalUkrainianTask(text, today);
    if (!parsed) {
      const msg =
        'Напиши завдання у зручному форматі, наприклад:\n• завдання: розібрати 5 фраз з англійської до 19:00\n• завдання на завтра: тези дебатів до 18:00\n• /add 2026-12-01 | Завдання | 2026-12-01 20:00';
      replies.push(msg);
      await sendTelegramMessage(chatId, msg);
      return { ok: true, replies };
    }

    const [createdTask] = await db
      .insert(personalTasks)
      .values({
        userId: link.userId,
        title: parsed.title,
        track: parsed.track,
        scheduledDate: parsed.scheduledDate,
        deadlineAt: parsed.deadlineAt,
        completed: false,
      })
      .returning();

    if (!createdTask?.id) {
      const msg = 'Не вдалося зберегти завдання у базі даних.';
      replies.push(msg);
      await sendTelegramMessage(chatId, msg);
      return { ok: false, replies };
    }

    const msg = `✅ Завдання додано!\n📌 ${createdTask.title}\n📅 Дата: ${createdTask.scheduledDate}\n⏰ Дедлайн: ${formatDeadlineShort(createdTask.deadlineAt)}`;
    replies.push(msg);
    await sendTelegramMessage(chatId, msg, {
      inline_keyboard: [
        [
          { text: '✅ Виконано', callback_data: `task_done:${createdTask.id}` },
          { text: '🗑 Видалити', callback_data: `task_del:${createdTask.id}` },
        ],
      ],
    });
    return { ok: true, replies };
  }

  if (text === '/list' || text === '📚 Мої слова') {
    const recent = await db
      .select()
      .from(words)
      .where(eq(words.userId, link.userId))
      .orderBy(desc(words.createdAt))
      .limit(10);
    const msg =
      recent.length > 0
        ? 'Останні 10 слів у твоєму словнику:\n' +
          recent.map((w) => `• ${w.en} — ${w.uk} (${w.status})`).join('\n')
        : 'Словник поки порожній. Надішли слово у форматі: resilient - стійкий';
    replies.push(msg);
    await sendTelegramMessage(chatId, msg, MAIN_REPLY_KEYBOARD);
    return { ok: true, replies };
  }

  if (text === '/undo') {
    const last = await db
      .select()
      .from(words)
      .where(eq(words.userId, link.userId))
      .orderBy(desc(words.createdAt))
      .limit(1);
    if (!last[0]) {
      const msg = 'Немає слів для скасування.';
      replies.push(msg);
      await sendTelegramMessage(chatId, msg);
      return { ok: true, replies };
    }
    await db.delete(words).where(eq(words.id, last[0].id));
    const msg = `Скасовано останнє слово: ${last[0].en}`;
    replies.push(msg);
    await sendTelegramMessage(chatId, msg);
    return { ok: true, replies };
  }

  // Dictionary Word Input: "слово: ..." or "en - uk" or English word(s)
  const wordBody = text.replace(/^(слово|слова)\s*:\s*/i, '').trim();
  const lines = wordBody
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 15);

  const today = getKyivToday();

  for (const line of lines) {
    const match = line.match(/^(.+?)\s*[-–—]\s*(.+)$/);
    const enInput = (match ? match[1] : line).trim();
    const ukInput = match ? match[2].trim() : '';

    if (!enInput) continue;

    // If user sent non-English free text without dash & without task keywords, give helpful hint instead of polluting dictionary
    if (!match && !/^[a-zA-Z0-9\s'’.,!?-]+$/.test(enInput)) {
      const msg =
        'Не до кінця зрозуміла запит. Щоб додати завдання з дедлайном, напиши:\n«завдання: назва до 19:00»\nЩоб додати слово у словник:\n«resilient - стійкий»\nАбо натисни «📅 Розклад і завдання» внизу.';
      replies.push(msg);
      await sendTelegramMessage(chatId, msg, MAIN_REPLY_KEYBOARD);
      continue;
    }

    const existingWords = await db
      .select()
      .from(words)
      .where(eq(words.userId, link.userId));
    const dup = existingWords.find((w) => w.en.toLowerCase() === enInput.toLowerCase());
    if (dup) {
      const msg = `Слово «${dup.en}» вже є у словнику (${dup.uk}).`;
      replies.push(msg);
      await sendTelegramMessage(chatId, msg);
      continue;
    }

    const enriched = await enrichWord({
      en: enInput,
      uk: ukInput,
      accent: 'US',
      userKey: `tg:${link.userId}`,
      dateStr: today,
    });

    const finalUk = ukInput || enriched.suggestedTranslationUk || 'потребує перекладу';
    const needsReview = !ukInput;

    const finalReadingUk = '';

    const [created] = await db
      .insert(words)
      .values({
        userId: link.userId,
        en: enriched.enNormalized || enInput,
        uk: finalUk,
        ipa: enriched.ipa,
        readingUk: finalReadingUk,
        audioUrl: enriched.audioUrl,
        partOfSpeech: enriched.partOfSpeech,
        examplesJson: enriched.examples,
        collocationsJson: enriched.collocations,
        antonymsJson: enriched.antonyms,
        similarMistakesJson: enriched.similarMistakes,
        zipfScore: enriched.zipfScore,
        frequencyLabel: enriched.frequencyLabel,
        isNgsl: enriched.isNgsl,
        spokenUsage: enriched.spokenUsage,
        isAiEstimated: enriched.isAiEstimated,
        isIpaAiGenerated: enriched.isIpaAiGenerated,
        needsReview,
        register: enriched.register,
        dataSource: 'telegram',
        status: 'нове',
        correctDaysJson: [],
        recentErrorDatesJson: [],
      })
      .returning();

    if (!created?.id) continue;

    await db.insert(cards).values({
      userId: link.userId,
      wordId: created.id,
      ...createNewDbCardData(),
    });

    for (const cat of enriched.suggestedCategories) {
      let [catRow] = await db
        .select()
        .from(categories)
        .where(and(eq(categories.name, cat.name), eq(categories.type, cat.type)));
      if (!catRow) {
        [catRow] = await db
          .insert(categories)
          .values({ userId: link.userId, name: cat.name, type: cat.type })
          .returning();
      }
      if (catRow?.id) {
        await db.insert(wordCategories).values({ wordId: created.id, categoryId: catRow.id });
      }
    }

    for (const syn of enriched.synonyms) {
      await db.insert(synonyms).values({
        wordId: created.id,
        ...syn,
      });
    }

    const synNames = enriched.synonyms.map((s) => s.synonymEn).join(', ');
    const antNames = (enriched.antonyms || []).join(', ');
    const summary = [
      `✅ Додано в словник: ${created.en} ${created.ipa || ''} — ${created.uk}${needsReview ? ' [перевірити]' : ''}`,
      `Частотність: ${created.frequencyLabel} · Регістр: ${created.register}`,
      enriched.examples[0] ? `Приклад: ${enriched.examples[0].en}` : '',
      synNames ? `Синоніми: ${synNames}` : '',
      antNames ? `Антоніми: ${antNames}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    replies.push(summary);
    await sendTelegramMessage(chatId, summary, {
      inline_keyboard: [
        [
          { text: 'Виправити', callback_data: `edit:${created.id}` },
          { text: 'Видалити', callback_data: `delete:${created.id}` },
        ],
      ],
    });
  }

  return { ok: true, replies };
}

let pollingStarted = false;

export async function startTelegramBotPolling(): Promise<void> {
  const token = SERVER_CONFIG.telegram.botToken;
  if (!token || pollingStarted) return;
  pollingStarted = true;

  try {
    // Ensure webhook does not block getUpdates polling
    await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ drop_pending_updates: false }),
    });

    // Register slash commands menu in Telegram
    await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        commands: [
          { command: 'web', description: 'Відкрити вебзастосунок «Ритм Дня»' },
          { command: 'today', description: 'Розклад і завдання на сьогодні з дедлайнами' },
          { command: 'tomorrow', description: 'План і завдання на завтра' },
          { command: 'deadlines', description: 'Усі активні завдання та дедлайни' },
          { command: 'feedback', description: 'Проаналізувати фідбек від репетитора' },
          { command: 'add', description: 'Додати завдання з дедлайном' },
          { command: 'done', description: 'Позначити завдання виконаним' },
          { command: 'list', description: 'Останні 10 слів у словнику' },
          { command: 'undo', description: 'Видалити останнє додане слово' },
          { command: 'help', description: 'Підказка форматів повідомлень' },
        ],
      }),
    });
  } catch (err) {
    console.error('Telegram bot startup setup warning:', err);
  }

  // In database-offline preview mode, Telegram updates are pulled and persisted
  // by the authenticated client via /api/telegram/proxy/poll-updates into Firestore.
  // Running server-side getUpdates here would both fail on the mock DB and consume updates.
  if (!isDatabaseConfigured) {
    console.log(
      `Telegram bot commands synced for @${SERVER_CONFIG.telegram.botUsername || 'bot'} (client proxy polling active)`
    );
    return;
  }

  let offset = 0;
  let backoffMs = 1500;

  const pollLoop = async () => {
    while (true) {
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&timeout=25&allowed_updates=${encodeURIComponent(
            JSON.stringify(['message', 'callback_query'])
          )}`
        );
        if (!res.ok) {
          await new Promise((r) => setTimeout(r, backoffMs));
          backoffMs = Math.min(backoffMs * 2, 15_000);
          continue;
        }
        backoffMs = 1500;
        const data = (await res.json()) as {
          ok: boolean;
          result?: Array<{
            update_id: number;
            message?: {
              chat?: { id: number };
              from?: { id: number; username?: string };
              text?: string;
              caption?: string;
              document?: {
                file_id?: string;
                file_name?: string;
                mime_type?: string;
                file_size?: number;
              };
            };
            callback_query?: {
              id: string;
              from?: { id: number };
              data?: string;
              message?: { chat?: { id: number } };
            };
          }>;
        };
        if (data.ok && Array.isArray(data.result)) {
          for (const upd of data.result) {
            offset = Math.max(offset, upd.update_id + 1);
            await handleTelegramWebhookPayload(upd).catch((e) =>
              console.error('Telegram update handling error:', e)
            );
          }
        }
      } catch (err) {
        console.error('Telegram polling loop error:', err);
        await new Promise((r) => setTimeout(r, backoffMs));
        backoffMs = Math.min(backoffMs * 2, 15_000);
      }
    }
  };

  console.log(`Telegram bot polling started for @${SERVER_CONFIG.telegram.botUsername || 'bot'}`);
  void pollLoop();
}
