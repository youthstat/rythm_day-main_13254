import type { GrammarRuleModule, TutorFeedbackItem } from '../types/app.ts';
import { matchGrammarRulesForTutorFeedback } from '../data/grammarData.ts';

export const BUILTIN_LATEST_MD_FEEDBACK_URL =
  `${import.meta.env.BASE_URL}assets/aistudio/English_feedback_grades_debate_Nov_30_2520cae8.md`;

export interface WeeklyGeneratedExercise {
  id: string;
  type: 'fix' | 'mcq';
  titleUk: string;
  promptUk: string;
  questionEn: string;
  options?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  explanationUk: string;
}

export interface WeeklyFeedbackPlan {
  feedbackId: number;
  date: string;
  source: string;
  topicUk: string;
  summaryUk: string;
  rules: Array<{
    titleUk: string;
    wrongEn: string;
    betterEn: string;
    ruleUk: string;
    drillEn: string;
  }>;
  recommendations: string[];
  matchedGrammarModules: GrammarRuleModule[];
  generatedExercises: WeeklyGeneratedExercise[];
  wordCount: number;
}

function cleanSnippet(s: string): string {
  return s.replace(/^["“«']+|["”»']+$/g, '').trim();
}

function splitSlashVariants(raw: string): string[] {
  return raw
    .split(/\s+\/\s+/)
    .map((p) => cleanSnippet(p))
    .filter(Boolean);
}

export function buildWeeklyPlanFromFeedback(
  latestFeedback: TutorFeedbackItem | null,
  allFeedbacks: TutorFeedbackItem[] = []
): WeeklyFeedbackPlan | null {
  if (!latestFeedback) return null;

  const rules = (latestFeedback.rulesJson || []).map((r) => ({
    titleUk: r.titleUk,
    wrongEn: r.wrongEn || '—',
    betterEn: r.betterEn || '—',
    ruleUk: r.ruleUk || '',
    drillEn: r.drillEn || '',
  }));

  const generatedExercises: WeeklyGeneratedExercise[] = [];
  const seenQuestions = new Set<string>();

  rules.forEach((rule, idx) => {
    const wrongVariants = splitSlashVariants(rule.wrongEn);
    const betterVariants = splitSlashVariants(rule.betterEn);
    if (
      wrongVariants.length === 0 ||
      betterVariants.length === 0 ||
      rule.wrongEn === '—' ||
      rule.betterEn === '—'
    ) {
      return;
    }

    const wrongSample = wrongVariants[0];
    const betterSample = betterVariants[0];
    if (!wrongSample || !betterSample || wrongSample.toLowerCase() === betterSample.toLowerCase()) {
      return;
    }
    const qKey = wrongSample.toLowerCase();
    if (seenQuestions.has(qKey)) return;
    seenQuestions.add(qKey);

    const otherBetterPool = rules
      .flatMap((other, oIdx) => (oIdx === idx ? [] : splitSlashVariants(other.betterEn)))
      .filter(
        (cand) =>
          cand &&
          cand !== '—' &&
          cand.toLowerCase() !== betterSample.toLowerCase() &&
          cand.toLowerCase() !== wrongSample.toLowerCase()
      );

    if (idx % 2 === 0 && wrongSample.length <= 95 && betterSample.length <= 95) {
      generatedExercises.push({
        id: `wk-fb-${latestFeedback.id}-${idx}`,
        type: 'fix',
        titleUk: rule.titleUk,
        promptUk: 'Виправ формулювання з твого останнього .md-фідбеку репетитора:',
        questionEn: wrongSample,
        correctAnswer: betterSample,
        acceptedAnswers: betterVariants.map((b) => b.toLowerCase()),
        explanationUk: rule.ruleUk || `Точніший варіант за фідбеком: ${betterSample}`,
      });
    } else {
      const distractors: string[] = [wrongSample];
      for (const cand of otherBetterPool) {
        if (distractors.length >= 3) break;
        if (!distractors.some((d) => d.toLowerCase() === cand.toLowerCase())) {
          distractors.push(cand);
        }
      }
      const options = [betterSample, ...distractors].sort((a, b) => a.localeCompare(b));
      generatedExercises.push({
        id: `wk-fb-${latestFeedback.id}-${idx}`,
        type: 'mcq',
        titleUk: rule.titleUk,
        promptUk: `Обери правильний варіант замість «${wrongSample}»:`,
        questionEn: rule.ruleUk || rule.titleUk,
        options,
        correctAnswer: betterSample,
        explanationUk: `${rule.ruleUk ? `${rule.ruleUk} ` : ''}Правильно: «${betterSample}».`,
      });
    }
  });

  const matchedGrammarModules = matchGrammarRulesForTutorFeedback(
    allFeedbacks.length > 0 ? allFeedbacks : [latestFeedback]
  );

  return {
    feedbackId: latestFeedback.id,
    date: latestFeedback.date,
    source: latestFeedback.source,
    topicUk: latestFeedback.nextLessonTopicUk || 'Правила тижня з фідбеку',
    summaryUk: latestFeedback.summaryUk || '',
    rules,
    recommendations: latestFeedback.recommendationsJson || [],
    matchedGrammarModules,
    generatedExercises: generatedExercises.slice(0, 10),
    wordCount: latestFeedback.wordsToAddJson?.length || 0,
  };
}
