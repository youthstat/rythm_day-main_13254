import type { TutorFeedbackItem, WordItem } from '../types/app.ts';

export type PracticePoolFilter =
  | 'today_repeat'
  | 'all'
  | 'errors_priority'
  | 'recently_added'
  | 'new_words'
  | 'review_words';

export type PracticeCategoryFilter =
  | 'all'
  | 'phrases'
  | 'phrasal_verbs'
  | 'verbs'
  | 'nouns'
  | 'adjectives'
  | 'frequent';

export interface UsageNuanceQuestion {
  wordId: number;
  targetEn: string;
  targetUk: string;
  ipa: string | null;
  promptUk: string;
  questionType: 'situation' | 'confused_pair';
  correctOption: string;
  options: string[];
  explanationUk: string;
}

const BUILTIN_SYNONYMS: Record<string, string[]> = {
  resilient: ['adaptable', 'tough', 'flexible', 'hardy'],
  eloquent: ['articulate', 'expressive', 'fluent', 'persuasive'],
  meticulous: ['thorough', 'precise', 'careful', 'detailed'],
  ambiguous: ['vague', 'unclear', 'uncertain', 'equivocal'],
  persuasive: ['convincing', 'compelling', 'influential', 'eloquent'],
  consistent: ['steady', 'reliable', 'constant', 'uniform'],
  abolish: ['eliminate', 'end', 'repeal', 'eradicate'],
  eradicate: ['eliminate', 'wipe out', 'abolish', 'destroy'],
  evaluate: ['assess', 'judge', 'appraise', 'measure'],
  memorize: ['learn by heart', 'retain', 'commit to memory', 'recall'],
  incentive: ['motivation', 'stimulus', 'reward', 'encouragement'],
  criteria: ['standards', 'benchmarks', 'requirements', 'measures'],
  upgrade: ['enhance', 'modernize', 'improve', 'update'],
  improve: ['enhance', 'better', 'upgrade', 'refine'],
  rely: ['depend', 'count on', 'trust', 'lean on'],
  depend: ['rely', 'count on', 'hinge on', 'rest on'],
  fair: ['just', 'impartial', 'unbiased', 'equitable'],
  motivate: ['inspire', 'encourage', 'stimulate', 'drive'],
  stress: ['pressure', 'tension', 'strain', 'anxiety'],
  inevitable: ['unavoidable', 'certain', 'inescapable', 'bound to happen'],
  substantial: ['significant', 'considerable', 'major', 'sizable'],
  mitigate: ['reduce', 'alleviate', 'ease', 'lessen'],
  scrutinize: ['examine closely', 'inspect', 'analyze', 'audit'],
  coherent: ['logical', 'clear', 'structured', 'consistent'],
  crucial: ['essential', 'vital', 'critical', 'pivotal'],
  pragmatic: ['practical', 'realistic', 'sensible', 'down-to-earth'],
  nuance: ['subtlety', 'shade of meaning', 'fine distinction', 'detail'],
  compelling: ['convincing', 'persuasive', 'captivating', 'powerful'],
  disrupt: ['interrupt', 'disturb', 'unsettle', 'interfere with'],
  proliferate: ['multiply', 'spread rapidly', 'expand', 'mushroom'],
  undermine: ['weaken', 'sabotage', 'erode', 'compromise'],
  foster: ['encourage', 'nurture', 'promote', 'cultivate'],
  imply: ['suggest', 'hint', 'insinuate', 'indicate'],
  acknowledge: ['admit', 'recognize', 'accept', 'concede'],
  allocate: ['assign', 'distribute', 'allot', 'apportion'],
  clarify: ['explain', 'make clear', 'elucidate', 'specify'],
  fluctuate: ['vary', 'shift', 'oscillate', 'rise and fall'],
  prevalent: ['widespread', 'common', 'predominant', 'pervasive'],
  reluctant: ['hesitant', 'unwilling', 'disinclined', 'guarded'],
  tangible: ['concrete', 'real', 'palpable', 'measurable'],
  viable: ['feasible', 'workable', 'practical', 'achievable'],
  vulnerable: ['exposed', 'susceptible', 'defenseless', 'sensitive'],
  'get rid of': ['eliminate', 'discard', 'remove', 'do away with'],
  'rely on': ['depend on', 'count on', 'trust in', 'bank on'],
  'figure out': ['solve', 'understand', 'work out', 'determine'],
  'carry out': ['conduct', 'execute', 'perform', 'implement'],
  'bring up': ['raise', 'mention', 'introduce', 'broach'],
  'turn down': ['reject', 'decline', 'refuse', 'dismiss'],
  'put off': ['postpone', 'delay', 'defer', 'adjourn'],
  'come across': ['encounter', 'stumble upon', 'find by chance', 'meet'],
  'point out': ['highlight', 'indicate', 'note', 'draw attention to'],
  'deal with': ['handle', 'address', 'tackle', 'manage'],
  'take into account': ['consider', 'factor in', 'bear in mind', 'weigh'],
  'on the other hand': ['conversely', 'by contrast', 'alternatively', 'however'],
  'in the long run': ['eventually', 'ultimately', 'over time', 'in the end'],
  'at the end of the day': ['ultimately', 'fundamentally', 'when all is said and done', 'basically'],
};

const BUILTIN_ANTONYMS: Record<string, string[]> = {
  resilient: ['fragile', 'vulnerable', 'brittle', 'weak'],
  eloquent: ['inarticulate', 'hesitant', 'halting', 'awkward'],
  meticulous: ['careless', 'sloppy', 'negligent', 'hasty'],
  ambiguous: ['clear', 'explicit', 'unambiguous', 'definite'],
  persuasive: ['unconvincing', 'weak', 'implausible', 'ineffective'],
  consistent: ['inconsistent', 'erratic', 'unpredictable', 'contradictory'],
  abolish: ['establish', 'institute', 'preserve', 'reinstate'],
  eradicate: ['cultivate', 'foster', 'preserve', 'spread'],
  evaluate: ['ignore', 'overlook', 'neglect', 'dismiss'],
  memorize: ['forget', 'overlook', 'disregard', 'neglect'],
  incentive: ['deterrent', 'disincentive', 'obstacle', 'discouragement'],
  upgrade: ['downgrade', 'degrade', 'worsen', 'deteriorate'],
  improve: ['worsen', 'deteriorate', 'decline', 'impair'],
  fair: ['unfair', 'biased', 'partial', 'unjust'],
  motivate: ['discourage', 'demotivate', 'deter', 'dishearten'],
  stress: ['calmness', 'relief', 'relaxation', 'serenity'],
  inevitable: ['avoidable', 'preventable', 'uncertain', 'unlikely'],
  substantial: ['minor', 'negligible', 'trivial', 'insignificant'],
  mitigate: ['aggravate', 'intensify', 'worsen', 'exacerbate'],
  coherent: ['incoherent', 'confused', 'chaotic', 'disjointed'],
  crucial: ['trivial', 'minor', 'optional', 'secondary'],
  pragmatic: ['idealistic', 'impractical', 'unrealistic', 'naive'],
  compelling: ['unconvincing', 'dull', 'weak', 'feeble'],
  undermine: ['strengthen', 'bolster', 'reinforce', 'support'],
  foster: ['suppress', 'hinder', 'stifle', 'discourage'],
  acknowledge: ['deny', 'ignore', 'dispute', 'reject'],
  prevalent: ['rare', 'scarce', 'uncommon', 'isolated'],
  reluctant: ['eager', 'willing', 'enthusiastic', 'keen'],
  tangible: ['abstract', 'intangible', 'vague', 'elusive'],
  viable: ['unworkable', 'impractical', 'impossible', 'futile'],
  vulnerable: ['protected', 'invulnerable', 'resilient', 'secure'],
  'get rid of': ['keep', 'retain', 'preserve', 'hold onto'],
  'turn down': ['accept', 'approve', 'welcome', 'embrace'],
  'put off': ['expedite', 'advance', 'accelerate', 'prioritize'],
};

const GENERAL_SYNONYM_DISTRACTORS = [
  'arbitrary',
  'superficial',
  'reluctant',
  'postpone',
  'overlook',
  'fragile',
  'contradict',
  'diminish',
  'negligible',
  'hesitate',
  'conceal',
  'exaggerate',
  'abandon',
  'prohibit',
  'compile',
  'resemble',
];

const GENERAL_ANTONYM_DISTRACTORS = [
  'strengthen',
  'clarify',
  'accelerate',
  'permanent',
  'abundant',
  'transparent',
  'deliberate',
  'consistent',
  'harmonious',
  'decisive',
  'generous',
  'optimistic',
  'flexible',
  'genuine',
  'vivid',
  'moderate',
];

export interface CuratedConfusable {
  target: string;
  confusedWith: string;
  situationUk: string;
  correctOption: string;
  distractors: string[];
  explanationUk: string;
}

const BUILTIN_CONFUSABLES: CuratedConfusable[] = [
  {
    target: 'abolish',
    confusedWith: 'eradicate',
    situationUk:
      'Йдеться про офіційну систему, закон або практику (наприклад, шкільні оцінки чи застаріле правило), яку скасовують рішенням.',
    correctOption: 'abolish (скасувати систему, правило чи інституцію)',
    distractors: [
      'eradicate (повністю викорінити хворобу або злочинність)',
      'upgrade (технічно оновити пристрій або програму)',
      'memorize (завчити факти напам’ять)',
    ],
    explanationUk:
      'Системи, закони та інституції ми «abolish» (скасовуємо), а хвороби чи соціальні лиха — «eradicate» (викорінюємо).',
  },
  {
    target: 'eradicate',
    confusedWith: 'abolish',
    situationUk:
      'Потрібно сказати про повне знищення корупції, бідності чи хвороби так, щоб від них нічого не залишилося.',
    correctOption: 'eradicate (повністю викорінити проблему чи хворобу)',
    distractors: [
      'abolish (офіційно скасувати закон або систему оцінювання)',
      'hesitate (вагатися перед рішенням)',
      'postpone (відкласти подію на пізніше)',
    ],
    explanationUk:
      '«Eradicate» використовуємо для викорінення хвороб, бідності чи шкідливих явищ; для законів чи оцінок краще «abolish».',
  },
  {
    target: 'upgrade',
    confusedWith: 'improve',
    situationUk:
      'Ти говориш про покращення навичок, якості освіти або особистих знань, а не про заміну ноутбука чи тарифного плану.',
    correctOption: 'improve (покращити якість, навички або систему загалом)',
    distractors: [
      'upgrade (підвищити клас/версію техніки, софту або підписки)',
      'imply (натякнути без прямого формулювання)',
      'ignore (свідомо не зважати на щось)',
    ],
    explanationUk:
      '«Upgrade» зазвичай означає перехід на вищу версію техніки чи сервісу; про навички й систему освіти природніше казати «improve».',
  },
  {
    target: 'commission',
    confusedWith: 'committee',
    situationUk:
      'Йдеться про групу викладачів чи експертів при школі/міністерстві, яка регулярно оцінює роботи або приймає рішення.',
    correctOption: 'committee / board (комітет або рада експертів)',
    distractors: [
      'commission (частіше комісія з розслідування або відсоток за продаж)',
      'curriculum (навчальна програма курсу)',
      'criterion (один окремий критерій оцінки)',
    ],
    explanationUk:
      'Для шкільної або екзаменаційної комісії природніше вживати «committee» чи «board», а не «commission».',
  },
  {
    target: 'rely on',
    confusedWith: 'relay on',
    situationUk:
      'Хочеш сказати, що студенти не повинні сліпо покладатися лише на формальні оцінки.',
    correctOption: 'rely on (покладатися на когось або щось)',
    distractors: [
      'relay on (помилка написання; relay означає передавати естафету чи сигнал)',
      'reply on (неправильний прийменник; правильно reply to)',
      'delay on (відкласти; не поєднується з «покладатися»)',
    ],
    explanationUk:
      '«Rely on» = покладатися на щось; слово «relay» означає передавати сигнал або естафету.',
  },
  {
    target: 'criteria',
    confusedWith: 'criterion',
    situationUk:
      'Ти описуєш кілька стандартів (plural), за якими університет оцінює кандидатів.',
    correctOption: 'clear criteria (множина: кілька критеріїв)',
    distractors: [
      'clear criterias (неіснуюча форма множини)',
      'a criteria (помилка: артикль однини з формою множини)',
      'clear criterion (однина: лише один критерій)',
    ],
    explanationUk:
      '«Criterion» — однина (one criterion), а «criteria» — уже множина (several criteria), без закінчення -s.',
  },
  {
    target: 'his',
    confusedWith: 'him',
    situationUk:
      'Потрібно сказати «його мотивація» або «його оцінка» (присвійний займенник перед іменником).',
    correctOption: 'his motivation (присвійне «його» перед іменником)',
    distractors: [
      'him motivation (неправильно: him — це об’єктний займенник «йому/його» після дієслова)',
      'he motivation (неправильно: he — це підмет «він»)',
      'himself motivation (неправильно: зворотний займенник «сам себе»)',
    ],
    explanationUk:
      'Перед іменником завжди ставимо присвійний займенник «his» (his grades, his effort), а «him» — лише після дієслова чи прийменника (help him, tell him).',
  },
  {
    target: 'affect',
    confusedWith: 'effect',
    situationUk:
      'Потрібне дієслово: «Постійний стрес негативно впливає на концентрацію перед іспитами».',
    correctOption: 'affect (дієслово: впливати на щось)',
    distractors: [
      'effect (іменник: наслідок, результат або ефект)',
      'effort (іменник: зусилля)',
      'afford (дієслово: дозволити собі фінансово)',
    ],
    explanationUk:
      '«Affect» — це дієслово (stress affects focus), тоді як «effect» найчастіше є іменником (have an effect on).',
  },
  {
    target: 'fewer',
    confusedWith: 'less',
    situationUk:
      'Говориш про злічувані іменники у множині: «Студенти роблять менше помилок, коли розуміють правила».',
    correctOption: 'fewer mistakes (для злічуваних іменників у множині)',
    distractors: [
      'less mistakes (розмовний огріх; less вживається з незлічуваними: less stress)',
      'fewest mistakes (найвищий ступінь «найменше», без порівняння)',
      'little mistakes (позначає «мало», а не порівняння «менше»)',
    ],
    explanationUk:
      '«Fewer» використовуємо зі злічуваними іменниками у множині (fewer mistakes, fewer exams), а «less» — з незлічуваними (less pressure, less time).',
  },
  {
    target: 'advice',
    confusedWith: 'advise',
    situationUk:
      'Потрібен незлічуваний іменник: «Ментор дав мені дуже корисну пораду перед дебатами».',
    correctOption: 'useful advice (незлічуваний іменник «порада»)',
    distractors: [
      'an advise (advise — це дієслово «радити», не іменник)',
      'many advices (advice у англійській не має множини з -s)',
      'useful advise (помилка: плутання дієслова advise з іменником)',
    ],
    explanationUk:
      '«Advice» (/ədˈvaɪs/) — незлічуваний іменник (a piece of advice), а «advise» (/ədˈvaɪz/) — дієслово (I advise you).',
  },
];

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function deterministicPick<T>(items: T[], seedText: string, count: number): T[] {
  if (items.length <= count) return [...items];
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) % 9973;
  }
  const scored = items.map((item, idx) => ({
    item,
    score: ((hash + idx * 137) % 997) / 997,
  }));
  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, count).map((x) => x.item);
}

export function getWordPracticeCategories(w: WordItem): PracticeCategoryFilter[] {
  const cats = new Set<PracticeCategoryFilter>();
  const pos = (w.partOfSpeech || '').toLowerCase();
  const catNames = (w.categories || []).map((c) => c.name.toLowerCase());
  const wordsCount = w.en.trim().split(/\s+/).filter(Boolean).length;

  const isPhrasal =
    pos.includes('фразов') ||
    pos.includes('phrasal') ||
    catNames.some((n) => n.includes('фразов'));

  const isPhrase =
    wordsCount > 1 ||
    pos.includes('фраз') ||
    pos.includes('вираз') ||
    pos.includes('ідіома') ||
    pos.includes('idiom') ||
    catNames.some((n) => n.includes('фраз') || n.includes('вираз') || n.includes('ідіом'));

  if (isPhrasal) {
    cats.add('phrasal_verbs');
  }
  if (isPhrase) {
    cats.add('phrases');
  }
  if ((pos.includes('дієслово') && !pos.includes('фразов')) || pos === 'verb') {
    cats.add('verbs');
  }
  if (pos.includes('іменник') || pos.includes('noun')) {
    cats.add('nouns');
  }
  if (pos.includes('прикметник') || pos.includes('adj')) {
    cats.add('adjectives');
  }
  if (
    (w.zipfScore ?? 0) >= 4.0 ||
    w.frequencyLabel === 'Дуже часто' ||
    w.frequencyLabel === 'Часто' ||
    w.isNgsl
  ) {
    cats.add('frequent');
  }

  return Array.from(cats);
}

export function getWordErrorPriorityScore(w: WordItem): number {
  const reps = w.repetitionCount ?? w.card?.reps ?? 0;
  let score = 0;
  if (w.isInTodayRepeat) score += 260;
  if (reps === 0) score += 200;
  else score += Math.max(0, 40 - reps * 10);
  if (w.status === 'не знаю') score += 100;
  if (w.needsReview) score += 60;
  score += Math.min(80, (w.recentErrorDatesJson?.length ?? 0) * 25);
  score += Math.min(60, (w.card?.lapses ?? 0) * 20);
  if (w.status === 'нове') score += 15;
  if (w.status === 'повторюю') score += 10;
  if (w.status === 'вивчила' || w.status === 'вивчено') score -= 30;
  return score;
}

export function sortWordsByPriority(words: WordItem[]): WordItem[] {
  return [...words].sort((a, b) => {
    const repsA = a.repetitionCount ?? a.card?.reps ?? 0;
    const repsB = b.repetitionCount ?? b.card?.reps ?? 0;
    if ((repsA === 0) !== (repsB === 0)) {
      return repsA === 0 ? -1 : 1;
    }
    const diff = getWordErrorPriorityScore(b) - getWordErrorPriorityScore(a);
    if (diff !== 0) return diff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function buildSynonymOptionsForWord(
  word: WordItem,
  allWords: WordItem[]
): { correct: string; options: string[] } {
  const key = normalizeKey(word.en);
  const explicit = (word.synonyms || [])
    .map((s) => s.synonymEn?.trim())
    .filter((s): s is string => Boolean(s) && normalizeKey(s) !== key);

  const builtin = BUILTIN_SYNONYMS[key] || [];
  const candidateCorrect = explicit[0] || builtin[0] || (() => {
    // Try matching words that share any English keyword or same POS fallback
    const tokens = key.split(/\s+/);
    for (const token of tokens) {
      if (BUILTIN_SYNONYMS[token]?.[0]) return BUILTIN_SYNONYMS[token][0];
    }
    return null;
  })();

  const correct =
    candidateCorrect ||
    (word.en.trim().includes(' ')
      ? `${word.en.trim()} (equivalent expression)`
      : `similar to "${word.en.trim()}"`);

  // Collect distractors from other user words first, then general distractor bank
  const userPool = allWords
    .filter((w) => w.id !== word.id && normalizeKey(w.en) !== key && normalizeKey(w.en) !== normalizeKey(correct))
    .map((w) => w.en.trim())
    .filter((en) => en.length > 1 && en.length < 35);

  const distractorSource = [
    ...userPool,
    ...GENERAL_SYNONYM_DISTRACTORS,
    ...(BUILTIN_ANTONYMS[key] || []),
  ].filter(
    (d, i, arr) =>
      normalizeKey(d) !== key &&
      normalizeKey(d) !== normalizeKey(correct) &&
      !explicit.some((e) => normalizeKey(e) === normalizeKey(d)) &&
      arr.findIndex((x) => normalizeKey(x) === normalizeKey(d)) === i
  );

  const distractors = deterministicPick(distractorSource, `syn:${word.id}:${word.en}`, 3);
  const options = deterministicPick([correct, ...distractors], `opt-syn:${word.id}:${word.en}`, 4);

  return { correct, options };
}

export function buildAntonymOptionsForWord(
  word: WordItem,
  allWords: WordItem[]
): { correct: string; options: string[] } {
  const key = normalizeKey(word.en);
  const explicit = (word.antonymsJson || [])
    .map((a) => a.trim())
    .filter((a) => Boolean(a) && normalizeKey(a) !== key);

  const builtin = BUILTIN_ANTONYMS[key] || [];
  const candidateCorrect =
    explicit[0] ||
    builtin[0] ||
    (() => {
      const tokens = key.split(/\s+/);
      for (const token of tokens) {
        if (BUILTIN_ANTONYMS[token]?.[0]) return BUILTIN_ANTONYMS[token][0];
      }
      return null;
    })();

  const correct = candidateCorrect || `opposite of "${word.en.trim()}"`;

  const userPool = allWords
    .filter((w) => w.id !== word.id && normalizeKey(w.en) !== key && normalizeKey(w.en) !== normalizeKey(correct))
    .map((w) => w.en.trim())
    .filter((en) => en.length > 1 && en.length < 35);

  const distractorSource = [
    ...(word.synonyms || []).map((s) => s.synonymEn),
    ...(BUILTIN_SYNONYMS[key] || []),
    ...userPool,
    ...GENERAL_ANTONYM_DISTRACTORS,
  ].filter(
    (d, i, arr) =>
      Boolean(d) &&
      normalizeKey(d) !== key &&
      normalizeKey(d) !== normalizeKey(correct) &&
      !explicit.some((e) => normalizeKey(e) === normalizeKey(d)) &&
      arr.findIndex((x) => normalizeKey(x) === normalizeKey(d)) === i
  );

  const distractors = deterministicPick(distractorSource, `ant:${word.id}:${word.en}`, 3);
  const options = deterministicPick([correct, ...distractors], `opt-ant:${word.id}:${word.en}`, 4);

  return { correct, options };
}

export function buildUsageNuanceQuestions(
  words: WordItem[],
  allWords: WordItem[],
  tutorFeedback?: TutorFeedbackItem | null
): UsageNuanceQuestion[] {
  const questions: UsageNuanceQuestion[] = [];
  const usedTargets = new Set<string>();

  // 1) Tutor rules from "Words used incorrectly" or "Recommendations"
  if (tutorFeedback?.rulesJson?.length) {
    for (const rule of tutorFeedback.rulesJson) {
      if (!rule.wrongEn || !rule.betterEn) continue;
      const betterClean = rule.betterEn.split('/')[0]?.trim() || rule.betterEn.trim();
      if (!betterClean || usedTargets.has(normalizeKey(betterClean))) continue;
      usedTargets.add(normalizeKey(betterClean));

      const matchedWord = allWords.find((w) =>
        normalizeKey(w.en).includes(normalizeKey(betterClean)) ||
        normalizeKey(betterClean).includes(normalizeKey(w.en))
      );

      const correctOption = `${betterClean}`;
      const wrongOption = `${rule.wrongEn.trim()} (поширена помилка з твого мовлення)`;
      const otherDistractors = deterministicPick(
        ['despite the fact that', 'regardless of', 'by all means', 'put off', 'turn down'].filter(
          (x) => normalizeKey(x) !== normalizeKey(betterClean) && normalizeKey(x) !== normalizeKey(rule.wrongEn)
        ),
        `rule:${rule.betterEn}`,
        2
      );

      questions.push({
        wordId: matchedWord?.id || 0,
        targetEn: betterClean,
        targetUk: matchedWord?.uk || rule.titleUk,
        ipa: matchedWord?.ipa || null,
        promptUk: `Яке формулювання є природнішим і граматично точним у ситуації: «${rule.titleUk}»?`,
        questionType: 'confused_pair',
        correctOption,
        options: deterministicPick(
          [correctOption, wrongOption, ...otherDistractors],
          `rule-opt:${betterClean}`,
          4
        ),
        explanationUk: `${rule.ruleUk}${rule.drillEn ? ` · Приклад: ${rule.drillEn}` : ''}`,
      });
    }
  }

  // 2) Target words matched against curated confusables or their own similarMistakesJson / register / spokenUsage
  for (const w of words) {
    const key = normalizeKey(w.en);
    const curated = BUILTIN_CONFUSABLES.find(
      (c) => key.includes(c.target) || c.target.includes(key)
    );

    if (curated && !usedTargets.has(curated.target)) {
      usedTargets.add(curated.target);
      questions.push({
        wordId: w.id,
        targetEn: w.en,
        targetUk: w.uk,
        ipa: w.ipa,
        promptUk: curated.situationUk,
        questionType: 'confused_pair',
        correctOption: curated.correctOption,
        options: deterministicPick(
          [curated.correctOption, ...curated.distractors],
          `cur:${w.id}:${w.en}`,
          4
        ),
        explanationUk: curated.explanationUk,
      });
      continue;
    }

    if (usedTargets.has(key)) continue;
    usedTargets.add(key);

    const example = w.examplesJson?.[0]?.en || '';
    const mistakeHint = w.similarMistakesJson?.[0] || '';
    const situationDesc =
      mistakeHint ||
      (w.register === 'офіційна'
        ? `Офіційний виступ, есе чи діловий лист, де потрібно передати значення «${w.uk}».`
        : `Природна розмова або дебати, коли хочеш влучно сказати «${w.uk}».`);

    const correctOption = `${w.en} — доречно, бо передає «${w.uk}» (${w.register || 'нейтральний'} стиль)`;
    const otherWords = deterministicPick(
      allWords.filter((other) => other.id !== w.id),
      `nuance:${w.id}:${w.en}`,
      3
    );

    const distractors = otherWords.map(
      (other) => `${other.en} — означає «${other.uk}»`
    );
    while (distractors.length < 3) {
      distractors.push(
        distractors.length === 0
          ? 'Вживається лише в технічних інструкціях до обладнання'
          : distractors.length === 1
          ? 'Граматично можливе лише в пасивному стані минулого часу'
          : 'Слово-паразит, якого варто уникати в аргументованій промові'
      );
    }

    questions.push({
      wordId: w.id,
      targetEn: w.en,
      targetUk: w.uk,
      ipa: w.ipa,
      promptUk: `У якій ситуації доречно вжити слово «${w.en}» (${w.uk})?${example ? ` Контекст: "${example}"` : ''}`,
      questionType: 'situation',
      correctOption,
      options: deterministicPick([correctOption, ...distractors], `sit:${w.id}`, 4),
      explanationUk: situationDesc + (w.whereFound ? ` · Джерело: ${w.whereFound}` : ''),
    });
  }

  return questions;
}
