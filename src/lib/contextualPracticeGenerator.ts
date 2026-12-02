import type {
  QuestionDrillItem,
  SingleTranslationCheckResult,
  TutorFeedbackItem,
  WordItem,
} from '../types/app.ts';

export interface PassageSentenceCheck {
  status: 'green' | 'blue' | 'yellow' | 'red';
  original: string;
  correction: string;
  explanation_uk: string;
  rule: string;
  alternatives: string[];
}

export interface GeneratedPassageResponse {
  titleUk?: string;
  textUk?: string;
  titleEn?: string;
  textEn?: string;
  usedWords: string[];
  targetWordIds: number[];
  targetTerms: Array<{ id: number; en: string; uk: string; exampleEn?: string }>;
  idealEn: string;
  notesUk: string;
}

export function getEffectiveRepetitionCount(w: WordItem): number {
  return w.repetitionCount ?? w.card?.reps ?? 0;
}

/** Пріоритет: спочатку слова з repetition_count = 0, далі найменше повторювані й ті, де були помилки. */
export function prioritizeWordsForPractice(words: WordItem[]): WordItem[] {
  return [...words].sort((a, b) => {
    const repA = getEffectiveRepetitionCount(a);
    const repB = getEffectiveRepetitionCount(b);
    const zeroA = repA === 0 ? 1 : 0;
    const zeroB = repB === 0 ? 1 : 0;
    if (zeroA !== zeroB) return zeroB - zeroA;

    if (repA !== repB) return repA - repB;

    const errA =
      (a.status === 'не знаю' ? 3 : 0) +
      (a.needsReview ? 2 : 0) +
      (a.recentErrorDatesJson?.length ?? 0);
    const errB =
      (b.status === 'не знаю' ? 3 : 0) +
      (b.needsReview ? 2 : 0) +
      (b.recentErrorDatesJson?.length ?? 0);
    if (errA !== errB) return errB - errA;

    return b.id - a.id;
  });
}

function primaryUkMeaning(w: WordItem): string {
  return (w.uk || '').split('/')[0].split(';')[0].trim().toLowerCase() || w.en;
}

function primaryEnExpression(w: WordItem): string {
  return (w.en || '').split('/')[0].trim();
}

function normalizeTextForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function checkTargetTermMatch(userEn: string, rawTerm: string): boolean {
  const normUser = normalizeTextForCompare(userEn);
  const variants = rawTerm
    .split('/')
    .map((v) => normalizeTextForCompare(v))
    .filter(Boolean);

  for (const variant of variants) {
    if (normUser.includes(variant)) return true;
    const tokens = variant.split(' ').filter((t) => t.length > 2);
    if (tokens.length > 1) {
      // Для фраз перевіряємо наявність ключових слів з допуском на зміну часу дієслова (напр. run/ran, lose/lost)
      const matched = tokens.filter((t) => {
        const stem = t.slice(0, Math.max(3, t.length - 2));
        return normUser.includes(stem);
      });
      if (matched.length >= Math.max(2, tokens.length - 1)) return true;
    } else if (tokens.length === 1) {
      const stem = tokens[0].slice(0, Math.max(3, tokens[0].length - 2));
      if (normUser.includes(stem)) return true;
    }
  }
  return false;
}

interface PassageScene {
  ukBuilder: (termsUk: string[], topic: string) => string;
  enBuilder: (termsEn: string[]) => string;
}

const PASSAGE_SCENES: PassageScene[] = [
  {
    ukBuilder: (u, topic) => {
      const t0 = u[0] || 'непростий вибір';
      const t1 = u[1] || 'прихована деталь';
      const t2 = u[2] || 'зламати звичний хід';
      const t3 = u[3] || 'надійна страховка';
      const t4 = u[4] || 'насправді';
      return [
        `Коли обговорення теми «${topic}» зайшло в глухий кут, ми зрозуміли, що звичні аргументи більше не працюють і настав час ${t2}.`,
        `Раніше команда часто ігнорувала «${t0}», але уважний аналіз показав, наскільки важливо вчасно помітити «${t1}» і не пропустити жодної деталі.`,
        `Замість того щоб діяти навмання, ми вирішили підготувати «${t3}», адже, ${t4}, продумана стратегія завжди рятує у складній розмові.`,
        `Чи замислювався ти колись, на чому насправді тримається впевнена позиція під час напруженої дискусії?`,
      ].join(' ');
    },
    enBuilder: (e) => {
      const t0 = e[0] || 'a difficult choice';
      const t1 = e[1] || 'a subtle detail';
      const t2 = e[2] || 'break the pattern';
      const t3 = e[3] || 'a solid safeguard';
      const t4 = e[4] || 'as a matter of fact';
      return [
        `When the discussion reached a deadlock, we realized that familiar arguments no longer worked and it was time to ${t2}.`,
        `Previously the team often overlooked ${t0}, yet careful analysis showed how important it is to notice ${t1} in time.`,
        `Instead of acting blindly, we decided to build ${t3}, because, ${t4}, a well-prepared strategy always helps in a tough conversation.`,
        `Have you ever wondered what a confident position in a tense discussion actually rests on?`,
      ].join(' ');
    },
  },
  {
    ukBuilder: (u, topic) => {
      const t0 = u[0] || 'несподівана зустріч';
      const t1 = u[1] || 'упевнене рішення';
      const t2 = u[2] || 'дійти згоди';
      const t3 = u[3] || 'докласти зусиль';
      const t4 = u[4] || 'зважити наслідки';
      return [
        `У контексті теми «${topic}» навіть дрібні рішення можуть змінити хід подій, особливо коли на шляху з’являється «${t0}».`,
        `Хоча спочатку здавалося неможливим ${t2}, учасники обрали «${t1}» замість порожніх суперечок.`,
        `Щоб результат не розчарував уже за тиждень, кожному довелося ${t3} і тверезо ${t4}.`,
        `Хіба не дивно, як одна вчасна розмова здатна повністю змінити наші плани?`,
      ].join(' ');
    },
    enBuilder: (e) => {
      const t0 = e[0] || 'an unexpected twist';
      const t1 = e[1] || 'a firm decision';
      const t2 = e[2] || 'reach an agreement';
      const t3 = e[3] || 'make a real effort';
      const t4 = e[4] || 'weigh the consequences';
      return [
        `Even small choices can reshape events, especially when ${t0} suddenly appears along the way.`,
        `Although at first it seemed impossible to ${t2}, the participants chose ${t1} instead of endless arguments.`,
        `To keep the outcome from falling apart a week later, everyone had to ${t3} and carefully ${t4}.`,
        `Isn't it striking how a single timely conversation can completely redirect our plans?`,
      ].join(' ');
    },
  },
];

export function generateContextualPassage(
  words: WordItem[],
  topic = 'повсякденні рішення та аргументація',
  direction: 'uk_to_en' | 'en_to_uk' = 'uk_to_en',
  tutorFeedback?: TutorFeedbackItem | null,
  seedOffset = 0
): GeneratedPassageResponse {
  const prioritized = prioritizeWordsForPractice(words);
  const selected = prioritized.slice(0, Math.min(5, prioritized.length));

  if (direction === 'en_to_uk') {
    const enTerms = selected.map((w) => primaryEnExpression(w));
    const textEn = PASSAGE_SCENES[seedOffset % PASSAGE_SCENES.length].enBuilder(enTerms);
    return {
      titleEn: 'Практика контекстуального перекладу',
      textEn,
      usedWords: enTerms,
      targetWordIds: selected.map((w) => w.id),
      targetTerms: selected.map((w) => ({
        id: w.id,
        en: primaryEnExpression(w),
        uk: primaryUkMeaning(w),
        exampleEn: w.examplesJson?.[0]?.en,
      })),
      idealEn: textEn,
      notesUk:
        'Переклади текст природною українською мовою, зберігаючи точні відтінки значення виразів.',
    };
  }

  const ukTerms = selected.map((w) => primaryUkMeaning(w));
  const enTerms = selected.map((w) => primaryEnExpression(w));
  const scene = PASSAGE_SCENES[seedOffset % PASSAGE_SCENES.length];
  const cleanTopic = topic.trim() || 'життєві рішення і комунікація';

  const textUk = scene.ukBuilder(ukTerms, cleanTopic);
  const idealEn = scene.enBuilder(enTerms);
  const focusNote = tutorFeedback?.grammarFocusJson?.[0]
    ? `Зверни увагу на фокус від репетитора: ${tutorFeedback.grammarFocusJson[0]}.`
    : 'Зверни увагу на порядок слів у фінальному питанні, артиклі та узгодження часів.';

  return {
    titleUk: 'Переклад тексту з вплетеними виразами',
    textUk,
    usedWords: enTerms,
    targetWordIds: selected.map((w) => w.id),
    targetTerms: selected.map((w) => ({
      id: w.id,
      en: primaryEnExpression(w),
      uk: primaryUkMeaning(w),
      exampleEn: w.examplesJson?.[0]?.en,
    })),
    idealEn,
    notesUk: focusNote,
  };
}

interface QuestionTemplate {
  grammarFocusUk: string;
  ruleUk: string;
  buildUk: (ukMeaning: string) => string;
  buildEn: (enTerm: string, isPhrase: boolean) => string;
}

const QUESTION_TEMPLATES: QuestionTemplate[] = [
  {
    grammarFocusUk: 'Заперечне питання + Present Perfect',
    ruleUk: 'У заперечному питанні використовуємо скорочення Haven’t / Doesn’t / Didn’t на початку речення.',
    buildUk: (uk) => `Хіба ти ще не стикався з ситуацією, де ключовим виявлялося «${uk}»?`,
    buildEn: (en) => `Haven't you ever faced a situation where "${en}" turned out to be the key?`,
  },
  {
    grammarFocusUk: 'Непряме питання з прямим порядком слів',
    ruleUk: 'Після вступної частини «Could you tell me why/what...» ставимо прямий порядок слів (без do/did перед підметом).',
    buildUk: (uk) => `Чи не підкажеш, чому в цій розмові настільки доречним виявилося «${uk}»?`,
    buildEn: (en) => `Could you tell me why "${en}" proved so relevant in that conversation?`,
  },
  {
    grammarFocusUk: 'Питання до підмета (Subject Question)',
    ruleUk: 'У питанні до підмета з «Who» не вживаємо допоміжне дієслово did/does.',
    buildUk: (uk) => `Хто саме першим згадав про «${uk}» під час учорашнього обговорення?`,
    buildEn: (en) => `Who first brought up "${en}" during yesterday's discussion?`,
  },
  {
    grammarFocusUk: 'Питання з прийменником у кінці',
    ruleUk: 'В англійському питанні прийменник (on, about, for, with) зазвичай стоїть у самому кінці речення.',
    buildUk: (uk) => `На чому саме ґрунтується твоя думка щодо «${uk}»?`,
    buildEn: (en) => `What is your opinion regarding "${en}" actually based on?`,
  },
  {
    grammarFocusUk: 'Past Simple vs Present Perfect у питанні про досвід',
    ruleUk: 'Коли питаємо про життєвий досвід без точного часу в минулому — вживаємо Present Perfect (Have you ever...).',
    buildUk: (uk) => `Чи доводилося тобі колись пояснювати співрозмовнику, що означає «${uk}» у реальному контексті?`,
    buildEn: (en) => `Have you ever had to explain "${en}" in a real-life conversation?`,
  },
  {
    grammarFocusUk: 'Умовне питання (Second Conditional)',
    ruleUk: 'Для гіпотетичної ситуації в теперішньому або майбутньому: What would happen if + Past Simple.',
    buildUk: (uk) => `Що б змінилося у твоєму підході, якби сьогодні знадобилося використати «${uk}»?`,
    buildEn: (en) => `What would change in your approach if you needed "${en}" today?`,
  },
];

/**
 * Генерує рівно 6 унікальних питальних речень без підказок наперед.
 * Пріоритет мають слова з repetition_count = 0.
 */
export function generateSixQuestions(
  words: WordItem[],
  tutorFeedback?: TutorFeedbackItem | null,
  seedOffset = 0
): QuestionDrillItem[] {
  const prioritized = prioritizeWordsForPractice(words);
  const selectedWords = prioritized.slice(0, 6);

  const defaultFallbacks = [
    { en: 'as a matter of fact', uk: 'насправді' },
    { en: 'break the pattern', uk: 'зламати звичний хід' },
    { en: 'reach an agreement', uk: 'дійти згоди' },
    { en: 'get the hang of it', uk: 'зрозуміти, як це працює' },
    { en: 'in the long run', uk: 'у довгостроковій перспективі' },
    { en: 'a hedge against', uk: 'страховка від' },
  ];

  const seenPrompts = new Set<string>();
  const items: QuestionDrillItem[] = [];

  for (let i = 0; i < 6; i += 1) {
    const template = QUESTION_TEMPLATES[(i + seedOffset) % QUESTION_TEMPLATES.length];
    const word = selectedWords[i];
    const enTerm = word ? primaryEnExpression(word) : defaultFallbacks[i].en;
    const ukTerm = word ? primaryUkMeaning(word) : defaultFallbacks[i].uk;
    const isPhrase = enTerm.includes(' ');

    const promptUk = template.buildUk(ukTerm);
    if (seenPrompts.has(promptUk)) continue;
    seenPrompts.add(promptUk);

    const idealEn = template.buildEn(enTerm, isPhrase);
    const extraRule =
      i === 0 && tutorFeedback?.rulesJson?.[0]?.ruleUk
        ? ` ${tutorFeedback.rulesJson[0].ruleUk}`
        : '';

    items.push({
      id: `q_${Date.now()}_${i}_${word?.id ?? 'def'}`,
      promptUk,
      hintWords: [], // Підказки приховані до перевірки відповіді!
      targetWordIds: word ? [word.id] : [],
      targetTerms: [
        {
          en: enTerm,
          uk: ukTerm,
          exampleEn: word?.examplesJson?.[0]?.en || idealEn,
        },
      ],
      grammarFocusUk: template.grammarFocusUk,
      idealEn,
      ruleUk: `${template.ruleUk}${extraRule}`,
      exampleEn: word?.examplesJson?.[0]?.en || idealEn,
    });
  }

  return items;
}

export function evaluateSingleTranslation(params: {
  userAnswer: string;
  idealEn: string;
  grammarFocusUk?: string;
  targetTerms?: Array<{ en: string; uk: string; exampleEn?: string }>;
  ruleUk?: string;
}): SingleTranslationCheckResult {
  const userAnswer = params.userAnswer.trim();
  const idealEn = params.idealEn.trim();
  const targetTerms = params.targetTerms || [];

  const usedTargetTerms: string[] = [];
  const missingTargetTerms: string[] = [];

  for (const t of targetTerms) {
    if (checkTargetTermMatch(userAnswer, t.en)) {
      usedTargetTerms.push(t.en);
    } else {
      missingTargetTerms.push(`${t.en} (${t.uk})`);
    }
  }

  const normUser = normalizeTextForCompare(userAnswer);
  const normIdeal = normalizeTextForCompare(idealEn);

  const issues: string[] = [];

  if (!userAnswer.endsWith('?') && idealEn.endsWith('?')) {
    issues.push('У питальному реченні бракує знака питання «?» у кінці.');
  }
  if (/\b(tell me|wonder|know)\s+(why|what|where|how)\s+(did|does|do|is|are|was|were)\s+(you|he|she|it|they|we|this|that)\b/i.test(userAnswer)) {
    issues.push('У непрямому питанні після «why/what» не потрібно ставити допоміжне дієслово перед підметом — порядок слів має бути прямим.');
  }
  if (/^who\s+did\s+/i.test(userAnswer)) {
    issues.push('У питанні до підмета («Who ...?») не використовуємо «did» перед основним дієсловом.');
  }
  if (missingTargetTerms.length > 0) {
    issues.push(`Не використано цільовий вираз: ${missingTargetTerms.join(', ')}.`);
  }

  // Перевірка змістової близькості за ключовими словами
  const idealTokens = normIdeal.split(' ').filter((w) => w.length > 3);
  const userTokenSet = new Set(normUser.split(' '));
  const overlapCount = idealTokens.filter((t) => userTokenSet.has(t)).length;
  const overlapRatio = idealTokens.length > 0 ? overlapCount / idealTokens.length : 1;

  const isExact = normUser === normIdeal;
  const isCorrect =
    isExact ||
    (issues.length === 0 && missingTargetTerms.length === 0 && overlapRatio >= 0.45 && userAnswer.length >= 10);

  let explanationUk = '';
  if (isExact) {
    explanationUk = 'Бездоганно! Точний порядок слів, граматика та влучне вживання цільового виразу.';
  } else if (isCorrect) {
    explanationUk =
      'Добре! Цільовий вираз вжито правильно й граматична структура питання коректна. Звір формулювання з еталоном для ще природнішого звучання.';
  } else {
    if (issues.length === 0) {
      issues.push('Структура речення або часова форма відрізняється від еталонної.');
    }
    explanationUk = issues.join(' ');
  }

  return {
    isCorrect,
    correctedEn: idealEn,
    explanationUk,
    ruleUk: params.ruleUk || params.grammarFocusUk || 'Порядок слів і точність лексики',
    alternatives: [idealEn],
    exampleEn: targetTerms[0]?.exampleEn || idealEn,
    usedTargetTerms,
    missingTargetTerms,
  };
}

export function evaluatePassageTranslation(params: {
  sourceText: string;
  userTranslation: string;
  idealEn?: string;
  targetTerms?: Array<{ id: number; en: string; uk: string; exampleEn?: string }>;
  direction?: 'uk_to_en' | 'en_to_uk';
}): {
  overallSummaryUk: string;
  sentences: PassageSentenceCheck[];
  usedTargetTerms: string[];
  missingTargetTerms: string[];
} {
  const userText = params.userTranslation.trim();
  const idealEn = (params.idealEn || '').trim();
  const targets = params.targetTerms || [];

  const usedTargetTerms: string[] = [];
  const missingTargetTerms: string[] = [];

  for (const t of targets) {
    if (checkTargetTermMatch(userText, t.en)) {
      usedTargetTerms.push(t.en);
    } else {
      missingTargetTerms.push(`${t.en} (${t.uk})`);
    }
  }

  const userSentences = userText
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const idealSentences = idealEn
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const count = Math.max(userSentences.length, 1);
  const sentences: PassageSentenceCheck[] = [];

  for (let i = 0; i < count; i += 1) {
    const orig = userSentences[i] || userText;
    const corr = idealSentences[i] || idealEn || orig;
    const normOrig = normalizeTextForCompare(orig);
    const normCorr = normalizeTextForCompare(corr);
    const corrTokens = normCorr.split(' ').filter((w) => w.length > 3);
    const origSet = new Set(normOrig.split(' '));
    const overlap = corrTokens.length > 0 ? corrTokens.filter((w) => origSet.has(w)).length / corrTokens.length : 1;

    const hasIndirectError =
      /\b(wondered|tell me|know)\s+(what|why|how)\s+(is|are|did|does|do)\s+/i.test(orig);
    const missingQuestionMark = corr.endsWith('?') && !orig.endsWith('?');

    let status: PassageSentenceCheck['status'] = 'green';
    const reasons: string[] = [];

    if (hasIndirectError) {
      status = 'red';
      reasons.push('У непрямому питанні потрібен прямий порядок слів (наприклад: «what ... actually rests on?»).');
    }
    if (missingQuestionMark) {
      status = status === 'red' ? 'red' : 'yellow';
      reasons.push('Бракує знака питання «?» у кінці речення.');
    }
    if (overlap < 0.35) {
      status = status === 'red' ? 'red' : 'blue';
      reasons.push('Зверни увагу на добір лексики та часові форми у порівнянні з еталоном.');
    }
    if (reasons.length === 0 && normOrig !== normCorr) {
      status = 'blue';
      reasons.push('Думка передана точно. Порівняй із природним еталонним варіантом.');
    } else if (reasons.length === 0) {
      reasons.push('Точний і природний переклад.');
    }

    sentences.push({
      status,
      original: orig,
      correction: corr,
      explanation_uk: reasons.join(' '),
      rule: 'Узгодження часів, артиклі та порядок слів',
      alternatives: corr ? [corr] : [],
    });
  }

  const summaryParts: string[] = [];
  if (targets.length > 0) {
    summaryParts.push(
      `Використано цільових виразів: ${usedTargetTerms.length} з ${targets.length}.`
    );
    if (missingTargetTerms.length > 0) {
      summaryParts.push(`Варто додати: ${missingTargetTerms.join(', ')}.`);
    }
  } else {
    summaryParts.push('Перевірку виконано.');
  }

  return {
    overallSummaryUk: summaryParts.join(' '),
    sentences,
    usedTargetTerms,
    missingTargetTerms,
  };
}
