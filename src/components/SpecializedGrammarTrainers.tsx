import React, { useMemo, useState } from 'react';
import { apiFetch, speakEnglishWord } from '../lib/api.ts';
import {
  CheckCircle2,
  Compass,
  FileCheck2,
  History,
  RotateCcw,
  Volume2,
} from 'lucide-react';

export type SpecializedTrainerId =
  | 'articles'
  | 'past_story'
  | 'to_be_not'
  | 'verb_pairs'
  | 'prepositions';

interface SpecializedGrammarTrainersProps {
  accent: 'US' | 'UK';
  completedRuleIds: string[];
  onRefresh: () => void;
  initialTrainer?: SpecializedTrainerId;
}

interface TrainerDrill {
  id: string;
  tag: string;
  promptUk: string;
  sentenceEn: string;
  options?: string[];
  correct: string;
  accepted?: string[];
  explanationUk: string;
  spokenSentenceEn: string;
}

const TRAINER_TABS: Array<{
  id: SpecializedTrainerId;
  ruleId: string;
  shortLabel: string;
  titleEn: string;
  subtitleEn: string;
}> = [
  {
    id: 'articles',
    ruleId: 'trainer-articles',
    shortLabel: 'Articles',
    titleEn: 'Articles Trainer (a / an / the / Ø)',
    subtitleEn: 'Countries, abstract concepts, first mentions, and specific nouns.',
  },
  {
    id: 'past_story',
    ruleId: 'trainer-past-story',
    shortLabel: 'Past + 12 Verbs',
    titleEn: 'Past Simple Story & 12 Irregular Verbs',
    subtitleEn: 'Keep the entire story in V2 without slipping back into Present Simple.',
  },
  {
    id: 'to_be_not',
    ruleId: 'trainer-to-be-not',
    shortLabel: 'to be & not',
    titleEn: 'Practice "to be" & "not"',
    subtitleEn: "I'm not sure, plural were, and avoiding dropped negations.",
  },
  {
    id: 'verb_pairs',
    ruleId: 'trainer-verb-pairs',
    shortLabel: 'Verb Pairs',
    titleEn: 'Precision Verb & Word Pairs',
    subtitleEn: 'abolish vs eradicate · improve vs upgrade · rely on vs relay.',
  },
  {
    id: 'prepositions',
    ruleId: 'trainer-prepositions',
    shortLabel: 'Prepositions',
    titleEn: 'Fixed Prepositions After Verbs',
    subtitleEn: 'depend on, wait for, good at, listen to, enter Ø, join Ø.',
  },
];

const ARTICLE_DRILLS: TrainerDrill[] = [
  {
    id: 'art-1',
    tag: 'Country (Ø)',
    promptUk: 'Обери правильний артикль перед назвою країни:',
    sentenceEn: 'She moved to _____ France to study cinema.',
    options: ['a', 'an', 'the', 'Ø (no article)'],
    correct: 'Ø (no article)',
    explanationUk: 'Більшість країн (France, Norway, Ukraine) вживаються БЕЗ артикля.',
    spokenSentenceEn: 'She moved to France to study cinema.',
  },
  {
    id: 'art-2',
    tag: 'Singular countable (a)',
    promptUk: 'Обери артикль перед одиничним злічуваним іменником:',
    sentenceEn: 'Ignoring student stress was _____ serious mistake.',
    options: ['a', 'an', 'the', 'Ø (no article)'],
    correct: 'a',
    explanationUk: 'Mistake — злічуваний іменник в однині при першій згадці, тому обов’язково бере a.',
    spokenSentenceEn: 'Ignoring student stress was a serious mistake.',
  },
  {
    id: 'art-3',
    tag: 'Specific event (the)',
    promptUk: 'Йдеться про конкретну історичну подію:',
    sentenceEn: 'Thousands of citizens joined _____ revolution in 1789.',
    options: ['a', 'an', 'the', 'Ø (no article)'],
    correct: 'the',
    explanationUk: 'Конкретна відома подія («саме та революція») → the (і join без прийменника to).',
    spokenSentenceEn: 'Thousands of citizens joined the revolution in 1789.',
  },
  {
    id: 'art-4',
    tag: 'Abstract concept (Ø)',
    promptUk: 'Говоримо про загальну ідею освіти й оцінок у світі:',
    sentenceEn: '_____ education should inspire curiosity, not fear.',
    options: ['A', 'An', 'The', 'Ø (no article)'],
    correct: 'Ø (no article)',
    explanationUk: 'Абстрактні загальні поняття (education, money, stress) загалом вживаються без артикля.',
    spokenSentenceEn: 'Education should inspire curiosity, not fear.',
  },
  {
    id: 'art-5',
    tag: 'Vowel sound (an)',
    promptUk: 'Обери артикль перед honest (початкова h не читається!):',
    sentenceEn: 'The committee asked for _____ honest assessment.',
    options: ['a', 'an', 'the', 'Ø (no article)'],
    correct: 'an',
    explanationUk: 'У слові honest [ˈɒnɪst] звук голосний, тому ставимо an (an honest assessment).',
    spokenSentenceEn: 'The committee asked for an honest assessment.',
  },
  {
    id: 'art-6',
    tag: 'States/Kingdom (the)',
    promptUk: 'Назва країни містить слово States / Kingdom / Republic:',
    sentenceEn: 'That grading model started in _____ United States.',
    options: ['a', 'an', 'the', 'Ø (no article)'],
    correct: 'the',
    explanationUk: 'Якщо в назві країни є States, Kingdom або Republic — ставимо the (the United States).',
    spokenSentenceEn: 'That grading model started in the United States.',
  },
  {
    id: 'art-7',
    tag: 'General plural (Ø)',
    promptUk: 'Множина в загальному значенні (про всі оцінки):',
    sentenceEn: '_____ grades often push children to chase numbers.',
    options: ['A', 'An', 'The', 'Ø (no article)'],
    correct: 'Ø (no article)',
    explanationUk: 'Коли говоримо про категорію в множині загалом (grades, exams), артикль не ставимо.',
    spokenSentenceEn: 'Grades often push children to chase numbers.',
  },
  {
    id: 'art-8',
    tag: 'Second mention (the)',
    promptUk: 'Друга згадка про вже відоме завдання:',
    sentenceEn: 'We gave candidates a trial task, and _____ trial task revealed their real skills.',
    options: ['a', 'an', 'the', 'Ø (no article)'],
    correct: 'the',
    explanationUk: 'Вперше — a trial task, вдруге (про те саме завдання) — the trial task.',
    spokenSentenceEn: 'We gave candidates a trial task, and the trial task revealed their real skills.',
  },
];

const IRREGULAR_12_VERBS = [
  { v1: 'see', v2: 'saw', uk: 'бачити' },
  { v1: 'give', v2: 'gave', uk: 'давати' },
  { v1: 'hide', v2: 'hid', uk: 'ховати' },
  { v1: 'find', v2: 'found', uk: 'знаходити' },
  { v1: 'buy', v2: 'bought', uk: 'купувати' },
  { v1: 'think', v2: 'thought', uk: 'думати' },
  { v1: 'teach', v2: 'taught', uk: 'навчати' },
  { v1: 'go', v2: 'went', uk: 'йти / їхати' },
  { v1: 'say', v2: 'said', uk: 'казати' },
  { v1: 'tell', v2: 'told', uk: 'розповідати комусь' },
  { v1: 'spend', v2: 'spent', uk: 'витрачати' },
  { v1: 'feel', v2: 'felt', uk: 'відчувати' },
];

const PAST_STORY_DRILLS: TrainerDrill[] = [
  {
    id: 'ps-1',
    tag: 'Past Simple consistency',
    promptUk: 'Тримай усю історію в минулому (виправ теперішній час):',
    sentenceEn: 'Yesterday I see the mentor, and she tell me the truth.',
    correct: 'Yesterday I saw the mentor, and she told me the truth.',
    accepted: ['yesterday i saw the mentor, and she told me the truth'],
    explanationUk: 'Обидва дієслова історії мають бути в V2: see → saw, tell → told.',
    spokenSentenceEn: 'Yesterday I saw the mentor, and she told me the truth.',
  },
  {
    id: 'ps-2',
    tag: 'Plural Past Simple',
    promptUk: 'Обери правильний варіант для розповіді про минулий рік:',
    sentenceEn: 'Last year, _____ and students _____ relieved.',
    options: [
      'grades was cancelled / feel',
      'grades were cancelled / felt',
      'grades cancelled / felt',
      'grades were cancelled / feel',
    ],
    correct: 'grades were cancelled / felt',
    explanationUk: 'Grades (множина) → were cancelled; історія триває в минулому → feel → felt.',
    spokenSentenceEn: 'Last year, grades were cancelled and students felt relieved.',
  },
  {
    id: 'ps-3',
    tag: 'hide / find / spend',
    promptUk: 'Обери рядок без помилок у формах V2:',
    sentenceEn: 'He _____ his notes, _____ a quiet café, and _____ two hours rewriting.',
    options: ['hided / finded / spended', 'hid / found / spent', 'hidden / found / spend', 'hid / founded / spent'],
    correct: 'hid / found / spent',
    explanationUk: 'hide → hid, find → found (founded = заснувати!), spend → spent.',
    spokenSentenceEn: 'He hid his notes, found a quiet cafe, and spent two hours rewriting.',
  },
  {
    id: 'ps-4',
    tag: 'buy / think / teach',
    promptUk: 'Виправ 3 неправильні дієслова на минулий час:',
    sentenceEn: 'At first I think the course was easy, then she teach me a better structure.',
    correct: 'At first I thought the course was easy, then she taught me a better structure.',
    accepted: ['at first i thought the course was easy, then she taught me a better structure'],
    explanationUk: 'think → thought, teach → taught.',
    spokenSentenceEn: 'At first I thought the course was easy, then she taught me a better structure.',
  },
  {
    id: 'ps-5',
    tag: 'give / go / say',
    promptUk: 'Обери правильний варіант продовження історії:',
    sentenceEn: 'After the panel _____ me feedback, I _____ home and _____ nothing.',
    options: ['gave / went / said', 'give / go / say', 'gived / went / said', 'gave / gone / told'],
    correct: 'gave / went / said',
    explanationUk: 'give → gave, go → went, say → said (без особи після себе!).',
    spokenSentenceEn: 'After the panel gave me feedback, I went home and said nothing.',
  },
];

const TO_BE_NOT_DRILLS: TrainerDrill[] = [
  {
    id: 'bn-1',
    tag: "I'm not sure",
    promptUk: 'Виправ помилку з фідбеку «I can sure who is winner»:',
    sentenceEn: 'I can sure who won the debate.',
    correct: "I'm not sure who won the debate.",
    accepted: ["i'm not sure who won the debate", 'i am not sure who won the debate'],
    explanationUk: 'Sure — прикметник, тому потрібне дієслово to be (am) і слово not → I’m not sure.',
    spokenSentenceEn: "I'm not sure who won the debate.",
  },
  {
    id: 'bn-2',
    tag: 'were vs was',
    promptUk: 'Обери правильне речення з множиною:',
    sentenceEn: 'Як правильно сказати «Усі оцінки скасували, а мої аргументи були точними»?',
    options: [
      'Grades was cancelled, and my thoughts is correct.',
      'Grades were cancelled, and my thoughts are correct.',
      'Grades were cancelled, and my thoughts were correct.',
      'Grades cancelled, and my thoughts correct.',
    ],
    correct: 'Grades were cancelled, and my thoughts were correct.',
    explanationUk: 'І grades, і thoughts у множині в минулому беруть WERE (а не was/is).',
    spokenSentenceEn: 'Grades were cancelled, and my thoughts were correct.',
  },
  {
    id: 'bn-3',
    tag: 'Missing not',
    promptUk: 'Обери заперечення, яке не перевертає зміст на протилежний:',
    sentenceEn: 'The candidate failed because he _____ my expectations.',
    options: ['can accept', "didn't meet", "don't met", 'was not meet'],
    correct: "didn't meet",
    explanationUk: 'В минулому часі заперечення до meet — didn’t meet expectations («не виправдав очікувань»).',
    spokenSentenceEn: "The candidate failed because he didn't meet my expectations.",
  },
  {
    id: 'bn-4',
    tag: 'No extra "is"',
    promptUk: 'Виправ зайве "is" та "like" з фідбеку («It’s look like so simple»):',
    sentenceEn: "It's look like so simple.",
    correct: 'It looks so simple.',
    accepted: ['it looks so simple', 'it looks simple'],
    explanationUk: 'Коли є дієслово дії look, зв’язка is заборонена — ставимо -s: It looks so simple.',
    spokenSentenceEn: 'It looks so simple.',
  },
  {
    id: 'bn-5',
    tag: 'Adjective + not',
    promptUk: 'Виправ заперечення перед прикметником lucky:',
    sentenceEn: "Those children don't lucky, and they couldn't need help (маючи на увазі «їм не потрібна»). ",
    correct: "Those children aren't lucky, and they don't need help.",
    accepted: [
      "those children aren't lucky, and they don't need help",
      'those children are not lucky, and they do not need help',
    ],
    explanationUk: 'З прикметником lucky ставимо aren’t (to be + not), а з дієсловом need — don’t need.',
    spokenSentenceEn: "Those children aren't lucky, and they don't need help.",
  },
  {
    id: 'bn-6',
    tag: 'Add to be',
    promptUk: 'Додай пропущене дієслово to be:',
    sentenceEn: 'Today I so happy, and you so worried.',
    correct: "Today I'm so happy, and you're so worried.",
    accepted: [
      "today i'm so happy, and you're so worried",
      'today i am so happy, and you are so worried',
    ],
    explanationUk: 'Happy і worried — прикметники стану, тому обов’язкові зв’язки I’m / you’re.',
    spokenSentenceEn: "Today I'm so happy, and you're so worried.",
  },
];

const VERB_PAIR_CARDS = [
  {
    left: 'abolish (grades / a law)',
    right: 'eradicate (a disease / poverty)',
    noteUk: 'Систему й правила скасовують — abolish; хвороби й бідність викорінюють — eradicate.',
  },
  {
    left: 'improve (skills / a draft)',
    right: 'upgrade (a laptop / a ticket)',
    noteUk: 'Навички, мову й роботу покращують — improve; техніку й тарифи оновлюють — upgrade.',
  },
  {
    left: 'rely on (evidence / friends)',
    right: 'relay (a message / race)',
    noteUk: 'Покладатися — rely on; передавати сигнал чи естафету — relay.',
  },
  {
    left: 'committee (admissions board)',
    right: 'commission (fee / payment)',
    noteUk: 'Приймальна чи шкільна комісія — committee; відсоток із продажів — commission.',
  },
];

const VERB_PAIR_DRILLS: TrainerDrill[] = [
  {
    id: 'vp-1',
    tag: 'abolish vs eradicate',
    promptUk: 'Обери точне слово для скасування шкільних оцінок:',
    sentenceEn: 'Several progressive schools decided to _____ letter grades.',
    options: ['eradicate', 'abolish', 'upgrade', 'relay'],
    correct: 'abolish',
    explanationUk: 'Системи й офіційні правила скасовують словом abolish (або get rid of).',
    spokenSentenceEn: 'Several progressive schools decided to abolish letter grades.',
  },
  {
    id: 'vp-2',
    tag: 'improve vs upgrade',
    promptUk: 'Обери точну пару для роботи студента й комп’ютера:',
    sentenceEn: 'You can _____ your laptop, while feedback helps you _____ your writing.',
    options: ['improve / upgrade', 'upgrade / improve', 'rely / relay', 'abolish / eradicate'],
    correct: 'upgrade / improve',
    explanationUk: 'Техніку — upgrade, а навички чи роботу — improve.',
    spokenSentenceEn: 'You can upgrade your laptop, while feedback helps you improve your writing.',
  },
  {
    id: 'vp-3',
    tag: 'rely on vs relay',
    promptUk: 'Яке слово означає «покладатися на реальні факти»?',
    sentenceEn: 'Strong speakers _____ concrete evidence rather than vague claims.',
    options: ['relay on', 'rely on', 'depend from', 'relay to'],
    correct: 'rely on',
    explanationUk: 'Покладатися = rely on (не relay on — це «передавати естафету»).',
    spokenSentenceEn: 'Strong speakers rely on concrete evidence rather than vague claims.',
  },
  {
    id: 'vp-4',
    tag: 'committee vs commission',
    promptUk: 'Як правильно назвати приймальну комісію університету?',
    sentenceEn: 'The admissions _____ reviewed every motivation letter.',
    options: ['commission', 'committee', 'company', 'community'],
    correct: 'committee',
    explanationUk: 'Група людей, яка приймає рішення про вступ чи проєкти — admissions committee.',
    spokenSentenceEn: 'The admissions committee reviewed every motivation letter.',
  },
  {
    id: 'vp-5',
    tag: 'passionate about vs burned',
    promptUk: 'Обери природну фразу замість кальки «he burned this job»:',
    sentenceEn: 'Hire someone who is genuinely _____ the work.',
    options: ['burned this job', 'passionate about', 'distinguished in', 'peaceful about'],
    correct: 'passionate about',
    explanationUk: '«Горіти справою» англійською — be passionate about (або hungry for).',
    spokenSentenceEn: 'Hire someone who is genuinely passionate about the work.',
  },
  {
    id: 'vp-6',
    tag: 'link between · correct',
    promptUk: 'Виправ 2 хибні слова з таблиці фідбеку («chain between» і «recorrect»):',
    sentenceEn: 'There is a chain between grades and stress, so we must recorrect the system.',
    correct: 'There is a link between grades and stress, so we must correct the system.',
    accepted: [
      'there is a link between grades and stress, so we must correct the system',
      'there is a link between grades and stress, so we must fix the system',
    ],
    explanationUk: '«Зв’язок між» — a link between; слова *recorrect* не існує — кажемо correct або fix.',
    spokenSentenceEn: 'There is a link between grades and stress, so we must correct the system.',
  },
];

const PREPOSITION_DRILLS: TrainerDrill[] = [
  {
    id: 'pr-1',
    tag: 'depend on',
    promptUk: 'Обери фіксований прийменник після depend:',
    sentenceEn: 'Your progress depends _____ daily practice, not luck.',
    options: ['from', 'on', 'of', 'at'],
    correct: 'on',
    explanationUk: 'Depend завжди бере прийменник on (ніколи не from!).',
    spokenSentenceEn: 'Your progress depends on daily practice, not luck.',
  },
  {
    id: 'pr-2',
    tag: 'enter Ø',
    promptUk: 'Який прийменник потрібен після enter?',
    sentenceEn: 'Everyone went silent when the director entered _____ the room.',
    options: ['into', 'in', 'to', 'Ø (no preposition)'],
    correct: 'Ø (no preposition)',
    explanationUk: 'Після enter прийменник не ставиться: enter the room (НІКОЛИ enter into the room).',
    spokenSentenceEn: 'Everyone went silent when the director entered the room.',
  },
  {
    id: 'pr-3',
    tag: 'good at',
    promptUk: 'Здібності й навички — який прийменник після good?',
    sentenceEn: "She's really good _____ structuring debate arguments.",
    options: ['in', 'at', 'on', 'for'],
    correct: 'at',
    explanationUk: 'Стала зв’язка для навичок — good at (ніколи не good in!).',
    spokenSentenceEn: "She's really good at structuring debate arguments.",
  },
  {
    id: 'pr-4',
    tag: 'wait for',
    promptUk: 'Обери прийменник після wait:',
    sentenceEn: "I'm waiting _____ the tutor's feedback.",
    options: ['to', 'on', 'for', 'Ø (no preposition)'],
    correct: 'for',
    explanationUk: 'Чекати на щось/когось — wait for.',
    spokenSentenceEn: "I'm waiting for the tutor's feedback.",
  },
  {
    id: 'pr-5',
    tag: 'listen to',
    promptUk: 'Обери прийменник після listen:',
    sentenceEn: 'Listen _____ both sides before taking a stance.',
    options: ['to', 'at', 'for', 'Ø (no preposition)'],
    correct: 'to',
    explanationUk: 'Listen завжди бере прийменник to (listen to me, listen to music).',
    spokenSentenceEn: 'Listen to both sides before taking a stance.',
  },
  {
    id: 'pr-6',
    tag: 'afraid of',
    promptUk: 'Який прийменник після afraid?',
    sentenceEn: 'Many students are afraid _____ making small grammar slips.',
    options: ['from', 'of', 'about', 'Ø (no preposition)'],
    correct: 'of',
    explanationUk: 'Боятися чогось — afraid of + noun/V-ing.',
    spokenSentenceEn: 'Many students are afraid of making small grammar slips.',
  },
  {
    id: 'pr-7',
    tag: 'work as',
    promptUk: 'Вказуємо професію чи роль:',
    sentenceEn: 'Before filmmaking, she worked _____ a script editor.',
    options: ['like', 'as', 'for', 'by'],
    correct: 'as',
    explanationUk: 'Професія або роль людини — work as (а не work like).',
    spokenSentenceEn: 'Before filmmaking, she worked as a script editor.',
  },
  {
    id: 'pr-8',
    tag: 'join Ø',
    promptUk: 'Згадай виправлення з граматики («joined to revolution»):',
    sentenceEn: 'Two new analysts joined _____ the admissions committee.',
    options: ['to', 'into', 'with', 'Ø (no preposition)'],
    correct: 'Ø (no preposition)',
    explanationUk: 'Join у значенні «приєднатися до групи/події» вживається БЕЗ прийменника (joined the committee).',
    spokenSentenceEn: 'Two new analysts joined the admissions committee.',
  },
];

function normalizeEn(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.?!]+$/, '')
    .replace(/\s+/g, ' ');
}

export const SpecializedGrammarTrainers: React.FC<SpecializedGrammarTrainersProps> = ({
  accent,
  completedRuleIds,
  onRefresh,
  initialTrainer = 'articles',
}) => {
  const [activeTrainer, setActiveTrainer] = useState<SpecializedTrainerId>(initialTrainer);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [checkedTyped, setCheckedTyped] = useState<Record<string, { ok: boolean; expected: string }>>({});
  const [verbAnswers, setVerbAnswers] = useState<Record<string, string>>({});
  const [verbChecked, setVerbChecked] = useState<Record<string, boolean>>({});
  const [savingDone, setSavingDone] = useState(false);

  const meta = TRAINER_TABS.find((t) => t.id === activeTrainer) || TRAINER_TABS[0];
  const completedSet = useMemo(() => new Set(completedRuleIds), [completedRuleIds]);
  const isDone = completedSet.has(meta.ruleId);

  const drills: TrainerDrill[] = useMemo(() => {
    if (activeTrainer === 'articles') return ARTICLE_DRILLS;
    if (activeTrainer === 'past_story') return PAST_STORY_DRILLS;
    if (activeTrainer === 'to_be_not') return TO_BE_NOT_DRILLS;
    if (activeTrainer === 'verb_pairs') return VERB_PAIR_DRILLS;
    return PREPOSITION_DRILLS;
  }, [activeTrainer]);

  const correctCount = useMemo(() => {
    let ok = 0;
    for (const d of drills) {
      if (d.options) {
        if (picked[d.id] === d.correct) ok += 1;
      } else if (checkedTyped[d.id]?.ok) {
        ok += 1;
      }
    }
    return ok;
  }, [drills, picked, checkedTyped]);

  const handleCheckTyped = (d: TrainerDrill) => {
    const val = normalizeEn(typed[d.id] || '');
    if (!val) return;
    const valid = [normalizeEn(d.correct), ...(d.accepted || []).map(normalizeEn)];
    setCheckedTyped((prev) => ({
      ...prev,
      [d.id]: { ok: valid.includes(val), expected: d.correct },
    }));
  };

  const handleResetTrainer = () => {
    const ids = new Set(drills.map((d) => d.id));
    setPicked((prev) => {
      const next = { ...prev };
      ids.forEach((id) => delete next[id]);
      return next;
    });
    setTyped((prev) => {
      const next = { ...prev };
      ids.forEach((id) => delete next[id]);
      return next;
    });
    setCheckedTyped((prev) => {
      const next = { ...prev };
      ids.forEach((id) => delete next[id]);
      return next;
    });
    if (activeTrainer === 'past_story') {
      setVerbAnswers({});
      setVerbChecked({});
    }
  };

  const handleToggleDone = async () => {
    setSavingDone(true);
    try {
      await apiFetch('/api/grammar/complete', {
        method: 'POST',
        body: JSON.stringify({ ruleId: meta.ruleId, completed: !isDone }),
      });
      onRefresh();
    } finally {
      setSavingDone(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5" />
            5 Quick Trainers
          </p>
          <h3 className="mt-0.5 text-sm sm:text-base font-bold text-slate-50">{meta.titleEn}</h3>
          <p className="mt-0.5 text-[11px] text-slate-400">{meta.subtitleEn}</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 tabular-nums">
            Score: {correctCount}/{drills.length}
          </span>
          <button
            onClick={handleResetTrainer}
            className="min-h-[34px] inline-flex items-center gap-1 rounded-xl border border-slate-700 px-2.5 text-[11px] text-slate-300 hover:bg-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* 5 Trainer Module Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1">
        {TRAINER_TABS.map((t) => {
          const done = completedSet.has(t.ruleId);
          return (
            <button
              key={t.id}
              onClick={() => setActiveTrainer(t.id)}
              className={`min-h-[34px] inline-flex items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                activeTrainer === t.id
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {done && <CheckCircle2 className="h-3 w-3 text-emerald-300 shrink-0" />}
              {t.shortLabel}
            </button>
          );
        })}
      </div>

      {activeTrainer === 'past_story' && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" />
              12 Irregular Verbs (type V2)
            </p>
            <button
              onClick={() => {
                const next: Record<string, string> = {};
                const chk: Record<string, boolean> = {};
                IRREGULAR_12_VERBS.forEach((v) => {
                  next[v.v1] = v.v2;
                  chk[v.v1] = true;
                });
                setVerbAnswers(next);
                setVerbChecked(chk);
              }}
              className="text-[11px] font-semibold text-emerald-400 hover:underline"
            >
              Show all V2
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {IRREGULAR_12_VERBS.map((v) => {
              const typedV2 = (verbAnswers[v.v1] || '').trim().toLowerCase();
              const isChecked = verbChecked[v.v1];
              const isOk = typedV2 === v.v2;
              return (
                <div
                  key={v.v1}
                  className="rounded-xl border border-slate-800 bg-slate-900 p-2 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-100">{v.v1}</span>
                    <span className="text-[10px] text-slate-400">{v.uk}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      value={verbAnswers[v.v1] || ''}
                      onChange={(e) => {
                        setVerbAnswers((prev) => ({ ...prev, [v.v1]: e.target.value }));
                        setVerbChecked((prev) => ({ ...prev, [v.v1]: true }));
                      }}
                      placeholder="V2..."
                      className={`w-full min-h-[30px] rounded-lg border px-2 text-xs font-semibold ${
                        !isChecked || !typedV2
                          ? 'border-slate-700 bg-slate-950 text-slate-100'
                          : isOk
                            ? 'border-emerald-600 bg-emerald-950/40 text-emerald-300'
                            : 'border-rose-700 bg-rose-950/30 text-rose-200'
                      }`}
                    />
                    <button
                      onClick={() => speakEnglishWord(`${v.v1}, ${v.v2}`, accent)}
                      className="h-7 w-7 shrink-0 inline-flex items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:text-emerald-300"
                      aria-label={`Speak ${v.v1} ${v.v2}`}
                    >
                      <Volume2 className="h-3 w-3" />
                    </button>
                  </div>
                  {isChecked && typedV2 && !isOk && (
                    <p className="text-[10px] text-emerald-400 font-semibold">V2: {v.v2}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTrainer === 'verb_pairs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {VERB_PAIR_CARDS.map((card) => (
            <div
              key={card.left}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1 text-[11px]"
            >
              <p className="font-bold text-slate-100">
                <span className="text-emerald-300">{card.left}</span>{' '}
                <span className="text-slate-500">vs</span>{' '}
                <span className="text-sky-300">{card.right}</span>
              </p>
              <p className="text-slate-300 leading-relaxed">{card.noteUk}</p>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Drills List */}
      <div className="space-y-2.5">
        {drills.map((d, idx) => {
          const pickedOpt = picked[d.id];
          const typedRes = checkedTyped[d.id];
          const hasAnswer = Boolean(pickedOpt || typedRes);
          const isOk = pickedOpt ? pickedOpt === d.correct : Boolean(typedRes?.ok);

          return (
            <div
              key={d.id}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-emerald-400">
                    {idx + 1}. {d.tag}
                  </span>
                  <p className="text-[11px] text-slate-400 mt-0.5">{d.promptUk}</p>
                </div>
                <button
                  onClick={() => speakEnglishWord(d.spokenSentenceEn, accent)}
                  className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:text-emerald-300 shrink-0"
                  aria-label="Speak sentence"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <p className="text-xs sm:text-sm font-semibold text-slate-100">{d.sentenceEn}</p>

              {d.options ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {d.options.map((opt) => {
                    const selected = pickedOpt === opt;
                    const style = !pickedOpt
                      ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                      : opt === d.correct
                        ? 'border-emerald-600 bg-emerald-950/50 text-emerald-200'
                        : selected
                          ? 'border-rose-500 bg-rose-950/50 text-rose-200'
                          : 'border-slate-800 text-slate-500 opacity-60';
                    return (
                      <button
                        key={opt}
                        onClick={() => setPicked((prev) => ({ ...prev, [d.id]: opt }))}
                        className={`min-h-[36px] rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition-colors ${style}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={typed[d.id] || ''}
                    onChange={(e) => setTyped((prev) => ({ ...prev, [d.id]: e.target.value }))}
                    placeholder="Type corrected English sentence..."
                    className="flex-1 min-h-[38px] rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs text-slate-100"
                  />
                  <button
                    onClick={() => handleCheckTyped(d)}
                    className="min-h-[38px] rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-slate-900 hover:bg-slate-200 whitespace-nowrap"
                  >
                    Check
                  </button>
                </div>
              )}

              {hasAnswer && (
                <div
                  className={`rounded-lg border p-2.5 text-[11px] space-y-1 ${
                    isOk
                      ? 'border-emerald-900 bg-emerald-950/30 text-emerald-200'
                      : 'border-rose-900 bg-rose-950/30 text-rose-200'
                  }`}
                >
                  <p className="font-bold">
                    {isOk ? '✓ Correct! ' : `✗ Answer: ${d.correct}`}
                  </p>
                  <p>{d.explanationUk}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        onClick={handleToggleDone}
        disabled={savingDone}
        className={`w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
          isDone
            ? 'border border-emerald-700 bg-emerald-950/40 text-emerald-300'
            : 'bg-emerald-700 text-white hover:bg-emerald-600'
        }`}
      >
        <FileCheck2 className="h-3.5 w-3.5" />
        {savingDone
          ? 'Saving...'
          : isDone
            ? 'Completed ✓ (click to undo)'
            : 'Mark Trainer Done'}
      </button>
    </section>
  );
};
