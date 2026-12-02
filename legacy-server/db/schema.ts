import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  real,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  englishLevel: text('english_level').notNull().default('B2'),
  placementTestDone: boolean('placement_test_done').notNull().default(true),
  accent: text('accent').notNull().default('US'),
  timezone: text('timezone').notNull().default('Europe/Kyiv'),
  yogaGoalMinutes: integer('yoga_goal_minutes').notNull().default(60),
  readingGoalPages: integer('reading_goal_pages').notNull().default(10),
  dailyWordLimit: integer('daily_word_limit').notNull().default(10),
  scheduleJson: jsonb('schedule_json').$type<
    Array<{ id: string; time: string; title: string; duration: string; track: string }>
  >(),
  customSectionsJson: jsonb('custom_sections_json').$type<
    Array<{
      id: string;
      key: string;
      title: string;
      subtitle: string;
      goalText: string;
      visible: boolean;
      isCustom?: boolean;
    }>
  >(),
  watchedFilmsJson: jsonb('watched_films_json').$type<string[]>(),
  grammarCompletedIdsJson: jsonb('grammar_completed_ids_json').$type<string[]>(),
  adaptiveSettingsJson: jsonb('adaptive_settings_json').$type<{
    requestRetention: number;
    highAccuracyNewLimit: number;
    midAccuracyNewLimit: number;
    pauseQueueThreshold: number;
    telegramReminderTime: string;
  }>(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const words = pgTable('words', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  en: text('en').notNull(),
  uk: text('uk').notNull(),
  whereFound: text('where_found'),
  ipa: text('ipa'),
  readingUk: text('reading_uk'),
  audioUrl: text('audio_url'),
  partOfSpeech: text('part_of_speech'),
  examplesJson: jsonb('examples_json').$type<Array<{ en: string; uk: string }>>(),
  collocationsJson: jsonb('collocations_json').$type<string[]>(),
  antonymsJson: jsonb('antonyms_json').$type<string[]>(),
  similarMistakesJson: jsonb('similar_mistakes_json').$type<string[]>(),
  zipfScore: real('zipf_score'),
  frequencyLabel: text('frequency_label').notNull().default('Інколи'),
  isNgsl: boolean('is_ngsl').notNull().default(false),
  spokenUsage: text('spoken_usage').notNull().default('інколи'),
  isAiEstimated: boolean('is_ai_estimated').notNull().default(false),
  isIpaAiGenerated: boolean('is_ipa_ai_generated').notNull().default(false),
  needsReview: boolean('needs_review').notNull().default(false),
  register: text('register').notNull().default('нейтральне'),
  dataSource: text('data_source').notNull().default('manual'),
  status: text('status').notNull().default('нове'),
  correctDaysJson: jsonb('correct_days_json').$type<string[]>(),
  sentenceSuccessCount: integer('sentence_success_count').notNull().default(0),
  recentErrorDatesJson: jsonb('recent_error_dates_json').$type<string[]>(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  type: text('type').notNull(), // 'тема' | 'тип' | 'рівень' | 'ситуація'
});

export const wordCategories = pgTable('word_categories', {
  id: serial('id').primaryKey(),
  wordId: integer('word_id')
    .references(() => words.id, { onDelete: 'cascade' })
    .notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'cascade' })
    .notNull(),
});

export const synonyms = pgTable('synonyms', {
  id: serial('id').primaryKey(),
  wordId: integer('word_id')
    .references(() => words.id, { onDelete: 'cascade' })
    .notNull(),
  synonymEn: text('synonym_en').notNull(),
  translationUk: text('translation_uk').notNull(),
  frequencyLabel: text('frequency_label').notNull(),
  nuanceUk: text('nuance_uk').notNull(),
});

export const cards = pgTable('cards', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  wordId: integer('word_id')
    .references(() => words.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  due: timestamp('due').notNull().defaultNow(),
  stability: real('stability').notNull().default(0),
  difficulty: real('difficulty').notNull().default(0),
  elapsedDays: integer('elapsed_days').notNull().default(0),
  scheduledDays: integer('scheduled_days').notNull().default(0),
  reps: integer('reps').notNull().default(0),
  lapses: integer('lapses').notNull().default(0),
  learningSteps: integer('learning_steps').notNull().default(0),
  state: integer('state').notNull().default(0),
  lastReview: timestamp('last_review'),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  wordId: integer('word_id')
    .references(() => words.id, { onDelete: 'cascade' })
    .notNull(),
  rating: integer('rating').notNull(),
  reviewedAt: timestamp('reviewed_at').defaultNow(),
});

export const lessons = pgTable('lessons', {
  id: serial('id').primaryKey(),
  orderNum: integer('order_num').notNull().unique(),
  level: text('level').notNull(),
  topicUk: text('topic_uk').notNull(),
  grammarTopicUk: text('grammar_topic_uk').notNull(),
  grammarExplanationUk: text('grammar_explanation_uk').notNull(),
  examplesJson: jsonb('examples_json').$type<Array<{ en: string; uk: string }>>(),
  targetWordsJson: jsonb('target_words_json').$type<
    Array<{ en: string; uk: string; ipa: string; partOfSpeech: string }>
  >(),
  isCheckpoint: boolean('is_checkpoint').notNull().default(false),
});

export const lessonProgress = pgTable('lesson_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: integer('lesson_id')
    .references(() => lessons.id, { onDelete: 'cascade' })
    .notNull(),
  stepsCompletedJson: jsonb('steps_completed_json').$type<{
    review: boolean;
    grammar: boolean;
    words: boolean;
    exercises: boolean;
    translation: boolean;
    dialogue: boolean;
  }>(),
  completedAt: timestamp('completed_at'),
  accuracy: integer('accuracy'),
});

export const exercises = pgTable('exercises', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  type: text('type').notNull(),
  promptJson: jsonb('prompt_json'),
  completed: boolean('completed').notNull().default(false),
});

export const attempts = pgTable('attempts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  wordId: integer('word_id').references(() => words.id, { onDelete: 'set null' }),
  exerciseType: text('exercise_type').notNull(),
  userAnswer: text('user_answer').notNull(),
  isCorrect: boolean('is_correct').notNull(),
  feedbackJson: jsonb('feedback_json'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const mistakes = pgTable('mistakes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  wordId: integer('word_id').references(() => words.id, { onDelete: 'set null' }),
  originalText: text('original_text').notNull(),
  userFragment: text('user_fragment').notNull(),
  correction: text('correction').notNull(),
  explanationUk: text('explanation_uk').notNull(),
  ruleUk: text('rule_uk').notNull(),
  resolved: boolean('resolved').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: integer('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
  role: text('role').notNull(),
  text: text('text').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const yogaSessions = pgTable('yoga_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  minutes: integer('minutes').notNull(),
  focus: text('focus').notNull(),
  videoUrl: text('video_url'),
  moodBefore: integer('mood_before'),
  moodAfter: integer('mood_after'),
  note: text('note'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const books = pgTable('books', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  author: text('author').notNull(),
  totalPages: integer('total_pages').notNull(),
  currentPage: integer('current_page').notNull().default(0),
  language: text('language').notNull().default('EN'),
  status: text('status').notNull().default('reading'),
  summaryNote: text('summary_note'),
  startedAt: timestamp('started_at').defaultNow(),
  finishedAt: timestamp('finished_at'),
});

export const readingLogs = pgTable('reading_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  bookId: integer('book_id')
    .references(() => books.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  pageFrom: integer('page_from').notNull(),
  pageTo: integer('page_to').notNull(),
  pagesRead: integer('pages_read').notNull(),
  note: text('note'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const scripts = pgTable('scripts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  logline: text('logline'),
  weekNumber: integer('week_number').notNull().default(1),
  contentJson: jsonb('content_json').$type<
    Array<{
      id: string;
      type: 'scene_heading' | 'action' | 'character' | 'parenthetical' | 'dialogue' | 'transition';
      text: string;
    }>
  >(),
  pagesCount: real('pages_count').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const scriptTasks = pgTable('script_tasks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  weekNumber: integer('week_number').notNull(),
  dayIndex: integer('day_index').notNull(),
  lessonCompleted: boolean('lesson_completed').notNull().default(false),
  analysisJson: jsonb('analysis_json').$type<{
    want: string;
    obstacle: string;
    shift: string;
    subtext: string;
    removable: string;
    aiFeedback?: string;
  }>(),
  pagesWritten: real('pages_written').notNull().default(0),
  summaryNote: text('summary_note'),
  completed: boolean('completed').notNull().default(false),
});

export const dailyPlans = pgTable('daily_plans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  englishDone: boolean('english_done').notNull().default(false),
  yogaDone: boolean('yoga_done').notNull().default(false),
  readingDone: boolean('reading_done').notNull().default(false),
  scriptDone: boolean('script_done').notNull().default(false),
  debatesDone: boolean('debates_done').notNull().default(false),
  selfDevDone: boolean('self_dev_done').notNull().default(false),
  isMinimalDay: boolean('is_minimal_day').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const personalTasks = pgTable('personal_tasks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  track: text('track').notNull().default('general'),
  scheduledDate: text('scheduled_date').notNull(),
  deadlineAt: text('deadline_at').notNull(),
  note: text('note'),
  completed: boolean('completed').notNull().default(false),
  notifiedAt: timestamp('notified_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const debates = pgTable('debates', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  topic: text('topic').notNull(),
  partnerOrFormat: text('partner_or_format'),
  durationMinutes: integer('duration_minutes').notNull().default(60),
  insights: text('insights').notNull(),
  newPhrases: text('new_phrases'),
  completed: boolean('completed').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const selfDevEntries = pgTable('self_dev_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull().default('інсайт'),
  insight: text('insight').notNull(),
  actionStep: text('action_step'),
  sourceRef: text('source_ref'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const screenplayAnalysisNotes = pgTable('screenplay_analysis_notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  filmTitle: text('film_title').notNull(),
  date: text('date').notNull(),
  observations: text('observations').notNull(),
  keyTakeaway: text('key_takeaway'),
  answersJson: jsonb('answers_json').$type<Record<string, string>>(),
  pagesWritten: real('pages_written').notNull().default(0),
  didWriteToday: boolean('did_write_today').notNull().default(false),
  analyzedAndRead: boolean('analyzed_and_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const storyIdeas = pgTable('story_ideas', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  shortPlot: text('short_plot').notNull(),
  genreOrFormat: text('genre_or_format'),
  notes: text('notes'),
  status: text('status').notNull().default('нова'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const notes = pgTable('notes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  track: text('track').notNull(),
  title: text('title'),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const telegramLinks = pgTable('telegram_links', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  linkCode: text('link_code').unique(),
  telegramUserId: text('telegram_user_id').unique(),
  telegramUsername: text('telegram_username'),
  connectedAt: timestamp('connected_at'),
  processedUpdatesJson: jsonb('processed_updates_json').$type<string[]>(),
  reminderTime: text('reminder_time').notNull().default('20:00'),
  lastDigestSentDate: text('last_digest_sent_date'),
});

export const tutorFeedbacks = pgTable('tutor_feedbacks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  source: text('source').notNull().default('telegram'),
  rawText: text('raw_text').notNull(),
  summaryUk: text('summary_uk').notNull(),
  nextLessonTopicUk: text('next_lesson_topic_uk').notNull(),
  grammarFocusJson: jsonb('grammar_focus_json').$type<string[]>(),
  recommendationsJson: jsonb('recommendations_json').$type<string[]>(),
  wordsToRepeatJson: jsonb('words_to_repeat_json').$type<string[]>(),
  wordsToAddJson: jsonb('words_to_add_json').$type<
    Array<{
      en: string;
      uk: string;
      ipa: string;
      readingUk: string;
      isPhrase: boolean;
      reasonUk: string;
      exampleEn?: string;
    }>
  >(),
  rulesJson: jsonb('rules_json').$type<
    Array<{
      titleUk: string;
      wrongEn: string;
      betterEn: string;
      ruleUk: string;
      drillEn: string;
    }>
  >(),
  foundCount: integer('found_count').notNull().default(0),
  processedCount: integer('processed_count').notNull().default(0),
  skippedPreviousCount: integer('skipped_previous_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const developerProposals = pgTable('developer_proposals', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  category: text('category').notNull().default('Граматика й блоки'),
  details: text('details'),
  source: text('source').notNull().default('system'),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const wordsRelations = relations(words, ({ one, many }) => ({
  user: one(users, { fields: [words.userId], references: [users.id] }),
  card: one(cards, { fields: [words.id], references: [cards.wordId] }),
  wordCategories: many(wordCategories),
  synonyms: many(synonyms),
}));

export const wordCategoriesRelations = relations(wordCategories, ({ one }) => ({
  word: one(words, { fields: [wordCategories.wordId], references: [words.id] }),
  category: one(categories, { fields: [wordCategories.categoryId], references: [categories.id] }),
}));

export const synonymsRelations = relations(synonyms, ({ one }) => ({
  word: one(words, { fields: [synonyms.wordId], references: [words.id] }),
}));
