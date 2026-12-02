import type { User } from 'firebase/auth';
import { APP_CONFIG } from '../config/appConfig.ts';
import { auth } from './firebase.ts';
import {
  loadCloudAppState,
  queueCloudAppStateSave,
  flushCloudAppStateSave,
} from './firestoreSync.ts';
import {
  WEEKLY_B2_C1_LESSONS,
  RECOMMENDED_FILMS_TO_WATCH,
  DEFAULT_CUSTOM_SECTIONS,
} from '../data/curriculumData.ts';
import {
  DEFAULT_DEVELOPER_PROPOSALS,
  extractDeveloperProposalTitlesFromFeedback,
} from '../data/grammarData.ts';
import { extractStructuredTutorFeedback } from './tutorFeedbackParser.ts';
import { CURATED_VOCABULARY } from '../data/curatedVocabulary.ts';
import {
  buildWordItemFromParsedEntry,
  findDuplicateByTermAndPos,
  wordDuplicateKey,
  isPlaceholderUk,
  UK_PLACEHOLDER,
  mergeMissingFieldsIntoWord,
  normalizeIpa,
  normalizeSpaces,
  parseWordBatchInput,
  toSynonymItems,
} from './wordEntryParser.ts';
import {
  expandWordCardData,
  translateToUkrainian,
  verifyWordWithLinguisticAI,
} from './wordEnrichment.ts';
import {
  evaluatePassageTranslation,
  evaluateSingleTranslation,
  generateContextualPassage,
  generateSixQuestions,
  prioritizeWordsForPractice,
} from './contextualPracticeGenerator.ts';
import {
  buildGamificationSummary,
  createInitialGamificationState,
  recordDailyLogin,
  recordExerciseCompletion,
  type GamificationStoreState,
} from './gamification.ts';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  normalizeNotificationSettings,
  sanitizeExternalUrl,
} from './notifications.ts';
import type {
  DailyEnglishPack,
  DailyPlan,
  DailyProgressDay,
  DashboardResponse,
  DebateItem,
  DeveloperProposalItem,
  LessonItem,
  NotificationSettings,
  PersonalTaskItem,
  PhraseDrillItem,
  QuestionDrillItem,
  ScreenplayAnalysisNoteItem,
  ScreenwritingDayRecord,
  SelfDevEntryItem,
  StoryIdeaItem,
  TutorFeedbackItem,
  UserProfile,
  WordItem,
} from '../types/app.ts';

const STORE_KEY = 'rytm_dnya_local_store_v2';
const CURRENT_CURATED_SEED_VERSION = 3;

export interface LocalNoteItem {
  id: number;
  date: string;
  track: string;
  category?: string;
  type?: 'text' | 'link';
  url?: string | null;
  title: string | null;
  content: string;
  createdAt?: string;
}

export interface LocalMistakeItem {
  id: number;
  originalText: string;
  userFragment: string;
  correction: string;
  explanationUk: string;
  ruleUk: string;
  resolved: boolean;
  createdAt: string;
}

export interface LocalStoreState {
  nextId: number;
  user: UserProfile;
  plans: DailyPlan[];
  words: WordItem[];
  tasks: PersonalTaskItem[];
  debates: DebateItem[];
  selfDevEntries: SelfDevEntryItem[];
  screenplayNotes: ScreenplayAnalysisNoteItem[];
  storyIdeas?: StoryIdeaItem[];
  screenwritingDaily?: Record<string, { didWriteToday: boolean; analyzedAndRead: boolean; pagesWritten: number }>;
  screenwritingDayRecords?: Record<string, ScreenwritingDayRecord>;
  dailyProgressByDate?: Record<string, DailyProgressDay>;
  notes: LocalNoteItem[];
  mistakes: LocalMistakeItem[];
  tutorFeedbacks: TutorFeedbackItem[];
  developerProposals?: DeveloperProposalItem[];
  developerProposalsSeeded?: boolean;
  curatedSeeded?: boolean;
  curatedSeedVersion?: number;
  /** Ключі (term::pos) слів, які користувач видалив. Вбудований словник і фідбек їх не повертають. */
  deletedWordKeys?: string[];
  gamification?: GamificationStoreState;
  completedLessonIds: number[];
}

export function getKyivTodayClient(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getKyivTomorrowClient(): string {
  const today = getKyivTodayClient();
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function createInitialState(): LocalStoreState {
  const today = getKyivTodayClient();
  return {
    nextId: 100,
    user: {
      id: 1,
      uid: 'local-owner',
      email: APP_CONFIG.ownerEmail,
      displayName: 'Особистий кабінет',
      englishLevel: 'B2',
      placementTestDone: true,
      accent: 'US',
      timezone: APP_CONFIG.timezone,
      yogaGoalMinutes: 60,
      readingGoalPages: 10,
        scheduleJson: [
        { id: 'yoga', time: '07:30', title: 'Йога (відмітка дня)', duration: 'щодня', track: 'yoga' },
        { id: 'english', time: '09:00', title: 'Англійська B2→C1 · Слова дня, вправи, питання й фрази', duration: '45 хв', track: 'english' },
        { id: 'debates', time: '14:00', title: 'Дебати · 1 год спілкування та інсайти', duration: '60 хв', track: 'debates' },
        { id: 'self_dev', time: '19:00', title: 'Щось нове · Нотатка дня', duration: 'щодня', track: 'self_dev' },
        { id: 'screenwriting', time: '20:30', title: 'Сценаристика · Розбір і 5+ сторінок', duration: '45 хв', track: 'screenwriting' },
      ],
      customSectionsJson: DEFAULT_CUSTOM_SECTIONS,
      watchedFilmsJson: [],
      grammarCompletedIdsJson: [],
      notificationSettingsJson: { ...DEFAULT_NOTIFICATION_SETTINGS },
      adaptiveSettingsJson: {
        requestRetention: 0.9,
        highAccuracyNewLimit: 9,
        midAccuracyNewLimit: 6,
        pauseQueueThreshold: 60,
      },
    },
    plans: [
      {
        id: 1,
        date: today,
        englishDone: false,
        yogaDone: false,
        readingDone: false,
        scriptDone: false,
        debatesDone: false,
        selfDevDone: false,
        isMinimalDay: false,
      },
    ],
    words: [],
    tasks: [],
    debates: [],
    selfDevEntries: [],
    screenplayNotes: [],
    storyIdeas: [],
    screenwritingDaily: {},
    screenwritingDayRecords: {},
    dailyProgressByDate: {},
    notes: [],
    mistakes: [],
    tutorFeedbacks: [],
    developerProposals: DEFAULT_DEVELOPER_PROPOSALS.map((p, idx) => ({
      id: 1000 + idx,
      title: p.title,
      category: p.category,
      details: p.details,
      source: p.source,
      status: p.status || ('done' as const),
      createdAt: new Date().toISOString(),
    })),
    developerProposalsSeeded: true,
    curatedSeeded: false,
    curatedSeedVersion: 0,
    gamification: createInitialGamificationState(today),
    completedLessonIds: [],
  };
}

function normalizeWordMetadata(w: WordItem): WordItem {
  const reps = w.repetitionCount ?? w.card?.reps ?? 0;
  const fixedUk = (w.uk || '')
    .replace(/величиний/g, 'величний')
    .replace(/випадково зустрілися/g, 'випадково зустрітися');
  return {
    ...w,
    uk: fixedUk,
    readingUk: '',
    repetitionCount: reps,
    priority: reps === 0 ? 'high' : reps <= 2 ? 'medium' : 'normal',
    lastReviewedAt: w.lastReviewedAt ?? null,
    nextReviewAt: w.nextReviewAt ?? w.card?.due ?? null,
    isInTodayRepeat:
      typeof w.isInTodayRepeat === 'boolean' ? w.isInTodayRepeat : w.status === 'не знаю',
    notificationEnabled: w.notificationEnabled !== false,
    reviewHistoryJson: Array.isArray(w.reviewHistoryJson) ? w.reviewHistoryJson : [],
    correctCount: w.correctCount ?? (w.correctDaysJson?.length ?? 0),
    wrongCount: w.wrongCount ?? (w.recentErrorDatesJson?.length ?? 0),
    learnedAt:
      w.learnedAt ??
      ((w.status === 'вивчила' || w.status === 'знаю') ? w.lastReviewedAt ?? null : null),
    aiVerified: Boolean(w.aiVerified),
    aiCorrectedIpa: Boolean(w.aiCorrectedIpa),
    aiCheckedAt: w.aiCheckedAt ?? null,
  };
}

const MAX_DELETED_KEYS = 5000;

function deletedKeyOf(term: string, partOfSpeech?: string | null): string {
  return wordDuplicateKey(term, partOfSpeech);
}

function isWordDeleted(state: LocalStoreState, term: string, partOfSpeech?: string | null): boolean {
  const list = state.deletedWordKeys;
  if (!list || list.length === 0) return false;
  const anyPos = deletedKeyOf(term, '');
  // Без частини мови (слова з фідбеку) — збіг за будь-яким видаленим записом із таким терміном.
  if (!(partOfSpeech || '').trim()) {
    const prefix = anyPos; // "term::"
    return list.some((k) => k.startsWith(prefix));
  }
  return list.includes(deletedKeyOf(term, partOfSpeech)) || list.includes(anyPos);
}

/** Запам'ятовує, що слова видалені користувачем, щоб вони не «воскресали». */
function rememberDeletedWords(state: LocalStoreState, removed: WordItem[]) {
  if (removed.length === 0) return;
  const set = new Set(state.deletedWordKeys || []);
  for (const w of removed) {
    if (w.en) set.add(deletedKeyOf(w.en, w.partOfSpeech));
  }
  state.deletedWordKeys = Array.from(set).slice(-MAX_DELETED_KEYS);
}

/** Користувач додає слово вручну / відновлює — знімаємо його з «видалених». */
function forgetDeletedWord(state: LocalStoreState, term: string, partOfSpeech?: string | null) {
  if (!state.deletedWordKeys || state.deletedWordKeys.length === 0) return;
  const exact = deletedKeyOf(term, partOfSpeech);
  const anyPos = deletedKeyOf(term, '');
  state.deletedWordKeys = state.deletedWordKeys.filter((k) => k !== exact && k !== anyPos);
}

function seedCuratedVocabularyIfNeeded(state: LocalStoreState): boolean {
  let changed = false;
  const now = new Date().toISOString();

  if (!state.gamification) {
    state.gamification = createInitialGamificationState(getKyivTodayClient());
    changed = true;
  }

  const maxExistingId = state.words.reduce((max, w) => Math.max(max, w.id || 0), 100);
  if ((state.nextId || 0) < maxExistingId) {
    state.nextId = maxExistingId;
    changed = true;
  }

  if (!state.curatedSeeded || (state.curatedSeedVersion ?? 0) < CURRENT_CURATED_SEED_VERSION) {
    for (const entry of [...CURATED_VOCABULARY].reverse()) {
      // Видалене користувачем слово більше не повертаємо.
      if (isWordDeleted(state, entry.term, entry.part_of_speech)) continue;
      const dup = findDuplicateByTermAndPos(state.words, entry.term, entry.part_of_speech);
      if (dup) {
        const merged = mergeMissingFieldsIntoWord(dup, {
          term: entry.term,
          translation: entry.translation,
          ipa: entry.ipa,
          partOfSpeech: entry.part_of_speech,
          synonyms: entry.synonyms,
          antonyms: entry.antonyms,
          usage: entry.usage,
        });
        if (!dup.examplesJson || dup.examplesJson.length === 0) {
          dup.examplesJson = entry.examples;
          changed = true;
        }
        if (!dup.collocationsJson || dup.collocationsJson.length === 0) {
          dup.collocationsJson = entry.collocations;
          changed = true;
        }
        if (!dup.aiVerified) {
          dup.aiVerified = true;
          dup.aiCheckedAt = now;
          changed = true;
        }
        if (merged) changed = true;
      } else {
        const word: WordItem = {
          id: ++state.nextId,
          en: entry.term,
          uk: entry.translation,
          whereFound: 'Словник B2→C1',
          ipa: normalizeIpa(entry.ipa),
          readingUk: '',
          audioUrl: null,
          partOfSpeech: entry.part_of_speech,
          usageUk: entry.usage,
          examplesJson: entry.examples,
          collocationsJson: entry.collocations,
          antonymsJson: entry.antonyms,
          similarMistakesJson: [],
          zipfScore: 4.3,
          frequencyLabel: 'Часто',
          isNgsl: false,
          spokenUsage: 'часто',
          isAiEstimated: false,
          isIpaAiGenerated: false,
          needsReview: false,
          register: 'нейтральне',
          dataSource: 'curated_seed',
          status: 'нове',
          repetitionCount: 0,
          priority: 'high',
          lastReviewedAt: null,
          aiVerified: true,
          aiCorrectedIpa: Boolean(entry.aiCorrectedIpa),
          aiCheckedAt: now,
          correctDaysJson: [],
          recentErrorDatesJson: [],
          sentenceSuccessCount: 0,
          createdAt: now,
          synonyms: toSynonymItems(entry.synonyms),
          categories: [
            {
              id: state.nextId * 10 + 1,
              name: entry.term.includes(' ') ? 'сталий вираз' : entry.part_of_speech,
              type: 'тип',
            },
            { id: state.nextId * 10 + 2, name: 'B2', type: 'рівень' },
          ],
          card: {
            due: now,
            scheduledDays: 0,
            reps: 0,
            lapses: 0,
            state: 0,
          },
        };
        state.words.unshift(word);
        changed = true;
      }
    }
    state.curatedSeeded = true;
    state.curatedSeedVersion = CURRENT_CURATED_SEED_VERSION;
    changed = true;
  }

  return changed;
}

function recordDailyProgressMetric(
  state: LocalStoreState,
  today: string,
  opts: { wordReviewed?: boolean; wordKnown?: boolean; term?: string; taskTitle?: string; taskDelta?: number }
) {
  if (!state.dailyProgressByDate) state.dailyProgressByDate = {};
  const existing = state.dailyProgressByDate[today] || {
    date: today,
    wordsReviewed: 0,
    wordsKnown: 0,
    tasksCompleted: 0,
    reviewedWordTerms: [],
    completedTitles: [],
  };
  if (opts.wordReviewed) existing.wordsReviewed += 1;
  if (opts.wordKnown) existing.wordsKnown += 1;
  if (opts.taskDelta) existing.tasksCompleted = Math.max(0, existing.tasksCompleted + opts.taskDelta);
  if (opts.term) {
    const terms = new Set(existing.reviewedWordTerms || []);
    terms.add(opts.term);
    existing.reviewedWordTerms = Array.from(terms).slice(-40);
  }
  if (opts.taskTitle) {
    const titles = new Set(existing.completedTitles || []);
    titles.add(opts.taskTitle);
    existing.completedTitles = Array.from(titles).slice(-25);
  }
  state.dailyProgressByDate[today] = existing;
}

function removeIdsFromNotificationQueue(state: LocalStoreState, idsSet: Set<number>) {
  const ns = normalizeNotificationSettings(state.user.notificationSettingsJson);
  ns.shownWordIds = ns.shownWordIds.filter((id) => !idsSet.has(id));
  state.user.notificationSettingsJson = ns;
}

function incrementWordRepetition(
  state: LocalStoreState,
  wordId: number | null | undefined,
  today: string,
  pointsEarned = 5,
  countCompletion = true,
  correct: boolean | null = null
): WordItem | null {
  if (!state.gamification) {
    state.gamification = createInitialGamificationState(today);
  }
  if (countCompletion) {
    recordExerciseCompletion(state.gamification, today, pointsEarned, 1);
  }
  if (!wordId || wordId <= 0) return null;
  const w = state.words.find((x) => x.id === wordId);
  if (!w) return null;

  const nextReps = (w.repetitionCount ?? w.card?.reps ?? 0) + 1;
  w.repetitionCount = nextReps;
  const nowIso = new Date().toISOString();
  w.lastReviewedAt = nowIso;
  // Постійна пам'ять прогресу: скільки разів пройдено, скільки правильно/ні, коли вивчено.
  w.reviewHistoryJson = [...(w.reviewHistoryJson || []), { at: nowIso, ok: correct }].slice(-100);
  if (correct === true) w.correctCount = (w.correctCount ?? 0) + 1;
  if (correct === false) w.wrongCount = (w.wrongCount ?? 0) + 1;
  if ((w.status === 'вивчила' || w.status === 'знаю') && !w.learnedAt) w.learnedAt = nowIso;
  w.priority = nextReps === 0 ? 'high' : nextReps <= 2 ? 'medium' : 'normal';
  if (w.card) {
    w.card.reps = Math.max(w.card.reps || 0, nextReps);
  }
  return w;
}

function loadState(): LocalStoreState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) {
      const init = createInitialState();
      saveState(init);
      return init;
    }
    const parsed = JSON.parse(raw) as LocalStoreState;
    if (!parsed.user.customSectionsJson || parsed.user.customSectionsJson.length === 0) {
      parsed.user.customSectionsJson = DEFAULT_CUSTOM_SECTIONS;
    }
    parsed.user.notificationSettingsJson = normalizeNotificationSettings(
      parsed.user.notificationSettingsJson
    );
    if (!Array.isArray(parsed.user.watchedFilmsJson)) {
      parsed.user.watchedFilmsJson = [];
    }
    if (!Array.isArray(parsed.storyIdeas)) {
      parsed.storyIdeas = [];
    }
    if (!parsed.screenwritingDaily) {
      parsed.screenwritingDaily = {};
    }
    if (!parsed.screenwritingDayRecords) {
      parsed.screenwritingDayRecords = {};
    }
    if (!parsed.dailyProgressByDate) {
      parsed.dailyProgressByDate = {};
    }
    if (!Array.isArray(parsed.user.grammarCompletedIdsJson)) {
      parsed.user.grammarCompletedIdsJson = [];
    }
    if (!parsed.developerProposalsSeeded) {
      const existing = Array.isArray(parsed.developerProposals) ? parsed.developerProposals : [];
      const seeded = DEFAULT_DEVELOPER_PROPOSALS.map((p) => ({
        id: ++parsed.nextId,
        title: p.title,
        category: p.category,
        details: p.details,
        source: p.source,
        status: p.status || ('done' as const),
        createdAt: new Date().toISOString(),
      }));
      parsed.developerProposals = [...existing, ...seeded];
      parsed.developerProposalsSeeded = true;
      saveState(parsed);
    } else if (Array.isArray(parsed.developerProposals)) {
      const doneTitles = new Set(
        DEFAULT_DEVELOPER_PROPOSALS.filter((p) => p.status === 'done').map((p) =>
          p.title.trim().toLowerCase()
        )
      );
      let changedDone = false;
      parsed.developerProposals = parsed.developerProposals.map((item) => {
        if (item.status !== 'done' && doneTitles.has(item.title.trim().toLowerCase())) {
          changedDone = true;
          return { ...item, status: 'done' as const };
        }
        return item;
      });
      if (changedDone) saveState(parsed);
    }
    // Clean up any accidentally imported header-title junk words from earlier parser
    const beforeLen = parsed.words.length;
    parsed.words = parsed.words
      .filter((w) => {
        const lower = (w.en || '').trim().toLowerCase();
        return !/^english\s+feedback\b/i.test(lower) && !/^hard work vs luck debate/i.test(lower);
      })
      .map((w) => normalizeWordMetadata(w));
    const seededChanged = seedCuratedVocabularyIfNeeded(parsed);
    if (parsed.words.length !== beforeLen || seededChanged) {
      saveState(parsed);
    }
    return parsed;
  } catch {
    const fresh = createInitialState();
    seedCuratedVocabularyIfNeeded(fresh);
    return fresh;
  }
}

function saveState(state: LocalStoreState, skipCloudSync = false, flushNow = false) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
  if (!skipCloudSync) {
    queueCloudAppStateSave(state);
    // Видалення відправляємо в хмару негайно, щоб при закритті застосунку воно не загубилось.
    if (flushNow) flushCloudAppStateSave();
  }
}

export async function hydrateLocalStoreFromCloud(user: User): Promise<void> {
  const local = loadState();
  const merged = await loadCloudAppState(user, local);
  merged.words = (merged.words || []).map((w) => normalizeWordMetadata(w));
  const seededChanged = seedCuratedVocabularyIfNeeded(merged);
  saveState(merged, !seededChanged);
}

function ensureTodayPlan(state: LocalStoreState): DailyPlan {
  const today = getKyivTodayClient();
  let plan = state.plans.find((p) => p.date === today);
  if (!plan) {
    plan = {
      id: ++state.nextId,
      date: today,
      englishDone: false,
      yogaDone: false,
      readingDone: false,
      scriptDone: false,
      debatesDone: false,
      selfDevDone: false,
      isMinimalDay: false,
    };
    state.plans.unshift(plan);
  }
  return plan;
}

function buildLessons(state: LocalStoreState): LessonItem[] {
  return WEEKLY_B2_C1_LESSONS.map((l) => {
    const done = state.completedLessonIds.includes(l.orderNum);
    return {
      id: l.orderNum,
      orderNum: l.orderNum,
      level: l.level,
      topicUk: l.topicUk,
      grammarTopicUk: l.grammarTopicUk,
      grammarExplanationUk: l.grammarExplanationUk,
      examplesJson: l.examplesJson,
      targetWordsJson: l.targetWordsJson,
      isCheckpoint: l.isCheckpoint,
      completed: done,
      locked: false,
      progress: done
        ? {
            stepsCompletedJson: {
              review: true,
              grammar: true,
              words: true,
              exercises: true,
              translation: true,
              dialogue: true,
            },
            completedAt: new Date().toISOString(),
            accuracy: 92,
          }
        : null,
    };
  });
}

export async function handleLocalApiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const path = url.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
  const state = loadState();
  const today = getKyivTodayClient();

  const buildLocalDailyPack = (): DailyEnglishPack => {
    const cleanedWords = state.words.map((w) => normalizeWordMetadata(w));
    const newWords = cleanedWords.filter(
      (w) => (w.repetitionCount ?? w.card?.reps ?? 0) === 0 || w.status === 'нове'
    );
    const newIds = new Set(newWords.map((w) => w.id));
    const reviewWords = cleanedWords.filter((w) => !newIds.has(w.id));
    const phrases = cleanedWords.filter((w) => w.en.trim().includes(' '));
    const feedbacks = state.tutorFeedbacks || [];
    return {
      newWords,
      reviewWords,
      phrases,
      latestTutorFeedback: feedbacks[0] || null,
      feedbackHistory: feedbacks,
    };
  };

  if (path === '/api/me' && method === 'GET') {
    const todayPlan = ensureTodayPlan(state);
    if (!state.gamification) {
      state.gamification = createInitialGamificationState(today);
    }
    recordDailyLogin(state.gamification, today);
    const gamification = buildGamificationSummary(state.gamification, state.words, today);
    saveState(state);

    const allLessons = buildLessons(state);
    const currentLesson = allLessons.find((l) => !l.completed) || allLessons[0];
    const dueCardsCount = state.words.filter(
      (w) => !w.card?.due || new Date(w.card.due).getTime() <= Date.now()
    ).length;
    const pack = buildLocalDailyPack();
    const wordOfTheDay = prioritizeWordsForPractice(state.words)[0] || null;

    const dash: DashboardResponse = {
      user: state.user,
      today,
      todayPlan,
      streaks: {
        english: state.plans.filter((p) => p.englishDone).length,
        yoga: state.plans.filter((p) => p.yogaDone).length,
        debates: state.plans.filter((p) => p.debatesDone).length,
        selfDev: state.plans.filter((p) => p.selfDevDone).length,
        screenwriting: state.plans.filter((p) => p.scriptDone).length,
      },
      gamification,
      wordOfTheDay,
      dueCardsCount,
      accuracy7d: 90,
      adaptive: {
        mode: 'B2 → C1',
        newWordsAllowed: 9,
        reviewLimit: 35,
        messageUk: auth.currentUser
          ? 'Хмарна синхронізація Firebase активна · Усі слова, нотатки й прогрес зберігаються у твоєму акаунті.'
          : 'Автономний режим активний · Усі дані зберігаються локально на цьому пристрої.',
        harderExercises: true,
      },
      currentLesson,
      tasks: state.tasks,
      todayDebatesCount: state.debates.filter((d) => d.date === today).length,
      todayDebatesMinutes: state.debates
        .filter((d) => d.date === today)
        .reduce((s, d) => s + d.durationMinutes, 0),
      todaySelfDevCount: state.selfDevEntries.filter((e) => e.date === today).length,
      newWordsCount: pack.newWords.length,
      reviewWordsCount: pack.reviewWords.length,
      phrasesCount: pack.phrases.length,
      latestTutorFeedback: pack.latestTutorFeedback,
      screenplayCount: RECOMMENDED_FILMS_TO_WATCH.length,
    };
    return dash as T;
  }

  if (path === '/api/me' && method === 'PATCH') {
    if (body.accent) state.user.accent = body.accent;
    if (Array.isArray(body.scheduleJson)) state.user.scheduleJson = body.scheduleJson;
    if (Array.isArray(body.customSectionsJson)) state.user.customSectionsJson = body.customSectionsJson;
    if (Array.isArray(body.watchedFilmsJson)) state.user.watchedFilmsJson = body.watchedFilmsJson;
    if (body.adaptiveSettingsJson) state.user.adaptiveSettingsJson = body.adaptiveSettingsJson;
    if (body.notificationSettingsJson && typeof body.notificationSettingsJson === 'object') {
      state.user.notificationSettingsJson = normalizeNotificationSettings({
        ...(state.user.notificationSettingsJson || DEFAULT_NOTIFICATION_SETTINGS),
        ...(body.notificationSettingsJson as Partial<NotificationSettings>),
      });
    }
    saveState(state);
    return state.user as T;
  }

  if (path === '/api/yoga/toggle' && method === 'POST') {
    const plan = ensureTodayPlan(state);
    plan.yogaDone = typeof body.done === 'boolean' ? body.done : !plan.yogaDone;
    saveState(state);
    return plan as T;
  }

  if (path === '/api/self-dev/toggle' && method === 'POST') {
    const plan = ensureTodayPlan(state);
    const nextDone = typeof body.done === 'boolean' ? body.done : !plan.selfDevDone;
    plan.selfDevDone = nextDone;
    plan.readingDone = nextDone;
    saveState(state);
    return plan as T;
  }

  if (path === '/api/track/toggle' && method === 'POST') {
    const plan = ensureTodayPlan(state);
    const track = String(body.track || '');
    const explicit = typeof body.done === 'boolean' ? body.done : undefined;
    if (track === 'english') {
      plan.englishDone = explicit ?? !plan.englishDone;
    } else if (track === 'yoga') {
      plan.yogaDone = explicit ?? !plan.yogaDone;
    } else if (track === 'debates') {
      plan.debatesDone = explicit ?? !plan.debatesDone;
    } else if (track === 'self_dev') {
      const nextDone = explicit ?? !plan.selfDevDone;
      plan.selfDevDone = nextDone;
      plan.readingDone = nextDone;
    } else if (track === 'screenwriting') {
      plan.scriptDone = explicit ?? !plan.scriptDone;
    }
    saveState(state);
    return plan as T;
  }

  if (path === '/api/daily/minimal-day' && method === 'POST') {
    const plan = ensureTodayPlan(state);
    plan.isMinimalDay = true;
    plan.yogaDone = true;
    plan.englishDone = true;
    plan.debatesDone = true;
    plan.selfDevDone = true;
    plan.scriptDone = true;
    saveState(state);
    return plan as T;
  }

  // Tasks
  if (path === '/api/tasks' && method === 'GET') return state.tasks as T;
  if (path === '/api/tasks' && method === 'POST') {
    if (!body.title?.trim() || !body.deadlineAt?.trim()) {
      throw new Error('Вкажіть назву завдання та обов’язковий дедлайн');
    }
    const task: PersonalTaskItem = {
      id: ++state.nextId,
      title: body.title.trim(),
      track: body.track || 'general',
      scheduledDate: body.scheduledDate || today,
      deadlineAt: body.deadlineAt,
      note: body.note || null,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    state.tasks.push(task);
    saveState(state);
    return task as T;
  }
  if (path.startsWith('/api/tasks/') && method === 'PATCH') {
    const id = Number(path.split('/').pop());
    const idx = state.tasks.findIndex((t) => t.id === id);
    if (idx !== -1) {
      const prevCompleted = Boolean(state.tasks[idx].completed);
      state.tasks[idx] = { ...state.tasks[idx], ...body };
      const nextCompleted = Boolean(state.tasks[idx].completed);
      if (!prevCompleted && nextCompleted) {
        recordDailyProgressMetric(state, today, {
          taskDelta: 1,
          taskTitle: state.tasks[idx].title,
        });
        if (state.tasks[idx].track === 'english') {
          const plan = ensureTodayPlan(state);
          plan.englishDone = true;
        }
      } else if (prevCompleted && !nextCompleted) {
        recordDailyProgressMetric(state, today, { taskDelta: -1 });
      }
      saveState(state);
      return state.tasks[idx] as T;
    }
    throw new Error('Завдання не знайдено');
  }
  if (path.startsWith('/api/tasks/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.tasks = state.tasks.filter((t) => t.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Debates
  if (path === '/api/debates' && method === 'GET') return state.debates as T;
  if (path === '/api/debates' && method === 'POST') {
    const item: DebateItem = {
      id: ++state.nextId,
      date: body.date || today,
      topic: String(body.topic || '').trim(),
      partnerOrFormat: body.partnerOrFormat || null,
      durationMinutes: Number(body.durationMinutes || 60),
      insights: String(body.insights || '').trim(),
      newPhrases: body.newPhrases || null,
      completed: true,
      createdAt: new Date().toISOString(),
    };
    state.debates.unshift(item);
    const plan = ensureTodayPlan(state);
    plan.debatesDone = true;
    state.notes.unshift({
      id: ++state.nextId,
      date: item.date,
      track: 'debates',
      title: `Дебати (${item.durationMinutes} хв): ${item.topic}`,
      content: `${item.insights}${item.newPhrases ? `\n\nКлючові фрази: ${item.newPhrases}` : ''}`,
    });
    saveState(state);
    return item as T;
  }
  if (path.startsWith('/api/debates/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.debates = state.debates.filter((d) => d.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Self-dev ("Щось нове")
  if (path === '/api/self-dev' && method === 'GET') return state.selfDevEntries as T;
  if (path === '/api/self-dev' && method === 'POST') {
    const insightText = String(body.insight || '').trim();
    if (!insightText) {
      throw new Error('Напиши коротку нотатку для розділу «Щось нове»');
    }
    const item: SelfDevEntryItem = {
      id: ++state.nextId,
      date: body.date || today,
      title: String(body.title || '').trim() || 'Щось нове',
      category: body.category || 'щось нове',
      insight: insightText,
      actionStep: body.actionStep || null,
      sourceRef: body.sourceRef || null,
      createdAt: new Date().toISOString(),
    };
    state.selfDevEntries.unshift(item);
    const plan = ensureTodayPlan(state);
    plan.selfDevDone = true;
    plan.readingDone = true;
    state.notes.unshift({
      id: ++state.nextId,
      date: item.date,
      track: 'self_dev',
      title: item.title,
      content: `${item.insight}${item.actionStep ? `\n\nНаступний крок: ${item.actionStep}` : ''}`,
    });
    saveState(state);
    return item as T;
  }
  if (path.startsWith('/api/self-dev/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.selfDevEntries = state.selfDevEntries.filter((e) => e.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Words (Manual + Structured Parser + AI Verification)
  if (path === '/api/words' && method === 'GET') {
    return state.words.map((w) => normalizeWordMetadata(w)) as T;
  }
  if (path === '/api/words/preview' && method === 'POST') {
    const en = normalizeSpaces(String(body.en || ''));
    const uk = normalizeSpaces(String(body.uk || ''));
    const pos = normalizeSpaces(String(body.partOfSpeech || ''));
    const tempWord: WordItem = {
      id: 0,
      en,
      uk: uk || en,
      whereFound: null,
      ipa: null,
      readingUk: '',
      audioUrl: null,
      partOfSpeech: pos || null,
      examplesJson: [],
      collocationsJson: [],
      antonymsJson: [],
      similarMistakesJson: [],
      zipfScore: 4.2,
      frequencyLabel: 'Часто',
      isNgsl: false,
      spokenUsage: 'часто',
      isAiEstimated: false,
      isIpaAiGenerated: false,
      needsReview: false,
      register: 'нейтральне',
      dataSource: 'manual',
      status: 'нове',
      repetitionCount: 0,
      priority: 'high',
      lastReviewedAt: null,
      aiVerified: false,
      aiCorrectedIpa: false,
      aiCheckedAt: null,
      correctDaysJson: [],
      recentErrorDatesJson: [],
      sentenceSuccessCount: 0,
      createdAt: new Date().toISOString(),
      synonyms: [],
      categories: [],
    };
    const verification = await verifyWordWithLinguisticAI(tempWord);
    const enriched = verification.word;
    const dup = findDuplicateByTermAndPos(state.words, en, enriched.partOfSpeech || pos);
    return {
      duplicate: dup || null,
      preview: {
        enNormalized: en,
        spellingWarning: null,
        translationMatch: true,
        suggestedTranslationUk: null,
        ipa: enriched.ipa || '',
        readingUk: '',
        audioUrl: enriched.audioUrl || '',
        isIpaAiGenerated: false,
        partOfSpeech: enriched.partOfSpeech || '',
        examples: enriched.examplesJson || [],
        collocations: enriched.collocationsJson || [],
        similarMistakes: [],
        zipfScore: 4.2,
        frequencyLabel: 'Часто',
        isNgsl: false,
        spokenUsage: 'часто',
        isAiEstimated: false,
        register: 'нейтральне',
        dataSource: verification.verified ? 'ai_verified' : 'manual',
        suggestedCategories: [
          {
            name: en.includes(' ') ? 'сталий вираз' : enriched.partOfSpeech || 'B2–C1',
            type: en.includes(' ') ? 'тип' : 'рівень',
          },
        ],
        synonyms: enriched.synonyms || [],
        antonyms: enriched.antonymsJson || [],
        aiVerified: verification.verified,
        aiCorrectedIpa: verification.correctedIpa,
        needsReview: verification.needsReview,
      },
    } as T;
  }
  if (path === '/api/words' && method === 'POST') {
    const en = normalizeSpaces(String(body.en || ''));
    const uk = normalizeSpaces(String(body.uk || ''));
    const partOfSpeech = body.partOfSpeech ? normalizeSpaces(String(body.partOfSpeech)) : '';
    const dup = findDuplicateByTermAndPos(state.words, en, partOfSpeech);
    if (dup && !body.allowAppendMeaning && !body.mergeMissing) {
      throw new Error(`Слово «${dup.en}» (${dup.partOfSpeech || 'без част. мови'}) вже є у словнику.`);
    }
    if (dup) {
      mergeMissingFieldsIntoWord(dup, {
        term: en,
        translation: uk,
        ipa: normalizeIpa(body.ipa),
        partOfSpeech,
        synonyms: Array.isArray(body.synonyms)
          ? body.synonyms.map((s: { synonymEn?: string } | string) =>
              typeof s === 'string' ? s : s.synonymEn || ''
            )
          : [],
        antonyms: Array.isArray(body.antonyms) ? body.antonyms : [],
        usage: String(body.usageUk || ''),
      });
      if (body.allowAppendMeaning && uk && !dup.uk.toLowerCase().includes(uk.toLowerCase())) {
        dup.uk = `${dup.uk}; ${uk}`;
      }
      saveState(state);
      return dup as T;
    }

    forgetDeletedWord(state, en, partOfSpeech);
    const now = new Date().toISOString();
    const baseWord: WordItem = {
      id: ++state.nextId,
      en,
      uk,
      whereFound: body.whereFound || null,
      ipa: normalizeIpa(body.ipa) || null,
      readingUk: '',
      audioUrl: body.audioUrl || null,
      partOfSpeech: partOfSpeech || null,
      usageUk: body.usageUk || null,
      examplesJson: Array.isArray(body.examples) ? body.examples : [],
      collocationsJson: Array.isArray(body.collocations) ? body.collocations : [],
      antonymsJson: Array.isArray(body.antonyms) ? body.antonyms : [],
      similarMistakesJson: Array.isArray(body.similarMistakes) ? body.similarMistakes : [],
      zipfScore: body.zipfScore ?? null,
      frequencyLabel: body.frequencyLabel || 'Часто',
      isNgsl: Boolean(body.isNgsl),
      spokenUsage: body.spokenUsage || 'часто',
      isAiEstimated: false,
      isIpaAiGenerated: false,
      needsReview: Boolean(body.needsReview),
      register: body.register || 'нейтральне',
      dataSource: body.dataSource || 'manual',
      status: 'нове',
      repetitionCount: 0,
      priority: 'high',
      lastReviewedAt: null,
      aiVerified: Boolean(body.aiVerified),
      aiCorrectedIpa: Boolean(body.aiCorrectedIpa),
      aiCheckedAt: body.aiVerified ? now : null,
      correctDaysJson: [],
      recentErrorDatesJson: [],
      sentenceSuccessCount: 0,
      createdAt: now,
      synonyms: Array.isArray(body.synonyms) ? body.synonyms : [],
      categories: Array.isArray(body.categories) ? body.categories : [],
      card: {
        due: now,
        scheduledDays: 0,
        reps: 0,
        lapses: 0,
        state: 0,
      },
    };
    const finalWord =
      body.autoVerify === false
        ? baseWord
        : (await verifyWordWithLinguisticAI(baseWord)).word;
    state.words.unshift(finalWord);
    saveState(state);
    return finalWord as T;
  }
  if (path === '/api/words/parse-import' && method === 'POST') {
    const rawInput = String(body.input || '');
    const entries = parseWordBatchInput(rawInput);
    if (entries.length === 0) {
      throw new Error(
        'Не вдалося розпізнати жодного запису. Формат: [вираз] — [переклад] — [IPA] — [частина мови] — Синоніми: [...] — Антоніми: [...] — Вживання: [...]'
      );
    }

    let addedCount = 0;
    let updatedCount = 0;
    let verifiedCount = 0;
    let queuedCount = 0;
    let needsReviewCount = 0;
    const processedWords: WordItem[] = [];

    for (const entry of entries) {
      const dup = findDuplicateByTermAndPos(state.words, entry.term, entry.partOfSpeech);
      if (dup) {
        const updatedMissing = mergeMissingFieldsIntoWord(dup, entry);
        if (!dup.aiVerified) {
          const check = await verifyWordWithLinguisticAI(dup);
          Object.assign(dup, check.word);
          if (check.verified) verifiedCount += 1;
          else queuedCount += 1;
          if (check.needsReview) needsReviewCount += 1;
        }
        if (updatedMissing) updatedCount += 1;
        processedWords.push(dup);
        continue;
      }

      forgetDeletedWord(state, entry.term, entry.partOfSpeech);
      const fresh = buildWordItemFromParsedEntry(entry, ++state.nextId, 'parsed_import');
      const check = await verifyWordWithLinguisticAI(fresh);
      if (check.verified) verifiedCount += 1;
      else queuedCount += 1;
      if (check.needsReview) needsReviewCount += 1;

      state.words.unshift(check.word);
      processedWords.push(check.word);
      addedCount += 1;
    }

    saveState(state);
    return {
      addedCount,
      updatedCount,
      verifiedCount,
      queuedCount,
      needsReviewCount,
      words: processedWords,
    } as T;
  }
  if (path === '/api/words/verify-queue' && method === 'POST') {
    const queue = state.words.filter((w) => !w.aiVerified).slice(0, 20);
    let verifiedCount = 0;
    for (const w of queue) {
      const check = await verifyWordWithLinguisticAI(w);
      Object.assign(w, check.word);
      if (check.verified) verifiedCount += 1;
    }
    saveState(state);
    const remainingQueueCount = state.words.filter((w) => !w.aiVerified).length;
    return {
      processedCount: queue.length,
      verifiedCount,
      remainingQueueCount,
    } as T;
  }
  if (path.startsWith('/api/words/') && path.endsWith('/verify-ai') && method === 'POST') {
    const id = Number(path.split('/')[3]);
    const idx = state.words.findIndex((w) => w.id === id);
    if (idx === -1) throw new Error('Слово не знайдено');
    const expanded = await expandWordCardData(state.words[idx]);
    state.words[idx] = expanded;
    saveState(state);
    return { word: expanded } as T;
  }
  if (path === '/api/words/sync-curated' && method === 'POST') {
    const beforeCount = state.words.length;
    state.curatedSeeded = false;
    state.curatedSeedVersion = 0;
    seedCuratedVocabularyIfNeeded(state);
    saveState(state);
    return {
      addedCount: Math.max(0, state.words.length - beforeCount),
      totalCount: state.words.length,
    } as T;
  }
  if (path === '/api/words/import-csv' && method === 'POST') {
    const csvText = String(body.csv || '');
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) throw new Error('Порожній CSV');
    const existing = new Set(state.words.map((w) => w.en.toLowerCase()));
    let importedCount = 0;
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i]
        .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
        .map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim());
      if (i === 0 && cols[0]?.toLowerCase() === 'en') continue;
      const en = cols[0];
      const uk = cols[1];
      if (!en || !uk || existing.has(en.toLowerCase())) continue;
      forgetDeletedWord(state, en, cols[3] || null);
      state.words.unshift({
        id: ++state.nextId,
        en,
        uk,
        whereFound: cols[7] || null,
        ipa: cols[2] || null,
        readingUk: '',
        audioUrl: null,
        partOfSpeech: cols[3] || null,
        examplesJson: [],
        collocationsJson: [],
        antonymsJson: [],
        similarMistakesJson: [],
        zipfScore: null,
        frequencyLabel: cols[4] || 'Інколи',
        isNgsl: false,
        spokenUsage: 'інколи',
        isAiEstimated: false,
        isIpaAiGenerated: false,
        needsReview: false,
        register: cols[5] || 'нейтральне',
        dataSource: 'manual',
        status: (cols[6] as WordItem['status']) || 'нове',
        correctDaysJson: [],
        recentErrorDatesJson: [],
        sentenceSuccessCount: 0,
        createdAt: new Date().toISOString(),
        synonyms: [],
        categories: [],
        card: { due: new Date().toISOString(), scheduledDays: 0, reps: 0, lapses: 0, state: 0 },
      });
      existing.add(en.toLowerCase());
      importedCount += 1;
    }
    saveState(state);
    return { importedCount } as T;
  }
  if (path === '/api/words/clear' && method === 'DELETE') {
    const deletedIds = new Set(state.words.map((w) => w.id));
    rememberDeletedWords(state, state.words);
    state.words = [];
    state.curatedSeeded = true;
    state.curatedSeedVersion = CURRENT_CURATED_SEED_VERSION;
    removeIdsFromNotificationQueue(state, deletedIds);
    saveState(state, false, true);
    return { ok: true } as T;
  }
  if (path === '/api/words/bulk-delete' && method === 'POST') {
    const idSet = new Set<number>(Array.isArray(body.ids) ? body.ids.map(Number) : []);
    rememberDeletedWords(state, state.words.filter((w) => idSet.has(w.id)));
    state.words = state.words.filter((w) => !idSet.has(w.id));
    removeIdsFromNotificationQueue(state, idSet);
    saveState(state, false, true);
    return { ok: true } as T;
  }
  if (path === '/api/words/restore' && method === 'POST') {
    const incoming = Array.isArray(body.words) ? (body.words as WordItem[]) : [];
    const existingIds = new Set(state.words.map((w) => w.id));
    let restoredCount = 0;
    for (const w of incoming) {
      if (!w || !w.id || existingIds.has(w.id)) continue;
      forgetDeletedWord(state, w.en, w.partOfSpeech);
      state.words.unshift(normalizeWordMetadata(w));
      existingIds.add(w.id);
      restoredCount += 1;
    }
    saveState(state);
    return { ok: true, restoredCount } as T;
  }
  if (path.startsWith('/api/words/') && path.endsWith('/swipe') && method === 'POST') {
    const wordId = Number(path.split('/')[3]);
    const w = state.words.find((x) => x.id === wordId);
    if (!w) throw new Error('Слово не знайдено');
    const known = Boolean(body.known);
    const nowIso = new Date().toISOString();
    const prevReps = w.repetitionCount ?? w.card?.reps ?? 0;

    if (known) {
      const days = prevReps >= 3 ? 7 : prevReps >= 1 ? 3 : 1;
      const nextDue = new Date(Date.now() + days * 86400000).toISOString();
      w.status = 'вивчила';
      w.needsReview = false;
      w.isInTodayRepeat = false;
      w.lastReviewedAt = nowIso;
      w.nextReviewAt = nextDue;
      w.card = {
        due: nextDue,
        scheduledDays: days,
        reps: prevReps + 1,
        lapses: w.card?.lapses || 0,
        state: 2,
      };
      const daysSet = new Set(w.correctDaysJson || []);
      daysSet.add(today);
      w.correctDaysJson = Array.from(daysSet);
      incrementWordRepetition(state, wordId, today, 5, true, true);
      recordDailyProgressMetric(state, today, {
        wordReviewed: true,
        wordKnown: true,
        term: w.en,
      });
    } else {
      w.status = 'не знаю';
      w.needsReview = true;
      w.isInTodayRepeat = true;
      w.lastReviewedAt = nowIso;
      w.nextReviewAt = nowIso;
      w.recentErrorDatesJson = [...(w.recentErrorDatesJson || []), today];
      w.card = {
        due: nowIso,
        scheduledDays: 0,
        reps: prevReps + 1,
        lapses: (w.card?.lapses || 0) + 1,
        state: 3,
      };
      incrementWordRepetition(state, wordId, today, 2, true, false);
      recordDailyProgressMetric(state, today, {
        wordReviewed: true,
        wordKnown: false,
        term: w.en,
      });
    }
    const plan = ensureTodayPlan(state);
    plan.englishDone = true;
    saveState(state);
    return { word: w } as T;
  }
  if (path.startsWith('/api/words/') && method === 'PATCH') {
    const id = Number(path.split('/').pop());
    const idx = state.words.findIndex((w) => w.id === id);
    if (idx !== -1) {
      state.words[idx] = { ...state.words[idx], ...body, readingUk: '' };
      saveState(state);
      return state.words[idx] as T;
    }
    throw new Error('Слово не знайдено');
  }
  if (path.startsWith('/api/words/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    rememberDeletedWords(state, state.words.filter((w) => w.id === id));
    state.words = state.words.filter((w) => w.id !== id);
    removeIdsFromNotificationQueue(state, new Set([id]));
    saveState(state, false, true);
    return { ok: true } as T;
  }

  // Flashcards
  if (path === '/api/cards/due' && method === 'GET') {
    const now = Date.now();
    const due = state.words
      .filter((w) => !w.card?.due || new Date(w.card.due).getTime() <= now)
      .map((w) => ({
        word: { ...w, readingUk: '' },
        card: w.card || { due: new Date().toISOString(), scheduledDays: 0, reps: 0, lapses: 0 },
      }));
    return due as T;
  }
  if (path.startsWith('/api/cards/') && path.endsWith('/review') && method === 'POST') {
    const wordId = Number(path.split('/')[3]);
    const w = state.words.find((x) => x.id === wordId);
    if (!w) throw new Error('Картку не знайдено');
    const rating = Number(body.rating || 3);
    const days = rating === 1 ? 0 : rating === 2 ? 1 : rating === 3 ? 3 : 7;
    const nextDue = new Date(Date.now() + days * 86400000).toISOString();
    const nowIso = new Date().toISOString();
    w.card = {
      due: nextDue,
      scheduledDays: days,
      reps: (w.card?.reps || 0) + 1,
      lapses: rating === 1 ? (w.card?.lapses || 0) + 1 : w.card?.lapses || 0,
      state: rating === 1 ? 3 : 2,
    };
    w.lastReviewedAt = nowIso;
    w.nextReviewAt = nextDue;
    w.isInTodayRepeat = rating === 1;
    if (rating === 1) {
      w.recentErrorDatesJson = [...(w.recentErrorDatesJson || []), today];
    }
    w.status = rating === 1 ? 'не знаю' : rating >= 3 ? 'вивчила' : 'вчу';
    incrementWordRepetition(state, wordId, today, rating === 1 ? 2 : 5, true, rating !== 1);
    recordDailyProgressMetric(state, today, {
      wordReviewed: true,
      wordKnown: rating >= 3,
      term: w.en,
    });
    const plan = ensureTodayPlan(state);
    plan.englishDone = true;
    saveState(state);
    return { card: w.card, word: w } as T;
  }

  if (path === '/api/lessons' && method === 'GET') return buildLessons(state) as T;
  if (path.startsWith('/api/lessons/') && path.endsWith('/complete') && method === 'POST') {
    const lessonId = Number(path.split('/')[3]);
    if (!state.completedLessonIds.includes(lessonId)) {
      state.completedLessonIds.push(lessonId);
    }
    const plan = ensureTodayPlan(state);
    plan.englishDone = true;
    saveState(state);
    return { englishDone: true } as T;
  }

  if (path === '/api/english/daily-pack' && method === 'GET') {
    return buildLocalDailyPack() as T;
  }

  if (path === '/api/exercises/attempt' && method === 'POST') {
    const wordId = typeof body.wordId === 'number' ? body.wordId : null;
    const isCorrect = Boolean(body.isCorrect);
    if (wordId) {
      const w = state.words.find((x) => x.id === wordId);
      if (w) {
        w.lastReviewedAt = new Date().toISOString();
        if (!isCorrect) {
          w.status = 'не знаю';
          w.needsReview = true;
          w.isInTodayRepeat = true;
          w.nextReviewAt = new Date().toISOString();
          w.recentErrorDatesJson = [...(w.recentErrorDatesJson || []), today];
          if (w.card) {
            w.card.lapses = (w.card.lapses || 0) + 1;
          }
        } else {
          const daysSet = new Set(w.correctDaysJson || []);
          daysSet.add(today);
          w.correctDaysJson = Array.from(daysSet);
          if (w.status === 'нове' || w.status === 'не знаю') {
            w.status = 'вчу';
            w.needsReview = false;
            w.isInTodayRepeat = false;
          }
        }
        recordDailyProgressMetric(state, today, {
          wordReviewed: true,
          wordKnown: isCorrect,
          term: w.en,
        });
      }
      incrementWordRepetition(state, wordId, today, isCorrect ? 5 : 2, true, Boolean(isCorrect));
      const plan = ensureTodayPlan(state);
      plan.englishDone = true;
      saveState(state);
    }
    return { ok: true } as T;
  }

  if (path === '/api/exercises/generate-passage' && method === 'POST') {
    const passage = generateContextualPassage(
      state.words,
      String(body.topic || 'щоденні рішення та аргументація'),
      body.direction === 'en_to_uk' ? 'en_to_uk' : 'uk_to_en',
      state.tutorFeedbacks?.[0] || null,
      Number(body.seedOffset || 0)
    );
    return passage as T;
  }

  if (path === '/api/exercises/check-translation' && method === 'POST') {
    const userTranslation = String(body.userTranslation || '').trim();
    const res = evaluatePassageTranslation({
      sourceText: String(body.sourceText || ''),
      userTranslation,
      idealEn: body.idealEn,
      targetTerms: Array.isArray(body.targetTerms) ? body.targetTerms : [],
      direction: body.direction === 'en_to_uk' ? 'en_to_uk' : 'uk_to_en',
    });

    const targetIds: number[] = Array.isArray(body.targetWordIds)
      ? body.targetWordIds.map(Number).filter((n: number) => Number.isFinite(n) && n > 0)
      : [];
    if (targetIds.length > 0) {
      for (const wid of targetIds) {
        incrementWordRepetition(state, wid, today, 3, false);
      }
      if (!state.gamification) state.gamification = createInitialGamificationState(today);
      recordExerciseCompletion(state.gamification, today, 10, 1);
      const plan = ensureTodayPlan(state);
      plan.englishDone = true;
      saveState(state);
    } else if (userTranslation) {
      if (!state.gamification) state.gamification = createInitialGamificationState(today);
      recordExerciseCompletion(state.gamification, today, 6, 1);
      saveState(state);
    }
    return res as T;
  }

  if (path === '/api/exercises/generate-question-drill' && method === 'POST') {
    const items = generateSixQuestions(
      state.words,
      state.tutorFeedbacks?.[0] || null,
      Number(body.seedOffset || 0)
    );
    return { items } as T;
  }

  if (path === '/api/exercises/check-question' && method === 'POST') {
    const userAnswer = String(body.userAnswer || '').trim();
    const idealEn = String(body.idealEn || '').trim();
    const res = evaluateSingleTranslation({
      userAnswer,
      idealEn,
      grammarFocusUk: body.grammarFocusUk,
      targetTerms: Array.isArray(body.targetTerms) ? body.targetTerms : [],
      ruleUk: body.ruleUk,
    });
    const targetIds: number[] = Array.isArray(body.targetWordIds)
      ? body.targetWordIds.map(Number).filter((n: number) => Number.isFinite(n) && n > 0)
      : [];
    if (targetIds.length > 0) {
      for (const wid of targetIds) {
        incrementWordRepetition(state, wid, today, res.isCorrect ? 6 : 2, true, Boolean(res.isCorrect));
      }
    } else {
      incrementWordRepetition(state, null, today, res.isCorrect ? 5 : 2, true);
    }
    saveState(state);
    return res as T;
  }

  if (path === '/api/exercises/generate-phrase-drill' && method === 'POST') {
    const prioritized = prioritizeWordsForPractice(state.words);
    const userPhrases = prioritized
      .filter((w) => w.en.includes(' '))
      .slice(0, 8)
      .map(
        (w, i): PhraseDrillItem => ({
          id: `up_${w.id}_${i}`,
          wordId: w.id,
          phraseEn: w.en,
          ipa: w.ipa || '',
          readingUk: '',
          meaningUk: w.uk,
          situationUk: w.usageUk || 'Фраза з твого словника',
          promptUk: `Переклади з цією фразою: «У цьому обговоренні важливо врахувати "${w.uk}"»`,
          idealEn: w.examplesJson?.[0]?.en || `In this discussion, it is important to use "${w.en}".`,
          usageNoteUk: w.usageUk || 'Перевір точний прийменник у фразі.',
          fromUserDictionary: true,
        })
      );
    const defaults: PhraseDrillItem[] = [
      {
        id: 'lp_1',
        phraseEn: 'be at odds with',
        ipa: '/bi æt ɒdz wɪð/',
        readingUk: '',
        meaningUk: 'суперечити, розходитися в поглядах',
        situationUk: 'Дебати та рецензії',
        promptUk: 'Його нова позиція повністю суперечить попереднім заявам.',
        idealEn: 'His new stance is completely at odds with his previous statements.',
        usageNoteUk: 'Обов’язковий прийменник with.',
        fromUserDictionary: false,
      },
      {
        id: 'lp_2',
        phraseEn: 'read between the lines',
        ipa: '/riːd bɪˈtwiːn ðə laɪnz/',
        readingUk: '',
        meaningUk: 'читати між рядків',
        situationUk: 'Аналіз фільмів і діалогів',
        promptUk: 'Щоб зрозуміти підтекст цієї сцени, доведеться читати між рядків.',
        idealEn: 'To grasp the subtext of this scene, you have to read between the lines.',
        usageNoteUk: 'Артикль the перед lines обов’язковий.',
        fromUserDictionary: false,
      },
    ];
    const items: PhraseDrillItem[] = userPhrases.length >= 5 ? userPhrases : [...userPhrases, ...defaults];
    return { items } as T;
  }

  if (path === '/api/exercises/check-phrase' && method === 'POST') {
    const userAnswer = String(body.userAnswer || '').trim();
    const idealEn = String(body.idealEn || '').trim();
    const phraseEn = String(body.phraseEn || '').trim();
    const res = evaluateSingleTranslation({
      userAnswer,
      idealEn,
      targetTerms: phraseEn ? [{ en: phraseEn, uk: '' }] : [],
      ruleUk: phraseEn || 'Сталі фрази та прийменники',
    });
    const wordId = typeof body.wordId === 'number' ? body.wordId : null;
    incrementWordRepetition(state, wordId, today, res.isCorrect ? 5 : 2, true, Boolean(res.isCorrect));
    saveState(state);
    return res as T;
  }

  if (path === '/api/tutor-feedback' && method === 'GET') {
    return (state.tutorFeedbacks || []) as T;
  }
  if (path === '/api/tutor-feedback' && method === 'POST') {
    const rawText = String(body.rawText || '').trim();
    const result = await applyLocalTutorFeedback(state, rawText, 'web', today);
    saveState(state);
    return result as T;
  }
  if (path.startsWith('/api/tutor-feedback/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.tutorFeedbacks = (state.tutorFeedbacks || []).filter((f) => f.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/screenwriting' && method === 'GET') {
    const watchedFilms = state.user.watchedFilmsJson || [];
    const watchedSet = new Set(watchedFilms.map((f) => f.trim().toLowerCase()));
    const recommendedFilms = RECOMMENDED_FILMS_TO_WATCH.filter(
      (f) => !watchedSet.has(f.title.trim().toLowerCase())
    ).slice(0, 8);
    const todayNotes = state.screenplayNotes.filter((n) => n.date === today);
    const savedDaily = state.screenwritingDaily?.[today];
    const pagesToday =
      savedDaily?.pagesWritten ??
      todayNotes.reduce((sum, n) => sum + (Number(n.pagesWritten) || 0), 0);
    const todayPlan = ensureTodayPlan(state);

    return {
      recommendedFilms,
      watchedFilms,
      analysisNotes: state.screenplayNotes,
      storyIdeas: state.storyIdeas || [],
      todayChecklist: {
        date: today,
        didWriteToday: savedDaily?.didWriteToday ?? (todayPlan.scriptDone || pagesToday >= 5),
        analyzedAndRead: savedDaily?.analyzedAndRead ?? (todayPlan.scriptDone || todayNotes.length > 0),
        pagesWritten: pagesToday,
        scriptDone: todayPlan.scriptDone,
      },
    } as T;
  }
  if (path === '/api/screenwriting/watch-film' && method === 'POST') {
    const filmTitle = String(body.filmTitle || '').trim();
    const currentWatched = state.user.watchedFilmsJson || [];
    const nextWatched = currentWatched.some((f) => f.toLowerCase() === filmTitle.toLowerCase())
      ? currentWatched
      : [...currentWatched, filmTitle];
    state.user.watchedFilmsJson = nextWatched;
    saveState(state);
    const watchedSet = new Set(nextWatched.map((f) => f.trim().toLowerCase()));
    const recommendedFilms = RECOMMENDED_FILMS_TO_WATCH.filter(
      (f) => !watchedSet.has(f.title.trim().toLowerCase())
    ).slice(0, 8);
    return { watchedFilms: nextWatched, recommendedFilms } as T;
  }
  if (path === '/api/screenwriting/daily-check' && method === 'POST') {
    const pagesWritten = Number(body.pagesWritten || 0);
    const didWriteToday = Boolean(body.didWriteToday);
    const analyzedAndRead = Boolean(body.analyzedAndRead);
    if (!state.screenwritingDaily) state.screenwritingDaily = {};
    state.screenwritingDaily[today] = { didWriteToday, analyzedAndRead, pagesWritten };
    const plan = ensureTodayPlan(state);
    plan.scriptDone =
      typeof body.done === 'boolean'
        ? body.done
        : (didWriteToday && analyzedAndRead && pagesWritten >= 5);
    saveState(state);
    return { plan, pagesWritten, didWriteToday, analyzedAndRead } as T;
  }
  if (path === '/api/screenwriting/analysis-note' && method === 'POST') {
    const answersJson =
      body.answersJson && typeof body.answersJson === 'object' ? body.answersJson : null;
    const rawObs = String(body.observations || '').trim();
    const builtFromAnswers = answersJson
      ? Object.values(answersJson as Record<string, string>)
          .map((v) => String(v || '').trim())
          .filter(Boolean)
          .join('\n\n')
      : '';
    const observations = rawObs || builtFromAnswers;
    const pagesWritten = Math.max(0, Number(body.pagesWritten || 0));
    const created: ScreenplayAnalysisNoteItem = {
      id: ++state.nextId,
      filmTitle: String(body.filmTitle || '').trim(),
      date: body.date || today,
      observations,
      keyTakeaway: body.keyTakeaway || null,
      answersJson,
      pagesWritten,
      didWriteToday: Boolean(body.didWriteToday ?? pagesWritten >= 5),
      analyzedAndRead: Boolean(body.analyzedAndRead ?? true),
      createdAt: new Date().toISOString(),
    };
    state.screenplayNotes.unshift(created);
    const plan = ensureTodayPlan(state);
    plan.scriptDone = true;
    state.notes.unshift({
      id: ++state.nextId,
      date: created.date,
      track: 'screenwriting',
      title: `Сценарій: ${created.filmTitle}${pagesWritten ? ` (${pagesWritten} стор.)` : ''}`,
      content: `${created.observations}${created.keyTakeaway ? `\n\nГоловний інсайт: ${created.keyTakeaway}` : ''}`,
    });
    saveState(state);
    return created as T;
  }
  if (path.startsWith('/api/screenwriting/analysis-note/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.screenplayNotes = state.screenplayNotes.filter((n) => n.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Screenwriting daily workflow (with automatic previous-day plan carryover & self-analysis)
  if (path === '/api/screenwriting/daily-blocks' && method === 'GET') {
    const records = state.screenwritingDayRecords || {};
    const current: ScreenwritingDayRecord = records[today] || {
      date: today,
      analysis: '',
      result: '',
      nextDayPlan: '',
      pagesWritten: 0,
      plannedPages: 5,
      workedWell: '',
      didNotWork: '',
      sceneTurnNote: '',
      yesterdayPlanStatus: 'pending',
      updatedAt: '',
    };
    const priorDatesWithPlan = Object.keys(records)
      .filter((d) => d < today && Boolean(records[d]?.nextDayPlan?.trim()))
      .sort((a, b) => b.localeCompare(a));
    const prevDate = priorDatesWithPlan[0] || null;
    const previousDayPlan = prevDate
      ? {
          date: prevDate,
          text: records[prevDate].nextDayPlan,
          plannedPages: records[prevDate].plannedPages,
        }
      : null;
    const history = Object.values(records).sort((a, b) => b.date.localeCompare(a.date));
    return { today, current, previousDayPlan, history } as T;
  }
  if (path === '/api/screenwriting/daily-blocks' && method === 'POST') {
    const targetDate = String(body.date || today);
    if (!state.screenwritingDayRecords) state.screenwritingDayRecords = {};
    const prev = state.screenwritingDayRecords[targetDate] || {
      date: targetDate,
      analysis: '',
      result: '',
      nextDayPlan: '',
      pagesWritten: 0,
      plannedPages: 5,
      workedWell: '',
      didNotWork: '',
      sceneTurnNote: '',
      yesterdayPlanStatus: 'pending' as const,
      updatedAt: '',
    };
    const nextPages =
      typeof body.pagesWritten === 'number'
        ? Math.max(0, body.pagesWritten)
        : (prev.pagesWritten ?? 0);
    const nextPlannedPages =
      typeof body.plannedPages === 'number'
        ? Math.max(0, body.plannedPages)
        : (prev.plannedPages ?? 5);
    const nextRecord: ScreenwritingDayRecord = {
      date: targetDate,
      analysis: typeof body.analysis === 'string' ? body.analysis : prev.analysis,
      result: typeof body.result === 'string' ? body.result : prev.result,
      nextDayPlan: typeof body.nextDayPlan === 'string' ? body.nextDayPlan : prev.nextDayPlan,
      pagesWritten: nextPages,
      plannedPages: nextPlannedPages,
      workedWell: typeof body.workedWell === 'string' ? body.workedWell : (prev.workedWell || ''),
      didNotWork: typeof body.didNotWork === 'string' ? body.didNotWork : (prev.didNotWork || ''),
      sceneTurnNote:
        typeof body.sceneTurnNote === 'string' ? body.sceneTurnNote : (prev.sceneTurnNote || ''),
      yesterdayPlanStatus:
        body.yesterdayPlanStatus === 'pending' ||
        body.yesterdayPlanStatus === 'partial' ||
        body.yesterdayPlanStatus === 'done'
          ? body.yesterdayPlanStatus
          : (prev.yesterdayPlanStatus || 'pending'),
      updatedAt: new Date().toISOString(),
    };
    state.screenwritingDayRecords[targetDate] = nextRecord;
    if (!state.screenwritingDaily) state.screenwritingDaily = {};
    state.screenwritingDaily[targetDate] = {
      didWriteToday: nextPages > 0,
      analyzedAndRead: Boolean(nextRecord.analysis.trim() || nextRecord.workedWell?.trim()),
      pagesWritten: nextPages,
    };
    const hasContent = Boolean(
      nextPages > 0 ||
        nextRecord.analysis.trim() ||
        nextRecord.result.trim() ||
        nextRecord.workedWell?.trim() ||
        nextRecord.didNotWork?.trim() ||
        nextRecord.sceneTurnNote?.trim() ||
        nextRecord.nextDayPlan.trim()
    );
    if (hasContent && targetDate === today) {
      const plan = ensureTodayPlan(state);
      plan.scriptDone = true;
      recordDailyProgressMetric(state, targetDate, {
        taskDelta: 1,
        taskTitle: 'Screenwriting: daily log',
      });
    }
    saveState(state);
    return nextRecord as T;
  }

  // Story Ideas ("Мої ідеї")
  if (path === '/api/story-ideas' && method === 'GET') {
    return (state.storyIdeas || []) as T;
  }
  if (path === '/api/story-ideas' && method === 'POST') {
    const idea: StoryIdeaItem = {
      id: ++state.nextId,
      title: String(body.title || '').trim(),
      shortPlot: String(body.shortPlot || '').trim(),
      genreOrFormat: body.genreOrFormat ? String(body.genreOrFormat).trim() : null,
      notes: body.notes ? String(body.notes).trim() : null,
      status: String(body.status || 'нова'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.storyIdeas = [idea, ...(state.storyIdeas || [])];
    saveState(state);
    return idea as T;
  }
  if (path.startsWith('/api/story-ideas/') && method === 'PATCH') {
    const id = Number(path.split('/').pop());
    const idx = (state.storyIdeas || []).findIndex((x) => x.id === id);
    if (idx !== -1 && state.storyIdeas) {
      state.storyIdeas[idx] = {
        ...state.storyIdeas[idx],
        ...body,
        updatedAt: new Date().toISOString(),
      };
      saveState(state);
      return state.storyIdeas[idx] as T;
    }
    throw new Error('Ідею не знайдено');
  }
  if (path.startsWith('/api/story-ideas/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.storyIdeas = (state.storyIdeas || []).filter((x) => x.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  // Notes & Links
  if (path === '/api/notes' && method === 'GET') return state.notes as T;
  if (path === '/api/notes' && method === 'POST') {
    const type: 'text' | 'link' = body.type === 'link' ? 'link' : 'text';
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    const safeUrl = rawUrl ? sanitizeExternalUrl(rawUrl) : null;
    if (type === 'link' && !safeUrl) {
      throw new Error('Вкажіть коректне посилання (наприклад, https://...)');
    }
    const content = String(body.content || '').trim();
    if (type === 'text' && !content) {
      throw new Error('Введіть текст нотатки');
    }
    const category = String(body.category || body.track || 'general');
    const created: LocalNoteItem = {
      id: ++state.nextId,
      date: body.date || today,
      track: category,
      category,
      type,
      url: safeUrl,
      title: body.title ? String(body.title).trim() : null,
      content,
      createdAt: new Date().toISOString(),
    };
    state.notes.unshift(created);
    saveState(state);
    return created as T;
  }
  if (path.startsWith('/api/notes/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.notes = state.notes.filter((n) => n.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/mistakes' && method === 'GET') return state.mistakes as T;
  if (path.startsWith('/api/mistakes/') && method === 'PATCH') {
    const id = Number(path.split('/').pop());
    const m = state.mistakes.find((x) => x.id === id);
    if (!m) throw new Error('Помилку не знайдено');
    m.resolved = Boolean(body.resolved ?? true);
    saveState(state);
    return m as T;
  }
  if (path === '/api/progress' && method === 'GET') {
    if (!state.gamification) {
      state.gamification = createInitialGamificationState(today);
    }
    const gamification = buildGamificationSummary(state.gamification, state.words, today);
    const zeroReps = state.words.filter((w) => (w.repetitionCount ?? w.card?.reps ?? 0) === 0).length;
    const lowReps = state.words.filter((w) => {
      const r = w.repetitionCount ?? w.card?.reps ?? 0;
      return r >= 1 && r <= 2;
    }).length;
    const highReps = state.words.filter((w) => (w.repetitionCount ?? w.card?.reps ?? 0) >= 3).length;

    return {
      today,
      plans: state.plans,
      dailyProgressByDate: state.dailyProgressByDate || {},
      screenwritingDayRecords: state.screenwritingDayRecords || {},
      gamification,
      repetitionBreakdown: {
        zero: zeroReps,
        low: lowReps,
        mastered: highReps,
        totalRepetitions: state.words.reduce(
          (sum, w) => sum + (w.repetitionCount ?? w.card?.reps ?? 0),
          0
        ),
      },
      statusCounts: {
        нове: state.words.filter((w) => w.status === 'нове').length,
        'не знаю': state.words.filter((w) => w.status === 'не знаю').length,
        вчу: state.words.filter((w) => w.status === 'вчу').length,
        вивчила: state.words.filter((w) => w.status === 'вивчила').length,
        знаю: state.words.filter((w) => w.status === 'знаю').length,
      },
      newWordsWeek: state.words.length,
      lessonsCompleted: state.completedLessonIds.length,
      accuracyByType: [],
      hardestWords: state.words.filter((w) => w.status === 'не знаю').slice(0, 6),
      debates: {
        totalMinutes: state.debates.reduce((s, d) => s + d.durationMinutes, 0),
        sessionsCount: state.debates.length,
        recent: state.debates.slice(0, 6),
      },
      selfDev: {
        entriesCount: state.selfDevEntries.length,
        recent: state.selfDevEntries.slice(0, 6),
      },
      screenwriting: {
        analysesCount: state.screenplayNotes.length,
      },
      tasksCompleted: state.tasks.filter((t) => t.completed).length,
      tasksOpen: state.tasks.filter((t) => !t.completed).length,
    } as T;
  }

  if (path === '/api/backup' && method === 'GET') {
    return state as T;
  }

  // Grammar rule completion
  if (path === '/api/grammar/complete' && method === 'POST') {
    const ruleId = String(body.ruleId || '').trim();
    const list = new Set(state.user.grammarCompletedIdsJson || []);
    const shouldComplete = typeof body.completed === 'boolean' ? body.completed : !list.has(ruleId);
    if (shouldComplete) {
      list.add(ruleId);
      const plan = ensureTodayPlan(state);
      plan.englishDone = true;
    } else {
      list.delete(ruleId);
    }
    state.user.grammarCompletedIdsJson = Array.from(list);
    saveState(state);
    return { grammarCompletedIdsJson: state.user.grammarCompletedIdsJson } as T;
  }

  // Developer Window (Config Password + DB Proposals)
  if (path === '/api/developer/verify' && method === 'POST') {
    const entered = String(body.password || '').trim();
    const ok = entered === APP_CONFIG.developerPasscode;
    if (!ok) {
      throw new Error('Невірний пароль розробника');
    }
    return { ok: true } as T;
  }
  if (path === '/api/developer/proposals' && method === 'GET') {
    return (state.developerProposals || []) as T;
  }
  if (path === '/api/developer/proposals' && method === 'POST') {
    const title = String(body.title || '').trim();
    if (!title) throw new Error('Вкажіть назву пропозиції або блоку для створення');
    const created: DeveloperProposalItem = {
      id: ++state.nextId,
      title,
      category: String(body.category || 'Граматика').trim(),
      details: body.details ? String(body.details).trim() : null,
      source: String(body.source || 'user'),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    state.developerProposals = [created, ...(state.developerProposals || [])];
    saveState(state);
    return created as T;
  }
  if (path.startsWith('/api/developer/proposals/') && method === 'PATCH') {
    const id = Number(path.split('/').pop());
    const idx = (state.developerProposals || []).findIndex((p) => p.id === id);
    if (idx === -1 || !state.developerProposals) throw new Error('Пропозицію не знайдено');
    state.developerProposals[idx] = {
      ...state.developerProposals[idx],
      ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim() } : {}),
      ...(typeof body.details === 'string' ? { details: body.details.trim() || null } : {}),
      ...(body.status === 'pending' || body.status === 'done' ? { status: body.status } : {}),
    };
    saveState(state);
    return state.developerProposals[idx] as T;
  }
  if (path.startsWith('/api/developer/proposals/') && method === 'DELETE') {
    const id = Number(path.split('/').pop());
    state.developerProposals = (state.developerProposals || []).filter((p) => p.id !== id);
    saveState(state);
    return { ok: true } as T;
  }

  throw new Error(`Маршрут ${method} ${path} не підтримується у версії без сервера.`);
}

export function exportLocalBackupJson(): string {
  return JSON.stringify(loadState(), null, 2);
}

/**
 * Доповнює щойно додані слова з фідбеку: переклад (якщо його не було), IPA, частина мови,
 * синоніми, приклади. Працює паралельно й з обмеженням часу, щоб не «вішати» інтерфейс.
 * Слово вже лежить у базі до цього кроку — навіть якщо збагачення не вдалося, воно не втрачається.
 */
async function enrichFeedbackWords(words: WordItem[], budgetMs = 15000): Promise<void> {
  const deadline = Date.now() + budgetMs;
  const queue = [...words];
  const worker = async () => {
    while (queue.length > 0 && Date.now() < deadline) {
      const w = queue.shift();
      if (!w) return;
      try {
        if (isPlaceholderUk(w.uk)) {
          const tr = await translateToUkrainian(w.en);
          if (tr) {
            w.uk = tr;
            w.needsReview = true; // машинний переклад — варто перевірити оком
          }
        }
        const check = await verifyWordWithLinguisticAI(w);
        Object.assign(w, check.word);
      } catch {
        /* слово лишається як є */
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

async function applyLocalTutorFeedback(
  state: LocalStoreState,
  rawText: string,
  source: 'web',
  today: string
) {
  const structured = extractStructuredTutorFeedback(rawText);

  // «Вже відоме» = те, що зараз лежить у словнику. Слова зі старих фідбеків, яких у словнику
  // немає (наприклад, видалені), не блокують нові; а явно видалені користувачем — не повертаємо.
  const previousSet = new Set<string>();
  for (const w of state.words) {
    previousSet.add(w.en.trim().toLowerCase());
  }
  const newlyAdded: WordItem[] = [];

  const foundCount = structured.wordsToLearn.length;
  let skippedPreviousCount = 0;
  const added: TutorFeedbackItem['wordsToAddJson'] = [];

  for (const item of structured.wordsToLearn) {
    const key = item.en.trim().toLowerCase();
    if (!key) continue;
    if (previousSet.has(key) || isWordDeleted(state, item.en, null)) {
      skippedPreviousCount += 1;
      continue;
    }
    previousSet.add(key);
    const newWord: WordItem = {
      id: ++state.nextId,
      en: item.en,
      uk: item.uk || UK_PLACEHOLDER,
      whereFound: `Фідбек репетитора (${today})`,
      ipa: null,
      readingUk: '',
      audioUrl: null,
      partOfSpeech: item.en.includes(' ') ? 'фраза / вираз' : null,
      examplesJson: item.exampleEn ? [{ en: item.exampleEn, uk: item.uk || '' }] : [],
      collocationsJson: [],
      antonymsJson: [],
      similarMistakesJson: item.reasonUk ? [item.reasonUk] : [],
      zipfScore: null,
      frequencyLabel: 'Інколи',
      isNgsl: false,
      spokenUsage: 'інколи',
      isAiEstimated: false,
      isIpaAiGenerated: false,
      needsReview: !item.uk,
      register: 'нейтральне',
      dataSource: 'tutor_feedback',
      status: 'нове',
      repetitionCount: 0,
      priority: 'high',
      lastReviewedAt: null,
      aiVerified: false,
      aiCorrectedIpa: false,
      aiCheckedAt: null,
      correctDaysJson: [],
      recentErrorDatesJson: [],
      sentenceSuccessCount: 0,
      createdAt: new Date().toISOString(),
      card: { due: new Date().toISOString(), scheduledDays: 0, reps: 0, lapses: 0, state: 0 },
    };
    state.words.unshift(newWord);
    newlyAdded.push(newWord);
    added.push({
      en: item.en,
      uk: item.uk || UK_PLACEHOLDER,
      ipa: '',
      readingUk: '',
      isPhrase: item.en.includes(' '),
      reasonUk: item.reasonUk,
      ...(item.exampleEn ? { exampleEn: item.exampleEn } : {}),
    });
  }

  if (newlyAdded.length > 0) {
    await enrichFeedbackWords(newlyAdded);
    // Підтягуємо уточнені дані (переклад, IPA) у запис фідбеку.
    for (const entry of added) {
      const w = newlyAdded.find((x) => x.en === entry.en);
      if (!w) continue;
      entry.uk = w.uk;
      entry.ipa = w.ipa || '';
    }
  }

  for (const rule of structured.rules) {
    if (!rule.wrongEn || rule.wrongEn === '—') continue;
    state.mistakes.unshift({
      id: ++state.nextId,
      originalText: `Фідбек репетитора (${today}) · ${rule.titleUk}`.slice(0, 220),
      userFragment: rule.wrongEn,
      correction: rule.betterEn,
      explanationUk: rule.ruleUk,
      ruleUk: rule.drillEn ? `Drill: ${rule.drillEn}` : rule.titleUk,
      resolved: false,
      createdAt: new Date().toISOString(),
    });
  }

  const processedCount = added.length;
  const fb: TutorFeedbackItem = {
    id: ++state.nextId,
    date: today,
    source,
    rawText,
    summaryUk: `Проаналізовано новий фідбек: знайдено ${foundCount} слів/виразів, опрацьовано ${processedCount} та сформовано ${structured.rules.length} правил у стилі репетитора.`,
    nextLessonTopicUk:
      structured.titleHintUk ||
      structured.grammarFocus.slice(0, 2).join(' · ') ||
      'Закріплення нових слів і правил зауважень репетитора',
    grammarFocusJson:
      structured.grammarFocus.length > 0
        ? structured.grammarFocus
        : ['Дієслово-зв’язка am / is / are', 'Збереження Past Simple у розповіді'],
    recommendationsJson:
      structured.recommendations.length > 0
        ? structured.recommendations
        : ['Відпрацювати всі слова з нового фідбеку у 5 вправах', 'Проговорити дрили вголос'],
    rulesJson: structured.rules,
    wordsToRepeatJson: [],
    wordsToAddJson: added,
    foundCount,
    processedCount,
    skippedPreviousCount,
    createdAt: new Date().toISOString(),
  };
  state.tutorFeedbacks = [fb, ...(state.tutorFeedbacks || [])];

  const proposedList = extractDeveloperProposalTitlesFromFeedback({
    nextLessonTopicUk: fb.nextLessonTopicUk,
    grammarFocus: fb.grammarFocusJson || [],
    rules: fb.rulesJson || [],
  });
  const currentProps = state.developerProposals || [];
  const existingPropKeys = new Set(currentProps.map((p) => p.title.trim().toLowerCase()));
  for (const item of proposedList) {
    const k = item.title.trim().toLowerCase();
    if (!k || existingPropKeys.has(k)) continue;
    existingPropKeys.add(k);
    currentProps.unshift({
      id: ++state.nextId,
      title: item.title,
      category: item.category,
      details: item.details,
      source: 'tutor_feedback',
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
  }
  state.developerProposals = currentProps;

  return {
    feedback: fb,
    addedWords: added,
    repeatedWords: [],
    rules: structured.rules,
    foundCount,
    processedCount,
    skippedPreviousCount,
  };
}

export function importLocalBackupJson(jsonText: string) {
  const parsed = JSON.parse(jsonText) as Partial<LocalStoreState>;
  const current = loadState();
  const merged: LocalStoreState = {
    ...current,
    ...parsed,
    user: parsed.user || current.user,
  };
  saveState(merged);
}
