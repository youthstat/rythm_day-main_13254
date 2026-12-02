import { db } from '../db/index.ts';
import {
  words,
  cards,
  categories,
  wordCategories,
  synonyms,
  tutorFeedbacks,
  mistakes,
  users,
  developerProposals,
} from '../db/schema.ts';
import { eq, and, desc } from 'drizzle-orm';
import { enrichWord } from './dictionary.ts';
import { createNewDbCardData } from './fsrsService.ts';
import { analyzeTutorFeedbackWithAi } from './aiExercises.ts';
import { getKyivToday } from './wordfreq.ts';
import { extractDeveloperProposalTitlesFromFeedback } from '../data/grammarData.ts';
import type { TutorFeedbackWordToAdd } from '../types/app.ts';

export function attachReadablePhonetics<T extends { en: string; ipa?: string | null; readingUk?: string | null }>(
  item: T
): T & { readingUk: string } {
  return {
    ...item,
    readingUk: '',
  };
}

export async function analyzeAndApplyTutorFeedback(params: {
  userId: number;
  rawText: string;
  source: 'telegram' | 'web';
}) {
  const today = getKyivToday();
  const [user] = await db.select().from(users).where(eq(users.id, params.userId));
  const accent: 'US' | 'UK' = user?.accent === 'UK' ? 'UK' : 'US';

  const existingWords = await db
    .select()
    .from(words)
    .where(eq(words.userId, params.userId));

  const previousFeedbacks = await db
    .select()
    .from(tutorFeedbacks)
    .where(eq(tutorFeedbacks.userId, params.userId))
    .orderBy(desc(tutorFeedbacks.createdAt));

  // Collect all words from previous feedbacks so we NEVER repeat old feedback words
  const previousFeedbackWordSet = new Set<string>();
  for (const prev of previousFeedbacks) {
    for (const pw of prev.wordsToAddJson || []) {
      if (pw?.en) previousFeedbackWordSet.add(pw.en.trim().toLowerCase());
    }
  }
  for (const w of existingWords) {
    if (w.dataSource === 'tutor_feedback') {
      previousFeedbackWordSet.add(w.en.trim().toLowerCase());
    }
  }

  const analysis = await analyzeTutorFeedbackWithAi({
    rawText: params.rawText,
    previousFeedbackWords: Array.from(previousFeedbackWordSet),
    userKey: String(params.userId),
    dateStr: today,
  });

  const existingMap = new Map(existingWords.map((w) => [w.en.trim().toLowerCase(), w]));

  // Process EVERY SINGLE word/expression from the NEW feedback (NO .slice cap!)
  const foundCount = (analysis.wordsToAdd || []).length;
  let skippedPreviousCount = 0;
  const addedWordsDetails: TutorFeedbackWordToAdd[] = [];

  for (const item of analysis.wordsToAdd || []) {
    const cleanEn = item.en.trim();
    if (!cleanEn) continue;
    const key = cleanEn.toLowerCase();

    // Work ONLY with newest feedback — do NOT repeat words from previous feedbacks / already in dictionary
    if (previousFeedbackWordSet.has(key) || existingMap.has(key)) {
      skippedPreviousCount += 1;
      continue;
    }

    const enriched = await enrichWord({
      en: cleanEn,
      uk: item.uk,
      accent,
      userKey: `tutor:${params.userId}`,
      dateStr: today,
    });

    const finalReadingUk = '';
    const finalUk = item.uk?.trim() || enriched.suggestedTranslationUk || 'уточнити переклад';

    const examplesList: Array<{ en: string; uk: string }> = [];
    if (item.exampleEn?.trim()) {
      examplesList.push({
        en: item.exampleEn.trim(),
        uk: finalUk,
      });
    }
    for (const ex of enriched.examples || []) {
      if (ex?.en && !examplesList.some((e) => e.en.toLowerCase() === ex.en.toLowerCase())) {
        examplesList.push(ex);
      }
    }

    const [createdWord] = await db
      .insert(words)
      .values({
        userId: params.userId,
        en: cleanEn,
        uk: finalUk,
        whereFound: `Фідбек репетитора (${today})`,
        ipa: enriched.ipa,
        readingUk: finalReadingUk,
        audioUrl: enriched.audioUrl,
        partOfSpeech: enriched.partOfSpeech || (item.isPhrase || cleanEn.includes(' ') ? 'фраза / вираз' : ''),
        examplesJson: examplesList,
        collocationsJson: enriched.collocations,
        antonymsJson: enriched.antonyms,
        similarMistakesJson: enriched.similarMistakes,
        zipfScore: enriched.zipfScore,
        frequencyLabel: enriched.frequencyLabel,
        isNgsl: enriched.isNgsl,
        spokenUsage: enriched.spokenUsage,
        isAiEstimated: enriched.isAiEstimated,
        isIpaAiGenerated: enriched.isIpaAiGenerated,
        needsReview: false,
        register: enriched.register,
        dataSource: 'tutor_feedback',
        status: 'нове',
        correctDaysJson: [],
        recentErrorDatesJson: [],
      })
      .returning();

    if (!createdWord?.id) continue;

    existingMap.set(key, createdWord);
    previousFeedbackWordSet.add(key);

    await db.insert(cards).values({
      userId: params.userId,
      wordId: createdWord.id,
      ...createNewDbCardData(),
    });

    const catsToAttach = [...enriched.suggestedCategories];
    if (item.isPhrase || cleanEn.includes(' ')) {
      catsToAttach.push({ name: 'сталий вираз', type: 'тип' });
    }
    for (const cat of catsToAttach) {
      let [catRow] = await db
        .select()
        .from(categories)
        .where(and(eq(categories.name, cat.name), eq(categories.type, cat.type)));
      if (!catRow) {
        [catRow] = await db
          .insert(categories)
          .values({ userId: params.userId, name: cat.name, type: cat.type })
          .returning();
      }
      if (catRow?.id) {
        await db.insert(wordCategories).values({ wordId: createdWord.id, categoryId: catRow.id });
      }
    }

    for (const syn of enriched.synonyms) {
      await db.insert(synonyms).values({
        wordId: createdWord.id,
        ...syn,
      });
    }

    addedWordsDetails.push({
      en: createdWord.en,
      uk: createdWord.uk,
      ipa: createdWord.ipa || '',
      readingUk: finalReadingUk,
      isPhrase: Boolean(item.isPhrase || cleanEn.includes(' ')),
      reasonUk: item.reasonUk || 'Додано з фідбеку репетитора',
      ...(item.exampleEn ? { exampleEn: item.exampleEn } : {}),
    });
  }

  // Save dynamic rules from tutor feedback into mistakes table for tracking
  for (const rule of analysis.rules || []) {
    if (!rule.wrongEn || rule.wrongEn === '—') continue;
    await db.insert(mistakes).values({
      userId: params.userId,
      originalText: `Фідбек репетитора (${today}) · ${rule.titleUk}`.slice(0, 220),
      userFragment: rule.wrongEn,
      correction: rule.betterEn,
      explanationUk: rule.ruleUk,
      ruleUk: rule.drillEn ? `Drill: ${rule.drillEn}` : rule.titleUk,
      resolved: false,
    });
  }

  const processedCount = addedWordsDetails.length;

  const [savedFeedback] = await db
    .insert(tutorFeedbacks)
    .values({
      userId: params.userId,
      date: today,
      source: params.source,
      rawText: params.rawText,
      summaryUk: analysis.summaryUk,
      nextLessonTopicUk: analysis.nextLessonTopicUk,
      grammarFocusJson: analysis.grammarFocus,
      recommendationsJson: analysis.recommendations,
      rulesJson: analysis.rules || [],
      wordsToRepeatJson: [],
      wordsToAddJson: addedWordsDetails,
      foundCount,
      processedCount,
      skippedPreviousCount,
    })
    .returning();

  // Auto-save new rule/block creation proposals for the developer
  const existingProposals = await db
    .select()
    .from(developerProposals)
    .where(eq(developerProposals.userId, params.userId));
  const existingTitleSet = new Set(existingProposals.map((p) => p.title.trim().toLowerCase()));
  const newProposals = extractDeveloperProposalTitlesFromFeedback({
    nextLessonTopicUk: analysis.nextLessonTopicUk,
    grammarFocus: analysis.grammarFocus || [],
    rules: analysis.rules || [],
  });
  for (const item of newProposals) {
    const key = item.title.trim().toLowerCase();
    if (!key || existingTitleSet.has(key)) continue;
    existingTitleSet.add(key);
    await db.insert(developerProposals).values({
      userId: params.userId,
      title: item.title,
      category: item.category,
      details: item.details,
      source: 'tutor_feedback',
      status: 'pending',
    });
  }

  return {
    feedback: savedFeedback,
    addedWords: addedWordsDetails,
    repeatedWords: [],
    rules: analysis.rules || [],
    foundCount,
    processedCount,
    skippedPreviousCount,
  };
}

export async function getDailyEnglishPackForUser(userId: number) {
  const userWords = await db
    .select()
    .from(words)
    .where(eq(words.userId, userId))
    .orderBy(desc(words.createdAt));
  const userCards = await db.select().from(cards).where(eq(cards.userId, userId));
  const allCats = await db.select().from(categories);
  const allWordCats = await db.select().from(wordCategories);
  const allSyns = await db.select().from(synonyms);
  const feedbackRows = await db
    .select()
    .from(tutorFeedbacks)
    .where(eq(tutorFeedbacks.userId, userId))
    .orderBy(desc(tutorFeedbacks.createdAt))
    .limit(15);

  const cardByWord = new Map(userCards.map((c) => [c.wordId, c]));
  const catById = new Map(allCats.map((c) => [c.id, c]));
  const now = new Date();
  const threeDaysAgo = Date.now() - 3 * 86400000;

  const enriched = userWords.map((w) => {
    const catIds = allWordCats.filter((wc) => wc.wordId === w.id).map((wc) => wc.categoryId);
    const wordCats = catIds.map((id) => catById.get(id)).filter(Boolean);
    const wordSyns = allSyns.filter((s) => s.wordId === w.id);
    const card = cardByWord.get(w.id) || null;
    return {
      ...attachReadablePhonetics(w),
      card,
      categories: wordCats,
      synonyms: wordSyns,
    };
  });

  const newWords = enriched.filter((w) => {
    const isFresh = w.createdAt ? new Date(w.createdAt).getTime() >= threeDaysAgo : true;
    const reps = w.card?.reps ?? 0;
    return w.status === 'нове' || (w.dataSource === 'tutor_feedback' && reps === 0) || (w.status === 'вчу' && reps === 0 && isFresh);
  });

  const newIds = new Set(newWords.map((w) => w.id));
  const reviewWords = enriched.filter((w) => {
    if (newIds.has(w.id)) return false;
    const isDue = !w.card || new Date(w.card.due) <= now;
    return isDue || (w.card?.reps ?? 0) > 0 || w.status === 'не знаю' || w.status === 'вчу' || w.status === 'вивчила';
  });

  const phrases = enriched.filter(
    (w) =>
      w.en.trim().includes(' ') ||
      (w.categories || []).some((c) =>
        ['фразове дієслово', 'ідіома', 'сталий вираз', 'розмовна фраза'].includes(c?.name || '')
      )
  );

  return {
    newWords,
    reviewWords,
    phrases,
    latestTutorFeedback: feedbackRows[0] || null,
    feedbackHistory: feedbackRows,
  };
}
