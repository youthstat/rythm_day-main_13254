import type { GamificationBadge, GamificationSummary, WordItem } from '../types/app.ts';

export interface GamificationStoreState {
  loginDates: string[];
  points: number;
  todayCompletedByDate: Record<string, number>;
  totalCompletedCount: number;
  dailyActivity: Record<string, { completions: number; points: number }>;
  badgesUnlockedAt?: Record<string, string>;
}

export function createInitialGamificationState(today: string): GamificationStoreState {
  return {
    loginDates: [today],
    points: 1,
    todayCompletedByDate: { [today]: 0 },
    totalCompletedCount: 0,
    dailyActivity: { [today]: { completions: 0, points: 1 } },
    badgesUnlockedAt: {},
  };
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function computeLoginStreak(loginDates: string[], today: string): {
  current: number;
  longest: number;
} {
  const unique = Array.from(new Set(loginDates.filter(Boolean))).sort();
  if (unique.length === 0) return { current: 0, longest: 0 };

  const set = new Set(unique);
  let anchor = set.has(today) ? today : shiftIsoDate(today, -1);
  let current = 0;
  while (set.has(anchor)) {
    current += 1;
    anchor = shiftIsoDate(anchor, -1);
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i += 1) {
    if (shiftIsoDate(unique[i - 1], 1) === unique[i]) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  return { current, longest: Math.max(longest, current) };
}

/** Нараховує +1 бал входу за сьогодні, якщо ще не зараховано. Повертає true, якщо стан змінився. */
export function recordDailyLogin(
  gamification: GamificationStoreState,
  today: string
): boolean {
  if (!Array.isArray(gamification.loginDates)) gamification.loginDates = [];
  if (!gamification.dailyActivity) gamification.dailyActivity = {};
  if (!gamification.todayCompletedByDate) gamification.todayCompletedByDate = {};
  if (gamification.loginDates.includes(today)) {
    return false;
  }
  gamification.loginDates.push(today);
  gamification.points = (gamification.points || 0) + 1;
  if (!gamification.dailyActivity[today]) {
    gamification.dailyActivity[today] = { completions: 0, points: 0 };
  }
  gamification.dailyActivity[today].points += 1;
  return true;
}

/** Зараховує виконання завдання/слова та додає бали. */
export function recordExerciseCompletion(
  gamification: GamificationStoreState,
  today: string,
  pointsEarned = 5,
  completionsCount = 1
): void {
  if (!Array.isArray(gamification.loginDates)) gamification.loginDates = [];
  if (!gamification.dailyActivity) gamification.dailyActivity = {};
  if (!gamification.todayCompletedByDate) gamification.todayCompletedByDate = {};
  if (!gamification.loginDates.includes(today)) {
    gamification.loginDates.push(today);
    gamification.points = (gamification.points || 0) + 1;
  }
  gamification.todayCompletedByDate[today] =
    (gamification.todayCompletedByDate[today] || 0) + completionsCount;
  gamification.totalCompletedCount = (gamification.totalCompletedCount || 0) + completionsCount;
  gamification.points = (gamification.points || 0) + pointsEarned;

  if (!gamification.dailyActivity[today]) {
    gamification.dailyActivity[today] = { completions: 0, points: 0 };
  }
  gamification.dailyActivity[today].completions += completionsCount;
  gamification.dailyActivity[today].points += pointsEarned;
}

export function buildGamificationSummary(
  gamification: GamificationStoreState,
  words: WordItem[],
  today: string
): GamificationSummary {
  const { current, longest } = computeLoginStreak(gamification.loginDates || [], today);
  const todayCompletedCount = gamification.todayCompletedByDate?.[today] || 0;
  const totalCompletedCount = gamification.totalCompletedCount || 0;
  const totalReps = words.reduce((sum, w) => sum + (w.repetitionCount ?? w.card?.reps ?? 0), 0);
  const unlockedMap = gamification.badgesUnlockedAt || {};

  const badgeDefs: Array<Omit<GamificationBadge, 'unlocked' | 'unlockedAt'> & { met: boolean }> = [
    {
      id: 'streak_3',
      title: '3 дні поспіль',
      description: 'Стабільний старт: 3 дні входу поспіль',
      threshold: 3,
      kind: 'streak',
      met: longest >= 3,
    },
    {
      id: 'streak_7',
      title: '7 днів поспіль',
      description: 'Тижнева серія без пропусків',
      threshold: 7,
      kind: 'streak',
      met: longest >= 7,
    },
    {
      id: 'streak_30',
      title: '30 днів поспіль',
      description: 'Місяць щоденної дисципліни',
      threshold: 30,
      kind: 'streak',
      met: longest >= 30,
    },
    {
      id: 'completions_10',
      title: '10 виконань',
      description: 'Перші 10 виконаних вправ і повторень',
      threshold: 10,
      kind: 'completions',
      met: totalCompletedCount >= 10,
    },
    {
      id: 'completions_50',
      title: '50 виконань',
      description: 'Постійна практика слів та перекладів',
      threshold: 50,
      kind: 'completions',
      met: totalCompletedCount >= 50 || totalReps >= 50,
    },
    {
      id: 'words_100',
      title: '100+ слів у словнику',
      description: 'Сформована база активної лексики',
      threshold: 100,
      kind: 'words',
      met: words.length >= 100,
    },
  ];

  const badges: GamificationBadge[] = badgeDefs.map((b) => {
    if (b.met && !unlockedMap[b.id]) {
      unlockedMap[b.id] = today;
    }
    return {
      id: b.id,
      title: b.title,
      description: b.description,
      threshold: b.threshold,
      kind: b.kind,
      unlocked: b.met || Boolean(unlockedMap[b.id]),
      unlockedAt: unlockedMap[b.id] || null,
    };
  });
  gamification.badgesUnlockedAt = unlockedMap;

  const recentActivity: Array<{ date: string; completions: number; points: number }> = [];
  for (let offset = -13; offset <= 0; offset += 1) {
    const date = shiftIsoDate(today, offset);
    const entry = gamification.dailyActivity?.[date];
    recentActivity.push({
      date,
      completions: entry?.completions || 0,
      points: entry?.points || (gamification.loginDates.includes(date) ? 1 : 0),
    });
  }

  return {
    loginStreak: current,
    longestStreak: longest,
    points: gamification.points || 0,
    todayCompletedCount,
    todayTargetCount: 10,
    totalCompletedCount,
    loginDatesCount: new Set(gamification.loginDates || []).size,
    badges,
    recentActivity,
  };
}
