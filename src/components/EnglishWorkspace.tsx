import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch, speakEnglishWord } from '../lib/api.ts';
import { WEEKLY_B2_C1_LESSONS } from '../data/curriculumData.ts';
import {
  buildWeeklyPlanFromFeedback,
  BUILTIN_LATEST_MD_FEEDBACK_URL,
} from '../lib/weeklyFeedbackGenerator.ts';
import {
  buildAntonymOptionsForWord,
  buildSynonymOptionsForWord,
  buildUsageNuanceQuestions,
  getWordErrorPriorityScore,
  getWordPracticeCategories,
  sortWordsByPriority,
  type PracticeCategoryFilter,
  type PracticePoolFilter,
} from '../lib/wordPracticeHelpers.ts';
import type {
  DailyEnglishPack,
  DashboardResponse,
  LessonItem,
  PhraseDrillItem,
  QuestionDrillItem,
  SingleTranslationCheckResult,
  TutorFeedbackItem,
  WordItem,
} from '../types/app.ts';
import { QuickNoteModal, QuickTaskModal } from './QuickAddModals.tsx';
import { GrammarPracticeTab } from './GrammarPracticeTab.tsx';
import { AccordionRecallGame } from './AccordionRecallGame.tsx';
import { SwipeRecallDeck } from './SwipeRecallDeck.tsx';
import { DictionaryView } from './DictionaryView.tsx';
import { EnglishUsefulLinksBlock } from './EnglishUsefulLinksBlock.tsx';
import { isWordInTodayRepeat } from '../lib/notifications.ts';
import {
  AlertCircle,
  ArrowLeft,
  BookMarked,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Edit3,
  FileText,
  FileUp,
  HelpCircle,
  Layers,
  ListChecks,
  MessageSquareQuote,
  Plus,
  RefreshCw,
  RotateCw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';

export type EnglishOuterTab = 'dictionary' | 'tasks' | 'grammar' | 'feedback';
export type EnglishTaskMode =
  | 'swipes'
  | 'today_repeat'
  | 'word_practice'
  | 'translation'
  | 'links_tasks';

export type EnglishTab =
  | 'daily'
  | 'grammar'
  | 'grammar_practice'
  | 'words_practice'
  | 'translation'
  | 'phrases'
  | 'weekly'
  | 'tutor_feedback'
  | 'mistakes';

interface EnglishWorkspaceProps {
  dashboard: DashboardResponse;
  initialOuterTab?: EnglishOuterTab;
  initialTaskMode?: EnglishTaskMode;
  focusedWordId?: number | null;
  onClearFocusedWord?: () => void;
  initialLessonId?: number | null;
  initialTab?: EnglishTab;
  refreshSignal?: number;
  onBack?: () => void;
  onRefresh: () => void;
  onOpenDeveloperWindow?: () => void;
}

type WordExerciseMode =
  | 'flipcards'
  | 'fill_blank'
  | 'match_pairs'
  | 'synonyms'
  | 'antonyms'
  | 'usage_nuance'
  | 'accordion';

interface DueCard {
  word: WordItem;
  card: {
    due: string;
    scheduledDays: number;
    reps: number;
    lapses: number;
  };
}

interface SentenceCheckItem {
  status: 'green' | 'blue' | 'yellow' | 'red';
  original: string;
  correction: string;
  explanation_uk: string;
  rule: string;
  alternatives: string[];
}

interface MistakeItem {
  id: number;
  originalText: string;
  userFragment: string;
  correction: string;
  explanationUk: string;
  ruleUk: string;
  resolved: boolean;
  createdAt: string;
}

const READONLY_PRACTICE_SAMPLE: WordItem[] = [
  {
    id: -1,
    en: 'eloquent',
    uk: 'красномовний, виразний',
    whereFound: 'Demo preview (not saved)',
    ipa: '/ˈeləkwənt/',
    audioUrl: null,
    partOfSpeech: 'adjective',
    examplesJson: [
      {
        en: 'Her eloquent rebuttal shifted the mood of the entire debate.',
        uk: 'Її красномовне спростування змінило настрій усієї дискусії.',
      },
    ],
    collocationsJson: ['eloquent speech', 'eloquent silence'],
    antonymsJson: ['inarticulate', 'tongue-tied', 'halting'],
    similarMistakesJson: [],
    zipfScore: 4.1,
    frequencyLabel: 'Sometimes',
    isNgsl: false,
    spokenUsage: 'інколи',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'formal',
    dataSource: 'manual',
    status: 'вчу',
    correctDaysJson: [],
    sentenceSuccessCount: 0,
    createdAt: '',
    synonyms: [
      { synonymEn: 'articulate', translationUk: 'чіткий, виразний', frequencyLabel: 'Sometimes', nuanceUk: 'clear logic in speech' },
    ],
  },
  {
    id: -2,
    en: 'ambiguous',
    uk: 'неоднозначний, двозначний',
    whereFound: 'Demo preview (not saved)',
    ipa: '/æmˈbɪɡjuəs/',
    audioUrl: null,
    partOfSpeech: 'adjective',
    examplesJson: [
      {
        en: 'The ending remains deliberately ambiguous so the viewer draws their own conclusion.',
        uk: 'Фінал залишається навмисно неоднозначним, щоб глядач зробив власний висновок.',
      },
    ],
    collocationsJson: ['remain ambiguous', 'ambiguous remark'],
    antonymsJson: ['unambiguous', 'explicit', 'clear-cut'],
    similarMistakesJson: [],
    zipfScore: 4.2,
    frequencyLabel: 'Sometimes',
    isNgsl: false,
    spokenUsage: 'інколи',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'neutral',
    dataSource: 'manual',
    status: 'вчу',
    correctDaysJson: [],
    sentenceSuccessCount: 0,
    createdAt: '',
    synonyms: [
      { synonymEn: 'equivocal', translationUk: 'ухильний, двозначний', frequencyLabel: 'Rare', nuanceUk: 'literary nuance' },
    ],
  },
  {
    id: -3,
    en: 'resilient',
    uk: 'стійкий, здатний швидко відновлюватися',
    whereFound: 'Demo preview (not saved)',
    ipa: '/rɪˈzɪliənt/',
    audioUrl: null,
    partOfSpeech: 'adjective',
    examplesJson: [
      {
        en: 'Consistent small habits build a far more resilient routine than bursts of intensity.',
        uk: 'Послідовні невеликі звички формують значно стійкіший ритм, ніж спалахи інтенсивності.',
      },
    ],
    collocationsJson: ['resilient mindset', 'remarkably resilient'],
    antonymsJson: ['fragile', 'vulnerable', 'brittle'],
    similarMistakesJson: [],
    zipfScore: 4.3,
    frequencyLabel: 'Sometimes',
    isNgsl: false,
    spokenUsage: 'щодня',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'neutral',
    dataSource: 'manual',
    status: 'вчу',
    correctDaysJson: [],
    sentenceSuccessCount: 0,
    createdAt: '',
    synonyms: [
      { synonymEn: 'hardy', translationUk: 'витривалий', frequencyLabel: 'Sometimes', nuanceUk: 'endurance' },
    ],
  },
  {
    id: -4,
    en: 'meticulous',
    uk: 'прискіпливий до деталей, скрупульозний',
    whereFound: 'Demo preview (not saved)',
    ipa: '/məˈtɪkjələs/',
    audioUrl: null,
    partOfSpeech: 'adjective',
    examplesJson: [
      {
        en: 'The profile praises her meticulous attention to fabric and silhouette.',
        uk: 'Профіль відзначає її скрупульозну увагу до тканини й силуету.',
      },
    ],
    collocationsJson: ['meticulous research', 'meticulous planning'],
    antonymsJson: ['careless', 'sloppy', 'negligent'],
    similarMistakesJson: [],
    zipfScore: 3.9,
    frequencyLabel: 'Sometimes',
    isNgsl: false,
    spokenUsage: 'інколи',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'neutral',
    dataSource: 'manual',
    status: 'вчу',
    correctDaysJson: [],
    sentenceSuccessCount: 0,
    createdAt: '',
    synonyms: [
      { synonymEn: 'scrupulous', translationUk: 'сумлінний, ретельний', frequencyLabel: 'Rare', nuanceUk: 'high precision' },
    ],
  },
];

const FALLBACK_DISTRACTORS = ['arbitrary', 'superficial', 'redundant', 'transient', 'tentative', 'pragmatic'];

const POOL_FILTERS: Array<{ id: PracticePoolFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'errors_priority', label: 'Needs Review' },
  { id: 'recently_added', label: 'Recent' },
  { id: 'new_words', label: 'New' },
  { id: 'review_words', label: 'Review' },
];

const CATEGORY_FILTERS: Array<{ id: PracticeCategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'phrases', label: 'Phrases' },
  { id: 'phrasal_verbs', label: 'Phrasal Verbs' },
  { id: 'verbs', label: 'Verbs' },
  { id: 'nouns', label: 'Nouns' },
  { id: 'adjectives', label: 'Adjectives' },
  { id: 'frequent', label: 'Frequent' },
];

const MATCH_PAGE_SIZE = 10;

interface GameVisualCard {
  id: WordExerciseMode;
  title: string;
  activeClass: string;
  idleClass: string;
  iconBg: string;
  renderPicture: () => React.ReactNode;
}

const GAME_CARDS: GameVisualCard[] = [
  {
    id: 'flipcards',
    title: 'Flipcards',
    activeClass: 'border-sky-400 bg-sky-950/60 text-sky-100 ring-1 ring-sky-400/50',
    idleClass: 'border-sky-900/50 bg-sky-950/25 text-sky-200 hover:border-sky-700/70',
    iconBg: 'bg-sky-500/20 text-sky-300',
    renderPicture: () => (
      <svg viewBox="0 0 40 32" className="h-7 w-9" fill="none" aria-hidden="true">
        <rect x="4" y="6" width="20" height="22" rx="3.5" className="stroke-sky-400/70 fill-sky-900/40" strokeWidth="1.6" />
        <rect x="14" y="3" width="22" height="22" rx="3.5" className="stroke-sky-300 fill-sky-950" strokeWidth="1.8" />
        <path d="M19 10h12M19 15h8" className="stroke-sky-300" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M29 19l3-2-3-2" className="stroke-emerald-300" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'fill_blank',
    title: 'Fill Gap',
    activeClass: 'border-emerald-400 bg-emerald-950/60 text-emerald-100 ring-1 ring-emerald-400/50',
    idleClass: 'border-emerald-900/50 bg-emerald-950/25 text-emerald-200 hover:border-emerald-700/70',
    iconBg: 'bg-emerald-500/20 text-emerald-300',
    renderPicture: () => (
      <svg viewBox="0 0 40 32" className="h-7 w-9" fill="none" aria-hidden="true">
        <rect x="3" y="4" width="34" height="24" rx="4" className="stroke-emerald-500/50 fill-emerald-950/80" strokeWidth="1.5" />
        <path d="M8 11h8" className="stroke-slate-300" strokeWidth="2" strokeLinecap="round" />
        <rect x="19" y="8" width="13" height="6" rx="2" className="stroke-emerald-300 fill-emerald-500/25" strokeWidth="1.5" strokeDasharray="2 1.5" />
        <path d="M8 21h22" className="stroke-slate-400" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'match_pairs',
    title: 'Match Pairs',
    activeClass: 'border-amber-400 bg-amber-950/60 text-amber-100 ring-1 ring-amber-400/50',
    idleClass: 'border-amber-900/50 bg-amber-950/25 text-amber-200 hover:border-amber-700/70',
    iconBg: 'bg-amber-500/20 text-amber-300',
    renderPicture: () => (
      <svg viewBox="0 0 40 32" className="h-7 w-9" fill="none" aria-hidden="true">
        <rect x="3" y="5" width="12" height="8" rx="2" className="stroke-amber-300 fill-amber-950" strokeWidth="1.6" />
        <rect x="3" y="19" width="12" height="8" rx="2" className="stroke-amber-400/60 fill-amber-950" strokeWidth="1.6" />
        <rect x="25" y="5" width="12" height="8" rx="2" className="stroke-amber-400/60 fill-amber-950" strokeWidth="1.6" />
        <rect x="25" y="19" width="12" height="8" rx="2" className="stroke-amber-300 fill-amber-950" strokeWidth="1.6" />
        <path d="M15 9L25 23M15 23L25 9" className="stroke-amber-300" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'synonyms',
    title: 'Synonyms',
    activeClass: 'border-violet-400 bg-violet-950/60 text-violet-100 ring-1 ring-violet-400/50',
    idleClass: 'border-violet-900/50 bg-violet-950/25 text-violet-200 hover:border-violet-700/70',
    iconBg: 'bg-violet-500/20 text-violet-300',
    renderPicture: () => (
      <svg viewBox="0 0 40 32" className="h-7 w-9" fill="none" aria-hidden="true">
        <circle cx="13" cy="16" r="9" className="stroke-violet-300 fill-violet-900/40" strokeWidth="1.6" />
        <circle cx="27" cy="16" r="9" className="stroke-violet-300 fill-violet-900/40" strokeWidth="1.6" />
        <path d="M17 14h6M17 18h6" className="stroke-white" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'antonyms',
    title: 'Antonyms',
    activeClass: 'border-rose-400 bg-rose-950/60 text-rose-100 ring-1 ring-rose-400/50',
    idleClass: 'border-rose-900/50 bg-rose-950/25 text-rose-200 hover:border-rose-700/70',
    iconBg: 'bg-rose-500/20 text-rose-300',
    renderPicture: () => (
      <svg viewBox="0 0 40 32" className="h-7 w-9" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="32" height="24" rx="4" className="stroke-rose-500/40 fill-rose-950/70" strokeWidth="1.4" />
        <path d="M10 12h18M24 8l4 4-4 4" className="stroke-rose-300" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M30 20H12M16 16l-4 4 4 4" className="stroke-amber-300" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'usage_nuance',
    title: 'Situations',
    activeClass: 'border-cyan-400 bg-cyan-950/60 text-cyan-100 ring-1 ring-cyan-400/50',
    idleClass: 'border-cyan-900/50 bg-cyan-950/25 text-cyan-200 hover:border-cyan-700/70',
    iconBg: 'bg-cyan-500/20 text-cyan-300',
    renderPicture: () => (
      <svg viewBox="0 0 40 32" className="h-7 w-9" fill="none" aria-hidden="true">
        <path
          d="M6 7a3 3 0 0 1 3-3h22a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H16l-6 5v-5H9a3 3 0 0 1-3-3V7z"
          className="stroke-cyan-300 fill-cyan-950"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path d="M13 11h14M13 16h9" className="stroke-cyan-200" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'accordion',
    title: 'Accordion',
    activeClass: 'border-indigo-400 bg-indigo-950/60 text-indigo-100 ring-1 ring-indigo-400/50',
    idleClass: 'border-indigo-900/50 bg-indigo-950/25 text-indigo-200 hover:border-indigo-700/70',
    iconBg: 'bg-indigo-500/20 text-indigo-300',
    renderPicture: () => (
      <svg viewBox="0 0 40 32" className="h-7 w-9" fill="none" aria-hidden="true">
        <path d="M5 7l7-2v20l-7 2V7z" className="stroke-indigo-300 fill-indigo-900/70" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M12 5l8 2v20l-8-2V5z" className="stroke-indigo-400 fill-indigo-950/90" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M20 7l8-2v20l-8 2V7z" className="stroke-indigo-300 fill-indigo-900/70" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M28 5l7 2v20l-7-2V5z" className="stroke-emerald-300 fill-indigo-950" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export const EnglishWorkspace: React.FC<EnglishWorkspaceProps> = ({
  dashboard,
  initialOuterTab = 'tasks',
  initialTaskMode = 'swipes',
  focusedWordId = null,
  onClearFocusedWord,
  initialLessonId,
  initialTab = 'grammar',
  refreshSignal = 0,
  onBack,
  onRefresh,
  onOpenDeveloperWindow,
}) => {
  const [outerTab, setOuterTab] = useState<EnglishOuterTab>(initialOuterTab);
  const [taskMode, setTaskMode] = useState<EnglishTaskMode>(initialTaskMode);
  const [swipePool, setSwipePool] = useState<'due' | 'today_repeat' | 'new' | 'all'>('due');
  const [translationView, setTranslationView] = useState<'passage' | 'phrases' | 'daily'>('passage');
  const [tab, setTab] = useState<EnglishTab>(
    initialTab === 'grammar_practice' || initialTab === 'weekly'
      ? initialTab
      : 'grammar'
  );
  const [mistakesFilter, setMistakesFilter] = useState<'all' | 'open'>('all');

  useEffect(() => {
    setOuterTab(initialOuterTab);
  }, [initialOuterTab]);

  useEffect(() => {
    setTaskMode(initialTaskMode);
  }, [initialTaskMode]);

  useEffect(() => {
    if (
      initialTab === 'grammar' ||
      initialTab === 'grammar_practice' ||
      initialTab === 'weekly'
    ) {
      setTab(initialTab);
    } else if (initialTab === 'tutor_feedback' || initialTab === 'mistakes') {
      setOuterTab('feedback');
    } else if (initialTab === 'phrases') {
      setTranslationView('phrases');
    } else if (initialTab === 'daily') {
      setTranslationView('daily');
    } else if (initialTab === 'translation') {
      setTranslationView('passage');
    }
  }, [initialTab]);

  useEffect(() => {
    if (focusedWordId) {
      setOuterTab('tasks');
      setTaskMode('swipes');
    }
  }, [focusedWordId]);

  const [togglingTrack, setTogglingTrack] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [manualAddMsg, setManualAddMsg] = useState<string | null>(null);

  const [dailyPack, setDailyPack] = useState<DailyEnglishPack | null>(null);
  const [userWords, setUserWords] = useState<WordItem[]>([]);
  const [dueCards, setDueCards] = useState<DueCard[]>([]);
  const [lessonsList, setLessonsList] = useState<LessonItem[]>([]);
  const [mistakesList, setMistakesList] = useState<MistakeItem[]>([]);

  // Inline Quick Edit / Delete for Words
  const [quickEditWord, setQuickEditWord] = useState<WordItem | null>(null);
  const [qEn, setQEn] = useState('');
  const [qUk, setQUk] = useState('');
  const [qIpa, setQIpa] = useState('');
  const [qPos, setQPos] = useState('');
  const [qStatus, setQStatus] = useState('нове');
  const [qSaving, setQSaving] = useState(false);
  const [confirmDeleteWordId, setConfirmDeleteWordId] = useState<number | null>(null);

  // Word Exercises (7 games + Pool filter + Category filter + Custom Count)
  const [poolFilter, setPoolFilter] = useState<PracticePoolFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<PracticeCategoryFilter>('all');
  const [practiceCount, setPracticeCount] = useState<number>(10);
  const [exMode, setExMode] = useState<WordExerciseMode>('flipcards');
  const [useDemoSample, setUseDemoSample] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [exIdx, setExIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [exResult, setExResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [matchRound, setMatchRound] = useState(0);
  const [matchSelectedEn, setMatchSelectedEn] = useState<number | null>(null);
  const [matchedIds, setMatchedIds] = useState<number[]>([]);
  const [matchErrorId, setMatchErrorId] = useState<number | null>(null);
  const [expandingFlipCard, setExpandingFlipCard] = useState(false);

  // Translation: Passage UK->EN & Questions UK->EN
  const [transDirection, setTransDirection] = useState<'uk_to_en' | 'en_to_uk'>('uk_to_en');
  const [transTopic, setTransTopic] = useState('daily decisions, arguments, and dialogue');
  const [sourceText, setSourceText] = useState('');
  const [passageSeed, setPassageSeed] = useState(0);
  const [passageMeta, setPassageMeta] = useState<{
    usedWords: string[];
    targetWordIds?: number[];
    targetTerms?: Array<{ id: number; en: string; uk: string; exampleEn?: string }>;
    idealEn?: string;
    notesUk?: string;
  } | null>(null);
  const [showPassageIdeal, setShowPassageIdeal] = useState(false);
  const [userTranslation, setUserTranslation] = useState('');
  const [passageGenerating, setPassageGenerating] = useState(false);
  const [transChecking, setTransChecking] = useState(false);
  const [transResult, setTransResult] = useState<{
    overallSummaryUk: string;
    sentences: SentenceCheckItem[];
    usedTargetTerms?: string[];
    missingTargetTerms?: string[];
  } | null>(null);
  const [disagreeOpenIdx, setDisagreeOpenIdx] = useState<number | null>(null);
  const [disagreeReason, setDisagreeReason] = useState('');

  // Question Drills
  const [questionItems, setQuestionItems] = useState<QuestionDrillItem[]>([]);
  const [questionSeed, setQuestionSeed] = useState(0);
  const [questionLoading, setQuestionLoading] = useState(false);
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>({});
  const [questionCheckingId, setQuestionCheckingId] = useState<string | null>(null);
  const [questionResults, setQuestionResults] = useState<Record<string, SingleTranslationCheckResult>>({});

  // Phrase Drills
  const [phraseItems, setPhraseItems] = useState<PhraseDrillItem[]>([]);
  const [phraseLoading, setPhraseLoading] = useState(false);
  const [phraseAnswers, setPhraseAnswers] = useState<Record<string, string>>({});
  const [phraseCheckingId, setPhraseCheckingId] = useState<string | null>(null);
  const [phraseResults, setPhraseResults] = useState<Record<string, SingleTranslationCheckResult>>({});

  // Weekly B2 -> C1 Topics
  const [selectedWeekOrder, setSelectedWeekOrder] = useState<number>(
    initialLessonId || dashboard.currentLesson?.orderNum || 1
  );
  const [drillAnswers, setDrillAnswers] = useState<Record<string, string>>({});
  const [completingWeek, setCompletingWeek] = useState(false);
  const [weekFeedback, setWeekFeedback] = useState<string | null>(null);
  const [weeklyMcqPicked, setWeeklyMcqPicked] = useState<Record<string, string>>({});
  const [weeklyFixInputs, setWeeklyFixInputs] = useState<Record<string, string>>({});
  const [weeklyFixChecked, setWeeklyFixChecked] = useState<Record<string, { ok: boolean; expected: string }>>({});
  const [importingBuiltinMd, setImportingBuiltinMd] = useState(false);

  // Tutor Feedback Analyzer
  const [tutorInput, setTutorInput] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [tutorAnalyzing, setTutorAnalyzing] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [tutorSubmitNotice, setTutorSubmitNotice] = useState<string | null>(null);
  const [tutorHistory, setTutorHistory] = useState<TutorFeedbackItem[]>([]);

  const loadWorkspaceData = async () => {
    try {
      const [pack, l, w, due, m, tf] = await Promise.all([
        apiFetch<DailyEnglishPack>('/api/english/daily-pack').catch(() => null),
        apiFetch<LessonItem[]>('/api/lessons'),
        apiFetch<WordItem[]>('/api/words'),
        apiFetch<DueCard[]>('/api/cards/due'),
        apiFetch<MistakeItem[]>('/api/mistakes').catch(() => []),
        apiFetch<TutorFeedbackItem[]>('/api/tutor-feedback').catch(() => []),
      ]);
      if (pack) setDailyPack(pack);
      setLessonsList(l);
      setUserWords(w);
      setDueCards(due);
      setMistakesList(m);
      setTutorHistory(tf);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    void loadWorkspaceData();
  }, [refreshSignal]);

  const newWordsList = dailyPack?.newWords || userWords.filter((w) => w.status === 'нове');
  const reviewWordsList = dailyPack?.reviewWords || userWords.filter((w) => w.status !== 'нове');

  useEffect(() => {
    if (
      outerTab === 'tasks' &&
      taskMode === 'translation' &&
      translationView === 'passage' &&
      questionItems.length === 0 &&
      !questionLoading
    ) {
      void handleGenerateQuestions();
    }
    if (
      outerTab === 'tasks' &&
      taskMode === 'translation' &&
      translationView === 'phrases' &&
      phraseItems.length === 0 &&
      !phraseLoading
    ) {
      void handleGeneratePhrases();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outerTab, taskMode, translationView]);

  const weeklyMeta =
    WEEKLY_B2_C1_LESSONS.find((w) => w.orderNum === selectedWeekOrder) || WEEKLY_B2_C1_LESSONS[0];
  const dbLesson = lessonsList.find((l) => l.orderNum === selectedWeekOrder);

  const englishDone = Boolean(dashboard.todayPlan?.englishDone);

  const handleToggleTrackDone = async () => {
    setTogglingTrack(true);
    try {
      await apiFetch('/api/track/toggle', {
        method: 'POST',
        body: JSON.stringify({ track: 'english' }),
      });
      onRefresh();
    } finally {
      setTogglingTrack(false);
    }
  };

  const openQuickEdit = (w: WordItem) => {
    setQuickEditWord(w);
    setQEn(w.en);
    setQUk(w.uk);
    setQIpa(w.ipa || '');
    setQPos(w.partOfSpeech || '');
    setQStatus(w.status || 'нове');
  };

  const handleSaveQuickEdit = async () => {
    if (!quickEditWord || !qEn.trim() || !qUk.trim()) return;
    setQSaving(true);
    try {
      await apiFetch(`/api/words/${quickEditWord.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          en: qEn.trim(),
          uk: qUk.trim(),
          ipa: qIpa.trim(),
          partOfSpeech: qPos.trim(),
          status: qStatus,
        }),
      });
      setQuickEditWord(null);
      await loadWorkspaceData();
      onRefresh();
    } finally {
      setQSaving(false);
    }
  };

  const handleDeleteWordInline = async (wordId: number) => {
    await apiFetch(`/api/words/${wordId}`, { method: 'DELETE' });
    setConfirmDeleteWordId(null);
    await loadWorkspaceData();
    onRefresh();
  };

  const handleManualAddWord = async (vocab: {
    en: string;
    uk: string;
    ipa?: string;
    partOfSpeech?: string;
    sourceLabel: string;
  }) => {
    setManualAddMsg(null);
    try {
      let enriched: Record<string, unknown> = {};
      try {
        const prev = await apiFetch<{ preview: Record<string, unknown> }>('/api/words/preview', {
          method: 'POST',
          body: JSON.stringify({ en: vocab.en, uk: vocab.uk }),
        });
        enriched = prev.preview || {};
      } catch {
        // proceed with manual fields
      }
      await apiFetch('/api/words', {
        method: 'POST',
        body: JSON.stringify({
          en: vocab.en,
          uk: vocab.uk,
          whereFound: vocab.sourceLabel,
          ipa: vocab.ipa || enriched.ipa || '',
          partOfSpeech: vocab.partOfSpeech || enriched.partOfSpeech || '',
          ...enriched,
          categories: (enriched.suggestedCategories as unknown[]) || [{ name: 'B2–C1', type: 'рівень' }],
        }),
      });
      setManualAddMsg(`Added to dictionary: "${vocab.en}" — ${vocab.uk}`);
      await loadWorkspaceData();
      onRefresh();
    } catch (err: unknown) {
      setManualAddMsg(err instanceof Error ? err.message : 'Word already exists or error');
    }
  };

  const handleCompleteWeek = async () => {
    setCompletingWeek(true);
    setWeekFeedback(null);
    try {
      const idToComplete = dbLesson?.id || weeklyMeta.orderNum;
      await apiFetch(`/api/lessons/${idToComplete}/complete`, {
        method: 'POST',
        body: JSON.stringify({ accuracy: 92 }),
      });
      setWeekFeedback('Week completed! English logged for today.');
      await loadWorkspaceData();
      onRefresh();
    } catch (err: unknown) {
      setWeekFeedback(err instanceof Error ? err.message : 'Save error');
    } finally {
      setCompletingWeek(false);
    }
  };

  const resetPracticeProgress = () => {
    setCardIndex(0);
    setExIdx(0);
    setSelectedOption(null);
    setExResult(null);
    setMatchedIds([]);
    setMatchSelectedEn(null);
    setMatchRound(0);
    setIsFlipped(false);
  };

  const filteredSortedPool = useMemo(() => {
    if (useDemoSample && userWords.length === 0) return READONLY_PRACTICE_SAMPLE;

    let base = [...userWords];

    if (poolFilter === 'errors_priority') {
      const onlyErrors = base.filter(
        (w) =>
          w.status === 'не знаю' ||
          w.needsReview ||
          (w.recentErrorDatesJson?.length ?? 0) > 0 ||
          (w.card?.lapses ?? 0) > 0
      );
      base = onlyErrors.length > 0 ? sortWordsByPriority(onlyErrors) : sortWordsByPriority(base);
    } else if (poolFilter === 'recently_added') {
      base = [...base].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else if (poolFilter === 'new_words') {
      base = sortWordsByPriority(base.filter((w) => w.status === 'нове'));
    } else if (poolFilter === 'review_words') {
      base = sortWordsByPriority(base.filter((w) => w.status !== 'нове'));
    } else {
      base = sortWordsByPriority(base);
    }

    if (categoryFilter !== 'all') {
      base = base.filter((w) => getWordPracticeCategories(w).includes(categoryFilter));
    }

    return base;
  }, [userWords, poolFilter, categoryFilter, useDemoSample]);

  const practiceWords = useMemo(() => {
    if (practiceCount <= 0 || practiceCount >= filteredSortedPool.length) {
      return filteredSortedPool;
    }
    return filteredSortedPool.slice(0, practiceCount);
  }, [filteredSortedPool, practiceCount]);

  const flipDeck = useMemo(() => {
    const dueIds = new Set(dueCards.map((d) => d.word.id));
    return practiceWords.map((w) => {
      const dueMatch = dueIds.has(w.id) ? dueCards.find((d) => d.word.id === w.id)?.card : null;
      return {
        word: w,
        card: {
          due: dueMatch?.due || w.card?.due || '',
          scheduledDays: dueMatch?.scheduledDays || w.card?.scheduledDays || 0,
          reps: dueMatch?.reps || w.card?.reps || 0,
          lapses: dueMatch?.lapses || w.card?.lapses || 0,
        },
      };
    });
  }, [practiceWords, dueCards]);

  const currentFlipCard = flipDeck[cardIndex % Math.max(1, flipDeck.length)] || null;
  const currentDrillWord = practiceWords[exIdx % Math.max(1, practiceWords.length)] || null;

  const handleFlipRate = async (rating: 1 | 2 | 3 | 4) => {
    if (!currentFlipCard) return;
    if (currentFlipCard.word.id > 0) {
      await apiFetch(`/api/cards/${currentFlipCard.word.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ rating }),
      });
      onRefresh();
    }
    setIsFlipped(false);
    if (cardIndex + 1 < flipDeck.length) {
      setCardIndex(cardIndex + 1);
    } else {
      setCardIndex(0);
      if (currentFlipCard.word.id > 0) await loadWorkspaceData();
    }
  };

  const handleExpandFlipCard = async (word: WordItem) => {
    if (word.id <= 0) return;
    setExpandingFlipCard(true);
    try {
      const res = await apiFetch<{ word: WordItem }>(`/api/words/${word.id}/verify-ai`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setUserWords((prev) => prev.map((w) => (w.id === res.word.id ? res.word : w)));
      onRefresh();
    } finally {
      setExpandingFlipCard(false);
    }
  };

  const blankQuestion = useMemo(() => {
    if (!currentDrillWord) return null;
    const rawEx = currentDrillWord.examplesJson?.[0]?.en || '';
    const escaped = currentDrillWord.en.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    const sentenceWithBlank =
      rawEx && regex.test(rawEx)
        ? rawEx.replace(regex, '_____')
        : `Fill the gap (${currentDrillWord.uk}): She decided to use "_____" to express this idea clearly.`;

    const poolForDistractors = userWords.length > 0 ? userWords : practiceWords;
    const distractors = poolForDistractors
      .filter((w) => w.id !== currentDrillWord.id)
      .map((w) => w.en)
      .filter((en, i, arr) => arr.indexOf(en) === i)
      .slice(0, 3);
    while (distractors.length < 3) {
      const candidate = FALLBACK_DISTRACTORS[distractors.length % FALLBACK_DISTRACTORS.length];
      if (!distractors.includes(candidate) && candidate !== currentDrillWord.en) {
        distractors.push(candidate);
      }
    }
    const options = [currentDrillWord.en, ...distractors].sort((a, b) => a.localeCompare(b));
    return { sentenceWithBlank, correct: currentDrillWord.en, options };
  }, [currentDrillWord, userWords, practiceWords]);

  const synonymQuestion = useMemo(() => {
    if (!currentDrillWord) return null;
    const built = buildSynonymOptionsForWord(
      currentDrillWord,
      userWords.length > 0 ? userWords : practiceWords
    );
    return {
      correct: built.correct,
      options: built.options,
      nuance: currentDrillWord.synonyms?.[0]?.nuanceUk || '',
    };
  }, [currentDrillWord, userWords, practiceWords]);

  const antonymQuestion = useMemo(() => {
    if (!currentDrillWord) return null;
    return buildAntonymOptionsForWord(
      currentDrillWord,
      userWords.length > 0 ? userWords : practiceWords
    );
  }, [currentDrillWord, userWords, practiceWords]);

  const totalMatchRounds = Math.max(1, Math.ceil(practiceWords.length / MATCH_PAGE_SIZE));
  const safeMatchRound = matchRound % totalMatchRounds;
  const matchBatch = useMemo(() => {
    const start = safeMatchRound * MATCH_PAGE_SIZE;
    return practiceWords.slice(start, start + MATCH_PAGE_SIZE);
  }, [practiceWords, safeMatchRound]);

  const shuffledUkBatch = useMemo(
    () => [...matchBatch].sort((a, b) => a.uk.localeCompare(b.uk)),
    [matchBatch]
  );

  const latestFeedback = dailyPack?.latestTutorFeedback || tutorHistory[0] || null;
  const usageQuestions = useMemo(
    () =>
      buildUsageNuanceQuestions(
        practiceWords,
        userWords.length > 0 ? userWords : practiceWords,
        latestFeedback
      ),
    [practiceWords, userWords, latestFeedback]
  );
  const currentUsageQ = usageQuestions[exIdx % Math.max(1, usageQuestions.length)] || null;

  const handleOptionAnswer = async (
    picked: string,
    correct: string,
    type: 'fill_blank' | 'synonym' | 'antonym' | 'usage_nuance',
    targetWordId?: number,
    customExplanation?: string
  ) => {
    const wordIdToLog = targetWordId ?? currentDrillWord?.id ?? 0;
    setSelectedOption(picked);
    const ok = picked.toLowerCase() === correct.toLowerCase();
    setExResult({
      ok,
      msg: ok
        ? `Correct! "${correct}".${customExplanation ? ` ${customExplanation}` : ''}`
        : `Answer: "${correct}".${customExplanation ? ` ${customExplanation}` : ''}`,
    });
    if (wordIdToLog > 0) {
      await apiFetch('/api/exercises/attempt', {
        method: 'POST',
        body: JSON.stringify({
          wordId: wordIdToLog,
          exerciseType: type,
          userAnswer: picked,
          isCorrect: ok,
        }),
      }).catch(() => {});
      onRefresh();
    }
  };

  const handleMatchUkTap = async (ukWord: WordItem) => {
    if (matchSelectedEn === null) return;
    if (matchSelectedEn === ukWord.id) {
      setMatchedIds((prev) => [...prev, ukWord.id]);
      setMatchSelectedEn(null);
      setMatchErrorId(null);
      if (ukWord.id > 0) {
        await apiFetch('/api/exercises/attempt', {
          method: 'POST',
          body: JSON.stringify({
            wordId: ukWord.id,
            exerciseType: 'match_pairs',
            userAnswer: ukWord.uk,
            isCorrect: true,
          }),
        }).catch(() => {});
        onRefresh();
      }
    } else {
      setMatchErrorId(ukWord.id);
      if (matchSelectedEn > 0) {
        await apiFetch('/api/exercises/attempt', {
          method: 'POST',
          body: JSON.stringify({
            wordId: matchSelectedEn,
            exerciseType: 'match_pairs',
            userAnswer: ukWord.uk,
            isCorrect: false,
          }),
        }).catch(() => {});
        onRefresh();
      }
      setTimeout(() => setMatchErrorId(null), 700);
    }
  };

  const handleGeneratePassage = async () => {
    setPassageGenerating(true);
    setTransResult(null);
    setUserTranslation('');
    setShowPassageIdeal(false);
    const nextSeed = passageSeed + 1;
    setPassageSeed(nextSeed);
    try {
      const res = await apiFetch<{
        titleUk?: string;
        textUk?: string;
        titleEn?: string;
        textEn?: string;
        usedWords?: string[];
        targetWordIds?: number[];
        targetTerms?: Array<{ id: number; en: string; uk: string; exampleEn?: string }>;
        idealEn?: string;
        notesUk?: string;
      }>('/api/exercises/generate-passage', {
        method: 'POST',
        body: JSON.stringify({ direction: transDirection, topic: transTopic, seedOffset: nextSeed }),
      });
      setSourceText(res.textUk || res.textEn || '');
      setPassageMeta({
        usedWords: res.usedWords || [],
        targetWordIds: res.targetWordIds || [],
        targetTerms: res.targetTerms || [],
        idealEn: res.idealEn,
        notesUk: res.notesUk,
      });
    } catch {
      setSourceText(
        'Хоча ще рік тому ми сумнівалися, чи зміниться наш підхід до складних розмов, сьогодні стає зрозуміло, наскільки впевненіше ми звучатимемо, якщо звертатимемо увагу на точні прийменники й артиклі.'
      );
    } finally {
      setPassageGenerating(false);
    }
  };

  const handleCheckTranslation = async (disagreeText?: string) => {
    if (!sourceText.trim() || !userTranslation.trim()) return;
    setTransChecking(true);
    try {
      const res = await apiFetch<{
        overallSummaryUk: string;
        sentences: SentenceCheckItem[];
        usedTargetTerms?: string[];
        missingTargetTerms?: string[];
      }>('/api/exercises/check-translation', {
        method: 'POST',
        body: JSON.stringify({
          sourceText: sourceText.trim(),
          userTranslation: userTranslation.trim(),
          idealEn: passageMeta?.idealEn,
          targetWordIds: passageMeta?.targetWordIds || [],
          targetTerms: passageMeta?.targetTerms || [],
          direction: transDirection,
          disagreeReason: disagreeText,
        }),
      });
      setTransResult(res);
      setDisagreeOpenIdx(null);
      setDisagreeReason('');
      await loadWorkspaceData();
      onRefresh();
    } finally {
      setTransChecking(false);
    }
  };

  const handleGenerateQuestions = async () => {
    setQuestionLoading(true);
    setQuestionResults({});
    const nextSeed = questionSeed + 1;
    setQuestionSeed(nextSeed);
    try {
      const res = await apiFetch<{ items: QuestionDrillItem[] }>(
        '/api/exercises/generate-question-drill',
        { method: 'POST', body: JSON.stringify({ seedOffset: nextSeed }) }
      );
      setQuestionItems(res.items || []);
    } catch (err) {
      console.error(err);
    } finally {
      setQuestionLoading(false);
    }
  };

  const handleCheckSingleQuestion = async (item: QuestionDrillItem) => {
    const ans = (questionAnswers[item.id] || '').trim();
    if (!ans) return;
    setQuestionCheckingId(item.id);
    try {
      const res = await apiFetch<SingleTranslationCheckResult>('/api/exercises/check-question', {
        method: 'POST',
        body: JSON.stringify({
          promptUk: item.promptUk,
          idealEn: item.idealEn,
          grammarFocusUk: item.grammarFocusUk,
          ruleUk: item.ruleUk,
          targetWordIds: item.targetWordIds || [],
          targetTerms: item.targetTerms || [],
          userAnswer: ans,
        }),
      });
      setQuestionResults((prev) => ({ ...prev, [item.id]: res }));
      await loadWorkspaceData();
      onRefresh();
    } finally {
      setQuestionCheckingId(null);
    }
  };

  const handleGeneratePhrases = async () => {
    setPhraseLoading(true);
    setPhraseResults({});
    try {
      const res = await apiFetch<{ items: PhraseDrillItem[] }>(
        '/api/exercises/generate-phrase-drill',
        { method: 'POST', body: JSON.stringify({}) }
      );
      setPhraseItems(res.items || []);
    } catch (err) {
      console.error(err);
    } finally {
      setPhraseLoading(false);
    }
  };

  const handleCheckSinglePhrase = async (item: PhraseDrillItem) => {
    const ans = (phraseAnswers[item.id] || '').trim();
    if (!ans) return;
    setPhraseCheckingId(item.id);
    try {
      const res = await apiFetch<SingleTranslationCheckResult>('/api/exercises/check-phrase', {
        method: 'POST',
        body: JSON.stringify({
          wordId: item.wordId,
          promptUk: item.promptUk,
          idealEn: item.idealEn,
          phraseEn: item.phraseEn,
          userAnswer: ans,
        }),
      });
      setPhraseResults((prev) => ({ ...prev, [item.id]: res }));
      await loadWorkspaceData();
      onRefresh();
    } finally {
      setPhraseCheckingId(null);
    }
  };

  const submitTutorFeedbackText = async (rawText: string) => {
    if (!rawText.trim()) return;
    setTutorAnalyzing(true);
    setTutorError(null);
    setTutorSubmitNotice(null);
    try {
      const res = await apiFetch<{
        foundCount?: number;
        processedCount?: number;
        skippedPreviousCount?: number;
        addedWords?: Array<{ en: string }>;
      }>('/api/tutor-feedback', {
        method: 'POST',
        body: JSON.stringify({ rawText: rawText.trim() }),
      });
      const found = res.foundCount ?? res.addedWords?.length ?? 0;
      const processed = res.processedCount ?? res.addedWords?.length ?? 0;
      const skipped = res.skippedPreviousCount ?? 0;
      setTutorSubmitNotice(
        `Found: ${found} · Added/Updated: ${processed}${
          skipped > 0 ? ` · Skipped known: ${skipped}` : ''
        }.`
      );
      setTutorInput('');
      setUploadedFileName(null);
      await loadWorkspaceData();
      onRefresh();
    } catch (err: unknown) {
      setTutorError(err instanceof Error ? err.message : 'Failed to analyze feedback');
    } finally {
      setTutorAnalyzing(false);
    }
  };

  const handleSubmitTutorFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitTutorFeedbackText(tutorInput);
  };

  const handleTutorFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTutorError(null);
    try {
      const text = await file.text();
      setTutorInput(text);
      setUploadedFileName(file.name);
    } catch {
      setTutorError('Could not read file.');
    }
    e.target.value = '';
  };

  const handleWeeklyMdUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await submitTutorFeedbackText(text);
    } finally {
      e.target.value = '';
    }
  };

  const handleImportBuiltinLatestMd = async () => {
    setImportingBuiltinMd(true);
    try {
      const r = await fetch(BUILTIN_LATEST_MD_FEEDBACK_URL);
      if (r.ok) {
        const mdText = await r.text();
        await submitTutorFeedbackText(mdText);
      }
    } finally {
      setImportingBuiltinMd(false);
    }
  };

  const handleDeleteTutorFeedback = async (id: number) => {
    await apiFetch(`/api/tutor-feedback/${id}`, { method: 'DELETE' });
    await loadWorkspaceData();
    onRefresh();
  };

  const handleResolveMistake = async (id: number) => {
    await apiFetch(`/api/mistakes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ resolved: true }),
    });
    await loadWorkspaceData();
  };

  const todayRepeatWords = useMemo(() => {
    const filtered = userWords.filter((w) => isWordInTodayRepeat(w, dashboard.today));
    if (!focusedWordId) return filtered;
    const focused = userWords.find((w) => w.id === focusedWordId);
    if (!focused) return filtered;
    return [focused, ...filtered.filter((w) => w.id !== focusedWordId)];
  }, [userWords, dashboard.today, focusedWordId]);

  const swipeDeckWords = useMemo(() => {
    let base: WordItem[];
    if (swipePool === 'today_repeat') {
      base = userWords.filter((w) => isWordInTodayRepeat(w, dashboard.today));
    } else if (swipePool === 'new') {
      base = userWords.filter((w) => w.status === 'нове');
    } else if (swipePool === 'all') {
      base = [...userWords];
    } else {
      const unlearned = userWords.filter(
        (w) => isWordInTodayRepeat(w, dashboard.today) || (w.status !== 'вивчила' && w.status !== 'знаю')
      );
      base = sortWordsByPriority(unlearned.length > 0 ? unlearned : userWords);
    }
    if (focusedWordId) {
      const target = userWords.find((w) => w.id === focusedWordId);
      if (target) {
        return [target, ...base.filter((w) => w.id !== focusedWordId)];
      }
    }
    return base;
  }, [userWords, swipePool, dashboard.today, focusedWordId]);

  const focusedWordObj = useMemo(
    () => (focusedWordId ? userWords.find((w) => w.id === focusedWordId) || null : null),
    [userWords, focusedWordId]
  );

  const englishTasks = useMemo(
    () => dashboard.tasks.filter((t) => t.track === 'english'),
    [dashboard.tasks]
  );

  const handleToggleEnglishTask = async (taskId: number, currentCompleted: boolean) => {
    await apiFetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !currentCompleted }),
    });
    onRefresh();
  };

  const handleDeleteEnglishTask = async (taskId: number) => {
    await apiFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
    onRefresh();
  };

  return (
    <div className="space-y-4">
      {/* Title Row: English + Big Round Checkmark + Task(+) + Note (NO Developer button) */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-50 truncate">
              English B2 → C1
            </h1>
            <p className="text-xs text-slate-400 tabular-nums">
              {englishDone ? 'Done' : 'Pending'} · {userWords.length} words
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleTrackDone}
            disabled={togglingTrack}
            aria-label={englishDone ? 'Completed' : 'Complete'}
            title={englishDone ? 'Completed' : 'Complete'}
            className={`h-10 w-10 inline-flex items-center justify-center rounded-full border transition-colors ${
              englishDone
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-emerald-500 hover:text-emerald-400'
            }`}
          >
            <Check className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setShowTaskModal(true)}
            aria-label="Add task"
            title="Add task"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowNoteModal(true)}
            aria-label="Add note"
            title="Add note"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
          >
            <FileText className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4 Outer Tabs Panel */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1.5">
        <button
          type="button"
          onClick={() => setOuterTab('dictionary')}
          className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs sm:text-sm font-semibold transition-colors ${
            outerTab === 'dictionary'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <BookMarked className="h-4 w-4 shrink-0" />
          <span className="truncate">Dictionary</span>
        </button>
        <button
          type="button"
          onClick={() => setOuterTab('tasks')}
          className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs sm:text-sm font-semibold transition-colors ${
            outerTab === 'tasks'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Layers className="h-4 w-4 shrink-0" />
          <span className="truncate">Exercises</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setOuterTab('grammar');
            if (tab !== 'grammar' && tab !== 'grammar_practice' && tab !== 'weekly') {
              setTab('grammar');
            }
          }}
          className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs sm:text-sm font-semibold transition-colors ${
            outerTab === 'grammar'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Brain className="h-4 w-4 shrink-0" />
          <span className="truncate">Grammar</span>
        </button>
        <button
          type="button"
          onClick={() => setOuterTab('feedback')}
          className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs sm:text-sm font-semibold transition-colors tabular-nums ${
            outerTab === 'feedback'
              ? 'bg-emerald-700 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <MessageSquareQuote className="h-4 w-4 shrink-0" />
          <span className="truncate">
            Feedback{mistakesList.length > 0 ? ` (${mistakesList.length})` : ''}
          </span>
        </button>
      </div>

      {/* ================================================================= */}
      {/* OUTER TAB 1: DICTIONARY                                           */}
      {/* ================================================================= */}
      {outerTab === 'dictionary' && (
        <DictionaryView
          accent={dashboard.user.accent}
          todayIso={dashboard.today}
          refreshSignal={refreshSignal}
          onWordsChanged={() => {
            void loadWorkspaceData();
            onRefresh();
          }}
        />
      )}

      {/* ================================================================= */}
      {/* OUTER TAB 2: EXERCISES (SWIPES, TODAY, 7 GAMES, TRANSLATION, LINKS) */}
      {/* ================================================================= */}
      {outerTab === 'tasks' && (
        <div className="space-y-4">
          {/* Exercise Mode Sub-Bar */}
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1.5">
            {[
              { id: 'swipes' as const, label: 'Swipes' },
              { id: 'today_repeat' as const, label: `Today (${todayRepeatWords.length})` },
              { id: 'word_practice' as const, label: 'Games (7)' },
              { id: 'translation' as const, label: 'Translation' },
              {
                id: 'links_tasks' as const,
                label: `Links & Tasks (${englishTasks.filter((t) => !t.completed).length})`,
              },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setTaskMode(mode.id)}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  taskMode === mode.id
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {focusedWordObj && (taskMode === 'swipes' || taskMode === 'today_repeat') && (
            <div className="mx-auto max-w-md flex items-center justify-between gap-2 rounded-xl border border-emerald-700/70 bg-emerald-950/40 px-3.5 py-2 text-xs text-emerald-200">
              <span>
                Reminder word: <strong className="text-white">{focusedWordObj.en}</strong>
              </span>
              {onClearFocusedWord && (
                <button
                  type="button"
                  onClick={onClearFocusedWord}
                  className="text-emerald-300 hover:text-white underline shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          {/* SWIPES */}
          {taskMode === 'swipes' && (
            <div className="space-y-3">
              <div className="mx-auto max-w-md flex flex-wrap items-center justify-center gap-1.5">
                {[
                  { id: 'due' as const, label: 'Priority' },
                  { id: 'today_repeat' as const, label: `Today (${todayRepeatWords.length})` },
                  { id: 'new' as const, label: `New (${newWordsList.length})` },
                  { id: 'all' as const, label: `All (${userWords.length})` },
                ].map((pool) => (
                  <button
                    key={pool.id}
                    type="button"
                    onClick={() => setSwipePool(pool.id)}
                    className={`min-h-[32px] rounded-xl px-3 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      swipePool === pool.id
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {pool.label}
                  </button>
                ))}
              </div>

              <SwipeRecallDeck
                words={swipeDeckWords}
                accent={dashboard.user.accent}
                focusedWordId={focusedWordId}
                onRefresh={() => {
                  void loadWorkspaceData();
                  onRefresh();
                }}
                onWordProcessed={(w) => {
                  if (focusedWordId === w.id) onClearFocusedWord?.();
                }}
              />
            </div>
          )}

          {/* TODAY REPEAT */}
          {taskMode === 'today_repeat' && (
            <div className="space-y-3">
              <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 text-[11px] text-slate-300">
                Due &amp; flagged words for today ({todayRepeatWords.length}). Right swipe moves to learned; left keeps here.
              </div>
              <SwipeRecallDeck
                words={todayRepeatWords}
                accent={dashboard.user.accent}
                focusedWordId={focusedWordId}
                emptyTitle="Today's repeat queue is empty"
                emptyDescription="No pending review words left for today."
                onRefresh={() => {
                  void loadWorkspaceData();
                  onRefresh();
                }}
                onWordProcessed={(w) => {
                  if (focusedWordId === w.id) onClearFocusedWord?.();
                }}
              />
            </div>
          )}

          {/* 7 COLOR-CODED VISUAL GAMES (INCLUDING PAPER ACCORDION) */}
          {taskMode === 'word_practice' && (
            <div className="space-y-4">
              {/* Visual Game Cards with Pictures Only + Short Titles */}
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {GAME_CARDS.map((g) => {
                  const active = exMode === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setExMode(g.id);
                        setSelectedOption(null);
                        setExResult(null);
                        setIsFlipped(false);
                      }}
                      className={`rounded-2xl border p-2.5 flex flex-col items-center justify-center gap-1.5 transition-all min-h-[78px] ${
                        active ? g.activeClass : g.idleClass
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center rounded-xl px-2 py-1 ${g.iconBg}`}
                      >
                        {g.renderPicture()}
                      </span>
                      <span className="text-xs font-bold leading-tight text-center truncate w-full">
                        {g.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Pool, Category & Count Filters */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {POOL_FILTERS.map((pf) => (
                      <button
                        key={pf.id}
                        onClick={() => {
                          setPoolFilter(pf.id);
                          resetPracticeProgress();
                        }}
                        className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                          poolFilter === pf.id
                            ? 'bg-slate-100 text-slate-900'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {pf.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-slate-400 tabular-nums">
                    Active: {practiceWords.length}/{filteredSortedPool.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {CATEGORY_FILTERS.map((cf) => {
                    const count =
                      cf.id === 'all'
                        ? userWords.length
                        : userWords.filter((w) => getWordPracticeCategories(w).includes(cf.id)).length;
                    return (
                      <button
                        key={cf.id}
                        onClick={() => {
                          setCategoryFilter(cf.id);
                          resetPracticeProgress();
                        }}
                        className={`min-h-[32px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                          categoryFilter === cf.id
                            ? 'bg-emerald-700 text-white'
                            : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {cf.label} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
                  <span className="text-xs text-slate-400 mr-1">Words:</span>
                  {[5, 10, 15, 20].map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => {
                        setPracticeCount(cnt);
                        resetPracticeProgress();
                      }}
                      className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold tabular-nums transition-colors ${
                        practiceCount === cnt
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setPracticeCount(0);
                      resetPracticeProgress();
                    }}
                    className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                      practiceCount === 0
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    All ({filteredSortedPool.length})
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={practiceCount === 0 ? filteredSortedPool.length || '' : practiceCount}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value) || 1);
                      setPracticeCount(val);
                      resetPracticeProgress();
                    }}
                    aria-label="Word count"
                    className="w-16 min-h-[32px] rounded-lg border border-slate-700 bg-slate-950 px-2 text-center text-xs font-semibold text-slate-100 tabular-nums"
                  />
                </div>
              </div>

              {practiceWords.length === 0 && exMode !== 'accordion' ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center space-y-3">
                  <Layers className="h-7 w-7 mx-auto text-emerald-400" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-100">
                      {userWords.length === 0
                        ? 'Your personal dictionary is empty'
                        : 'No words match this filter'}
                    </h3>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      {userWords.length === 0
                        ? 'Add words in Dictionary or upload tutor feedback. You can test the games using a demo set.'
                        : 'Try selecting All categories or All words above.'}
                    </p>
                  </div>
                  {userWords.length === 0 && (
                    <button
                      onClick={() => setUseDemoSample(true)}
                      className="min-h-[38px] rounded-xl bg-slate-100 px-4 text-xs font-semibold text-slate-900"
                    >
                      Try with Demo Words
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {useDemoSample && userWords.length === 0 && exMode !== 'accordion' && (
                    <div className="flex items-center justify-between rounded-xl border border-amber-900 bg-amber-950/40 px-3.5 py-2 text-[11px] text-amber-200">
                      <span>Preview mode with sample C1 words.</span>
                      <button onClick={() => setUseDemoSample(false)} className="font-semibold underline">
                        Hide demo
                      </button>
                    </div>
                  )}

                  {/* GAME 1: FLIPCARDS */}
                  {exMode === 'flipcards' && currentFlipCard && (
                    <div className="mx-auto max-w-xl space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                        <span>
                          Card {(cardIndex % flipDeck.length) + 1}/{flipDeck.length} · Reps:{' '}
                          <strong className="text-emerald-400">
                            {currentFlipCard.word.repetitionCount ?? currentFlipCard.card.reps ?? 0}
                          </strong>
                        </span>
                        <div className="flex items-center gap-2">
                          {currentFlipCard.word.id > 0 && (
                            <button
                              type="button"
                              onClick={() => handleExpandFlipCard(currentFlipCard.word)}
                              disabled={expandingFlipCard}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/70 bg-emerald-950/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-950/60 disabled:opacity-60"
                            >
                              <Sparkles className="h-3 w-3" />
                              {expandingFlipCard ? 'Updating...' : 'Expand AI'}
                            </button>
                          )}
                          <button
                            onClick={() =>
                              speakEnglishWord(
                                currentFlipCard.word.en,
                                dashboard.user.accent,
                                currentFlipCard.word.audioUrl
                              )
                            }
                            className="inline-flex items-center gap-1 text-slate-300 hover:text-emerald-400"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            Speak
                          </button>
                        </div>
                      </div>

                      <div className="flip-perspective">
                        <div
                          onClick={() => setIsFlipped(!isFlipped)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setIsFlipped(!isFlipped);
                            }
                          }}
                          className={`flip-inner cursor-pointer min-h-[280px] sm:min-h-[310px] w-full ${
                            isFlipped ? 'is-flipped' : ''
                          }`}
                        >
                          {/* Front */}
                          <div className="flip-face absolute inset-0 rounded-2xl border border-slate-800 bg-slate-900 p-5 flex flex-col items-center justify-center text-center">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-2">
                              Front · Tap to flip
                            </p>
                            <h3 className="text-xl sm:text-2xl font-bold text-slate-50 leading-snug break-words">
                              {currentFlipCard.word.en}
                            </h3>
                            {currentFlipCard.word.ipa && (
                              <p className="mt-2 font-mono-script text-sm text-emerald-400">
                                {currentFlipCard.word.ipa}
                              </p>
                            )}
                            {currentFlipCard.word.partOfSpeech && (
                              <p className="mt-1 text-[11px] text-slate-400">
                                {currentFlipCard.word.partOfSpeech}
                              </p>
                            )}
                            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                              <RotateCw className="h-3.5 w-3.5" />
                              Flip
                            </span>
                          </div>

                          {/* Back */}
                          <div className="flip-face flip-face-back absolute inset-0 rounded-2xl border border-emerald-900/60 bg-slate-900 p-5 flex flex-col justify-between overflow-y-auto">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] text-slate-400">
                                  {currentFlipCard.word.en} {currentFlipCard.word.ipa || ''}
                                </span>
                                <span className="text-[11px] text-emerald-400 font-medium">Back</span>
                              </div>
                              <h3 className="text-lg sm:text-xl font-bold text-slate-50">
                                {currentFlipCard.word.uk}
                              </h3>
                              {currentFlipCard.word.usageUk && (
                                <p className="text-[11px] text-slate-300">
                                  <strong className="text-slate-200">Usage:</strong>{' '}
                                  {currentFlipCard.word.usageUk}
                                </p>
                              )}
                              {currentFlipCard.word.examplesJson && currentFlipCard.word.examplesJson.length > 0 && (
                                <div className="space-y-1 text-[11px] text-slate-300">
                                  {currentFlipCard.word.examplesJson.slice(0, 2).map((ex, i) => (
                                    <p key={i} className="italic">
                                      “{ex.en}”
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="pt-2.5 mt-2.5 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
                              {currentFlipCard.word.synonyms && currentFlipCard.word.synonyms.length > 0 && (
                                <p>
                                  Synonyms:{' '}
                                  <span className="text-slate-200">
                                    {currentFlipCard.word.synonyms.map((s) => s.synonymEn).join(', ')}
                                  </span>
                                </p>
                              )}
                              {currentFlipCard.word.antonymsJson && currentFlipCard.word.antonymsJson.length > 0 && (
                                <p>
                                  Antonyms:{' '}
                                  <span className="text-slate-200">
                                    {currentFlipCard.word.antonymsJson.join(', ')}
                                  </span>
                                </p>
                              )}
                              {currentFlipCard.word.collocationsJson && currentFlipCard.word.collocationsJson.length > 0 && (
                                <p>
                                  Collocations:{' '}
                                  <span className="text-slate-200">
                                    {currentFlipCard.word.collocationsJson.join(' · ')}
                                  </span>
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {isFlipped && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleFlipRate(1)}
                            className="min-h-[42px] rounded-xl border border-rose-800/80 bg-rose-950/40 px-4 text-xs font-bold text-rose-200 hover:bg-rose-900/60"
                          >
                            Don&apos;t know
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFlipRate(4)}
                            className="min-h-[42px] rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white hover:bg-emerald-600"
                          >
                            Know
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* GAME 2: FILL IN THE GAP */}
                  {exMode === 'fill_blank' && currentDrillWord && blankQuestion && (
                    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                        <span>
                          Fill Gap ({(exIdx % practiceWords.length) + 1}/{practiceWords.length})
                        </span>
                        <span>Hint: {currentDrillWord.uk}</span>
                      </div>
                      <p className="text-sm sm:text-base font-semibold leading-relaxed text-slate-50">
                        {blankQuestion.sentenceWithBlank}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {blankQuestion.options.map((opt) => (
                          <button
                            key={opt}
                            onClick={() => handleOptionAnswer(opt, blankQuestion.correct, 'fill_blank')}
                            className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold text-left transition-colors ${
                              selectedOption === opt
                                ? opt === blankQuestion.correct
                                  ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200'
                                  : 'border-rose-500 bg-rose-950/50 text-rose-200'
                                : 'border-slate-700 text-slate-100 hover:bg-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {exResult && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                          <p className={`text-xs font-medium ${exResult.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {exResult.msg}
                          </p>
                          <button
                            onClick={() => {
                              setExIdx((i) => i + 1);
                              setSelectedOption(null);
                              setExResult(null);
                            }}
                            className="min-h-[36px] rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-slate-900"
                          >
                            Next →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* GAME 3: MATCH PAIRS */}
                  {exMode === 'match_pairs' && (
                    <div className="mx-auto max-w-4xl rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-100">
                            Match Pairs ({practiceWords.length})
                          </h3>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            Round {safeMatchRound + 1}/{totalMatchRounds} · Matched:{' '}
                            {matchBatch.filter((w) => matchedIds.includes(w.id)).length}/{matchBatch.length}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {totalMatchRounds > 1 && (
                            <>
                              <button
                                onClick={() => {
                                  setMatchRound((r) => (r - 1 + totalMatchRounds) % totalMatchRounds);
                                  setMatchSelectedEn(null);
                                }}
                                className="min-h-[32px] rounded-lg border border-slate-700 px-2.5 text-[11px] text-slate-300 hover:bg-slate-800"
                              >
                                ← Prev
                              </button>
                              <button
                                onClick={() => {
                                  setMatchRound((r) => (r + 1) % totalMatchRounds);
                                  setMatchSelectedEn(null);
                                }}
                                className="min-h-[32px] rounded-lg border border-slate-700 px-2.5 text-[11px] text-slate-300 hover:bg-slate-800"
                              >
                                Next →
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => {
                              setMatchedIds([]);
                              setMatchSelectedEn(null);
                            }}
                            className="min-h-[32px] px-2 text-[11px] font-semibold text-emerald-400"
                          >
                            Reset
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                        <div className="space-y-1.5">
                          {matchBatch.map((w) => {
                            const isMatched = matchedIds.includes(w.id);
                            const isSelected = matchSelectedEn === w.id;
                            return (
                              <button
                                key={w.id}
                                disabled={isMatched}
                                onClick={() => setMatchSelectedEn(w.id)}
                                className={`w-full min-h-[42px] rounded-xl border px-3 py-1.5 text-left transition-colors ${
                                  isMatched
                                    ? 'border-emerald-900 bg-emerald-950/30 text-emerald-300 opacity-55'
                                    : isSelected
                                      ? 'border-emerald-400 bg-emerald-950/50 text-slate-50'
                                      : 'border-slate-700 text-slate-100 hover:bg-slate-800'
                                }`}
                              >
                                <span className="text-xs sm:text-sm font-semibold block break-words">{w.en}</span>
                                {w.ipa && (
                                  <span className="font-mono-script text-[10px] text-emerald-400 block">
                                    {w.ipa}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <div className="space-y-1.5">
                          {shuffledUkBatch.map((w) => {
                            const isMatched = matchedIds.includes(w.id);
                            const isErr = matchErrorId === w.id;
                            return (
                              <button
                                key={w.id}
                                disabled={isMatched}
                                onClick={() => handleMatchUkTap(w)}
                                className={`w-full min-h-[42px] rounded-xl border px-3 py-1.5 text-left text-xs sm:text-sm transition-colors break-words ${
                                  isMatched
                                    ? 'border-emerald-900 bg-emerald-950/30 text-emerald-300 opacity-55'
                                    : isErr
                                      ? 'border-rose-500 bg-rose-950/50 text-rose-200'
                                      : 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                }`}
                              >
                                {w.uk}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {matchBatch.every((w) => matchedIds.includes(w.id)) && matchBatch.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                          <p className="text-xs font-semibold text-emerald-400">
                            All pairs matched!
                          </p>
                          {safeMatchRound + 1 < totalMatchRounds && (
                            <button
                              onClick={() => {
                                setMatchRound((r) => r + 1);
                                setMatchSelectedEn(null);
                              }}
                              className="min-h-[34px] rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-600"
                            >
                              Next Round →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* GAME 4: SYNONYMS */}
                  {exMode === 'synonyms' && currentDrillWord && synonymQuestion && (
                    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                        <span>
                          Synonym ({(exIdx % practiceWords.length) + 1}/{practiceWords.length})
                        </span>
                        <span>{currentDrillWord.uk}</span>
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-50">
                          Closest synonym to “{currentDrillWord.en}”?
                        </h3>
                        {currentDrillWord.ipa && (
                          <p className="mt-0.5 font-mono-script text-xs text-emerald-400">
                            {currentDrillWord.ipa}
                          </p>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {synonymQuestion.options.map((opt) => (
                          <button
                            key={opt}
                            onClick={() => handleOptionAnswer(opt, synonymQuestion.correct, 'synonym')}
                            className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold text-left ${
                              selectedOption === opt
                                ? opt === synonymQuestion.correct
                                  ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200'
                                  : 'border-rose-500 bg-rose-950/50 text-rose-200'
                                : 'border-slate-700 text-slate-100 hover:bg-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {exResult && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                          <p className={`text-xs font-medium ${exResult.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {exResult.msg} {synonymQuestion.nuance ? `(${synonymQuestion.nuance})` : ''}
                          </p>
                          <button
                            onClick={() => {
                              setExIdx((i) => i + 1);
                              setSelectedOption(null);
                              setExResult(null);
                            }}
                            className="min-h-[36px] rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-slate-900"
                          >
                            Next →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* GAME 5: ANTONYMS */}
                  {exMode === 'antonyms' && currentDrillWord && antonymQuestion && (
                    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                        <span>
                          Antonym ({(exIdx % practiceWords.length) + 1}/{practiceWords.length})
                        </span>
                        <span>{currentDrillWord.uk}</span>
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-50">
                          Opposite of “{currentDrillWord.en}”?
                        </h3>
                        {currentDrillWord.ipa && (
                          <p className="mt-0.5 font-mono-script text-xs text-emerald-400">
                            {currentDrillWord.ipa}
                          </p>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {antonymQuestion.options.map((opt) => (
                          <button
                            key={opt}
                            onClick={() => handleOptionAnswer(opt, antonymQuestion.correct, 'antonym')}
                            className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold text-left ${
                              selectedOption === opt
                                ? opt === antonymQuestion.correct
                                  ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200'
                                  : 'border-rose-500 bg-rose-950/50 text-rose-200'
                                : 'border-slate-700 text-slate-100 hover:bg-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      {exResult && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                          <p className={`text-xs font-medium ${exResult.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {exResult.msg}
                          </p>
                          <button
                            onClick={() => {
                              setExIdx((i) => i + 1);
                              setSelectedOption(null);
                              setExResult(null);
                            }}
                            className="min-h-[36px] rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-slate-900"
                          >
                            Next →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* GAME 6: SITUATIONS & CONFUSED PAIRS */}
                  {exMode === 'usage_nuance' && currentUsageQ && (
                    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                        <span>
                          Situations ({(exIdx % usageQuestions.length) + 1}/{usageQuestions.length})
                        </span>
                        <span>
                          {currentUsageQ.questionType === 'confused_pair'
                            ? 'Confused pair'
                            : 'Usage context'}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-50 leading-snug">
                          {currentUsageQ.promptUk}
                        </h3>
                        {currentUsageQ.ipa && (
                          <p className="mt-1 font-mono-script text-xs text-emerald-400">
                            {currentUsageQ.targetEn} · {currentUsageQ.ipa}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        {currentUsageQ.options.map((opt) => (
                          <button
                            key={opt}
                            onClick={() =>
                              handleOptionAnswer(
                                opt,
                                currentUsageQ.correctOption,
                                'usage_nuance',
                                currentUsageQ.wordId,
                                currentUsageQ.explanationUk
                              )
                            }
                            className={`w-full min-h-[40px] rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium text-left transition-colors ${
                              selectedOption === opt
                                ? opt === currentUsageQ.correctOption
                                  ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200'
                                  : 'border-rose-500 bg-rose-950/50 text-rose-200'
                                : 'border-slate-700 text-slate-100 hover:bg-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>

                      {exResult && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                          <p className={`text-xs font-medium ${exResult.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {exResult.msg}
                          </p>
                          <button
                            onClick={() => {
                              setExIdx((i) => i + 1);
                              setSelectedOption(null);
                              setExResult(null);
                            }}
                            className="min-h-[36px] rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-slate-900 shrink-0"
                          >
                            Next →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* GAME 7: PAPER ACCORDION (MOVED INSIDE GAMES) */}
                  {exMode === 'accordion' && (
                    <AccordionRecallGame
                      practiceWords={practiceWords}
                      allWords={userWords}
                      accent={dashboard.user.accent}
                      onCompleteRound={async (results) => {
                        for (const res of results) {
                          await apiFetch('/api/exercises/attempt', {
                            method: 'POST',
                            body: JSON.stringify({
                              wordId: res.wordId,
                              exerciseType: 'accordion_recall',
                              userAnswer: res.userAnswer,
                              isCorrect: res.isCorrect,
                            }),
                          }).catch(() => {});
                        }
                        await loadWorkspaceData();
                        onRefresh();
                      }}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* TRANSLATION + PHRASES + DAILY WORDS */}
          {taskMode === 'translation' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-1">
                {[
                  { id: 'passage' as const, label: 'Passage & Questions' },
                  { id: 'phrases' as const, label: 'Phrases (B2→C1)' },
                  { id: 'daily' as const, label: `Daily Words (${newWordsList.length}+${reviewWordsList.length})` },
                ].map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setTranslationView(v.id)}
                    className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                      translationView === v.id
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              {manualAddMsg && (
                <div className="rounded-xl border border-emerald-900 bg-emerald-950/50 px-3.5 py-2 text-xs font-medium text-emerald-300">
                  {manualAddMsg}
                </div>
              )}

              {translationView === 'passage' && (
                <div className="space-y-4">
                  {/* Passage Translation */}
                  <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm sm:text-base font-bold text-slate-100">
                          1. Passage Translation (My Words + Tutor Rules)
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          Generates text using your priority words and grammar feedback targets.
                        </p>
                      </div>
                      <div className="flex rounded-xl bg-slate-800 p-0.5">
                        {[
                          { id: 'uk_to_en', label: 'UA → EN' },
                          { id: 'en_to_uk', label: 'EN → UA' },
                        ].map((d) => (
                          <button
                            key={d.id}
                            onClick={() => setTransDirection(d.id as 'uk_to_en' | 'en_to_uk')}
                            className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold ${
                              transDirection === d.id
                                ? 'bg-slate-900 text-slate-100 shadow-sm'
                                : 'text-slate-400'
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={transTopic}
                        onChange={(e) => setTransTopic(e.target.value)}
                        placeholder="Topic..."
                        className="flex-1 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
                      />
                      <button
                        onClick={handleGeneratePassage}
                        disabled={passageGenerating}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500 px-3.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-950/30 whitespace-nowrap"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {passageGenerating ? 'Generating...' : 'Generate Passage'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <textarea
                        rows={4}
                        value={sourceText}
                        onChange={(e) => setSourceText(e.target.value)}
                        placeholder="Click Generate Passage to create text with hidden target words..."
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs sm:text-sm text-slate-100"
                      />
                      <textarea
                        rows={4}
                        value={userTranslation}
                        onChange={(e) => setUserTranslation(e.target.value)}
                        placeholder="Write your translation here..."
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs sm:text-sm text-slate-100"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleCheckTranslation()}
                        disabled={transChecking}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {transChecking ? 'Checking...' : 'Check Translation'}
                      </button>

                      {transResult && passageMeta?.idealEn && (
                        <button
                          onClick={() => setShowPassageIdeal(!showPassageIdeal)}
                          className="min-h-[40px] rounded-xl border border-slate-700 px-3.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
                        >
                          {showPassageIdeal ? 'Hide Reference' : 'Show Reference'}
                        </button>
                      )}
                    </div>

                    {showPassageIdeal && transResult && passageMeta?.idealEn && (
                      <div className="rounded-xl border border-emerald-900 bg-emerald-950/30 p-3.5 space-y-1">
                        <p className="text-[11px] font-bold text-emerald-300">Reference Translation:</p>
                        <p className="text-xs sm:text-sm font-medium text-slate-100">{passageMeta.idealEn}</p>
                        {passageMeta.notesUk && (
                          <p className="text-[11px] text-slate-400">{passageMeta.notesUk}</p>
                        )}
                      </div>
                    )}

                    {transResult && (
                      <div className="space-y-3 pt-3 border-t border-slate-800">
                        <p className="text-xs sm:text-sm font-medium text-slate-200">{transResult.overallSummaryUk}</p>

                        {passageMeta?.targetTerms && passageMeta.targetTerms.length > 0 && (
                          <div className="rounded-xl border border-emerald-900/60 bg-slate-950/70 p-3.5 space-y-2 text-xs">
                            <p className="font-semibold text-emerald-300">Target terms:</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {passageMeta.targetTerms.map((term) => {
                                const used = (transResult.usedTargetTerms || []).includes(term.en);
                                return (
                                  <div
                                    key={term.id}
                                    className={`rounded-lg border px-2.5 py-1.5 ${
                                      used
                                        ? 'border-emerald-700/70 bg-emerald-950/30 text-emerald-100'
                                        : 'border-amber-800/70 bg-amber-950/20 text-amber-100'
                                    }`}
                                  >
                                    <p className="font-semibold">
                                      {used ? '✓' : '•'} {term.en} — {term.uk}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2.5">
                          {transResult.sentences.map((s, i) => {
                            const statusColor =
                              s.status === 'green'
                                ? 'border-emerald-900 bg-emerald-950/20'
                                : s.status === 'blue'
                                  ? 'border-sky-900 bg-sky-950/20'
                                  : s.status === 'yellow'
                                    ? 'border-amber-900 bg-amber-950/20'
                                    : 'border-rose-900 bg-rose-950/20';

                            return (
                              <div key={i} className={`rounded-xl border p-3.5 space-y-1.5 ${statusColor}`}>
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs sm:text-sm font-semibold text-slate-100">
                                    Yours: {s.original}
                                  </p>
                                  {s.status === 'green' ? (
                                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                                  ) : s.status === 'red' ? (
                                    <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
                                  ) : (
                                    <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                                  )}
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-emerald-300">
                                  Better: {s.correction}
                                </p>
                                <p className="text-[11px] text-slate-300">
                                  {s.explanation_uk} · <em>{s.rule}</em>
                                </p>
                                <button
                                  onClick={() => setDisagreeOpenIdx(disagreeOpenIdx === i ? null : i)}
                                  className="text-[11px] font-medium text-slate-400 underline"
                                >
                                  Disagree
                                </button>
                                {disagreeOpenIdx === i && (
                                  <div className="flex gap-2 pt-1">
                                    <input
                                      value={disagreeReason}
                                      onChange={(e) => setDisagreeReason(e.target.value)}
                                      placeholder="Explain why your answer works..."
                                      className="flex-1 min-h-[34px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100"
                                    />
                                    <button
                                      onClick={() => handleCheckTranslation(disagreeReason)}
                                      className="min-h-[34px] rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-900"
                                    >
                                      Recheck
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>

                  {/* 6 Question Prompts */}
                  <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <HelpCircle className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                        <div>
                          <h2 className="text-sm sm:text-base font-bold text-slate-100">
                            2. 6 Question Prompts (UA → EN)
                          </h2>
                          <p className="text-[11px] text-slate-400">
                            Includes 0-rep words. Targets are revealed after checking.
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={handleGenerateQuestions}
                        disabled={questionLoading}
                        className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-500 px-3 text-xs font-semibold text-emerald-400 hover:bg-emerald-950/30"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${questionLoading ? 'animate-spin' : ''}`} />
                        {questionLoading ? 'Loading...' : 'New 6 Questions'}
                      </button>
                    </div>

                    {questionItems.length === 0 ? (
                      <p className="text-xs text-slate-400">Loading question drills...</p>
                    ) : (
                      <div className="space-y-3">
                        {questionItems.map((q, idx) => {
                          const res = questionResults[q.id];
                          return (
                            <div
                              key={q.id}
                              className="rounded-xl border border-slate-800 p-3.5 space-y-2.5"
                            >
                              <span className="text-[11px] font-semibold text-emerald-400">
                                Q{idx + 1}/{questionItems.length} · {q.grammarFocusUk}
                              </span>
                              <p className="text-xs sm:text-sm font-semibold text-slate-100">
                                {q.promptUk}
                              </p>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  value={questionAnswers[q.id] || ''}
                                  onChange={(e) =>
                                    setQuestionAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                                  }
                                  placeholder="Translate question to English..."
                                  className="flex-1 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
                                />
                                <button
                                  onClick={() => handleCheckSingleQuestion(q)}
                                  disabled={questionCheckingId === q.id}
                                  className="min-h-[38px] rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-slate-900 hover:bg-slate-200 whitespace-nowrap"
                                >
                                  {questionCheckingId === q.id ? 'Checking...' : 'Check'}
                                </button>
                              </div>

                              {res && (
                                <div
                                  className={`rounded-xl border p-3 space-y-1.5 text-[11px] ${
                                    res.isCorrect
                                      ? 'border-emerald-900 bg-emerald-950/30 text-emerald-100'
                                      : 'border-rose-900 bg-rose-950/30 text-rose-100'
                                  }`}
                                >
                                  <p className="font-bold">
                                    {res.isCorrect ? '✓ Correct!' : '✗ Check details'}
                                  </p>
                                  <p>
                                    <strong>Answer:</strong> {res.correctedEn}
                                  </p>
                                  <p>{res.explanationUk}</p>
                                  {q.targetTerms && q.targetTerms.length > 0 && (
                                    <p className="rounded-lg bg-slate-950/60 px-2 py-1 text-emerald-300">
                                      Target: {q.targetTerms.map((t) => `${t.en} (${t.uk})`).join(', ')}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {translationView === 'phrases' && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <MessageSquareQuote className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                      <div>
                        <h2 className="text-sm sm:text-base font-bold text-slate-100">
                          Phrases &amp; Expressions (B2 → C1)
                        </h2>
                        <p className="text-[11px] text-slate-400">
                          Full expressions with IPA and sentence practice.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={handleGeneratePhrases}
                      disabled={phraseLoading}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-emerald-500 px-3 text-xs font-semibold text-emerald-400 hover:bg-emerald-950/30"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${phraseLoading ? 'animate-spin' : ''}`} />
                      {phraseLoading ? 'Loading...' : 'Refresh Phrases'}
                    </button>
                  </div>

                  {phraseItems.length === 0 ? (
                    <p className="text-xs text-slate-400">Loading phrase drills...</p>
                  ) : (
                    <div className="space-y-3">
                      {phraseItems.map((p) => {
                        const res = phraseResults[p.id];
                        return (
                          <div key={p.id} className="rounded-xl border border-slate-800 p-3.5 space-y-2.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <h3 className="text-sm sm:text-base font-bold text-slate-50 break-words">
                                  {p.phraseEn}
                                </h3>
                                {p.ipa && (
                                  <p className="font-mono-script text-[11px] text-emerald-400">{p.ipa}</p>
                                )}
                                <p className="text-xs font-medium text-slate-200">{p.meaningUk}</p>
                                <p className="text-[11px] text-slate-400">
                                  {p.situationUk} · {p.usageNoteUk}
                                </p>
                              </div>

                              {!p.fromUserDictionary && (
                                <button
                                  onClick={() =>
                                    handleManualAddWord({
                                      en: p.phraseEn,
                                      uk: p.meaningUk,
                                      ipa: p.ipa,
                                      partOfSpeech: 'phrase',
                                      sourceLabel: 'Phrases B2→C1',
                                    })
                                  }
                                  className="min-h-[32px] shrink-0 rounded-xl border border-emerald-500 px-2.5 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-950/30"
                                >
                                  + Dictionary
                                </button>
                              )}
                            </div>

                            <div className="rounded-xl bg-slate-950/60 p-3">
                              <p className="text-[11px] font-semibold text-slate-400 mb-0.5">
                                Translate using this phrase:
                              </p>
                              <p className="text-xs sm:text-sm font-medium text-slate-100">{p.promptUk}</p>
                            </div>

                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                value={phraseAnswers[p.id] || ''}
                                onChange={(e) =>
                                  setPhraseAnswers((prev) => ({ ...prev, [p.id]: e.target.value }))
                                }
                                placeholder={`Sentence with "${p.phraseEn}"...`}
                                className="flex-1 min-h-[38px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
                              />
                              <button
                                onClick={() => handleCheckSinglePhrase(p)}
                                disabled={phraseCheckingId === p.id}
                                className="min-h-[38px] rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-slate-900 hover:bg-slate-200 whitespace-nowrap"
                              >
                                {phraseCheckingId === p.id ? 'Checking...' : 'Check'}
                              </button>
                            </div>

                            {res && (
                              <div
                                className={`rounded-xl border p-3 space-y-1 text-[11px] ${
                                  res.isCorrect
                                    ? 'border-emerald-900 bg-emerald-950/30 text-emerald-100'
                                    : 'border-rose-900 bg-rose-950/30 text-rose-100'
                                }`}
                              >
                                <p className="font-bold">
                                  {res.isCorrect ? '✓ Natural!' : '✗ Needs fix'}
                                </p>
                                <p>
                                  <strong>Better:</strong> {res.correctedEn}
                                </p>
                                <p>{res.explanationUk}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {translationView === 'daily' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-100">
                        New Words ({newWordsList.length})
                      </h2>
                      <span className="text-[11px] text-slate-400">IPA</span>
                    </div>
                    {newWordsList.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">No new words yet.</p>
                    ) : (
                      <ul className="divide-y divide-slate-800">
                        {newWordsList.map((w) => (
                          <li key={w.id} className="py-2.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-slate-50 break-words">{w.en}</p>
                                {w.ipa && (
                                  <p className="font-mono-script text-[11px] text-emerald-400">{w.ipa}</p>
                                )}
                                <p className="text-xs text-slate-300 break-words">{w.uk}</p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => speakEnglishWord(w.en, dashboard.user.accent, w.audioUrl)}
                                  className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                                  aria-label={`Speak ${w.en}`}
                                >
                                  <Volume2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => openQuickEdit(w)}
                                  className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                                  aria-label={`Edit ${w.en}`}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() =>
                                    setConfirmDeleteWordId(confirmDeleteWordId === w.id ? null : w.id)
                                  }
                                  className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-rose-400 hover:bg-rose-950/50"
                                  aria-label={`Delete ${w.en}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            {confirmDeleteWordId === w.id && (
                              <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-900/70 bg-rose-950/40 px-2.5 py-1 text-[11px]">
                                <span className="text-rose-200">Delete “{w.en}”?</span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleDeleteWordInline(w.id)}
                                    className="rounded bg-rose-700 px-2 py-0.5 font-semibold text-white"
                                  >
                                    Yes
                                  </button>
                                  <button
                                    onClick={() => setConfirmDeleteWordId(null)}
                                    className="rounded border border-slate-700 px-2 py-0.5 text-slate-300"
                                  >
                                    No
                                  </button>
                                </div>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-100">
                        Review Words ({reviewWordsList.length})
                      </h2>
                      <span className="text-[11px] text-slate-400">FSRS</span>
                    </div>
                    {reviewWordsList.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3">No review words yet.</p>
                    ) : (
                      <ul className="divide-y divide-slate-800">
                        {reviewWordsList.map((w) => (
                          <li key={w.id} className="py-2.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-slate-50 break-words">{w.en}</p>
                                {w.ipa && (
                                  <p className="font-mono-script text-[11px] text-emerald-400">{w.ipa}</p>
                                )}
                                <p className="text-xs text-slate-300 break-words">{w.uk}</p>
                                <p className="text-[10px] text-slate-400">
                                  {getWordErrorPriorityScore(w) >= 40 ? 'Priority repeat' : w.status}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => speakEnglishWord(w.en, dashboard.user.accent, w.audioUrl)}
                                  className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                                  aria-label={`Speak ${w.en}`}
                                >
                                  <Volume2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => openQuickEdit(w)}
                                  className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                                  aria-label={`Edit ${w.en}`}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() =>
                                    setConfirmDeleteWordId(confirmDeleteWordId === w.id ? null : w.id)
                                  }
                                  className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-rose-400 hover:bg-rose-950/50"
                                  aria-label={`Delete ${w.en}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            {confirmDeleteWordId === w.id && (
                              <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-900/70 bg-rose-950/40 px-2.5 py-1 text-[11px]">
                                <span className="text-rose-200">Delete “{w.en}”?</span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleDeleteWordInline(w.id)}
                                    className="rounded bg-rose-700 px-2 py-0.5 font-semibold text-white"
                                  >
                                    Yes
                                  </button>
                                  <button
                                    onClick={() => setConfirmDeleteWordId(null)}
                                    className="rounded border border-slate-700 px-2 py-0.5 text-slate-300"
                                  >
                                    No
                                  </button>
                                </div>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              )}
            </div>
          )}

          {/* LINKS & TASKS */}
          {taskMode === 'links_tasks' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-6">
                <EnglishUsefulLinksBlock />
              </div>

              <section className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ListChecks className="h-4 w-4 text-emerald-400" />
                    <h2 className="text-sm font-bold text-slate-100">
                      English Tasks ({englishTasks.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTaskModal(true)}
                    className="min-h-[34px] inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                {englishTasks.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No English tasks scheduled yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-800">
                    {englishTasks.map((t) => (
                      <li key={t.id} className="py-2.5 flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleToggleEnglishTask(t.id, t.completed)}
                          className="min-w-0 flex-1 flex items-start gap-2 text-left"
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              t.completed
                                ? 'border-emerald-500 bg-emerald-600 text-white'
                                : 'border-slate-600 bg-slate-950'
                            }`}
                          >
                            {t.completed && <Check className="h-3 w-3" />}
                          </span>
                          <span className="min-w-0">
                            <span
                              className={`block text-xs sm:text-sm font-medium ${
                                t.completed ? 'line-through text-slate-500' : 'text-slate-100'
                              }`}
                            >
                              {t.title}
                            </span>
                            <span className="block text-[10px] text-slate-400 tabular-nums">
                              Due: {t.deadlineAt.replace('T', ' ')}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEnglishTask(t.id)}
                          aria-label="Delete task"
                          className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* OUTER TAB 3: GRAMMAR (RULES, PRACTICE, 12 WEEKS)                  */}
      {/* ================================================================= */}
      {outerTab === 'grammar' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1.5">
            {[
              { id: 'grammar' as const, label: 'Rules' },
              { id: 'grammar_practice' as const, label: 'Practice' },
              { id: 'weekly' as const, label: '12 Weeks' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[38px] rounded-xl px-3 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === t.id
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {manualAddMsg && (
            <div className="rounded-xl border border-emerald-900 bg-emerald-950/50 px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-300">
              {manualAddMsg}
            </div>
          )}

          {/* SUB-TAB 1 & 2: GRAMMAR RULES (EXPLANATIONS) vs PRACTICE (EXERCISES) */}
          {(tab === 'grammar' || tab === 'grammar_practice') && (
            <GrammarPracticeTab
              accent={dashboard.user.accent}
              completedRuleIds={dashboard.user.grammarCompletedIdsJson || []}
              tutorHistory={tutorHistory}
              onRefresh={onRefresh}
              mode={tab === 'grammar_practice' ? 'practice' : 'rules'}
              onRequestModeSwitch={(nextMode) =>
                setTab(nextMode === 'practice' ? 'grammar_practice' : 'grammar')
              }
            />
          )}

          {/* SUB-TAB 3: 12 WEEKS */}
          {tab === 'weekly' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900 p-3 space-y-1.5 max-h-[560px] overflow-y-auto">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1 pb-1">
                  12-Week Curriculum
                </p>
                {WEEKLY_B2_C1_LESSONS.map((w) => {
                  const done = lessonsList.find((x) => x.orderNum === w.orderNum)?.completed;
                  const isSelected = selectedWeekOrder === w.orderNum;
                  return (
                    <button
                      key={w.orderNum}
                      onClick={() => {
                        setSelectedWeekOrder(w.orderNum);
                        setDrillAnswers({});
                        setWeekFeedback(null);
                      }}
                      className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-950/30'
                          : 'border-slate-800 hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-emerald-400">
                          Week {w.orderNum} · {w.level}
                        </span>
                        {done && <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />}
                      </div>
                      <p className="mt-0.5 text-xs sm:text-sm font-semibold text-slate-100 leading-snug">
                        {w.grammarTopicUk}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-8 space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-emerald-400">
                      {weeklyMeta.level} · Week {weeklyMeta.orderNum}
                    </p>
                    <h2 className="mt-0.5 text-base sm:text-lg font-bold text-slate-50">
                      {weeklyMeta.topicUk}
                    </h2>
                    <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-300">
                      {weeklyMeta.grammarTopicUk}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-950/70 p-3.5 text-sm leading-relaxed text-slate-200">
                    {weeklyMeta.grammarExplanationUk}
                  </div>

                  {(() => {
                    const weeklyPlan = buildWeeklyPlanFromFeedback(latestFeedback, tutorHistory);
                    return (
                      <div className="rounded-xl border border-emerald-900/60 bg-emerald-950/20 p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-emerald-300">
                              Auto Weekly Plan from Tutor .md
                            </p>
                            {weeklyPlan ? (
                              <p className="text-xs text-slate-400">
                                {weeklyPlan.date}: {weeklyPlan.topicUk} · {weeklyPlan.rules.length} rules
                              </p>
                            ) : (
                              <p className="text-xs text-slate-400">
                                Upload a .md feedback file to generate weekly drills.
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <label className="min-h-[34px] inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-600/70 px-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-950/50 whitespace-nowrap">
                              <FileUp className="h-3.5 w-3.5" />
                              Upload .md
                              <input
                                type="file"
                                accept=".md,.txt,text/markdown,text/plain"
                                onChange={handleWeeklyMdUpload}
                                className="sr-only"
                              />
                            </label>
                            {!weeklyPlan && (
                              <button
                                onClick={handleImportBuiltinLatestMd}
                                disabled={importingBuiltinMd}
                                className="min-h-[34px] rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 whitespace-nowrap"
                              >
                                {importingBuiltinMd ? 'Loading...' : 'Load Sample .md'}
                              </button>
                            )}
                            <button
                              onClick={() => setTab('grammar_practice')}
                              className="text-xs font-semibold text-emerald-400 hover:underline whitespace-nowrap"
                            >
                              Practice →
                            </button>
                          </div>
                        </div>

                        {weeklyPlan && weeklyPlan.generatedExercises.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-emerald-900/50">
                            {weeklyPlan.generatedExercises.map((gx, gIdx) => {
                              if (gx.type === 'mcq' && gx.options) {
                                const picked = weeklyMcqPicked[gx.id];
                                const ok = picked === gx.correctAnswer;
                                return (
                                  <div
                                    key={gx.id}
                                    className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2 text-xs sm:text-sm"
                                  >
                                    <p className="text-xs font-semibold text-emerald-400">
                                      {gIdx + 1}. {gx.titleUk}
                                    </p>
                                    <p className="text-slate-300">{gx.promptUk}</p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      {gx.options.map((opt) => {
                                        const selected = picked === opt;
                                        const cls = !picked
                                          ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                                          : opt === gx.correctAnswer
                                            ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200'
                                            : selected
                                              ? 'border-rose-500 bg-rose-950/50 text-rose-200'
                                              : 'border-slate-800 opacity-60';
                                        return (
                                          <button
                                            key={opt}
                                            onClick={() => setWeeklyMcqPicked((p) => ({ ...p, [gx.id]: opt }))}
                                            className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-left font-semibold ${cls}`}
                                          >
                                            {opt}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    {picked && (
                                      <p className={ok ? 'text-emerald-400' : 'text-rose-300'}>
                                        {ok ? '✓ Correct! ' : `✗ Answer: ${gx.correctAnswer}. `}
                                        {gx.explanationUk}
                                      </p>
                                    )}
                                  </div>
                                );
                              }

                              const fixRes = weeklyFixChecked[gx.id];
                              return (
                                <div
                                  key={gx.id}
                                  className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2 text-xs sm:text-sm"
                                >
                                  <p className="text-xs font-semibold text-emerald-400">
                                    {gIdx + 1}. {gx.titleUk}
                                  </p>
                                  <p className="text-slate-400">{gx.promptUk}</p>
                                  <p className="text-xs sm:text-sm font-semibold text-amber-200">
                                    {gx.questionEn}
                                  </p>
                                  <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                      value={weeklyFixInputs[gx.id] || ''}
                                      onChange={(e) =>
                                        setWeeklyFixInputs((p) => ({ ...p, [gx.id]: e.target.value }))
                                      }
                                      placeholder="Type corrected English..."
                                      className="flex-1 min-h-[38px] rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs sm:text-sm text-slate-100"
                                    />
                                    <button
                                      onClick={() => {
                                        const val = (weeklyFixInputs[gx.id] || '')
                                          .trim()
                                          .toLowerCase()
                                          .replace(/’/g, "'")
                                          .replace(/[.?!]+$/, '')
                                          .replace(/\s+/g, ' ');
                                        if (!val) return;
                                        const valid = [
                                          gx.correctAnswer,
                                          ...(gx.acceptedAnswers || []),
                                        ].map((x) =>
                                          x
                                            .trim()
                                            .toLowerCase()
                                            .replace(/’/g, "'")
                                            .replace(/[.?!]+$/, '')
                                            .replace(/\s+/g, ' ')
                                        );
                                        setWeeklyFixChecked((p) => ({
                                          ...p,
                                          [gx.id]: { ok: valid.includes(val), expected: gx.correctAnswer },
                                        }));
                                      }}
                                      className="min-h-[38px] rounded-lg bg-slate-100 px-3.5 text-xs font-semibold text-slate-900 hover:bg-slate-200 whitespace-nowrap"
                                    >
                                      Check
                                    </button>
                                  </div>
                                  {fixRes && (
                                    <p className={fixRes.ok ? 'text-emerald-400' : 'text-rose-300'}>
                                      {fixRes.ok ? '✓ Correct! ' : `✗ Answer: ${fixRes.expected}. `}
                                      {gx.explanationUk}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Example Structures
                    </h3>
                    {weeklyMeta.examplesJson.map((ex, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-slate-800 p-3 flex items-start justify-between gap-2.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-100">{ex.en}</p>
                          <p className="mt-0.5 text-xs text-slate-400">{ex.uk}</p>
                        </div>
                        <button
                          onClick={() => speakEnglishWord(ex.en, dashboard.user.accent)}
                          className="min-h-[34px] min-w-[34px] shrink-0 flex items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
                          aria-label="Speak example"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-800">
                    <h3 className="text-sm font-bold text-slate-100">Weekly Drills</h3>
                    {weeklyMeta.drills.map((d) => {
                      const chosen = drillAnswers[d.id];
                      const isCorrect = chosen === d.correctAnswer;
                      return (
                        <div key={d.id} className="rounded-xl border border-slate-800 p-3.5 space-y-2.5">
                          <p className="text-xs font-semibold text-emerald-400">{d.focusTag}</p>
                          <p className="text-xs text-slate-400">{d.promptUk}</p>
                          <p className="text-sm font-medium text-slate-100">{d.sentenceWithGapEn}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {d.options.map((opt) => {
                              const active = chosen === opt;
                              const style = !chosen
                                ? 'border-slate-700 hover:bg-slate-800'
                                : opt === d.correctAnswer
                                  ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200'
                                  : active
                                    ? 'border-rose-500 bg-rose-950/50 text-rose-200'
                                    : 'border-slate-800 opacity-60';
                              return (
                                <button
                                  key={opt}
                                  onClick={() => setDrillAnswers((p) => ({ ...p, [d.id]: opt }))}
                                  className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-left text-xs sm:text-sm font-semibold transition-colors ${style}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {chosen && (
                            <p
                              className={`text-xs leading-relaxed ${
                                isCorrect ? 'text-emerald-400' : 'text-rose-300'
                              }`}
                            >
                              {isCorrect ? '✓ Correct! ' : `✗ Answer: ${d.correctAnswer}. `}
                              {d.explanationUk}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    <p className="text-xs font-semibold text-slate-400">
                      Topic Phrases (click + Add to save):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {weeklyMeta.targetWordsJson.map((tw) => (
                        <div
                          key={tw.en}
                          className="rounded-xl border border-slate-800 p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-semibold text-slate-100 break-words">
                              {tw.en}
                            </p>
                            {tw.ipa && (
                              <p className="font-mono-script text-xs text-emerald-400">{tw.ipa}</p>
                            )}
                            <p className="text-xs text-slate-400 break-words">{tw.uk}</p>
                          </div>
                          <button
                            onClick={() =>
                              handleManualAddWord({
                                ...tw,
                                sourceLabel: `Week ${weeklyMeta.orderNum}`,
                              })
                            }
                            className="min-h-[32px] shrink-0 rounded-lg border border-emerald-500 px-2.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-950/30"
                          >
                            + Add
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-950/60 p-3.5 space-y-1">
                    <p className="text-xs font-bold text-slate-200">Speaking Prompt:</p>
                    <p className="text-xs sm:text-sm text-slate-300">{weeklyMeta.speakingPromptUk}</p>
                  </div>

                  {weekFeedback && (
                    <p className="text-xs sm:text-sm font-semibold text-emerald-400">{weekFeedback}</p>
                  )}

                  <button
                    onClick={handleCompleteWeek}
                    disabled={completingWeek}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {completingWeek ? 'Saving...' : 'Complete Weekly Topic'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* OUTER TAB 4: SEND FEEDBACK, ANALYSIS & ALL MISTAKES               */}
      {/* ================================================================= */}
      {outerTab === 'feedback' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Send Feedback & Auto-Analyze */}
          <form
            onSubmit={handleSubmitTutorFeedback}
            className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <MessageSquareQuote className="h-5 w-5 text-emerald-400" />
              <h2 className="text-base sm:text-lg font-bold text-slate-100">Send Feedback</h2>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
              Upload <strong>.md / .txt</strong> or paste lesson feedback below. Words, grammar rules, and mistakes are automatically analyzed and added to your practice.
            </p>

            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-3 space-y-2">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs sm:text-sm font-medium text-slate-200">
                <span className="inline-flex items-center gap-2 truncate">
                  <FileUp className="h-4 w-4 text-emerald-400 shrink-0" />
                  {uploadedFileName ? uploadedFileName : 'Upload .md or .txt'}
                </span>
                <span className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-emerald-400 shrink-0">
                  Browse
                </span>
                <input
                  type="file"
                  accept=".md,.txt,text/markdown,text/plain"
                  onChange={handleTutorFileSelect}
                  className="sr-only"
                />
              </label>
              {uploadedFileName && (
                <button
                  type="button"
                  disabled={tutorAnalyzing}
                  onClick={() => submitTutorFeedbackText(tutorInput)}
                  className="w-full min-h-[38px] rounded-lg bg-emerald-700/80 px-3 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Analyze Uploaded File
                </button>
              )}
            </div>

            <textarea
              rows={7}
              value={tutorInput}
              onChange={(e) => setTutorInput(e.target.value)}
              placeholder="Paste tutor feedback (Recommendations, Words to learn, Words used incorrectly)..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
            />
            {tutorError && <p className="text-xs sm:text-sm text-rose-400">{tutorError}</p>}
            {tutorSubmitNotice && (
              <p className="rounded-xl border border-emerald-900 bg-emerald-950/50 px-3 py-2 text-xs sm:text-sm font-semibold text-emerald-300">
                {tutorSubmitNotice}
              </p>
            )}
            <button
              type="submit"
              disabled={tutorAnalyzing}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {tutorAnalyzing ? 'Analyzing...' : 'Analyze & Import Feedback'}
            </button>
          </form>

          {/* Right Column: All Mistakes + Analyzed Feedback History */}
          <div className="lg:col-span-7 space-y-4">
            {/* All Logged Mistakes */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-100 tabular-nums">
                    All Mistakes ({mistakesList.length})
                  </h3>
                </div>
                <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
                  <button
                    type="button"
                    onClick={() => setMistakesFilter('all')}
                    className={`min-h-[30px] rounded-lg px-2.5 text-xs font-semibold transition-colors tabular-nums ${
                      mistakesFilter === 'all'
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    All ({mistakesList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMistakesFilter('open')}
                    className={`min-h-[30px] rounded-lg px-2.5 text-xs font-semibold transition-colors tabular-nums ${
                      mistakesFilter === 'open'
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Open ({mistakesList.filter((m) => !m.resolved).length})
                  </button>
                </div>
              </div>

              {(() => {
                const visibleMistakes =
                  mistakesFilter === 'open'
                    ? mistakesList.filter((m) => !m.resolved)
                    : mistakesList;

                if (visibleMistakes.length === 0) {
                  return (
                    <p className="text-xs sm:text-sm text-slate-400">
                      {mistakesList.length === 0
                        ? 'No mistakes logged yet. Analyzed feedback and translation checks will show all mistakes here.'
                        : 'No open mistakes left. Switch to All to review past mistakes.'}
                    </p>
                  );
                }

                return (
                  <div className="space-y-2.5">
                    {visibleMistakes.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-1.5 ${
                          m.resolved ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs text-slate-400">{m.originalText}</p>
                          {!m.resolved ? (
                            <button
                              type="button"
                              onClick={() => handleResolveMistake(m.id)}
                              className="text-xs font-semibold text-emerald-400 hover:underline shrink-0"
                            >
                              Resolve ✓
                            </button>
                          ) : (
                            <span className="text-xs font-semibold text-slate-500 shrink-0">
                              Resolved
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-rose-300 line-through">
                          {m.userFragment}
                        </p>
                        <p className="text-xs sm:text-sm font-semibold text-emerald-400">
                          {m.correction}
                        </p>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {m.explanationUk}
                          {m.ruleUk ? ` · ${m.ruleUk}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </section>

            {/* Analyzed Feedback History */}
            <section className="space-y-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-100 px-1 tabular-nums">
                Analyzed Feedback ({tutorHistory.length})
              </h3>
              {tutorHistory.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center text-xs sm:text-sm text-slate-400">
                  No tutor feedback saved yet. Upload a .md file or paste text on the left.
                </div>
              ) : (
                tutorHistory.map((fb) => {
                  const foundCnt = fb.foundCount ?? fb.wordsToAddJson?.length ?? 0;
                  const processedCnt = fb.processedCount ?? fb.wordsToAddJson?.length ?? 0;
                  const skippedCnt = fb.skippedPreviousCount ?? 0;

                  return (
                    <article
                      key={fb.id}
                      className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-slate-400 tabular-nums">{fb.date}</p>
                          <h4 className="mt-0.5 text-sm sm:text-base font-bold text-slate-100">
                            Next: {fb.nextLessonTopicUk}
                          </h4>
                        </div>
                        <button
                          onClick={() => handleDeleteTutorFeedback(fb.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-400"
                          aria-label="Delete feedback"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {fb.summaryUk}
                      </p>

                      {fb.rulesJson && fb.rulesJson.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-bold text-slate-200">
                            Extracted Mistakes &amp; Rules ({fb.rulesJson.length}):
                          </p>
                          {fb.rulesJson.map((rule, rIdx) => (
                            <div
                              key={rIdx}
                              className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs sm:text-sm space-y-1"
                            >
                              <p className="font-bold text-slate-100">
                                {rIdx + 1}. {rule.titleUk}
                              </p>
                              {rule.wrongEn && rule.wrongEn !== '—' && (
                                <p>
                                  <span className="text-rose-300">✗ {rule.wrongEn}</span> →{' '}
                                  <span className="font-semibold text-emerald-400">
                                    ✓ {rule.betterEn}
                                  </span>
                                </p>
                              )}
                              {rule.ruleUk && <p className="text-slate-300">{rule.ruleUk}</p>}
                            </div>
                          ))}
                        </div>
                      )}

                      {fb.wordsToAddJson && fb.wordsToAddJson.length > 0 && (
                        <div className="rounded-xl border border-emerald-900 bg-emerald-950/20 p-3 text-xs sm:text-sm space-y-1.5">
                          <p className="font-semibold text-emerald-300">
                            Imported Terms ({fb.wordsToAddJson.length}):
                          </p>
                          <ul className="space-y-1 text-slate-300">
                            {fb.wordsToAddJson.map((w, idx) => (
                              <li key={idx}>
                                <strong className="text-slate-100">{w.en}</strong>
                                {w.ipa ? (
                                  <span className="ml-1 font-mono-script text-emerald-400">
                                    {w.ipa}
                                  </span>
                                ) : null}{' '}
                                — {w.uk}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 tabular-nums">
                        Found: {foundCnt} · Processed: {processedCnt}
                        {skippedCnt > 0 ? ` · Skipped known: ${skippedCnt}` : ''}
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          </div>
        </div>
      )}

      {/* Quick Edit Word Modal */}
      {quickEditWord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-100">Edit Word</h2>
              <button
                onClick={() => setQuickEditWord(null)}
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">English</label>
              <input
                value={qEn}
                onChange={(e) => setQEn(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Ukrainian</label>
              <input
                value={qUk}
                onChange={(e) => setQUk(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] text-slate-400">IPA</label>
                <input
                  value={qIpa}
                  onChange={(e) => setQIpa(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 font-mono-script text-xs text-emerald-300"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Part of Speech</label>
                <input
                  value={qPos}
                  onChange={(e) => setQPos(e.target.value)}
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Status</label>
              <select
                value={qStatus}
                onChange={(e) => setQStatus(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100"
              >
                {['нове', 'не знаю', 'вчу', 'повторюю', 'вивчила', 'знаю'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={handleSaveQuickEdit}
                disabled={qSaving}
                className="flex-1 min-h-[38px] rounded-xl bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
              >
                {qSaving ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={() => setQuickEditWord(null)}
                className="flex-1 min-h-[38px] rounded-xl border border-slate-700 text-xs text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {showTaskModal && (
        <QuickTaskModal
          defaultDate={dashboard.today}
          defaultTrack="english"
          onClose={() => setShowTaskModal(false)}
          onSaved={onRefresh}
        />
      )}
      {showNoteModal && (
        <QuickNoteModal
          defaultDate={dashboard.today}
          defaultTrack="english"
          onClose={() => setShowNoteModal(false)}
          onSaved={onRefresh}
        />
      )}
    </div>
  );
};
