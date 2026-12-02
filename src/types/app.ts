export interface ScheduleItem {
  id: string;
  time: string;
  title: string;
  duration: string;
  track: string;
}

export interface AdaptiveSettings {
  requestRetention: number;
  highAccuracyNewLimit: number;
  midAccuracyNewLimit: number;
  pauseQueueThreshold: number;
}

export interface CustomSectionConfig {
  id: string;
  key: string;
  title: string;
  subtitle: string;
  goalText: string;
  visible: boolean;
  isCustom?: boolean;
}

export interface NotificationSettings {
  enabled: boolean;
  intervalMinutes: number;
  activeStartTime: string;
  activeEndTime: string;
  showTranslationInNotification: boolean;
  lastNotificationAt: string | null;
  shownWordIds: number[];
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  englishLevel: 'B2' | 'C1';
  placementTestDone: boolean;
  accent: 'US' | 'UK';
  timezone: string;
  yogaGoalMinutes: number;
  readingGoalPages: number;
  scheduleJson: ScheduleItem[] | null;
  adaptiveSettingsJson: AdaptiveSettings | null;
  customSectionsJson?: CustomSectionConfig[] | null;
  watchedFilmsJson?: string[] | null;
  grammarCompletedIdsJson?: string[] | null;
  notificationSettingsJson?: NotificationSettings | null;
}

export interface DailyPlan {
  id: number;
  date: string;
  englishDone: boolean;
  yogaDone: boolean;
  readingDone: boolean;
  scriptDone: boolean;
  debatesDone: boolean;
  selfDevDone: boolean;
  isMinimalDay: boolean;
}

export interface PersonalTaskItem {
  id: number;
  title: string;
  track: 'english' | 'yoga' | 'debates' | 'self_dev' | 'screenwriting' | 'general';
  scheduledDate: string;
  deadlineAt: string;
  note: string | null;
  completed: boolean;
  createdAt?: string;
}

export interface DebateItem {
  id: number;
  date: string;
  topic: string;
  partnerOrFormat: string | null;
  durationMinutes: number;
  insights: string;
  newPhrases: string | null;
  completed: boolean;
  createdAt?: string;
}

export interface SelfDevEntryItem {
  id: number;
  date: string;
  title: string;
  category: string;
  insight: string;
  actionStep: string | null;
  sourceRef: string | null;
  createdAt?: string;
}

export interface ScreenplayAnalysisNoteItem {
  id: number;
  filmTitle: string;
  date: string;
  observations: string;
  keyTakeaway: string | null;
  answersJson?: Record<string, string> | null;
  pagesWritten?: number;
  didWriteToday?: boolean;
  analyzedAndRead?: boolean;
  createdAt?: string;
}

export interface StoryIdeaItem {
  id: number;
  title: string;
  shortPlot: string;
  genreOrFormat: string | null;
  notes: string | null;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WordCategoryItem {
  id: number;
  name: string;
  type: 'тема' | 'тип' | 'рівень' | 'ситуація';
}

export interface SynonymItem {
  id?: number;
  synonymEn: string;
  translationUk: string;
  frequencyLabel: string;
  nuanceUk: string;
}

export interface WordItem {
  id: number;
  en: string;
  uk: string;
  whereFound: string | null;
  ipa: string | null;
  readingUk?: string | null;
  audioUrl: string | null;
  partOfSpeech: string | null;
  usageUk?: string | null;
  examplesJson: Array<{ en: string; uk: string }> | null;
  collocationsJson: string[] | null;
  antonymsJson?: string[] | null;
  similarMistakesJson: string[] | null;
  zipfScore: number | null;
  frequencyLabel: string;
  isNgsl: boolean;
  spokenUsage: string;
  isAiEstimated: boolean;
  isIpaAiGenerated: boolean;
  needsReview: boolean;
  register: string;
  dataSource: string;
  status: string;
  repetitionCount?: number;
  priority?: 'high' | 'medium' | 'normal';
  lastReviewedAt?: string | null;
  nextReviewAt?: string | null;
  isInTodayRepeat?: boolean;
  notificationEnabled?: boolean;
  aiVerified?: boolean;
  aiCorrectedIpa?: boolean;
  aiCheckedAt?: string | null;
  correctDaysJson: string[] | null;
  recentErrorDatesJson?: string[] | null;
  /** Повна історія проходжень слова (остання сотня): коли і чи правильно. */
  reviewHistoryJson?: Array<{ at: string; ok: boolean | null }>;
  correctCount?: number;
  wrongCount?: number;
  /** Коли слово вперше позначено як вивчене. */
  learnedAt?: string | null;
  sentenceSuccessCount: number;
  createdAt: string;
  categories?: WordCategoryItem[];
  synonyms?: SynonymItem[];
  card?: {
    due: string;
    scheduledDays: number;
    reps: number;
    lapses: number;
    state: number;
  } | null;
}

export interface GamificationBadge {
  id: string;
  title: string;
  description: string;
  threshold: number;
  kind: 'streak' | 'completions' | 'words';
  unlocked: boolean;
  unlockedAt?: string | null;
}

export interface GamificationSummary {
  loginStreak: number;
  longestStreak: number;
  points: number;
  todayCompletedCount: number;
  todayTargetCount: number;
  totalCompletedCount: number;
  loginDatesCount: number;
  badges: GamificationBadge[];
  recentActivity: Array<{ date: string; completions: number; points: number }>;
}

export interface LessonItem {
  id: number;
  orderNum: number;
  level: string;
  topicUk: string;
  grammarTopicUk: string;
  grammarExplanationUk: string;
  examplesJson: Array<{ en: string; uk: string }> | null;
  targetWordsJson: Array<{ en: string; uk: string; ipa: string; partOfSpeech: string }> | null;
  isCheckpoint: boolean;
  completed: boolean;
  locked: boolean;
  progress: {
    stepsCompletedJson: {
      review: boolean;
      grammar: boolean;
      words: boolean;
      exercises: boolean;
      translation: boolean;
      dialogue: boolean;
    } | null;
    completedAt: string | null;
    accuracy: number | null;
  } | null;
}

export interface TutorFeedbackWordToAdd {
  en: string;
  uk: string;
  ipa: string;
  readingUk: string;
  isPhrase: boolean;
  reasonUk: string;
  exampleEn?: string;
}

export interface TutorRuleItem {
  titleUk: string;
  wrongEn: string;
  betterEn: string;
  ruleUk: string;
  drillEn: string;
}

export interface TutorFeedbackItem {
  id: number;
  date: string;
  source: string;
  rawText: string;
  summaryUk: string;
  nextLessonTopicUk: string;
  grammarFocusJson: string[] | null;
  recommendationsJson: string[] | null;
  wordsToRepeatJson: string[] | null;
  wordsToAddJson: TutorFeedbackWordToAdd[] | null;
  rulesJson?: TutorRuleItem[] | null;
  foundCount?: number;
  processedCount?: number;
  skippedPreviousCount?: number;
  createdAt?: string;
}

export interface DailyEnglishPack {
  newWords: WordItem[];
  reviewWords: WordItem[];
  phrases: WordItem[];
  latestTutorFeedback: TutorFeedbackItem | null;
  feedbackHistory: TutorFeedbackItem[];
}

export interface QuestionDrillItem {
  id: string;
  promptUk: string;
  hintWords: string[];
  targetWordIds?: number[];
  targetTerms?: Array<{ en: string; uk: string; exampleEn?: string }>;
  grammarFocusUk: string;
  idealEn: string;
  ruleUk: string;
  exampleEn?: string;
}

export interface SingleTranslationCheckResult {
  isCorrect: boolean;
  correctedEn: string;
  explanationUk: string;
  ruleUk: string;
  alternatives: string[];
  exampleEn?: string;
  usedTargetTerms?: string[];
  missingTargetTerms?: string[];
}

export interface PhraseDrillItem {
  id: string;
  wordId?: number;
  phraseEn: string;
  ipa: string;
  readingUk: string;
  meaningUk: string;
  situationUk: string;
  promptUk: string;
  idealEn: string;
  usageNoteUk: string;
  fromUserDictionary: boolean;
}

export interface DashboardResponse {
  user: UserProfile;
  today: string;
  todayPlan: DailyPlan;
  streaks: {
    english: number;
    yoga: number;
    debates: number;
    selfDev: number;
    screenwriting: number;
  };
  gamification: GamificationSummary;
  wordOfTheDay: WordItem | null;
  dueCardsCount: number;
  accuracy7d: number;
  adaptive: {
    mode: string;
    newWordsAllowed: number;
    reviewLimit: number;
    messageUk: string;
    harderExercises: boolean;
  };
  currentLesson: LessonItem;
  tasks: PersonalTaskItem[];
  todayDebatesCount: number;
  todayDebatesMinutes: number;
  todaySelfDevCount: number;
  newWordsCount: number;
  reviewWordsCount: number;
  phrasesCount: number;
  latestTutorFeedback: TutorFeedbackItem | null;
  screenplayCount: number;
}

export type GrammarCategory =
  | 'Базова точність'
  | 'Дієслова й часи'
  | 'Питання й структура'
  | 'Артиклі й іменники'
  | 'Прийменники й лексика B2→C1';

export interface GrammarExerciseItem {
  id: string;
  type: 'mcq' | 'fix';
  promptUk: string;
  questionEn: string;
  options?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  explanationUk: string;
}

export interface GrammarRuleModule {
  id: string;
  orderNum: number;
  category: GrammarCategory;
  level: 'A2–B2' | 'B2' | 'B2→C1';
  titleUk: string;
  shortFormulaEn: string;
  ruleSummaryUk: string;
  whyHardForUkrainiansUk: string;
  lifehackUk: string;
  speakingTipUk?: string;
  wrongRightPairs: Array<{ wrong: string; right: string; noteUk?: string }>;
  referenceTable?: {
    titleUk: string;
    headers: string[];
    rows: string[][];
  };
  exercises: GrammarExerciseItem[];
  feedbackKeywords?: string[];
}

export interface DeveloperProposalItem {
  id: number;
  title: string;
  category: string;
  details: string | null;
  source: string;
  status: 'pending' | 'done';
  createdAt?: string;
}

export interface ScreenwritingDayRecord {
  date: string;
  analysis: string;
  result: string;
  nextDayPlan: string;
  pagesWritten?: number;
  plannedPages?: number;
  workedWell?: string;
  didNotWork?: string;
  sceneTurnNote?: string;
  yesterdayPlanStatus?: 'pending' | 'partial' | 'done';
  updatedAt: string;
}

export interface DailyProgressDay {
  date: string;
  wordsReviewed: number;
  wordsKnown: number;
  tasksCompleted: number;
  reviewedWordTerms?: string[];
  completedTitles?: string[];
}
