import type { GrammarRuleModule, TutorFeedbackItem } from '../types/app.ts';

export const DETAILED_GRAMMAR_RULES: GrammarRuleModule[] = [
  {
    id: 'gr-01-to-be',
    orderNum: 1,
    category: 'Базова точність',
    level: 'A2–B2',
    titleUk: '1. Ніколи не викидай дієслово «to be» (am / is / are / was / were)',
    shortFormulaEn: 'Subject + am / is / are / was / were + adjective / noun / place',
    ruleSummaryUk:
      'Кожне англійське речення обов’язково має дієслово. Коли в реченні немає дії (описуємо стан, емоцію, рису або місце), дієсловом виступає форма «to be»: am / is / are (теперішній час) або was / were (минулий час).',
    whyHardForUkrainiansUk:
      'В українській мові ми кажемо «Я щаслива» або «Мій голос жахливий» без жодного дієслова. Через це мозок автоматично перекладає дослівно і пропускає is / are.',
    lifehackUk:
      'Якщо подумки в українське речення можна вставити слово «є» («Я [є] щаслива», «Це [є] складно») — англійською обов’язково став am, is або are.',
    speakingTipUk:
      'У розмовній мові завжди використовуй скорочення: I’m, you’re, he’s, she’s, it’s, we’re, they’re — так швидше і природніше.',
    wrongRightPairs: [
      { wrong: 'I so happy', right: "I'm so happy", noteUk: 'потрібно am після I' },
      { wrong: 'My voice so bad', right: 'My voice is so bad', noteUk: 'voice = it → is' },
      { wrong: 'You so worried', right: "You're so worried", noteUk: 'you → are' },
      { wrong: 'They still in the same stage', right: "They're still at the same level", noteUk: 'they → are + at the same level' },
    ],
    exercises: [
      {
        id: 'ex-01-1',
        type: 'fix',
        promptUk: 'Виправ речення, додавши правильну форму to be (скорочено або повністю):',
        questionEn: 'She tired.',
        correctAnswer: "She's tired.",
        acceptedAnswers: ["she's tired", 'she is tired'],
        explanationUk: 'Немає дієслова дії, тому після she ставимо is (або скорочено She’s).',
      },
      {
        id: 'ex-01-2',
        type: 'fix',
        promptUk: 'Виправ речення:',
        questionEn: 'We ready.',
        correctAnswer: "We're ready.",
        acceptedAnswers: ["we're ready", 'we are ready'],
        explanationUk: 'Після we потрібне дієслово-зв’язка are (We’re ready).',
      },
      {
        id: 'ex-01-3',
        type: 'mcq',
        promptUk: 'Обери природний і граматично правильний варіант:',
        questionEn: 'Який варіант правильний для опису погоди зараз?',
        options: ['It so cold today.', "It's so cold today.", 'It be so cold today.', 'So cold today.'],
        correctAnswer: "It's so cold today.",
        explanationUk: 'Підмет It + обов’язкова зв’язка is (It’s).',
      },
    ],
    feedbackKeywords: ['to be', 'am', 'is', 'are', 'i am', "i'm", 'missing verb'],
  },
  {
    id: 'gr-02-small-not',
    orderNum: 2,
    category: 'Базова точність',
    level: 'A2–B2',
    titleUk: '2. Перевіряй маленьке слово «not» у запереченнях',
    shortFormulaEn: "don't / doesn't / didn't · can't · isn't / aren't · I'm not sure",
    ruleSummaryUk:
      'Заперечення в англійській будується за допомогою допоміжних дієслів із not: don’t / doesn’t / didn’t, can’t, isn’t / aren’t, wasn’t / weren’t. Одне пропущене not перевертає сенс на протилежний.',
    whyHardForUkrainiansUk:
      'У швидкому мовленні концентрація йде на головних словах (sure, afford, lucky), а коротке заперечення випадає або змішується з can замість am.',
    lifehackUk:
      'Перш ніж поставити крапку в заперечній думці, прокрути контрольний чек: «Чи прозвучало слово not?» І запам’ятай: sure — це прикметник, тому з ним завжди am (I’m not sure), а не can.',
    wrongRightPairs: [
      { wrong: 'I can sure', right: "I'm not sure", noteUk: 'sure вживається з to be, а не з can' },
      { wrong: 'for children who can afford it (маючи на увазі бідних)', right: "for children who can't afford it", noteUk: 'без not зміст протилежний' },
      { wrong: 'Anything change', right: 'Nothing changes', noteUk: 'nothing бере дієслово в однині (+s)' },
      { wrong: "They don't lucky", right: "They aren't lucky", noteUk: 'lucky — прикметник, тому aren’t, а не don’t' },
    ],
    exercises: [
      {
        id: 'ex-02-1',
        type: 'fix',
        promptUk: 'Скажи протилежне (зроби заперечення):',
        questionEn: "I'm sure.",
        correctAnswer: "I'm not sure.",
        acceptedAnswers: ["i'm not sure", 'i am not sure'],
        explanationUk: 'Заперечення до I’m sure — I’m not sure (ніколи не I don’t sure чи I can’t sure).',
      },
      {
        id: 'ex-02-2',
        type: 'fix',
        promptUk: 'Зроби заперечне речення:',
        questionEn: 'They can afford it.',
        correctAnswer: "They can't afford it.",
        acceptedAnswers: ["they can't afford it", 'they cannot afford it'],
        explanationUk: 'Після модального can додаємо not → can’t / cannot.',
      },
      {
        id: 'ex-02-3',
        type: 'mcq',
        promptUk: 'Як правильно сказати «Вони не щасливчики» (їм не пощастило)?',
        questionEn: 'Обери правильне заперечення з прикметником lucky:',
        options: ["They don't lucky.", "They aren't lucky.", 'They not lucky.', "They didn't lucky."],
        correctAnswer: "They aren't lucky.",
        explanationUk: 'Перед прикметником (lucky) замість do/don’t завжди стоїть форма to be → aren’t.',
      },
    ],
    feedbackKeywords: ['not', "i'm not sure", "can't", "aren't", 'nothing changes', 'negative'],
  },
  {
    id: 'gr-03-past-stories',
    orderNum: 3,
    category: 'Дієслова й часи',
    level: 'A2–B2',
    titleUk: '3. Тримай всю історію в минулому часі (Past Simple)',
    shortFormulaEn: 'Yesterday: Verb-ed / V2 + were (plural)',
    ruleSummaryUk:
      'Коли розповідаєш історію з минулого, кожне дієслово від першого до останнього речення має залишатися в минулому часі.',
    whyHardForUkrainiansUk:
      'Співрозмовники часто починають історію в минулому, але в середині емоційного переказу зісковзують у теперішній час (I see замість I saw).',
    lifehackUk:
      'На старті розповіді уяви перед очима великий напис «YESTERDAY» і тримай його, доки не закінчиш історію.',
    wrongRightPairs: [
      { wrong: 'I see a guy and I ask him', right: 'I saw a guy and I asked him' },
      { wrong: 'My father give me a lesson', right: 'My father gave me a lesson' },
      { wrong: 'I hide my job from friends', right: 'I hid my job from my friends' },
      { wrong: 'Grades was cancelled', right: 'Grades were cancelled', noteUk: 'grades — множина → were' },
    ],
    referenceTable: {
      titleUk: '12 ключових неправильних дієслів для розповіді історій',
      headers: ['Зараз (V1)', 'Минулий час (V2)', 'Переклад'],
      rows: [
        ['see', 'saw', 'бачити'],
        ['give', 'gave', 'давати'],
        ['hide', 'hid', 'ховати'],
        ['find', 'found', 'знаходити'],
        ['buy', 'bought', 'купувати'],
        ['think', 'thought', 'думати'],
        ['teach', 'taught', 'навчати'],
        ['go', 'went', 'йти / їхати'],
        ['say', 'said', 'казати'],
        ['tell', 'told', 'розповідати комусь'],
        ['spend', 'spent', 'витрачати'],
        ['feel', 'felt', 'відчувати'],
      ],
    },
    exercises: [
      {
        id: 'ex-03-1',
        type: 'fix',
        promptUk: 'Виправ речення, перевівши дієслова в минулий час:',
        questionEn: 'Yesterday I see my mentor and she give me great advice.',
        correctAnswer: 'Yesterday I saw my mentor and she gave me great advice.',
        acceptedAnswers: ['yesterday i saw my mentor and she gave me great advice'],
        explanationUk: 'Обидва дієслова історії мають бути в Past Simple: see → saw, give → gave.',
      },
      {
        id: 'ex-03-2',
        type: 'mcq',
        promptUk: 'Як правильно сказати «Оцінки скасували»?',
        questionEn: 'Обери правильний пасив у минулому часі:',
        options: ['Grades was cancelled.', 'Grades were cancelled.', 'Grades cancelled.', 'Grades is cancelled.'],
        correctAnswer: 'Grades were cancelled.',
        explanationUk: 'Grades — множина, тому в минулому часі обов’язково were, а не was.',
      },
      {
        id: 'ex-03-3',
        type: 'mcq',
        promptUk: 'Обери правильні форми V2 для hide, teach, spend:',
        questionEn: 'Який рядок не має жодної помилки?',
        options: ['hided, teached, spended', 'hid, taught, spent', 'hid, thought, spent', 'hidden, taught, spend'],
        correctAnswer: 'hid, taught, spent',
        explanationUk: 'hide → hid, teach → taught (thought — це від think), spend → spent.',
      },
    ],
    feedbackKeywords: ['past', 'tense', 'grades were', 'saw', 'gave', 'irregular', 'story'],
  },
  {
    id: 'gr-04-third-person-s',
    orderNum: 4,
    category: 'Дієслова й часи',
    level: 'A2–B2',
    titleUk: '4. He, she, it, everyone: обов’язково додавай -s',
    shortFormulaEn: 'He / She / It / Everyone / Nobody + Verb-s / has / doesn’t',
    ruleSummaryUk:
      'У Present Simple підмети he, she, it, а також слова everyone, everybody, nobody, somebody, everything потребують закінчення -s у дієслові (або has / doesn’t).',
    whyHardForUkrainiansUk:
      'В українській слово «всі» граматично множина («всі мають»), але англійське everyone — це граматична однина («кожен один має» → everyone has).',
    lifehackUk:
      'Уявляй, що everyone, nobody і somebody — це «один маленький чоловічок» (як he). А якщо з’являється doesn’t, закінчення -s перестрибує в слово does, і головне дієслово лишається чистим (He doesn’t care).',
    wrongRightPairs: [
      { wrong: "It's look like simple", right: 'It looks simple', noteUk: 'без is перед дієсловом дії' },
      { wrong: 'Everyone have a choice', right: 'Everyone has a choice', noteUk: 'everyone = однина → has' },
      { wrong: "He don't care", right: "He doesn't care", noteUk: 'he → doesn’t' },
    ],
    exercises: [
      {
        id: 'ex-04-1',
        type: 'mcq',
        promptUk: 'Заповни пропуск правильним дієсловом:',
        questionEn: 'Nobody _____ the real answer yet.',
        options: ['know', 'knows', 'knowing', "don't know"],
        correctAnswer: 'knows',
        explanationUk: 'Nobody граматично є одниною (як he/it), тому дієслово отримує -s → knows.',
      },
      {
        id: 'ex-04-2',
        type: 'fix',
        promptUk: 'Виправ речення в Present Simple:',
        questionEn: 'Everyone have their own view, and it seem logical.',
        correctAnswer: 'Everyone has their own view, and it seems logical.',
        acceptedAnswers: [
          'everyone has their own view, and it seems logical',
          'everyone has his or her own view, and it seems logical',
        ],
        explanationUk: 'Everyone → has; it → seems.',
      },
      {
        id: 'ex-04-3',
        type: 'mcq',
        promptUk: 'Як правильно сказати «Це виглядає просто»?',
        questionEn: 'Обери правильний варіант:',
        options: ["It's look simple.", 'It look like simple.', 'It looks simple.', 'It looking simple.'],
        correctAnswer: 'It looks simple.',
        explanationUk: 'Перед дієсловом look не ставимо is; додаємо -s → It looks simple.',
      },
    ],
    feedbackKeywords: ['everyone', 'nobody', 'third person', '-s', "doesn't", 'has'],
  },
  {
    id: 'gr-05-pronouns',
    orderNum: 5,
    category: 'Базова точність',
    level: 'A2–B2',
    titleUk: '5. Займенники: he / his / him та they / their / them',
    shortFormulaEn: 'Subject (he/they) · Possessive + Noun (his/their + noun) · Object (him/them)',
    ruleSummaryUk:
      'Один займенник виконує дію (he, she, they, I), другий показує належність перед іменником (his, her, their, my), а третій отримує дію після дієслова чи прийменника (him, her, them, me).',
    whyHardForUkrainiansUk:
      'В українській «його» звучить однаково і для належності («його вибір» = his choice), і для об’єкта дії («бачу його» = see him), через що в англійській часто ставлять him перед іменником або плутають his/their.',
    lifehackUk:
      'Займенники his, her, their, my ніколи не ходять самі — за ними завжди стоїть іменник (his army, their money). А him / them / me стоять після дієслова або прийменника (tell him, with them).',
    wrongRightPairs: [
      { wrong: 'him choice', right: 'his choice' },
      { wrong: 'them parents', right: 'their parents' },
      { wrong: 'Napoleon lost their control', right: 'Napoleon lost his control', noteUk: 'Наполеон — одна людина → his' },
    ],
    referenceTable: {
      titleUk: 'Шпаргалка форм займенників',
      headers: ['Хто робить дію', 'Чий (перед іменником)', 'Кому / кого (після дієслова)'],
      rows: [
        ['he (він)', 'his (його)', 'him (йому / його)'],
        ['she (вона)', 'her (її)', 'her (їй / її)'],
        ['they (вони)', 'their (їхній)', 'them (їм / їх)'],
        ['I (я)', 'my (мій)', 'me (мені / мене)'],
      ],
    },
    exercises: [
      {
        id: 'ex-05-1',
        type: 'mcq',
        promptUk: 'Обери правильну пару слів для пропусків:',
        questionEn: 'He wanted power, ___ army was huge, and people followed ___.',
        options: ['him / his', 'his / him', 'their / him', 'his / he'],
        correctAnswer: 'his / him',
        explanationUk: 'Перед іменником army стоїть присвійне his; після дієслова followed стоїть об’єктне him.',
      },
      {
        id: 'ex-05-2',
        type: 'fix',
        promptUk: 'Виправ займенник у реченні:',
        questionEn: 'Napoleon lost their control when him soldiers retreated.',
        correctAnswer: 'Napoleon lost his control when his soldiers retreated.',
        acceptedAnswers: ['napoleon lost his control when his soldiers retreated'],
        explanationUk: 'Napoleon — чоловік в однині, тому his control і his soldiers.',
      },
    ],
    feedbackKeywords: ['his', 'him', 'their', 'them', 'pronoun'],
  },
  {
    id: 'gr-06-questions',
    orderNum: 6,
    category: 'Питання й структура',
    level: 'A2–B2',
    titleUk: '6. Питання: питальне слово + помічник + людина + дієслово',
    shortFormulaEn: 'Wh-word + do / does / did / is / are / was + person + base verb?',
    ruleSummaryUk:
      'Пряме англійське запитання обов’язково потребує допоміжного дієслова (do / does / did / is / are / was) перед підметом. У хвостикових питаннях (tag questions) повторюємо допоміжне дієслово й підмет (isn’t it?).',
    whyHardForUkrainiansUk:
      'В українській ми будуємо питання самою інтонацією без зміни порядку слів («Чому цей хлопець стріляє в нього?»). Через це випадає did / is / are, а після did помилково лишають V2 (did he went).',
    lifehackUk:
      'Уяви, що did — це магніт, який забирає на себе весь минулий час. Після did головне дієслово завжди повертається в чисту форму: did he go (не went), did she say (не said).',
    wrongRightPairs: [
      { wrong: 'Why this guy shooting him?', right: 'Why did this guy shoot him? / Why is this guy shooting him?' },
      { wrong: 'What the person I choose?', right: 'Which person would I choose?' },
      { wrong: "How it's going for you? (про минуле)", right: 'How was it for you?' },
      { wrong: 'Who do you think is winner?', right: 'Who do you think won?' },
      { wrong: "It's the same, isn't?", right: "It's the same, isn't it?", noteUk: 'у хвостику завжди лишається підмет it' },
    ],
    exercises: [
      {
        id: 'ex-06-1',
        type: 'fix',
        promptUk: 'Перетвори твердження «He took power.» на запитання, що починається з When:',
        questionEn: 'When ___?',
        correctAnswer: 'When did he take power?',
        acceptedAnswers: ['when did he take power'],
        explanationUk: 'Питання в Past Simple: When + did + he + take (базова форма, не took).',
      },
      {
        id: 'ex-06-2',
        type: 'fix',
        promptUk: 'Перетвори твердження «She was popular.» на запитання, що починається з Why:',
        questionEn: 'Why ___?',
        correctAnswer: 'Why was she popular?',
        acceptedAnswers: ['why was she popular'],
        explanationUk: 'Коли в реченні вже є was/were, саме воно виноситься перед підметом: Why was she popular?',
      },
      {
        id: 'ex-06-3',
        type: 'mcq',
        promptUk: 'Обери правильний хвостик (tag question):',
        questionEn: "The argument sounds convincing, _____?",
        options: ["isn't?", "doesn't it?", "isn't it?", "doesn't?"],
        correctAnswer: "doesn't it?",
        explanationUk: 'У реченні дієслово sounds (Present Simple), підмет argument (it) → хвостик doesn’t it?',
      },
    ],
    feedbackKeywords: ['question', 'did', "isn't it", 'auxiliary', 'питання'],
  },
  {
    id: 'gr-07-say-tell-ask',
    orderNum: 7,
    category: 'Прийменники й лексика B2→C1',
    level: 'B2',
    titleUk: '7. Різниця між say, tell (+ особа) і ask',
    shortFormulaEn: 'say (that)... · tell SOMEONE (that)... · ask (someone) if/what...',
    ruleSummaryUk:
      '«Say» передає самі слова або думку без обов’язкового слухача. «Tell» завжди вимагає вказати, кому саме ти це кажеш (tell me, told her). «Ask» використовуємо лише для запитань або прохань.',
    whyHardForUkrainiansUk:
      'Українські «сказати», «розказати», «попросити» часто перекривають одне одного в побуті, і слово ask помилково вживають там, де людина просто висловлює тезу або передає відповідь.',
    lifehackUk:
      'Якщо в тебе в голові немає знака питання (або прохання про дію) — це точно не «ask». А якщо після слова одразу йде «me / him / them» — обирай «tell», а не «say».',
    wrongRightPairs: [
      { wrong: "I don't want to ask that money is luck", right: "I don't want to say that money is luck" },
      { wrong: 'My father asked me, okay, I can help', right: 'My father told me he could help' },
      { wrong: 'She said me the truth', right: 'She told me the truth / She said the truth to me' },
    ],
    referenceTable: {
      titleUk: 'Точне розмежування say / tell / ask',
      headers: ['Слово', 'Схема вживання', 'Природний приклад'],
      rows: [
        ['say', 'висловити думку чи слова', "I'd say luck matters less than persistence."],
        ['tell + особа', 'передати інформацію комусь', 'My father told me to earn my own money.'],
        ['ask', 'поставити питання або попросити', 'I asked him if I could join the debate.'],
      ],
    },
    exercises: [
      {
        id: 'ex-07-1',
        type: 'mcq',
        promptUk: 'Яке дієслово точне в цьому реченні?',
        questionEn: 'The coach _____ us that clear examples win debates.',
        options: ['said', 'told', 'asked', 'spoke'],
        correctAnswer: 'told',
        explanationUk: 'Одразу після дієслова стоїть особа (us), тому потрібне told.',
      },
      {
        id: 'ex-07-2',
        type: 'mcq',
        promptUk: 'Як природно висловити власну оцінку в дебатах?',
        questionEn: "I'd _____ that preparation matters more than luck.",
        options: ['tell', 'ask', 'say', 'tell to you'],
        correctAnswer: 'say',
        explanationUk: 'Стала фраза для висловлення думки без слухача — I’d say (that)...',
      },
    ],
    feedbackKeywords: ['say', 'tell', 'ask', 'told'],
  },
  {
    id: 'gr-08-comparatives',
    orderNum: 8,
    category: 'Прийменники й лексика B2→C1',
    level: 'A2–B2',
    titleUk: '8. Порівняння: -er / -est або more / most, ніколи разом',
    shortFormulaEn: 'Short (1 syl): cheaper / the cheapest · Long (2–3+ syl): more / the most expensive',
    ruleSummaryUk:
      'Короткі прикметники утворюють ступені порівняння за допомогою -er / -est. Довгі — за допомогою more / most. Подвійне порівняння («more cheaper») — груба помилка. Перед найвищим ступенем (superlative) ставимо артикль «the» та іменник або контекст.',
    whyHardForUkrainiansUk:
      'Для підсилення хочеться додати слово «більш» перед уже зміненим словом (як «більш дешевший»), або забути артикль the у найвищому ступені.',
    lifehackUk:
      'Рахуй склади. Один склад → -er (cheap → cheaper). Три й більше складів → more (expensive → more expensive). Якщо вже є -er, слово more заборонене!',
    wrongRightPairs: [
      { wrong: 'more cheaper', right: 'cheaper' },
      { wrong: 'more hardest', right: 'harder / the hardest' },
      { wrong: 'the most small', right: 'the smallest' },
      { wrong: 'luckiest (окремо без іменника/the)', right: 'the luckiest person' },
    ],
    exercises: [
      {
        id: 'ex-08-1',
        type: 'fix',
        promptUk: 'Прибери зайве подвійне порівняння:',
        questionEn: 'This strategy is more cheaper and more effective.',
        correctAnswer: 'This strategy is cheaper and more effective.',
        acceptedAnswers: ['this strategy is cheaper and more effective'],
        explanationUk: 'Cheap має 1 склад → просто cheaper (без more). Effective довге → more effective.',
      },
      {
        id: 'ex-08-2',
        type: 'mcq',
        promptUk: 'Як правильно сказати «найменший ризик»?',
        questionEn: 'Обери правильний найвищий ступінь:',
        options: ['the most small risk', 'the smaller risk', 'the smallest risk', 'most smallest risk'],
        correctAnswer: 'the smallest risk',
        explanationUk: 'Small — короткий прикметник: the smallest.',
      },
    ],
    feedbackKeywords: ['more', 'cheaper', 'hardest', 'comparative', 'superlative'],
  },
  {
    id: 'gr-09-no-will-after-if',
    orderNum: 9,
    category: 'Дієслова й часи',
    level: 'B2',
    titleUk: '9. Жодного «will» після «if», «when», «before», «after», «as soon as»',
    shortFormulaEn: 'If / When / As soon as + Present Simple, ... will + base verb',
    ruleSummaryUk:
      'У частині речення з умовою або часом (після if, when, before, after, until, as soon as) про майбутнє говоримо через Present Simple. Слово «will» переносимо лише в головну частину речення.',
    whyHardForUkrainiansUk:
      'В українській ми вільно ставимо майбутній час в обох частинах: «Якщо я зроблю помилку (майб.) / Якщо ти тиснутимеш (майб.), я відповім». Тому рука сама тягнеться до «If I will...».',
    lifehackUk:
      'Запам’ятай бар’єр: слова if, when, before, after, as soon as не пускають will у свою половину речення. Тримай Present Simple після них і став will лише після коми.',
    wrongRightPairs: [
      { wrong: 'If I will make a mistake, correct me', right: 'If I make a mistake, correct me' },
      { wrong: 'If you will push me, I push back', right: "If you push me, I'll push back" },
      { wrong: 'When I will finish, I will call you', right: "When I finish, I'll call you" },
    ],
    exercises: [
      {
        id: 'ex-09-1',
        type: 'fix',
        promptUk: 'Виправ помилку з will у першому умовному реченні:',
        questionEn: 'If you will explain your point clearly, the jury will agree.',
        correctAnswer: 'If you explain your point clearly, the jury will agree.',
        acceptedAnswers: ['if you explain your point clearly, the jury will agree'],
        explanationUk: 'Після if вживаємо Present Simple (explain), а will залишаємо в другій частині.',
      },
      {
        id: 'ex-09-2',
        type: 'mcq',
        promptUk: 'Як правильно сказати «Щойно я закінчу, я тобі зателефоную»?',
        questionEn: 'Обери правильне речення:',
        options: [
          "As soon as I'll finish, I call you.",
          "As soon as I finish, I'll call you.",
          "As soon as I'll finish, I'll call you.",
          'As soon as I finished, I call you.',
        ],
        correctAnswer: "As soon as I finish, I'll call you.",
        explanationUk: 'Після as soon as — Present Simple (finish), в основній частині — will call.',
      },
    ],
    feedbackKeywords: ['if', 'will', 'conditional', 'when', 'as soon as'],
  },
  {
    id: 'gr-10-articles',
    orderNum: 10,
    category: 'Артиклі й іменники',
    level: 'B2',
    titleUk: '10. Артиклі: a / an, the або нульовий артикль',
    shortFormulaEn: 'a/an = один із багатьох · the = саме той конкретний · Ø = країни, міста, абстрактні ідеї загалом',
    ruleSummaryUk:
      '«A / an» ставимо перед злічуваним іменником в однині, коли згадуємо його вперше («один із»). «The» — коли і ти, і співрозмовник точно знаєте, про який предмет ідеться. Без артикля вживаємо більшість країн, міст та загальні поняття (Money, Grades, Education).',
    whyHardForUkrainiansUk:
      'В українській мові артиклів немає взагалі, тому це найдовша тема для автоматизації: хочеться або пропустити артикль перед одиничним предметом (It was defeat ✗), або поставити зайве the перед країною (in the France ✗).',
    lifehackUk:
      'Простий тест у голові: якщо можеш подумки підставити «отой самий / саме цей» — бери «the». Якщо «якийсь один» — бери «a / an». Якщо говориш про ідею чи країну загалом — артикль не потрібен.',
    wrongRightPairs: [
      { wrong: 'in the France', right: 'in France', noteUk: 'більшість країн — без артикля' },
      { wrong: 'joined to revolution', right: 'joined the revolution', noteUk: 'конкретна історична подія + join без to' },
      { wrong: 'It was defeat', right: 'It was a defeat / It was a mistake', noteUk: 'злічуваний іменник в однині не буває «голим»' },
    ],
    exercises: [
      {
        id: 'ex-10-1',
        type: 'mcq',
        promptUk: 'Обери правильний варіант з артиклями:',
        questionEn: 'She studied _____ law in _____ Norway and got _____ great internship.',
        options: ['the / the / a', '— / — / a', 'a / the / the', '— / a / —'],
        correctAnswer: '— / — / a',
        explanationUk: 'Law (загальна сфера) і Norway (країна) — без артикля; internship (злічувана однина вперше) — з a.',
      },
      {
        id: 'ex-10-2',
        type: 'fix',
        promptUk: 'Виправ 2 помилки в реченні (артикль перед країною і перед одниною):',
        questionEn: 'In the France, it was mistake to ignore voters.',
        correctAnswer: 'In France, it was a mistake to ignore voters.',
        acceptedAnswers: ['in france, it was a mistake to ignore voters'],
        explanationUk: 'France без the; mistake в однині обов’язково бере артикль a (a mistake).',
      },
    ],
    feedbackKeywords: ['article', 'a/an', 'the', 'france', 'артикль'],
  },
  {
    id: 'gr-11-present-perfect-vs-past',
    orderNum: 11,
    category: 'Дієслова й часи',
    level: 'B2',
    titleUk: '11. Present Perfect vs Past Simple: досвід чи точний час?',
    shortFormulaEn: 'Experience / Result now: have/has + V3 · Exact time in past: V2 (Past Simple)',
    ruleSummaryUk:
      'Використовуй Present Perfect (have/has + V3), коли важливий сам досвід у житті без точної дати або дія триває досі. Щойно називаєш конкретний момент у минулому (yesterday, in 2023, two days ago) — миттєво переходь на Past Simple.',
    whyHardForUkrainiansUk:
      'В українській є лише один минулий час, тому важко розділити «Я жила в Норвегії (як факт мого досвіду)» і «Я жила там у 2023 році».',
    lifehackUk:
      'Запитай себе: чи є в реченні відповідь на «КОЛИ?» (yesterday, last week, in 2023)? Якщо так — Past Simple. Якщо дата неважлива, а важливий сам факт «у мене вже є цей досвід / це досі триває» — Present Perfect.',
    wrongRightPairs: [
      { wrong: 'I have lived in Norway in 2023', right: 'I lived in Norway in 2023', noteUk: 'є точна дата in 2023 → Past Simple' },
      { wrong: 'I live in Paris for two years (досі там)', right: "I've lived in Paris for two years", noteUk: 'почалося в минулому й триває дотепер → Present Perfect' },
    ],
    referenceTable: {
      titleUk: 'Швидкий вибір часу',
      headers: ['Ситуація', 'Час', 'Приклад'],
      rows: [
        ['Життєвий досвід (без дати)', 'Present Perfect', "I've lived in Norway and France."],
        ['Триває дотепер (for / since)', 'Present Perfect', "I've studied English for years."],
        ['Точний час у минулому (in 2023 / yesterday)', 'Past Simple', 'I lived in Norway in 2023.'],
      ],
    },
    exercises: [
      {
        id: 'ex-11-1',
        type: 'mcq',
        promptUk: 'Обери правильний час, зважаючи на маркер in 2023:',
        questionEn: 'I _____ to Oslo in 2023.',
        options: ['have moved', 'moved', 'move', 'was move'],
        correctAnswer: 'moved',
        explanationUk: 'Є точна дата в минулому (in 2023), тому використовуємо Past Simple (moved).',
      },
      {
        id: 'ex-11-2',
        type: 'mcq',
        promptUk: 'Обери правильний час для дії, яка почалася давно і досі триває:',
        questionEn: 'She _____ as a screenwriter for four years.',
        options: ['worked (і досі працює)', 'has worked', 'works', 'is work'],
        correctAnswer: 'has worked',
        explanationUk: 'Дія триває дотепер (for four years) → Present Perfect (has worked).',
      },
    ],
    feedbackKeywords: ['present perfect', 'past simple', 'experience', 'have/has'],
  },
  {
    id: 'gr-12-fixed-prepositions',
    orderNum: 12,
    category: 'Прийменники й лексика B2→C1',
    level: 'B2',
    titleUk: '12. Дієслова та прикметники з фіксованими прийменниками',
    shortFormulaEn: 'wait for · depend on · listen to · good at · interested in · afraid of · enter Ø',
    ruleSummaryUk:
      'У багатьох англійських дієсловах і прикметниках прийменник не збігається з українським. Їх треба вчити як одне ціле слово-зв’язку.',
    whyHardForUkrainiansUk:
      'Ми кажемо «залежить ВІД» (тягне сказати depend from замість on), «боїться» без прийменника (забуваємо of у afraid of), або «увійти В кімнату» (ставимо зайве into після enter).',
    lifehackUk:
      'Приклеюй прийменник одразу до слова під час озвучки: не просто «depend», а «depend-ON»; не «enter into», а «enter-кімнату».',
    wrongRightPairs: [
      { wrong: 'depend from your parents', right: 'depend on your parents' },
      { wrong: 'good in coding', right: 'good at coding' },
      { wrong: 'enter into the room', right: 'enter the room', noteUk: 'enter не бере into!' },
      { wrong: 'listen me', right: 'listen to me' },
      { wrong: 'work like an HR', right: 'work as an HR specialist', noteUk: 'професія / роль = as' },
    ],
    referenceTable: {
      titleUk: 'Обов’язкові пари дієслів і прикметників із прийменниками',
      headers: ['Пара', 'Приклад у реченні'],
      rows: [
        ['wait for', "I'm waiting for the debate."],
        ['depend on', 'It depends on your parents.'],
        ['listen to', 'Listen to me carefully.'],
        ['good at', "She's good at coding."],
        ['interested in', "I'm interested in psychology."],
        ['afraid of', 'Children are afraid of failing.'],
        ['buy something for someone', 'I bought it for my sister.'],
        ['close to', "She's close to her sister."],
        ['work as (a role)', 'I worked as an HR specialist.'],
        ['enter (без прийменника)', 'Enter the room.'],
      ],
    },
    exercises: [
      {
        id: 'ex-12-1',
        type: 'mcq',
        promptUk: 'Обери правильний прийменник після дієслова depend:',
        questionEn: 'Our final decision depends _____ the evidence we find.',
        options: ['from', 'of', 'on', 'at'],
        correctAnswer: 'on',
        explanationUk: 'Правильна зв’язка лише depend on (або rely on).',
      },
      {
        id: 'ex-12-2',
        type: 'fix',
        promptUk: 'Виправ два неправильні прийменники:',
        questionEn: 'When she entered into the studio, she said she is good in storytelling.',
        correctAnswer: 'When she entered the studio, she said she is good at storytelling.',
        acceptedAnswers: [
          'when she entered the studio, she said she is good at storytelling',
          'when she entered the studio, she said she was good at storytelling',
        ],
        explanationUk: 'Enter вживається без прийменника (enter the studio), а здібності передає пара good at.',
      },
    ],
    feedbackKeywords: ['preposition', 'depend on', 'rely on', 'wait for', 'enter', 'good at'],
  },

  // ---------------- EXTRA B2 -> C1 MODULES ("БАГАТО, ЩОБ ВИВЧИТИ ЩЕ БІЛЬШЕ") ----------------
  {
    id: 'gr-13-uncountable-and-criteria',
    orderNum: 13,
    category: 'Артиклі й іменники',
    level: 'B2→C1',
    titleUk: '13. Підступні незлічувані іменники та слово «criteria»',
    shortFormulaEn: 'advice / information / feedback / progress / research (Ø -s, singular) · criterion → criteria',
    ruleSummaryUk:
      'Слова advice, information, feedback, knowledge, progress, research, work, money в англійській НЕ мають множини (-s) і не беруть артикль a/an. А слово criteria — це вже множина від criterion.',
    whyHardForUkrainiansUk:
      'В українській ми легко кажемо «два хороших фідбеки», «багато порад», «ця критерія». У результаті з’являються помилкові *advices*, *informations*, *a feedback*, *criterias*.',
    lifehackUk:
      'Якщо хочеш порахувати пораду чи новину, додай прокладку «a piece of»: a piece of advice, a piece of feedback. І запам’ятай: «criteria» вже закінчується на -a, як множина — ніякого -s зверху (many criteria, one criterion).',
    wrongRightPairs: [
      { wrong: 'give me an advice / advices', right: 'give me advice / a piece of advice' },
      { wrong: 'one criterias / those criterias', right: 'one criterion / those criteria' },
      { wrong: 'a useful feedback', right: 'useful feedback / helpful feedback' },
      { wrong: 'Informations are outdated', right: 'The information is outdated' },
    ],
    exercises: [
      {
        id: 'ex-13-1',
        type: 'mcq',
        promptUk: 'Як правильно сказати «Ці критерії несправедливі»?',
        questionEn: 'Обери граматично точне речення B2→C1:',
        options: [
          'These criterias are unfair.',
          'This criteria are unfair.',
          'These criteria are unfair.',
          'Those criterion are unfair.',
        ],
        correctAnswer: 'These criteria are unfair.',
        explanationUk: 'Criteria — це вже множина (тому these + are, без -s). Однина — this criterion is.',
      },
      {
        id: 'ex-13-2',
        type: 'fix',
        promptUk: 'Виправ типові помилки з незлічуваними словами:',
        questionEn: 'She gave me a really helpful feedback and two good advices.',
        correctAnswer: 'She gave me really helpful feedback and two pieces of good advice.',
        acceptedAnswers: [
          'she gave me really helpful feedback and two pieces of good advice',
          'she gave me helpful feedback and good advice',
        ],
        explanationUk: 'Feedback і advice незлічувані: без a та без -s.',
      },
    ],
    feedbackKeywords: ['criteria', 'criterion', 'feedback', 'advice', 'uncountable'],
  },
  {
    id: 'gr-14-fewer-less-quantifiers',
    orderNum: 14,
    category: 'Артиклі й іменники',
    level: 'B2→C1',
    titleUk: '14. Fewer vs Less · A number of vs The amount of',
    shortFormulaEn: 'fewer + countable plural (mistakes, grades) · less + uncountable (stress, time)',
    ruleSummaryUk:
      '«Fewer» (менше) і «a number of» (кілька/низка) вживаємо зі словами, які можна порахувати поштучно в множині. «Less» і «an amount of» — з тим, що не рахується поштучно (час, стрес, мотивація, тиск).',
    whyHardForUkrainiansUk:
      'Одне українське слово «менше» підходить для всього: «менше оцінок» і «менше стресу». Через це в англійській майже завжди ставлять less замість fewer.',
    lifehackUk:
      'Перевіряй останню літеру слова: якщо бачиш множину на -s (grades, students, mistakes) — бери FEWER (бо можеш порахувати на пальцях). Немає -s (pressure, time, money) — бери LESS.',
    wrongRightPairs: [
      { wrong: 'less students / less mistakes', right: 'fewer students / fewer mistakes' },
      { wrong: 'big amount of people', right: 'a large number of people' },
      { wrong: 'fewer stress', right: 'less stress' },
    ],
    exercises: [
      {
        id: 'ex-14-1',
        type: 'mcq',
        promptUk: 'Обери точну пару для дебатів про освіту:',
        questionEn: 'Without rankings, students feel _____ anxiety and make _____ careless mistakes.',
        options: ['fewer / less', 'less / fewer', 'less / less', 'fewer / fewer'],
        correctAnswer: 'less / fewer',
        explanationUk: 'Anxiety незлічуване → less anxiety; mistakes у множині злічувані → fewer mistakes.',
      },
    ],
    feedbackKeywords: ['fewer', 'less', 'amount', 'number of'],
  },
  {
    id: 'gr-15-confused-verbs-b2-c1',
    orderNum: 15,
    category: 'Прийменники й лексика B2→C1',
    level: 'B2→C1',
    titleUk: '15. Точний вибір дієслів й іменників: abolish vs eradicate · improve vs upgrade',
    shortFormulaEn: 'abolish a system/grades · eradicate a disease · improve a skill · upgrade tech/gear',
    ruleSummaryUk:
      'На рівні B2→C1 точність залежить від того, з яким іменником поєднується слово. Системи, закони й правила ми «abolish» (скасовуємо), хвороби/бідність — «eradicate» (викорінюємо). Навички, здоров’я, якість — «improve», а техніку/софт/тариф — «upgrade». Комісію у школі чи парламенті називаємо «committee», а відсоток з продажів — «commission».',
    whyHardForUkrainiansUk:
      'У перекладі схожі слова виглядають синонімами («усунути», «покращити», «комісія»), але в англійській їхні контексти жорстко розділені.',
    lifehackUk:
      'Запам’ятай асоціації: ERadicate = як лікування хвороби (disease, poverty). ABolish = скасувати офіційний порядок (grades, law). UPgrade = оновити девайс або статус (laptop, ticket); IMprove = прокачати себе або ситуацію (skills, writing).',
    wrongRightPairs: [
      { wrong: 'eradicate grades', right: 'abolish / eliminate grades', noteUk: 'eradicate — про хвороби чи бідність' },
      { wrong: 'upgrade my speaking skills', right: 'improve / sharpen my speaking skills', noteUk: 'upgrade — для техніки й тарифів' },
      { wrong: 'relay on parents', right: 'rely on parents', noteUk: 'rely = покладатися; relay = передавати естафету' },
      { wrong: 'a school commission', right: 'a school committee / board', noteUk: 'commission — про виплати або держзамовлення' },
    ],
    exercises: [
      {
        id: 'ex-15-1',
        type: 'mcq',
        promptUk: 'Яке дієслово природно звучить зі словами «letter grades» у дебатах?',
        questionEn: 'Some reformers propose to _____ letter grades altogether.',
        options: ['eradicate', 'abolish', 'upgrade', 'relay'],
        correctAnswer: 'abolish',
        explanationUk: 'Офіційні системи, правила чи оцінювання скасовують словом abolish або phase out.',
      },
      {
        id: 'ex-15-2',
        type: 'mcq',
        promptUk: 'Обери правильну пару слів:',
        questionEn: 'You can _____ your laptop, but you _____ your argumentative skills.',
        options: ['improve / upgrade', 'upgrade / improve', 'rely / relay', 'abolish / eradicate'],
        correctAnswer: 'upgrade / improve',
        explanationUk: 'Техніку — upgrade, навички — improve.',
      },
    ],
    feedbackKeywords: ['abolish', 'eradicate', 'improve', 'upgrade', 'committee', 'commission', 'rely', 'relay'],
  },
  {
    id: 'gr-16-indirect-questions',
    orderNum: 16,
    category: 'Питання й структура',
    level: 'B2→C1',
    titleUk: '16. Непрямі (ввічливі) запитання: прямий порядок слів!',
    shortFormulaEn: 'Could you tell me + wh-word + SUBJECT + VERB? (без do/does/did)',
    ruleSummaryUk:
      'Коли питання починається ввічливою рамкою (Could you tell me..., Do you know..., I wonder..., Have you considered...), друга частина має ПРЯМИЙ порядок слів, як у звичайному реченні, без винесення do / does / did.',
    whyHardForUkrainiansUk:
      'Щойно вивчивши, що в питанні треба do/did перед підметом, мозок ставить його всюди, і виходить подвійне питання: *Do you know where did she go?* ✗.',
    lifehackUk:
      'У непрямому питанні перша частина («Do you know...?») вже забрала на себе всю «питальність». Тому після what / where / why / whether став звичайне речення: «...where she went».',
    wrongRightPairs: [
      { wrong: 'Could you tell me where does she live?', right: 'Could you tell me where she lives?' },
      { wrong: 'Do you know why did grades disappear?', right: 'Do you know why grades disappeared?' },
      { wrong: 'I wonder what is this based on?', right: 'I wonder what this is based on.' },
    ],
    exercises: [
      {
        id: 'ex-16-1',
        type: 'fix',
        promptUk: 'Виправ порядок слів у непрямому питанні:',
        questionEn: 'Could you tell me why did the committee reject this proposal?',
        correctAnswer: 'Could you tell me why the committee rejected this proposal?',
        acceptedAnswers: ['could you tell me why the committee rejected this proposal'],
        explanationUk: 'Після Could you tell me прибираємо did і ставимо дієслово в минулому часі після підмета: why the committee rejected.',
      },
      {
        id: 'ex-16-2',
        type: 'mcq',
        promptUk: 'Обери правильне ввічливе запитання:',
        questionEn: 'Чи не підкажеш, на чому ґрунтується цей висновок?',
        options: [
          'Do you know what is this conclusion based on?',
          'Do you know what this conclusion is based on?',
          'Do you know on what does this conclusion base?',
          'Do you know what this conclusion based on?',
        ],
        correctAnswer: 'Do you know what this conclusion is based on?',
        explanationUk: 'Прямий порядок слів: what + this conclusion + is based on.',
      },
    ],
    feedbackKeywords: ['indirect', 'do you know', 'could you tell me', 'непряме'],
  },
  {
    id: 'gr-17-gerund-vs-infinitive',
    orderNum: 17,
    category: 'Дієслова й часи',
    level: 'B2→C1',
    titleUk: '17. Герундій (-ing) vs Інфінітив (to + V)',
    shortFormulaEn: 'suggest / avoid / enjoy / consider / look forward to + V-ing · decide / manage / afford / fail + to V',
    ruleSummaryUk:
      'Частина дієслів і всі фрази з прийменником (including «look forward to», «be used to», «instead of») вимагають форми на -ing. Інші дієслова наміру чи планування вимагають інфінітиву з «to».',
    whyHardForUkrainiansUk:
      'В українській ми завжди кажемо інфінітив: «пропоную ПІТИ» (*suggest to go* ✗), «чекаю з нетерпінням НА ЗУСТРІЧ» (*look forward to meet* ✗).',
    lifehackUk:
      'Після БУДЬ-ЯКОГО прийменника (about, of, in, without, instead of, та навіть у сталій фразі look forward TO) майже завжди йде -ing! А «suggest / recommend» також тягнуть -ing (suggest changing, NOT suggest to change).',
    wrongRightPairs: [
      { wrong: 'I suggest to rewrite this scene', right: 'I suggest rewriting this scene' },
      { wrong: 'I look forward to hear from you', right: 'I look forward to hearing from you', noteUk: 'to тут прийменник → -ing' },
      { wrong: 'Before to start, think carefully', right: 'Before starting, think carefully' },
    ],
    exercises: [
      {
        id: 'ex-17-1',
        type: 'mcq',
        promptUk: 'Обери правильну форму після suggest:',
        questionEn: 'The editor suggested _____ the opening scene.',
        options: ['to cut', 'cutting', 'cut', 'to cutting'],
        correctAnswer: 'cutting',
        explanationUk: 'Дієслово suggest не вживається з to + V; правильна форма — suggest + V-ing (cutting).',
      },
      {
        id: 'ex-17-2',
        type: 'fix',
        promptUk: 'Виправ помилку після прийменника:',
        questionEn: 'We look forward to debate this topic instead of to memorize rules.',
        correctAnswer: 'We look forward to debating this topic instead of memorizing rules.',
        acceptedAnswers: ['we look forward to debating this topic instead of memorizing rules'],
        explanationUk: 'І після look forward to, і після instead of потрібен герундій (-ing).',
      },
    ],
    feedbackKeywords: ['suggest', 'gerund', 'infinitive', 'look forward', '-ing'],
  },
  {
    id: 'gr-18-modals-past-certainty',
    orderNum: 18,
    category: 'Дієслова й часи',
    level: 'B2→C1',
    titleUk: '18. Модальні конструкції про минуле та впевненість (must have / should have)',
    shortFormulaEn: 'must have V3 (точно так було) · can’t have V3 (не могло бути) · should have V3 (варто було, але ні)',
    ruleSummaryUk:
      'Щоб оцінити подію в минулому на рівні B2→C1, після модального дієслова ставимо have + V3: must have + V3 (майже 100% припущення), might/could have + V3 (можливо), should have + V3 (жаль або критика: варто було зробити інакше).',
    whyHardForUkrainiansUk:
      'Хочеться перекласти дослівно: «Він мав би сказати» як *He had to say*, хоча для жалю про невиконане правильне саме *He should have said*.',
    lifehackUk:
      'Зустрів «had to» — це просто факт змушеності в минулому («мусив і зробив»). А «should have + V3» — це емоція жалю або поради заднім числом («треба було б, але не зробив»).',
    wrongRightPairs: [
      { wrong: 'You had to tell me earlier! (докір)', right: 'You should have told me earlier!' },
      { wrong: 'She must forgot about the deadline', right: 'She must have forgotten about the deadline' },
    ],
    exercises: [
      {
        id: 'ex-18-1',
        type: 'mcq',
        promptUk: 'Вислови впевнений здогад про минулу подію:',
        questionEn: 'The director looks exhausted; the shoot _____ over twelve hours.',
        options: ['must last', 'must have lasted', 'should last', 'had to lasted'],
        correctAnswer: 'must have lasted',
        explanationUk: 'Припущення про минуле з високою впевненістю → must have + V3.',
      },
    ],
    feedbackKeywords: ['should have', 'must have', 'modal', 'might'],
  },
  {
    id: 'gr-19-passive-causative',
    orderNum: 19,
    category: 'Питання й структура',
    level: 'B2→C1',
    titleUk: '19. Пасивний стан і каузатив (be + V3 · have something done)',
    shortFormulaEn: 'be + V3 (grades were cancelled) · have/get + object + V3 (отримати послугу)',
    ruleSummaryUk:
      'Пасивний стан показує дію, де важливіший результат або об’єкт, а не виконавець: Grades were cancelled. Конструкція «have something done» означає, що роботу для тебе виконали інші люди (I had my script reviewed).',
    whyHardForUkrainiansUk:
      'В українській ми кажемо «Я перевірила свій сценарій у редактора», а в англійській «I checked my script» означає, що ти перевіряла його сама. Щоб показати роботу фахівця, потрібне I had my script reviewed.',
    lifehackUk:
      'Пам’ятай просте рівняння пасиву: форма TO BE + третя колонка дієслова (V3). У минулому для множини (grades, results, scripts) завжди WERE + V3, а не WAS!',
    wrongRightPairs: [
      { wrong: 'The script was write in three days', right: 'The script was written in three days' },
      { wrong: 'Grades was cancelled last year', right: 'Grades were cancelled last year' },
      { wrong: 'I cut my hair yesterday (у перукаря)', right: 'I had my hair cut yesterday' },
    ],
    exercises: [
      {
        id: 'ex-19-1',
        type: 'mcq',
        promptUk: 'Як правильно сказати «Мені вичитав сценарій професійний редактор»?',
        questionEn: 'Обери природний варіант C1:',
        options: [
          'I proofread my script by a professional.',
          'I had my script proofread by a professional.',
          'I got proofread my script.',
          'My script had proofread.',
        ],
        correctAnswer: 'I had my script proofread by a professional.',
        explanationUk: 'Каузатив: have/get + об’єкт (my script) + V3 (proofread).',
      },
    ],
    feedbackKeywords: ['passive', 'were cancelled', 'be based on', 'causative'],
  },
  {
    id: 'gr-20-relative-clauses',
    orderNum: 20,
    category: 'Питання й структура',
    level: 'B2→C1',
    titleUk: '20. Означальні речення: who / which / that / whose (і без зайвого займенника!)',
    shortFormulaEn: 'a system that singles people out · an author whose work... · (NO extra "it/them" at the end)',
    ruleSummaryUk:
      'Для людей використовуємо who / that, для речей та систем — which / that, для належності («чий/чия») — whose. Якщо інформація додаткова вставна — виділяємо комами й не ставимо that після коми.',
    whyHardForUkrainiansUk:
      'Найчастіша помилка: дублювання об’єкта в кінці речення («людина, яку я зустрів її» → *the person whom I met him* ✗) або плутанина who’s (хто є) з whose (чий).',
    lifehackUk:
      'Слово «that / which» вже замінило «it» або «him» усередині підрядного речення — тому в кінці НЕ додавай зайве it / him! І перевіряй: who’s = who is, whose = чий.',
    wrongRightPairs: [
      { wrong: 'the system that I rely on it', right: 'the system that I rely on' },
      { wrong: "a writer who's dialogue feels natural", right: 'a writer whose dialogue feels natural' },
      { wrong: 'The film, that won an award, was bold', right: 'The film, which won an award, was bold', noteUk: 'після коми не ставимо that' },
    ],
    exercises: [
      {
        id: 'ex-20-1',
        type: 'fix',
        promptUk: 'Прибери зайвий займенник у кінці означального речення:',
        questionEn: 'That is the debate topic that everyone is talking about it.',
        correctAnswer: 'That is the debate topic that everyone is talking about.',
        acceptedAnswers: [
          'that is the debate topic that everyone is talking about',
          'that is the debate topic everyone is talking about',
        ],
        explanationUk: 'Сполучне слово that уже замінює об’єкт, тому it у кінці зайве.',
      },
    ],
    feedbackKeywords: ['relative', 'which', 'whose', 'single out', 'that'],
  },
  {
    id: 'gr-21-conditionals-2-3',
    orderNum: 21,
    category: 'Дієслова й часи',
    level: 'B2→C1',
    titleUk: '21. Умовні речення 2-го і 3-го типів (гіпотези про теперішнє й минуле)',
    shortFormulaEn: '2nd (уявне зараз): If + Past Simple (were), ... would + V · 3rd (минуле): If + had V3, ... would have V3',
    ruleSummaryUk:
      '2-й тип описує уявні ситуації зараз або в майбутньому («Якби оцінки скасували зараз, студенти б менше тривожилися»). 3-й тип описує те, що вже не змінити в минулому («Якби я підготувалася вчора...»).',
    whyHardForUkrainiansUk:
      'У 2-му і 3-му типах у нашій мові «би» стоїть в обох частинах, через що часто пишуть *If I would have...* ✗.',
    lifehackUk:
      'Золоте правило всіх типів Conditionals: у частині з «IF» ніколи немає ні «will», ні «would». «Would» живе виключно по інший бік коми!',
    wrongRightPairs: [
      { wrong: 'If I would have more time, I would write daily', right: 'If I had more time, I would write daily' },
      { wrong: 'If she prepared earlier, she would have won', right: 'If she had prepared earlier, she would have won' },
    ],
    exercises: [
      {
        id: 'ex-21-1',
        type: 'mcq',
        promptUk: 'Побудуй правильне гіпотетичне речення про теперішню систему освіти:',
        questionEn: 'If schools _____ letter grades, students _____ more on real curiosity.',
        options: [
          'would abolish / focus',
          'abolished / would focus',
          'abolish / would focus',
          'had abolished / will focus',
        ],
        correctAnswer: 'abolished / would focus',
        explanationUk: '2-й умовний тип (гіпотеза зараз): If + Past Simple (abolished), ... would + V (would focus).',
      },
    ],
    feedbackKeywords: ['would', 'second conditional', 'third conditional', 'if i had'],
  },
  {
    id: 'gr-22-c1-emphasis-inversion',
    orderNum: 22,
    category: 'Питання й структура',
    level: 'B2→C1',
    titleUk: '22. Підсилення та інверсія C1 для сильних аргументів у дебатах',
    shortFormulaEn: 'Not only + aux + subject + verb · What really matters is... · Never have I seen...',
    ruleSummaryUk:
      'Для переконливого виступу на рівні C1 використовують розщеплені речення (What matters is..., It is X that...) та заперечну інверсію на початку речення (Not only does it..., Rarely do we...). Після заперечного виразу на старті порядок слів стає як у питанні!',
    whyHardForUkrainiansUk:
      'Навіть знаючи фразу «Not only...», українці ставлять прямий порядок слів (*Not only it reduces stress* ✗ замість *Not only does it reduce stress*).',
    lifehackUk:
      'Побачила заперечення чи обмеження на самому початку речення (Not only, Never, Rarely, Little) — вважай, що це тривожна кнопка, яка вимагає інверсії: став do/does/did/have перед підметом, ніби це запитання.',
    wrongRightPairs: [
      { wrong: 'Not only grades create stress, but also limit creativity', right: 'Not only do grades create stress, but they also limit creativity' },
      { wrong: 'That what I want to say is...', right: 'What I really want to emphasize is...' },
    ],
    exercises: [
      {
        id: 'ex-22-1',
        type: 'mcq',
        promptUk: 'Обери речення рівня C1 з правильною інверсією після Not only:',
        questionEn: 'Як правильно підсилити аргумент у фінальній промові?',
        options: [
          'Not only this policy helps learners, but also teachers.',
          'Not only does this policy help learners, but it also supports teachers.',
          'Not only helps this policy learners, but also teachers.',
          'Not only is this policy help learners, but also teachers.',
        ],
        correctAnswer: 'Not only does this policy help learners, but it also supports teachers.',
        explanationUk: 'Після Not only на старті обов’язкова інверсія: does + підмет (this policy) + базова форма дієслова (help).',
      },
    ],
    feedbackKeywords: ['not only', 'inversion', 'c1', 'what matters', 'emphasis'],
  },
];

export const DEFAULT_DEVELOPER_PROPOSALS: Array<{
  title: string;
  category: string;
  details: string;
  source: string;
  status: 'pending' | 'done';
}> = [
  {
    title: 'Блок правил і тренажерів на артиклі (a / an / the / Ø з країнами й загальними поняттями)',
    category: 'Граматика',
    details: 'За новою граматикою: розрізнення "in France" vs "joined the revolution" vs "a mistake".',
    source: 'grammar_guide',
    status: 'done',
  },
  {
    title: 'Тренажер збереження Past Simple у розповіді історій та 12 неправильних дієслів',
    category: 'Граматика',
    details: 'Практика суцільних історій у минулому без зісковзування в теперішній час + таблиця V1→V2.',
    source: 'grammar_guide',
    status: 'done',
  },
  {
    title: 'Блок відпрацювання «to be» і перевірки «not» (I am not sure / grades were cancelled)',
    category: 'Фідбек репетитора',
    details: 'Прибирає типові пропуски am/is/are/were та плутанину "I can sure" → "I’m not sure".',
    source: 'tutor_feedback',
    status: 'done',
  },
  {
    title: 'Модуль точних пар дієслів із фідбеку (abolish vs eradicate · improve vs upgrade · rely on vs relay)',
    category: 'Лексика B2→C1',
    details: 'Контрастні вправи за таблицею Words used incorrectly з фідбеку репетитора.',
    source: 'tutor_feedback',
    status: 'done',
  },
  {
    title: 'Тренажер фіксованих прийменників після дієслів (depend on / wait for / good at / enter Ø)',
    category: 'Граматика',
    details: 'Спільне вивчення дієслово+прийменник як єдиної фрази + швидкі тести на помилки.',
    source: 'grammar_guide',
    status: 'done',
  },
  {
    title: 'Генератор тижневих правил автоматично з останнього .md-фідбеку репетитора',
    category: 'Функціонал',
    details: 'Автоматичне підтягування нових правил із фідбеку прямо в розділ «Тема тижня» та «Граматика».',
    source: 'tutor_feedback',
    status: 'done',
  },
];

export function matchGrammarRulesForTutorFeedback(
  feedbacks: TutorFeedbackItem[]
): GrammarRuleModule[] {
  if (!feedbacks || feedbacks.length === 0) return [];
  const corpusParts: string[] = [];
  for (const fb of feedbacks.slice(0, 3)) {
    corpusParts.push(fb.nextLessonTopicUk || '');
    corpusParts.push(fb.summaryUk || '');
    for (const gf of fb.grammarFocusJson || []) corpusParts.push(gf);
    for (const rec of fb.recommendationsJson || []) corpusParts.push(rec);
    for (const r of fb.rulesJson || []) {
      corpusParts.push(`${r.titleUk} ${r.wrongEn} ${r.betterEn} ${r.ruleUk} ${r.drillEn}`);
    }
    for (const w of fb.wordsToAddJson || []) {
      corpusParts.push(`${w.en} ${w.reasonUk || ''}`);
    }
  }
  const corpus = corpusParts.join(' ').toLowerCase();

  return DETAILED_GRAMMAR_RULES.filter((rule) => {
    const kws = rule.feedbackKeywords || [];
    return kws.some((kw) => corpus.includes(kw.toLowerCase()));
  });
}

export function extractDeveloperProposalTitlesFromFeedback(params: {
  nextLessonTopicUk?: string;
  grammarFocus: string[];
  rules: Array<{ titleUk: string; wrongEn: string; betterEn: string; ruleUk: string }>;
}): Array<{ title: string; category: string; details: string }> {
  const candidates: Array<{ title: string; category: string; details: string }> = [];
  for (const gf of params.grammarFocus || []) {
    const clean = gf.trim().replace(/\.+$/, '');
    if (clean.length >= 4) {
      candidates.push({
        title: `Правило та дрил: ${clean}`,
        category: 'Фідбек репетитора',
        details: params.nextLessonTopicUk
          ? `Виявлено у фідбеку (${params.nextLessonTopicUk})`
          : 'Додано автоматично з аналізу фідбеку репетитора',
      });
    }
  }
  for (const r of params.rules || []) {
    const cleanTitle = (r.titleUk || '').trim();
    if (!cleanTitle) continue;
    if (r.wrongEn && r.wrongEn !== '—' && r.betterEn && r.betterEn !== '—') {
      candidates.push({
        title: `Блок виправлення: ${r.wrongEn} → ${r.betterEn}`,
        category: 'Фідбек репетитора',
        details: r.ruleUk || cleanTitle,
      });
    }
  }
  return candidates;
}
