import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card } from 'ts-fsrs';
import { getKyivToday } from './wordfreq.ts';

export function buildFsrsInstance(requestRetention = 0.9) {
  const params = generatorParameters({
    request_retention: requestRetention,
    enable_fuzz: true,
  });
  return fsrs(params);
}

export function createNewDbCardData() {
  const card = createEmptyCard(new Date());
  return {
    due: card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: 0,
    scheduledDays: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learningSteps: card.learning_steps,
    state: card.state as number,
    lastReview: card.last_review ?? null,
  };
}

export function dbCardToFsrs(dbCard: {
  due: Date;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  state: number;
  lastReview: Date | null;
}): Card {
  return {
    due: new Date(dbCard.due),
    stability: dbCard.stability,
    difficulty: dbCard.difficulty,
    scheduled_days: dbCard.scheduledDays,
    reps: dbCard.reps,
    lapses: dbCard.lapses,
    learning_steps: dbCard.learningSteps,
    state: dbCard.state as State,
    last_review: dbCard.lastReview ? new Date(dbCard.lastReview) : undefined,
  };
}

export function scheduleFsrsReview(
  dbCard: Parameters<typeof dbCardToFsrs>[0],
  ratingNum: 1 | 2 | 3 | 4,
  requestRetention = 0.9
) {
  const f = buildFsrsInstance(requestRetention);
  const fsrsCard = dbCardToFsrs(dbCard);
  const now = new Date();
  const ratingMap = {
    1: Rating.Again,
    2: Rating.Hard,
    3: Rating.Good,
    4: Rating.Easy,
  } as const;
  const result = f.repeat(fsrsCard, now)[ratingMap[ratingNum]];
  const next = result.card;
  const elapsedDays = dbCard.lastReview
    ? Math.max(0, Math.floor((now.getTime() - new Date(dbCard.lastReview).getTime()) / 86400000))
    : 0;
  return {
    due: next.due,
    stability: next.stability,
    difficulty: next.difficulty,
    elapsedDays,
    scheduledDays: next.scheduled_days,
    reps: next.reps,
    lapses: next.lapses,
    learningSteps: next.learning_steps,
    state: next.state as number,
    lastReview: next.last_review ?? now,
  };
}

/**
 * Word status progression rules:
 * - 'не знаю': error or 'забула' (rating 1). Practiced daily across 3-4 exercises until 'вчу'.
 * - 'вчу': correct answers on 2 different days (correctDaysJson.length >= 2).
 * - 'вивчила': interval > 21 days AND used properly twice in own sentence (sentenceSuccessCount >= 2).
 * - 'знаю': marked "Вже знаю" and passed bidirectional check (60-90 day check).
 * - Demotion: mistake on 'вивчила' or 'знаю' returns to 'вчу'; second mistake in same week -> 'не знаю'.
 */
export function computeNextWordStatus(params: {
  currentStatus: string;
  isCorrect: boolean;
  scheduledDays: number;
  correctDays: string[];
  sentenceSuccessCount: number;
  recentErrorDates: string[];
}): {
  status: string;
  correctDays: string[];
  recentErrorDates: string[];
} {
  const today = getKyivToday();
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const recentErrors = (params.recentErrorDates || []).filter((d) => d >= sevenDaysAgo);

  if (!params.isCorrect) {
    const updatedErrors = [...recentErrors, today];
    if (params.currentStatus === 'вивчила' || params.currentStatus === 'знаю') {
      if (updatedErrors.length >= 2) {
        return { status: 'не знаю', correctDays: params.correctDays, recentErrorDates: updatedErrors };
      }
      return { status: 'вчу', correctDays: params.correctDays, recentErrorDates: updatedErrors };
    }
    return { status: 'не знаю', correctDays: params.correctDays, recentErrorDates: updatedErrors };
  }

  const updatedCorrectDays = params.correctDays.includes(today)
    ? params.correctDays
    : [...params.correctDays, today];

  if (params.currentStatus === 'знаю') {
    return { status: 'знаю', correctDays: updatedCorrectDays, recentErrorDates: recentErrors };
  }

  if (params.scheduledDays > 21 && params.sentenceSuccessCount >= 2) {
    return { status: 'вивчила', correctDays: updatedCorrectDays, recentErrorDates: recentErrors };
  }

  if (params.currentStatus === 'не знаю' || params.currentStatus === 'нове') {
    if (updatedCorrectDays.length >= 2) {
      return { status: 'вчу', correctDays: updatedCorrectDays, recentErrorDates: recentErrors };
    }
    return {
      status: params.currentStatus === 'нове' ? 'вчу' : 'не знаю',
      correctDays: updatedCorrectDays,
      recentErrorDates: recentErrors,
    };
  }

  return { status: params.currentStatus, correctDays: updatedCorrectDays, recentErrorDates: recentErrors };
}

export function computeAdaptivePlan(params: {
  accuracy7d: number;
  dueQueueCount: number;
  daysSinceLastActivity: number;
  highAccuracyLimit?: number;
  midAccuracyLimit?: number;
  pauseThreshold?: number;
}) {
  const highLimit = params.highAccuracyLimit ?? 9;
  const midLimit = params.midAccuracyLimit ?? 6;
  const pauseThreshold = params.pauseThreshold ?? 60;

  if (params.daysSinceLastActivity >= 3) {
    return {
      mode: 'soft_return' as const,
      newWordsAllowed: 0,
      reviewLimit: 20,
      messageUk: 'М’яке повернення після перерви: 20 карток повторення й останній урок.',
      harderExercises: false,
    };
  }

  if (params.accuracy7d < 70 || params.dueQueueCount > pauseThreshold) {
    return {
      mode: 'pause_new' as const,
      newWordsAllowed: 0,
      reviewLimit: 40,
      messageUk: 'Пауза на нові слова: закріплюємо поточну чергу повторень.',
      harderExercises: false,
    };
  }

  if (params.accuracy7d >= 85 && params.dueQueueCount < 25) {
    return {
      mode: 'boost' as const,
      newWordsAllowed: highLimit,
      reviewLimit: 35,
      messageUk: `Точність ${params.accuracy7d}% — можна брати до ${highLimit} нових слів і складніші вправи.`,
      harderExercises: true,
    };
  }

  return {
    mode: 'steady' as const,
    newWordsAllowed: midLimit,
    reviewLimit: 30,
    messageUk: `Стабільний темп: до ${midLimit} нових слів на день.`,
    harderExercises: false,
  };
}
