import React, { useMemo, useRef, useState } from 'react';
import { speakEnglishWord } from '../lib/api.ts';
import type { WordItem } from '../types/app.ts';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  FoldVertical,
  Layers,
  Play,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';

interface AccordionRecallGameProps {
  practiceWords: WordItem[];
  allWords: WordItem[];
  accent: 'US' | 'UK';
  onCompleteRound?: (
    results: Array<{ wordId: number; isCorrect: boolean; userAnswer: string }>
  ) => Promise<void> | void;
}

type GamePhase = 'SETUP' | 'PLAYING' | 'FOLDING' | 'RESULTS';
type PoolSource = 'least_repeated' | 'current_filter' | 'starter_12' | 'random';

const SET_SIZE = 12;
const TOTAL_FOLDS = 6; // Folds 1,3,5: EN -> UA | Folds 2,4,6: UA -> EN

const STARTER_SAMPLE_TERMS: Array<{ en: string; uk: string; ipa: string; partOfSpeech: string }> = [
  { en: 'a loophole', uk: 'лазівка', ipa: '/ə ˈluːphoʊl/', partOfSpeech: 'noun' },
  { en: 'deceit', uk: 'обман', ipa: '/dɪˈsiːt/', partOfSpeech: 'noun' },
  { en: 'cunning', uk: 'хитрий', ipa: '/ˈkʌnɪŋ/', partOfSpeech: 'adjective' },
  { en: 'concealed', uk: 'прихований', ipa: '/kənˈsiːld/', partOfSpeech: 'adjective' },
  { en: 'discarded', uk: 'викинутий / відкинутий', ipa: '/dɪsˈkɑːrdɪd/', partOfSpeech: 'adjective' },
  { en: 'hospitality', uk: 'гостинність', ipa: '/ˌhɑːspɪˈtæləti/', partOfSpeech: 'noun' },
  { en: 'incessant', uk: 'безперервний', ipa: '/ɪnˈsɛsənt/', partOfSpeech: 'adjective' },
  { en: 'precisely', uk: 'точно', ipa: '/prɪˈsaɪsli/', partOfSpeech: 'adverb' },
  { en: 'presume', uk: 'припускати', ipa: '/prɪˈzuːm/', partOfSpeech: 'verb' },
  { en: 'remedies', uk: 'засоби / ліки', ipa: '/ˈrɛmədiz/', partOfSpeech: 'noun' },
  { en: 'summon', uk: 'викликати', ipa: '/ˈsʌmən/', partOfSpeech: 'verb' },
  { en: 'upbringing', uk: 'виховання', ipa: '/ˈʌpbrɪŋɪŋ/', partOfSpeech: 'noun' },
];

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’`ʼ]/g, "'")
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.,!?;:"«»—–…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getAcceptedVariants(target: string, direction: 'EN_TO_UA' | 'UA_TO_EN'): string[] {
  const full = normalizeText(target);
  const variants = new Set<string>();
  if (full) variants.add(full);

  const parts = target
    .split(/[/;,]/)
    .map((part) => normalizeText(part))
    .filter((part) => part.length >= 2);
  for (const part of parts) {
    variants.add(part);
  }

  if (direction === 'UA_TO_EN') {
    for (const v of Array.from(variants)) {
      if (v.startsWith('to ') && v.length > 4) {
        variants.add(v.slice(3).trim());
      }
      if ((v.startsWith('a ') || v.startsWith('an ')) && v.length > 4) {
        variants.add(v.replace(/^(a|an)\s+/, '').trim());
      }
    }
  }

  return Array.from(variants);
}

function checkFoldAnswer(userAnswer: string, word: WordItem, fold: number): boolean {
  const cleanedUser = normalizeText(userAnswer);
  if (!cleanedUser) return false;
  const isOddFold = fold % 2 === 1;
  const direction = isOddFold ? 'EN_TO_UA' : 'UA_TO_EN';
  const target = isOddFold ? word.uk : word.en;
  const accepted = getAcceptedVariants(target, direction);
  if (accepted.includes(cleanedUser)) return true;

  if (direction === 'UA_TO_EN') {
    const strippedUser = cleanedUser.replace(/^(to|a|an)\s+/, '').trim();
    if (strippedUser && accepted.includes(strippedUser)) return true;
  }

  return false;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function wordKey(word: WordItem, idx: number): string {
  return `${word.id}:${word.en}:${idx}`;
}

export const AccordionRecallGame: React.FC<AccordionRecallGameProps> = ({
  practiceWords,
  allWords,
  accent,
  onCompleteRound,
}) => {
  const [phase, setPhase] = useState<GamePhase>('SETUP');
  const [poolSource, setPoolSource] = useState<PoolSource>('least_repeated');
  const [setWords, setSetWords] = useState<WordItem[]>([]);
  const [currentFold, setCurrentFold] = useState<number>(1);
  const [currentInputs, setCurrentInputs] = useState<Record<string, string>>({});
  const [answersHistory, setAnswersHistory] = useState<Record<string, Record<number, string>>>({});
  const [expandedWordKeys, setExpandedWordKeys] = useState<Record<string, boolean>>({});
  const [expandAllDetails, setExpandAllDetails] = useState(false);
  const [savingResults, setSavingResults] = useState(false);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const baseWordPool = useMemo(
    () => (allWords.length > 0 ? allWords : practiceWords),
    [allWords, practiceWords]
  );

  const buildSetFromSource = (source: PoolSource, excludeIds: Set<number> = new Set()): WordItem[] => {
    if (source === 'starter_12') {
      return STARTER_SAMPLE_TERMS.map((sample, idx) => {
        const matched = baseWordPool.find(
          (w) => w.en.trim().toLowerCase() === sample.en.toLowerCase()
        );
        if (matched) return matched;
        const now = new Date().toISOString();
        return {
          id: -(100 + idx),
          en: sample.en,
          uk: sample.uk,
          whereFound: 'Starter set (Paper Accordion)',
          ipa: sample.ipa,
          audioUrl: null,
          partOfSpeech: sample.partOfSpeech,
          examplesJson: [],
          collocationsJson: [],
          antonymsJson: [],
          similarMistakesJson: [],
          zipfScore: null,
          frequencyLabel: 'Frequent',
          isNgsl: false,
          spokenUsage: 'often',
          isAiEstimated: false,
          isIpaAiGenerated: false,
          needsReview: false,
          register: 'neutral',
          dataSource: 'curated_seed',
          status: 'нове',
          correctDaysJson: [],
          recentErrorDatesJson: [],
          sentenceSuccessCount: 0,
          createdAt: now,
          synonyms: [],
          categories: [],
          card: { due: now, scheduledDays: 0, reps: 0, lapses: 0, state: 0 },
        };
      });
    }

    if (source === 'current_filter') {
      const candidate = practiceWords.filter((w) => !excludeIds.has(w.id));
      const pool = candidate.length >= SET_SIZE ? candidate : practiceWords;
      return pool.slice(0, SET_SIZE);
    }

    if (source === 'random') {
      const candidate = baseWordPool.filter((w) => !excludeIds.has(w.id));
      const pool = candidate.length >= SET_SIZE ? candidate : baseWordPool;
      return shuffleArray(pool).slice(0, SET_SIZE);
    }

    const candidate = baseWordPool.filter((w) => !excludeIds.has(w.id));
    const pool = candidate.length >= SET_SIZE ? candidate : baseWordPool;
    const sorted = [...pool].sort((a, b) => {
      const repsA = a.repetitionCount ?? a.card?.reps ?? 0;
      const repsB = b.repetitionCount ?? b.card?.reps ?? 0;
      if (repsA !== repsB) return repsA - repsB;
      return a.id - b.id;
    });
    return sorted.slice(0, SET_SIZE);
  };

  const startNewGame = (customWords?: WordItem[], overrideSource?: PoolSource) => {
    const chosen = customWords ?? buildSetFromSource(overrideSource ?? poolSource);
    if (chosen.length === 0) return;
    setSetWords(chosen);
    setCurrentFold(1);
    setCurrentInputs({});
    setAnswersHistory({});
    setExpandedWordKeys({});
    setExpandAllDetails(false);
    setPhase('PLAYING');
    setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 60);
  };

  const isEnToUa = currentFold % 2 === 1;

  const filledCount = useMemo(() => {
    return setWords.reduce((acc, w, idx) => {
      const val = currentInputs[wordKey(w, idx)] || '';
      return acc + (val.trim().length > 0 ? 1 : 0);
    }, 0);
  }, [setWords, currentInputs]);

  const handleFoldAndProceed = () => {
    if (phase !== 'PLAYING') return;

    const updatedHistory: Record<string, Record<number, string>> = { ...answersHistory };
    setWords.forEach((w, idx) => {
      const key = wordKey(w, idx);
      updatedHistory[key] = {
        ...(updatedHistory[key] || {}),
        [currentFold]: currentInputs[key] || '',
      };
    });
    setAnswersHistory(updatedHistory);
    setPhase('FOLDING');

    const totalAnimMs = Math.min(540, 260 + setWords.length * 24);
    setTimeout(async () => {
      if (currentFold < TOTAL_FOLDS) {
        setCurrentInputs({});
        setCurrentFold((prev) => prev + 1);
        setPhase('PLAYING');
        setTimeout(() => {
          inputRefs.current[0]?.focus();
        }, 60);
      } else {
        setCurrentInputs({});
        setPhase('RESULTS');
        if (onCompleteRound) {
          setSavingResults(true);
          try {
            const summaryResults = setWords
              .filter((w) => w.id > 0)
              .map((w, idx) => {
                const key = wordKey(w, idx);
                const wordHist = updatedHistory[key] || {};
                let correctCount = 0;
                let lastAns = '';
                for (let f = 1; f <= TOTAL_FOLDS; f += 1) {
                  const ans = wordHist[f] || '';
                  if (ans.trim()) lastAns = ans;
                  if (checkFoldAnswer(ans, w, f)) correctCount += 1;
                }
                return {
                  wordId: w.id,
                  isCorrect: correctCount === TOTAL_FOLDS,
                  userAnswer: lastAns,
                };
              });
            if (summaryResults.length > 0) {
              await onCompleteRound(summaryResults);
            }
          } finally {
            setSavingResults(false);
          }
        }
      }
    }, totalAnimMs);
  };

  const wordDiagnostics = useMemo(() => {
    return setWords.map((word, idx) => {
      const key = wordKey(word, idx);
      const hist = answersHistory[key] || {};
      const foldChecks = Array.from({ length: TOTAL_FOLDS }, (_, i) => {
        const fold = i + 1;
        const userAnswer = hist[fold] || '';
        const ok = checkFoldAnswer(userAnswer, word, fold);
        return {
          fold,
          direction: fold % 2 === 1 ? ('EN→UA' as const) : ('UA→EN' as const),
          userAnswer,
          ok,
        };
      });
      const enToUaCorrect = foldChecks.filter((c) => c.fold % 2 === 1 && c.ok).length;
      const uaToEnCorrect = foldChecks.filter((c) => c.fold % 2 === 0 && c.ok).length;
      const totalCorrect = enToUaCorrect + uaToEnCorrect;
      const category: 'memorized' | 'partial' | 'missed' =
        totalCorrect === TOTAL_FOLDS
          ? 'memorized'
          : totalCorrect > 0
            ? 'partial'
            : 'missed';

      return {
        key,
        word,
        foldChecks,
        enToUaCorrect,
        uaToEnCorrect,
        totalCorrect,
        category,
      };
    });
  }, [setWords, answersHistory]);

  const summaryStats = useMemo(() => {
    const memorized = wordDiagnostics.filter((d) => d.category === 'memorized').length;
    const partial = wordDiagnostics.filter((d) => d.category === 'partial').length;
    const missed = wordDiagnostics.filter((d) => d.category === 'missed').length;
    const totalAttempts = wordDiagnostics.length * TOTAL_FOLDS;
    const totalCorrect = wordDiagnostics.reduce((acc, d) => acc + d.totalCorrect, 0);
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    return { memorized, partial, missed, accuracy };
  }, [wordDiagnostics]);

  const problemWords = useMemo(
    () => wordDiagnostics.filter((d) => d.category !== 'memorized').map((d) => d.word),
    [wordDiagnostics]
  );

  // PHASE 1: SETUP
  if (phase === 'SETUP') {
    const sourceOptions: Array<{ id: PoolSource; title: string; subtitle: string }> = [
      {
        id: 'least_repeated',
        title: 'Least repeated (12 words)',
        subtitle: 'Prioritizes 0-rep words first for maximum retention.',
      },
      {
        id: 'current_filter',
        title: `Current filter (${Math.min(SET_SIZE, practiceWords.length)} words)`,
        subtitle: 'Uses the selected category and knowledge filter above.',
      },
      {
        id: 'starter_12',
        title: 'Starter sample (12 words)',
        subtitle: 'a loophole, deceit, cunning, concealed, discarded, hospitality…',
      },
      {
        id: 'random',
        title: 'Random 12 words',
        subtitle: 'Unexpected mix to test true active recall.',
      },
    ];

    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-50 tracking-tight">
              Paper Accordion
            </h2>
            <span className="text-xs font-medium text-emerald-400 tabular-nums">
              12 words · 6 folds · EN⇄UA
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Active recall with hidden previous columns. After each cycle the sheet folds over, hiding your previous answers and flipping the translation direction.
          </p>
        </div>

        {/* 6 Cycles */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {Array.from({ length: TOTAL_FOLDS }, (_, i) => {
            const fold = i + 1;
            const odd = fold % 2 === 1;
            return (
              <div
                key={fold}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-2 text-center"
              >
                <p className="text-xs text-slate-400 tabular-nums">Fold {fold}</p>
                <p className={`mt-0.5 text-xs font-semibold ${odd ? 'text-emerald-400' : 'text-sky-400'}`}>
                  {odd ? 'EN → UA' : 'UA → EN'}
                </p>
              </div>
            );
          })}
        </div>

        {/* Pool selector */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Select word set
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {sourceOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPoolSource(opt.id)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  poolSource === opt.id
                    ? 'border-emerald-500/80 bg-emerald-950/30 text-slate-50'
                    : 'border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700'
                }`}
              >
                <p className="text-xs sm:text-sm font-semibold">{opt.title}</p>
                <p className="mt-0.5 text-xs text-slate-400">{opt.subtitle}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <p className="text-xs text-slate-400">
            End summary: Memorized · Partial · Missed
          </p>
          <button
            type="button"
            onClick={() => startNewGame()}
            disabled={baseWordPool.length === 0 && poolSource !== 'starter_12'}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            Start Game (6 folds)
          </button>
        </div>
      </div>
    );
  }

  // PHASE 2 & 3: PLAYING / FOLDING
  if (phase === 'PLAYING' || phase === 'FOLDING') {
    const isFolding = phase === 'FOLDING';

    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 tabular-nums">
                Fold {currentFold} of {TOTAL_FOLDS} · Filled {filledCount}/{setWords.length}
              </p>
              <h2 className="mt-0.5 text-base sm:text-lg font-bold text-slate-50">
                {isEnToUa
                  ? 'See English → Write Ukrainian'
                  : 'See Ukrainian → Recall English'}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold tracking-wide ${
                  isEnToUa
                    ? 'border-emerald-700/70 bg-emerald-950/40 text-emerald-300'
                    : 'border-sky-700/70 bg-sky-950/40 text-sky-300'
                }`}
              >
                {isEnToUa ? 'EN → UA' : 'UA → EN'}
              </span>
              <button
                type="button"
                onClick={() => setPhase('SETUP')}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Change set
              </button>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-1.5" aria-label="Accordion paper panels">
            {Array.from({ length: TOTAL_FOLDS }, (_, i) => {
              const fold = i + 1;
              const isPast = fold < currentFold;
              const isActive = fold === currentFold;
              const dir = fold % 2 === 1 ? 'EN→UA' : 'UA→EN';
              return (
                <div
                  key={fold}
                  className={`rounded-lg border px-1.5 py-1.5 text-center transition-colors ${
                    isActive
                      ? 'border-emerald-500/80 bg-emerald-950/40 text-emerald-200'
                      : isPast
                        ? 'border-slate-800 bg-slate-950 text-slate-500'
                        : 'border-slate-800/70 bg-slate-900/60 text-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 text-[11px] font-semibold tabular-nums">
                    {isPast && <EyeOff className="h-3 w-3 shrink-0 text-slate-500" />}
                    <span>#{fold}</span>
                  </div>
                  <p className="mt-0.5 text-[10px] opacity-80">{isPast ? 'Folded' : dir}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div
          key={`fold-sheet-${currentFold}`}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5 sm:p-4 space-y-2 [perspective:1000px]"
        >
          {setWords.map((word, idx) => {
            const key = wordKey(word, idx);
            const promptText = isEnToUa ? word.en : word.uk;
            const value = currentInputs[key] || '';

            return (
              <div
                key={`${currentFold}-${key}`}
                style={{
                  transitionDelay: `${idx * 24}ms`,
                  transform: isFolding ? 'rotateX(90deg)' : 'rotateX(0deg)',
                  opacity: isFolding ? 0 : 1,
                }}
                className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 sm:px-3 sm:py-2.5 transition-[transform,opacity] duration-300 ease-in origin-top"
              >
                <div className="sm:col-span-6 flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="text-xs font-semibold text-slate-500 tabular-nums w-5 shrink-0">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm sm:text-base font-semibold text-slate-100 break-words">
                        {promptText}
                      </p>
                      {isEnToUa && word.partOfSpeech && (
                        <p className="text-xs text-slate-400">{word.partOfSpeech}</p>
                      )}
                    </div>
                  </div>
                  {isEnToUa && (
                    <button
                      type="button"
                      onClick={() => speakEnglishWord(word.en, accent, word.audioUrl)}
                      aria-label={`Speak ${word.en}`}
                      className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-emerald-400 shrink-0"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="sm:col-span-6">
                  <input
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={isFolding}
                    value={value}
                    onChange={(e) =>
                      setCurrentInputs((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (idx < setWords.length - 1) {
                          inputRefs.current[idx + 1]?.focus();
                        } else {
                          handleFoldAndProceed();
                        }
                      }
                    }}
                    placeholder={isEnToUa ? 'Ukrainian translation…' : 'English word…'}
                    className="w-full min-h-[40px] rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-800">
            <p className="text-xs text-slate-400">
              Hints hidden. Press Enter to jump to the next row.
            </p>
            <button
              type="button"
              onClick={handleFoldAndProceed}
              disabled={isFolding}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-emerald-600 disabled:opacity-60"
            >
              <FoldVertical className="h-4 w-4" />
              {currentFold < TOTAL_FOLDS
                ? `Fold & Next (${currentFold}/${TOTAL_FOLDS})`
                : 'Unfold & Check Results'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PHASE 4: RESULTS
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Sheet unfolded · 6-fold summary
            </p>
            <h2 className="mt-0.5 text-lg sm:text-xl font-bold text-slate-50">
              Recall accuracy: {summaryStats.accuracy}%
            </h2>
            {savingResults && (
              <p className="mt-0.5 text-[11px] text-slate-400">Updating repetition counts…</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setExpandAllDetails((v) => !v)}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            {expandAllDetails ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Collapse folds
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Expand all 6 folds
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 tabular-nums">
          <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/25 p-3">
            <p className="text-xs font-semibold text-emerald-300">Memorized</p>
            <p className="mt-0.5 text-xl font-bold text-slate-50">{summaryStats.memorized}</p>
            <p className="text-[11px] text-slate-400">6/6 both ways</p>
          </div>
          <div className="rounded-xl border border-amber-800/60 bg-amber-950/25 p-3">
            <p className="text-xs font-semibold text-amber-300">Partial</p>
            <p className="mt-0.5 text-xl font-bold text-slate-50">{summaryStats.partial}</p>
            <p className="text-[11px] text-slate-400">Some folds recalled</p>
          </div>
          <div className="rounded-xl border border-rose-800/60 bg-rose-950/25 p-3">
            <p className="text-xs font-semibold text-rose-300">Missed</p>
            <p className="mt-0.5 text-xl font-bold text-slate-50">{summaryStats.missed}</p>
            <p className="text-[11px] text-slate-400">Needs retry</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {problemWords.length > 0 && (
            <button
              type="button"
              onClick={() => startNewGame(problemWords)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-semibold text-white hover:bg-amber-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry missed ({problemWords.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const usedIds = new Set(setWords.map((w) => w.id));
              const nextSet = buildSetFromSource(poolSource, usedIds);
              startNewGame(nextSet);
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-600"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Next 12 words
          </button>
          <button
            type="button"
            onClick={() => startNewGame(setWords)}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Repeat set
          </button>
          <button
            type="button"
            onClick={() => setPhase('SETUP')}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-800 px-3.5 text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            <Layers className="h-3.5 w-3.5" />
            Setup
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {wordDiagnostics.map((item, idx) => {
          const isExpanded = expandAllDetails || Boolean(expandedWordKeys[item.key]);
          const statusLabel =
            item.category === 'memorized'
              ? 'Memorized'
              : item.category === 'partial'
                ? 'Partial'
                : 'Missed';
          const statusStyle =
            item.category === 'memorized'
              ? 'border-emerald-800/60 text-emerald-300 bg-emerald-950/30'
              : item.category === 'partial'
                ? 'border-amber-800/60 text-amber-300 bg-amber-950/30'
                : 'border-rose-800/60 text-rose-300 bg-rose-950/30';

          return (
            <div
              key={item.key}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="mt-0.5 text-xs font-semibold text-slate-500 tabular-nums">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm sm:text-base font-bold text-slate-50">{item.word.en}</span>
                      <span className="text-slate-500">—</span>
                      <span className="text-xs sm:text-sm font-medium text-emerald-300">{item.word.uk}</span>
                      <button
                        type="button"
                        onClick={() =>
                          speakEnglishWord(item.word.en, accent, item.word.audioUrl)
                        }
                        aria-label={`Speak ${item.word.en}`}
                        className="inline-flex items-center justify-center rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
                      EN→UA: {item.enToUaCorrect}/3 · UA→EN: {item.uaToEnCorrect}/3 · Total:{' '}
                      {item.totalCorrect}/6
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${statusStyle}`}>
                    {statusLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedWordKeys((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                    }
                    aria-label="Toggle fold details"
                    className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                  >
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 pt-2 border-t border-slate-800">
                  {item.foldChecks.map((check) => (
                    <div
                      key={check.fold}
                      className={`rounded-xl border p-2 text-[11px] ${
                        check.ok
                          ? 'border-emerald-800/60 bg-emerald-950/20'
                          : 'border-rose-800/50 bg-rose-950/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] text-slate-400 tabular-nums">
                        <span>
                          #{check.fold} {check.direction}
                        </span>
                        {check.ok ? (
                          <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="h-3 w-3 text-rose-400 shrink-0" />
                        )}
                      </div>
                      <p
                        className={`mt-1 font-medium break-words ${
                          check.ok ? 'text-emerald-200' : 'text-rose-200'
                        }`}
                      >
                        {check.userAnswer.trim() ? check.userAnswer : '— (empty)'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
