export interface GrammarDrillItem {
  id: string;
  focusTag: 'Мікс часів' | 'Прийменники' | 'Артиклі' | 'Запитання' | 'B2→C1 Стиль';
  promptUk: string;
  sentenceWithGapEn: string;
  options: string[];
  correctAnswer: string;
  explanationUk: string;
}

export interface WeeklyLessonContent {
  orderNum: number;
  level: 'B2' | 'B2→C1' | 'C1';
  topicUk: string;
  grammarTopicUk: string;
  grammarExplanationUk: string;
  focusArea: 'tenses' | 'prepositions' | 'articles' | 'questions' | 'synthesis';
  examplesJson: Array<{ en: string; uk: string }>;
  targetWordsJson: Array<{ en: string; uk: string; ipa: string; partOfSpeech: string }>;
  drills: GrammarDrillItem[];
  speakingPromptUk: string;
  isCheckpoint: boolean;
}

export const WEEKLY_B2_C1_LESSONS: WeeklyLessonContent[] = [
  {
    orderNum: 1,
    level: 'B2→C1',
    topicUk: 'Тиждень 1 · Мікс часів: минуле й майбутнє в теперішньому і навпаки',
    grammarTopicUk: 'Historic Present, Future in the Past та перемикання часових планів',
    grammarExplanationUk:
      'На рівні B2–C1 важливо вільно поєднувати часові рамки в одному складному реченні: 1) Коли ми описуємо минулі події жваво або переказуємо сюжет фільму/статті в теперішньому часі (Historic Present), очікування майбутнього передаємо через Present/Future, а відступи назад — через Present Perfect або Past. 2) Коли головна точка в минулому, а ми згадуємо тодішнє майбутнє, використовуємо Future in the Past (was/were going to, would + V, was about to). 3) У живій розповіді не змішуй часові якорі хаотично: головний якір тримає всю сцену, а зсув часу сигналізує перехід до причини чи прогнозу.',
    focusArea: 'tenses',
    examplesJson: [
      {
        en: 'She walks into the room convinced she will finally get an answer, only to realize he has already left.',
        uk: 'Вона заходить у кімнату впевнена, що нарешті отримає відповідь, але усвідомлює, що він уже пішов (минуле й майбутнє всередині теперішньої розповіді).',
      },
      {
        en: 'Back in 2022, nobody suspected that the decision we were making then would reshape how we work today.',
        uk: 'Ще у 2022 році ніхто не підозрював, що рішення, яке ми тоді ухвалювали, змінить те, як ми працюємо сьогодні.',
      },
      {
        en: 'Had I known what the debate was going to turn into, I would be phrasing my opening thesis differently right now.',
        uk: 'Якби я знала, на що перетвориться та дискусія, я б зараз інакше формулювала свою вступну тезу.',
      },
    ],
    targetWordsJson: [
      { en: 'in hindsight', uk: 'озираючись назад, заднім числом', ipa: '/ɪn ˈhaɪndsaɪt/', partOfSpeech: 'сталий вираз' },
      { en: 'unfold', uk: 'розгортатися (про події)', ipa: '/ʌnˈfoʊld/', partOfSpeech: 'дієслово' },
      { en: 'foreshadow', uk: 'передвіщати, натякати наперед', ipa: '/fɔːrˈʃædoʊ/', partOfSpeech: 'дієслово' },
      { en: 'pivotal', uk: 'переломний, ключовий', ipa: '/ˈpɪvətl/', partOfSpeech: 'прикметник' },
    ],
    drills: [
      {
        id: 'w1d1',
        focusTag: 'Мікс часів',
        promptUk: 'Передай тодішнє майбутнє з позиції минулого (Future in the Past):',
        sentenceWithGapEn: 'When we met in September, I had no idea that six months later we ___ the entire project from scratch.',
        options: ['would be rebuilding', 'will rebuild', 'rebuild', 'have rebuilt'],
        correctAnswer: 'would be rebuilding',
        explanationUk: 'Головний якір у минулому (met, had no idea), тому майбутня тривала дія відносно того моменту передається через would be + V-ing.',
      },
      {
        id: 'w1d2',
        focusTag: 'Мікс часів',
        promptUk: 'Узгодь передісторію всередині розповіді в теперішньому часі (Historic Present):',
        sentenceWithGapEn: 'In the opening scene, the protagonist opens the drawer and discovers that someone ___ her notebook.',
        options: ['has already read', 'had been reading', 'will read', 'is read'],
        correctAnswer: 'has already read',
        explanationUk: 'Коли сама сцена подається в Present Simple (opens, discovers), дія, що передувала цьому моменту, логічно стоїть у Present Perfect (has already read).',
      },
      {
        id: 'w1d3',
        focusTag: 'Мікс часів',
        promptUk: 'Поєднай минулу нереальну умову з теперішнім наслідком (Mixed Conditional):',
        sentenceWithGapEn: 'If she ___ that fellowship two years ago, she wouldn’t be hesitating about the move now.',
        options: ['had accepted', 'accepted', 'would accept', 'has accepted'],
        correctAnswer: 'had accepted',
        explanationUk: 'Умова стосується минулого (two years ago → Past Perfect: had accepted), а наслідок — теперішнього моменту (now → wouldn’t be hesitating).',
      },
    ],
    speakingPromptUk:
      'Розкажи вголос історію про рішення з минулого, яке змінило твоє теперішнє, а потім перекажи сюжет улюбленої сцени фільму в Historic Present.',
    isCheckpoint: false,
  },
  {
    orderNum: 2,
    level: 'B2→C1',
    topicUk: 'Тиждень 2 · Прийменники B2→C1: залежні та абстрактні конструкції',
    grammarTopicUk: 'Dependent Prepositions & Abstract Prepositional Phrases',
    grammarExplanationUk:
      'На рівні B2–C1 помилки найчастіше трапляються не в базових in/on/at, а в залежних прийменниках після дієслів і прикметників (comply with, attribute to, susceptible to, at odds with) та сталих прийменникових зв’язках (by virtue of, in light of, on the brink of, with a view to + -ing). Звертай увагу на логіку керування: to може бути не часткою інфінітива, а прийменником, після якого обов’язково йде герундій (-ing): look forward to hearing, object to changing, with a view to improving.',
    focusArea: 'prepositions',
    examplesJson: [
      {
        en: 'Her argument was largely at odds with the evidence presented in the article.',
        uk: 'Її аргумент значною мірою суперечив доказам, наведеним у статті.',
      },
      {
        en: 'They redesigned the curriculum with a view to bridging the gap between B2 fluency and C1 precision.',
        uk: 'Вони переробили програму з метою подолати розрив між вільністю рівня B2 і точністю C1.',
      },
      {
        en: 'We are prone to mistaking confidence for accuracy unless we pause to question our assumptions.',
        uk: 'Ми схильні плутати впевненість із точністю, якщо не зупиняємося поставити під сумнів власні припущення.',
      },
    ],
    targetWordsJson: [
      { en: 'at odds with', uk: 'у суперечності з, не узгоджується з', ipa: '/æt ɒdz wɪð/', partOfSpeech: 'сталий вираз' },
      { en: 'immune to', uk: 'несприйнятливий до, захищений від', ipa: '/ɪˈmjuːn tuː/', partOfSpeech: 'прикметник' },
      { en: 'stem from', uk: 'походити з, бути наслідком', ipa: '/stem frʌm/', partOfSpeech: 'дієслово' },
      { en: 'by virtue of', uk: 'завдяки, в силу чогось', ipa: '/baɪ ˈvɜːrtʃuː əv/', partOfSpeech: 'сталий вираз' },
    ],
    drills: [
      {
        id: 'w2d1',
        focusTag: 'Прийменники',
        promptUk: 'Обери правильний прийменник і форму дієслова після конструкції мети:',
        sentenceWithGapEn: 'She attended the debate club every week with a view ___ her spontaneous argumentation.',
        options: ['to sharpening', 'to sharpen', 'for sharpen', 'of sharpening'],
        correctAnswer: 'to sharpening',
        explanationUk: 'У виразі with a view to слово to є прийменником, тому після нього вживається герундій (-ing).',
      },
      {
        id: 'w2d2',
        focusTag: 'Прийменники',
        promptUk: 'Встав залежний прийменник у контексті впливу:',
        sentenceWithGapEn: 'Even seasoned editors are not entirely immune ___ subtle rhetorical framing.',
        options: ['to', 'from', 'against', 'with'],
        correctAnswer: 'to',
        explanationUk: 'Прикметник immune завжди поєднується з прийменником to (immune to criticism / manipulation).',
      },
      {
        id: 'w2d3',
        focusTag: 'Прийменники',
        promptUk: 'Обери точний прийменник для причинності:',
        sentenceWithGapEn: 'Many hesitation pauses stem ___ trying to translate word-for-word instead of thinking in chunks.',
        options: ['from', 'of', 'by', 'off'],
        correctAnswer: 'from',
        explanationUk: 'Фразове дієслово stem from означає «випливати з / бути наслідком».',
      },
    ],
    speakingPromptUk:
      'Вислови позицію щодо суперечливої теми, використавши щонайменше 3 зв’язки: at odds with, stem from, in light of, with a view to.',
    isCheckpoint: false,
  },
  {
    orderNum: 3,
    level: 'B2→C1',
    topicUk: 'Тиждень 3 · Артиклі в абстрактних, конкретизованих і публіцистичних фразах',
    grammarTopicUk: 'Articles (a / an / the / zero) at C1 Nuance Level',
    grammarExplanationUk:
      'Найпідступніші артиклі на B2–C1 — перед абстрактними та незлічуваними іменниками: 1) Загальне поняття (freedom, irony, memory, society) → БЕЗ артикля (Zero article): «Irony shapes modern cinema». 2) Конкретизоване постмодифікатором (of..., that..., in...) → THE: «The irony of that remark wasn’t lost on anyone». 3) Окрема риса/різновид із прикметником → A/AN: «She spoke with a quiet authority that silenced the room». 4) Назви медіа/проєктів: *The Economist*, *The Guardian*, але *Time*, *TED*.',
    focusArea: 'articles',
    examplesJson: [
      {
        en: 'Curiosity is essential, yet it was the curiosity of a restless outsider that drove her finest essays.',
        uk: 'Допитливість важлива, але саме допитливість неспокійної аутсайдерки рухала її найкращими есе.',
      },
      {
        en: 'He answered with an unexpected candor that caught the panel off guard.',
        uk: 'Він відповів із несподіваною відвертістю, яка застала журі зненацька.',
      },
      {
        en: 'In an incisive video essay, the critic examines how silence carries dramatic weight.',
        uk: 'У влучному відеоесе критик досліджує, як тиша несе драматичну вагу.',
      },
    ],
    targetWordsJson: [
      { en: 'candor', uk: 'відвертість, щирість', ipa: '/ˈkændər/', partOfSpeech: 'іменник' },
      { en: 'subtlety', uk: 'тонкість, нюанс', ipa: '/ˈsʌtlti/', partOfSpeech: 'іменник' },
      { en: 'restraint', uk: 'стриманість', ipa: '/rɪˈstreɪnt/', partOfSpeech: 'іменник' },
      { en: 'eloquence', uk: 'красномовність', ipa: '/ˈeləkwəns/', partOfSpeech: 'іменник' },
    ],
    drills: [
      {
        id: 'w3d1',
        focusTag: 'Артиклі',
        promptUk: 'Порівняй загальне абстрактне поняття й конкретизоване:',
        sentenceWithGapEn: '___ patience is rare, yet ___ patience she showed during the cross-examination impressed everyone.',
        options: ['— / the', 'The / the', 'A / —', '— / a'],
        correctAnswer: '— / the',
        explanationUk: 'Перше слово — загальне поняття терпіння (zero article). Друге конкретизоване підрядним «she showed» → the.',
      },
      {
        id: 'w3d2',
        focusTag: 'Артиклі',
        promptUk: 'Обери артикль перед незлічуваним іменником із описовим прикметником:',
        sentenceWithGapEn: 'The protagonist moves through the scene with ___ deliberate calm that makes the threat feel sharper.',
        options: ['a', '—', 'the', 'an'],
        correctAnswer: 'a',
        explanationUk: 'Коли абстрактний іменник (calm, elegance, sadness) має описовий прикметник і позначає особливий відтінок/якість у ситуації, ставимо a/an.',
      },
      {
        id: 'w3d3',
        focusTag: 'Артиклі',
        promptUk: 'Визнач артикль із інституцією у прямому значенні та як будівлею/конкретним об’єктом:',
        sentenceWithGapEn: 'After two years in ___ prison as an inmate, he returned to ___ prison to film a documentary.',
        options: ['— / the', 'the / —', 'a / the', 'the / the'],
        correctAnswer: '— / the',
        explanationUk: '«Перебувати у в’язниці за призначенням» — без артикля (in prison); прийти в конкретну будівлю як відвідувач/кінематографіст — the prison.',
      },
    ],
    speakingPromptUk:
      'Переклади й проговори 3 думки про улюблене відео чи фільм, свідомо перевіряючи кожен абстрактний іменник на a / the / zero article.',
    isCheckpoint: false,
  },
  {
    orderNum: 4,
    level: 'B2→C1',
    topicUk: 'Тиждень 4 · Складні запитання: непрямі, заперечні, з прийменником у кінці',
    grammarTopicUk: 'Embedded, Negative, Echo & Preposition-Stranding Questions',
    grammarExplanationUk:
      'У живій англійській на рівні C1 ми часто ставимо складні запитання: 1) Embedded / Indirect questions (після Could you clarify, I wonder, Do you happen to know, Tell me) мають ПРЯМИЙ порядок слів (без do/does/did і без інверсії!): «Do you know why the scene feels tense?» (НЕ *why does the scene feel*). 2) Виняток — коли питальне слово є підметом: «Who knows what happened?». 3) Preposition stranding у природному мовленні: «What are you getting at?» / «Who was that remark aimed at?». 4) Negative questions для подиву чи м’якої перевірки гіпотези: «Wouldn’t you agree that...?» або «Didn’t she mention that earlier?».',
    focusArea: 'questions',
    examplesJson: [
      {
        en: 'What I’m curious about is why the director chose not to cut right after that line.',
        uk: 'Мені цікаво, чому режисер вирішив не робити склейку одразу після тієї репліки.',
      },
      {
        en: 'Could you walk me through what made you reconsider your original stance?',
        uk: 'Не могла б ти провести мене крізь те, що змусило тебе переглянути початкову позицію?',
      },
      {
        en: 'Who exactly are we supposed to be rooting for in a story with no clear hero?',
        uk: 'За кого саме ми маємо вболівати в історії без очевидного героя?',
      },
    ],
    targetWordsJson: [
      { en: 'get at', uk: 'натякати, мати на увазі', ipa: '/ɡet æt/', partOfSpeech: 'фразове дієслово' },
      { en: 'reconcile', uk: 'узгодити, примирити (суперечності)', ipa: '/ˈrekənsaɪl/', partOfSpeech: 'дієслово' },
      { en: 'underlying', uk: 'глибинний, прихований в основі', ipa: '/ˌʌndərˈlaɪɪŋ/', partOfSpeech: 'прикметник' },
      { en: 'presuppose', uk: 'передбачати заздалегідь', ipa: '/ˌpriːsəˈpoʊz/', partOfSpeech: 'дієслово' },
    ],
    drills: [
      {
        id: 'w4d1',
        focusTag: 'Запитання',
        promptUk: 'Виправ порядок слів у вбудованому питанні (embedded question):',
        sentenceWithGapEn: 'Do you happen to know when the editor ___ the final draft of that feature?',
        options: ['is going to approve', 'will she approve', 'did approve', 'is approve'],
        correctAnswer: 'is going to approve',
        explanationUk: 'У другій частині непрямого запитання зберігається прямий порядок слів (підмет + присудок), без інверсії.',
      },
      {
        id: 'w4d2',
        focusTag: 'Запитання',
        promptUk: 'Побудуй природне запитання з прийменником у кінці (preposition stranding):',
        sentenceWithGapEn: 'Which underlying assumption ___ during the first round of the debate?',
        options: ['were they pushing back against', 'against were they pushing back', 'did they pushing back against', 'were pushing back against they'],
        correctAnswer: 'were they pushing back against',
        explanationUk: 'У живому питанні прийменник against лишається в кінці за фразовим дієсловом push back against.',
      },
      {
        id: 'w4d3',
        focusTag: 'Запитання',
        promptUk: 'Обери риторично влучне заперечне запитання для дискусії:',
        sentenceWithGapEn: '___ that cutting the dialogue actually heightens the emotional tension here?',
        options: ['Wouldn’t you say', 'Would you didn’t say', 'Aren’t you saying not', 'Don’t you would say'],
        correctAnswer: 'Wouldn’t you say',
        explanationUk: '«Wouldn’t you say that...?» — елегантний B2–C1 спосіб м’яко запросити співрозмовника погодитись або сперечатися з тезою.',
      },
    ],
    speakingPromptUk:
      'Сформулюй 5 сильних питань для свого наступного дебатного клубу, використавши 2 непрямі питання (Do you know why...), 2 питання з прийменником у кінці та 1 заперечне питання.',
    isCheckpoint: true,
  },
  {
    orderNum: 5,
    level: 'C1',
    topicUk: 'Тиждень 5 · Змішані умовні конструкції та Unreal Past',
    grammarTopicUk: 'Mixed Conditionals, Wish / If only & It’s high time',
    grammarExplanationUk:
      'Складні умовні конструкції поєднують різні часові плани: минула причина → теперішній стан (If + Past Perfect, would + V) або теперішня риса характеру → минулий вчинок (If + Past Simple, would have + V3). Для критики чи роздумів на C1 додаємо «It’s high time we stopped...» і «Were it not for...».',
    focusArea: 'tenses',
    examplesJson: [
      {
        en: 'If she weren’t so meticulous about subtext, she wouldn’t have rewritten that scene four times.',
        uk: 'Якби вона не була такою прискіпливою до підтексту (взагалі зараз), вона б не переписувала ту сцену чотири рази (у минулому).',
      },
    ],
    targetWordsJson: [
      { en: 'meticulous', uk: 'прискіпливий до деталей', ipa: '/məˈtɪkjələs/', partOfSpeech: 'прикметник' },
      { en: 'in retrospect', uk: 'у ретроспективі', ipa: '/ɪn ˈretrəspekt/', partOfSpeech: 'сталий вираз' },
    ],
    drills: [
      {
        id: 'w5d1',
        focusTag: 'Мікс часів',
        promptUk: 'Поєднай постійну рису в теперішньому з дією в минулому:',
        sentenceWithGapEn: 'If he ___ more observant, he would have noticed her hesitation during yesterday’s talk.',
        options: ['were', 'had been', 'would be', 'is'],
        correctAnswer: 'were',
        explanationUk: 'Йдеться про постійну рису людини загалом → Second Conditional у умові (were), Third Conditional у минулому наслідку (would have noticed).',
      },
    ],
    speakingPromptUk:
      'Склади 3 приклади Mixed Conditionals про власний досвід вивчення мов чи творчості.',
    isCheckpoint: false,
  },
  {
    orderNum: 6,
    level: 'C1',
    topicUk: 'Тиждень 6 · Інверсія та емфаза для переконливого стилю',
    grammarTopicUk: 'Negative Adverbial Inversion (Not only, Seldom, Little, Hardly)',
    grammarExplanationUk:
      'Винесення обмежувального прислівника на початок речення вимагає інверсії як у питанні (допоміжне дієслово перед підметом) — це маркер впевненого володіння мовою в есе та дебатах.',
    focusArea: 'synthesis',
    examplesJson: [
      {
        en: 'Not only does the article question our nostalgia, but it also reframes who gets to tell the story.',
        uk: 'Стаття не лише ставить під сумнів нашу ностальгію, а й переосмислює, хто має право розповідати історію.',
      },
    ],
    targetWordsJson: [
      { en: 'reframe', uk: 'переосмислити в іншій рамці', ipa: '/ˌriːˈfreɪm/', partOfSpeech: 'дієслово' },
      { en: 'seldom', uk: 'рідко коли', ipa: '/ˈseldəm/', partOfSpeech: 'прислівник' },
    ],
    drills: [
      {
        id: 'w6d1',
        focusTag: 'B2→C1 Стиль',
        promptUk: 'Застосуй правильну інверсію після «Seldom»:',
        sentenceWithGapEn: 'Seldom ___ such restraint paired with so much emotional urgency.',
        options: ['have I seen', 'I have seen', 'did I saw', 'saw I'],
        correctAnswer: 'have I seen',
        explanationUk: 'Після Seldom на початку речення допоміжне дієслово виходить перед підметом: have I seen.',
      },
    ],
    speakingPromptUk:
      'Перетвори 2 звичайні речення з переглянутого відео чи дебатів на речення з інверсією (Not only..., Little did...).',
    isCheckpoint: false,
  },
  {
    orderNum: 7,
    level: 'C1',
    topicUk: 'Тиждень 7 · Cleft Sentences: фокусування тези в дебатах',
    grammarTopicUk: 'It-clefts & Wh-clefts (What strikes me is...)',
    grammarExplanationUk:
      'Розщеплені речення (Cleft sentences) дозволяють виділити ключовий аргумент без підвищення голосу: «What complicates the issue is...», «It is precisely this ambiguity that makes the film linger».',
    focusArea: 'synthesis',
    examplesJson: [
      {
        en: 'What makes her critique persuasive is that she concedes the film’s brilliance before dissecting its flaw.',
        uk: 'Переконливість її критики в тому, що вона спершу визнає блискучість фільму, а вже потім розбирає його ваду.',
      },
    ],
    targetWordsJson: [
      { en: 'concede', uk: 'визнати слушність (опонента)', ipa: '/kənˈsiːd/', partOfSpeech: 'дієслово' },
      { en: 'dissect', uk: 'детально розібрати', ipa: '/daɪˈsekt/', partOfSpeech: 'дієслово' },
    ],
    drills: [
      {
        id: 'w7d1',
        focusTag: 'B2→C1 Стиль',
        promptUk: 'Сфокусуй думку через конструкцію What...:',
        sentenceWithGapEn: 'What ultimately undermined their argument ___ the lack of concrete examples.',
        options: ['was', 'were', 'had', 'is been'],
        correctAnswer: 'was',
        explanationUk: 'Підмет у вигляді what-clause в однині узгоджується з was.',
      },
    ],
    speakingPromptUk:
      'Почни 3 аргументи для дебатів із «What I find most telling is...» або «It is precisely... that...».',
    isCheckpoint: false,
  },
  {
    orderNum: 8,
    level: 'C1',
    topicUk: 'Тиждень 8 · Participle Clauses: стислість і точність рівня C1',
    grammarTopicUk: 'Present, Past & Perfect Participle Clauses',
    grammarExplanationUk:
      'Дієприкметникові звороти (Having finished..., Stripped of..., Caught between...) замінюють гучні підрядні речення, роблячи текст витонченим. Головне правило — однаковий підмет у звороті й головному реченні (без dangling participles).',
    focusArea: 'tenses',
    examplesJson: [
      {
        en: 'Having spent an hour debating the ethics of AI voice cloning, we still couldn’t agree on where to draw the line.',
        uk: 'Провівши годину в дебатах про етику клонування голосу ШІ, ми все одно не змогли дійти згоди, де провести межу.',
      },
    ],
    targetWordsJson: [
      { en: 'draw the line', uk: 'провести межу, зупинитися', ipa: '/drɔː ðə laɪn/', partOfSpeech: 'ідіома' },
      { en: 'nuanced', uk: 'тонкий, багатогранний', ipa: '/ˈnjuːɑːnst/', partOfSpeech: 'прикметник' },
    ],
    drills: [
      {
        id: 'w8d1',
        focusTag: 'Мікс часів',
        promptUk: 'Передай дію, що передувала головній події в минулому:',
        sentenceWithGapEn: '___ the script from a fresh angle, she realized the second act needed no extra exposition.',
        options: ['Having reread', 'Rereading having', 'Had reread', 'To reread'],
        correctAnswer: 'Having reread',
        explanationUk: 'Having + V3 чітко показує, що перечитування відбулося до моменту усвідомлення.',
      },
    ],
    speakingPromptUk:
      'Опиши свій день або сцену з фільму 3 реченнями з Perfect Participle (Having + V3).',
    isCheckpoint: true,
  },
  {
    orderNum: 9,
    level: 'C1',
    topicUk: 'Тиждень 9 · Модальність і дипломатичне пом’якшення (Hedging)',
    grammarTopicUk: 'Epistemic Modals (might well, can’t have, ought to have)',
    grammarExplanationUk:
      'Спікери рівня C1 уникають категоричного «always/never» на користь точних модальних оцінок: may well, could arguably, is bound to, ought to have anticipated.',
    focusArea: 'synthesis',
    examplesJson: [
      {
        en: 'The reviewer may well have overstated the nostalgia factor, yet her point about pacing stands.',
        uk: 'Оглядачка цілком могла перебільшити фактор ностальгії, проте її зауваження про темп залишається слушним.',
      },
    ],
    targetWordsJson: [
      { en: 'overstate', uk: 'перебільшувати', ipa: '/ˌoʊvərˈsteɪt/', partOfSpeech: 'дієслово' },
      { en: 'ostensibly', uk: 'нібито, на перший погляд', ipa: '/ɒˈstensəbli/', partOfSpeech: 'прислівник' },
    ],
    drills: [
      {
        id: 'w9d1',
        focusTag: 'B2→C1 Стиль',
        promptUk: 'Вислови високу ймовірність у минулому:',
        sentenceWithGapEn: 'He ___ the subtext intentionally, given how carefully every frame was composed.',
        options: ['must have planted', 'must plant', 'should plant', 'can have planted'],
        correctAnswer: 'must have planted',
        explanationUk: 'Упевнене логічне припущення про минуле → must have + V3.',
      },
    ],
    speakingPromptUk:
      'Прокоментуй цікаве відео або подію з дебатів, використовуючи may well have, ostensibly, arguably.',
    isCheckpoint: false,
  },
  {
    orderNum: 10,
    level: 'C1',
    topicUk: 'Тиждень 10 · Узгодження часів у непрямій мові та коментарі',
    grammarTopicUk: 'Sequence of Tenses: Backshift vs Retained Present/Future',
    grammarExplanationUk:
      'Коли ми переказуємо чиюсь думку з минулого (She argued that...), ми робимо зсув часу назад (backshift), АЛЕ можемо зберегти теперішній або майбутній час, якщо теза все ще актуальна на момент нашої розмови.',
    focusArea: 'tenses',
    examplesJson: [
      {
        en: 'Lepore noted that the way we commemorate an event inevitably shapes how future generations will interpret it.',
        uk: 'Лепор зауважила, що те, як ми вшановуємо подію, неминуче формує те, як майбутні покоління її тлумачитимуть.',
      },
    ],
    targetWordsJson: [
      { en: 'commemorate', uk: 'вшановувати пам’ять', ipa: '/kəˈmeməreɪt/', partOfSpeech: 'дієслово' },
      { en: 'inevitably', uk: 'неминуче', ipa: '/ɪnˈevɪtəbli/', partOfSpeech: 'прислівник' },
    ],
    drills: [
      {
        id: 'w10d1',
        focusTag: 'Мікс часів',
        promptUk: 'Обери правильну форму для думки, яка звучала в минулому про тодішні очікування:',
        sentenceWithGapEn: 'The critic predicted back then that streaming platforms ___ cinema-going habits permanently.',
        options: ['would alter', 'will altered', 'altering', 'have alter'],
        correctAnswer: 'would alter',
        explanationUk: 'Головне дієслово predicted у минулому, тому прогноз у непрямій мові зміщується у would + V.',
      },
    ],
    speakingPromptUk:
      'Перекажи головну думку опонента з минулих дебатів і поясни, що досі актуально зараз.',
    isCheckpoint: false,
  },
  {
    orderNum: 11,
    level: 'C1',
    topicUk: 'Тиждень 11 · Номіналізація та артиклі в аналітичній прозі',
    grammarTopicUk: 'Nominalization + Definite/Zero Article Balance',
    grammarExplanationUk:
      'У номіналізації ми перетворюємо дієслова на іменники (decide → the decision to, resist → resistance to), і саме тут критично важливо правильно поєднати артикль із залежним прийменником (a reluctance to speak, the erosion of trust).',
    focusArea: 'articles',
    examplesJson: [
      {
        en: 'The erosion of shared attention has sparked a renewed appetite for long-form journalism.',
        uk: 'Ерозія спільної уваги розпалила новий апетит до лонгрідів.',
      },
    ],
    targetWordsJson: [
      { en: 'erosion', uk: 'поступове руйнування, ерозія', ipa: '/ɪˈroʊʒn/', partOfSpeech: 'іменник' },
      { en: 'reluctance', uk: 'небажання, вагання', ipa: '/rɪˈlʌktəns/', partOfSpeech: 'іменник' },
    ],
    drills: [
      {
        id: 'w11d1',
        focusTag: 'Артиклі',
        promptUk: 'Поєднай номіналізований іменник із правильним артиклем та прийменником:',
        sentenceWithGapEn: 'There is ___ growing reluctance among viewers ___ passive nostalgia.',
        options: ['a / toward', 'the / at', '— / into', 'an / on'],
        correctAnswer: 'a / toward',
        explanationUk: 'a growing reluctance (нова виявлена тенденція з означенням) + reluctance toward/to.',
      },
    ],
    speakingPromptUk:
      'Переформулюй 3 розмовні фрази в стислі C1-номіналізації.',
    isCheckpoint: false,
  },
  {
    orderNum: 12,
    level: 'C1',
    topicUk: 'Тиждень 12 · Синтез C1: час, артиклі, прийменники й питання в одному потоці',
    grammarTopicUk: 'Integrated C1 Discourse Control',
    grammarExplanationUk:
      'Фінальний синтез тижня: утримувати часовий баланс (минуле ↔ теперішнє ↔ майбутнє), точні артиклі в абстрактних групах, залежні прийменники та непрямі запитання без паузи на самоконтроль.',
    focusArea: 'synthesis',
    examplesJson: [
      {
        en: 'Ask yourself what it is about a quiet scene that stays with you long after the plot has faded.',
        uk: 'Запитай себе, що саме в тихій сцені залишається з тобою ще довго після того, як сюжет стерся з пам’яті.',
      },
    ],
    targetWordsJson: [
      { en: 'linger', uk: 'затримуватися, не зникати (про враження)', ipa: '/ˈlɪŋɡər/', partOfSpeech: 'дієслово' },
      { en: 'resonate', uk: 'відгукуватися, резонувати', ipa: '/ˈrezəneɪt/', partOfSpeech: 'дієслово' },
    ],
    drills: [
      {
        id: 'w12d1',
        focusTag: 'Запитання',
        promptUk: 'Перевір порядок слів, артикль і прийменник разом:',
        sentenceWithGapEn: 'Have you ever wondered why ___ silence in that final shot feels so charged ___ regret?',
        options: ['the / with', 'a / by', '— / of', 'the / from'],
        correctAnswer: 'the / with',
        explanationUk: 'the silence in that final shot (конкретна тиша в кадрі) + charged with (сповнений чогось).',
      },
    ],
    speakingPromptUk:
      'Запиши або проговори 5-хвилинний монолог на тему «Як змінюється мій погляд на історії», поєднавши минуле, теперішнє й майбутнє.',
    isCheckpoint: true,
  },
];

export interface ScreenplayBreakdown {
  id: string;
  filmTitle: string;
  year: number;
  writerDirector: string;
  sceneTitleUk: string;
  focusPrincipleUk: string;
  whatToWatchFor: Array<{
    aspectUk: string;
    detailUk: string;
  }>;
  sceneExcerptEn: string;
  sceneAnalysisUk: string;
  selfCheckQuestionsUk: string[];
}

export const FAMOUS_SCREENPLAY_ANALYSES: ScreenplayBreakdown[] = [
  {
    id: 'parasite-doorbell',
    filmTitle: 'Паразити (Parasite)',
    year: 2019,
    writerDirector: 'Пон Джун Хо, Хан Джин Вон',
    sceneTitleUk: 'Сцена на середині фільму: дзвінок у двері під час зливи',
    focusPrincipleUk: 'Мідпойнт як злам жанру та зміна фізичного простору',
    whatToWatchFor: [
      {
        aspectUk: 'Візуальна географія влади',
        detailUk:
          'Простеж за сходами й рівнем підлоги: поки господарі відсутні, сім’я Кімів займає простір нагорі. Щойно лунає дзвінок колишньої економки, камера й персонажі фізично спускаються в глибший підвал.',
      },
      {
        aspectUk: 'Подвійна інформаційна гра (Dramatic Irony)',
        detailUk:
          'Зверни увагу, як до цієї хвилини глядач думав, що знає всіх гравців. Один дверний дзвінок миттєво перетворює комедію пограбування на напружений трилер.',
      },
      {
        aspectUk: 'Предмети-містки (Setup & Payoff)',
        detailUk:
          'Поміть, як дрібні деталі першої половини (камера відеодомофона, алергія на персики, графік поїздок) повертаються не як випадковість, а як зброя напруги.',
      },
    ],
    sceneExcerptEn:
      'INT. PARK HOUSE - LIVING ROOM - NIGHT\nRain lashes the floor-to-ceiling glass. KI-WOO stares at the intercom screen: MOON-GWANG stands soaked, looking straight into the lens.\nKI-TAEK: Why is she back? Let’s keep quiet.\nThrough the speaker, Moon-gwang’s voice trembles: "I left something in the basement."',
    sceneAnalysisUk:
      'Пон Джун Хо ніколи не пояснює зміну тону словами «тепер буде страшно». Він змінює освітлення, звук дощу й темп монтажу, а головне — забирає в героїв контроль над простором.',
    selfCheckQuestionsUk: [
      'Який предмет чи простір у цій сцені працює як метафора соціального статусу?',
      'У яку секунду контроль переходить від сім’ї Кімів до Мун Кван?',
      'Які репліки тут можна скоротити або прибрати, бо кадр уже все пояснює?',
    ],
  },
  {
    id: 'whiplash-tempo',
    filmTitle: 'Одержимість (Whiplash)',
    year: 2014,
    writerDirector: 'Дем’єн Шазелл',
    sceneTitleUk: 'Перша репетиція з Флетчером: «Not quite my tempo»',
    focusPrincipleUk: 'Мікро-перемога, що перетворюється на психологічне знищення',
    whatToWatchFor: [
      {
        aspectUk: 'Фальшиве тепло на вході в сцену',
        detailUk:
          'Побач, як Флетчер заходить спокійним і майже дружнім — розпитує про батьків, схвально киває. Сценарійна пастка: що м’якший старт, то болючіший удар.',
      },
      {
        aspectUk: 'Побутова дія як інструмент влади',
        detailUk:
          'Стілець, що летить у стіну, і «поспішаєш чи запізнюєшся?» — музика тут лише поле бою. Конфлікт не про ноти, а про те, чи зламається воля Ендрю.',
      },
      {
        aspectUk: 'Ритм реплік і повторів',
        detailUk:
          'Зупиняй і рахуй паузи: короткі накази Флетчера («Play. Stop. Again.») задають монтаж, ніби метроном, змушуючи глядача затамувати подих разом із барабанщиком.',
      },
    ],
    sceneExcerptEn:
      'INT. REHEARSAL ROOM - DAY\nANDREW sits behind the kit, knuckles white on the sticks.\nFLETCHER raises a hand. Clean, soft.\nFLETCHER: Ready? Five, six, seven—\nAndrew launches in. Three bars later, Fletcher stops him with a gentle flick of the wrist.\nFLETCHER: Not quite my tempo.',
    sceneAnalysisUk:
      'Геніальність сцени — у градації: з першого «не той темп» до публічного приниження за 4 хвилини екранного часу, причому мотивація обох залишається кришталево зрозумілою.',
    selfCheckQuestionsUk: [
      'Чому Флетчер не кричить із першої секунди, а поступово підвищує температуру?',
      'Що саме хоче довести Ендрю в цій сцені, і де його слабке місце?',
      'Як фізичний дискомфорт (піт, кров, тремтіння) замінює внутрішні монологи?',
    ],
  },
  {
    id: 'social-network-deposition',
    filmTitle: 'Соціальна мережа (The Social Network)',
    year: 2010,
    writerDirector: 'Аарон Соркін',
    sceneTitleUk: 'Фінальний обмін між Марком та юристкою Мерілін Делпі',
    focusPrincipleUk: 'Підтекст через перебивання, статус і невідповідні відповіді',
    whatToWatchFor: [
      {
        aspectUk: 'Відмова відповідати прямо (Subtext)',
        detailUk:
          'Побач, як Марк майже ніколи не відповідає на запитання прямо — він виправляє формулювання або переводить фокус на статус співрозмовника. Так персонаж захищає вразливість інтелектом.',
      },
      {
        aspectUk: 'Дві часові лінії в одному емоційному руслі',
        detailUk:
          'Соркін монтує спогади про зраду друга просто поверх сухої кімнати для допитів. Холодний юридичний діалог у теперішньому контрастує з гарячою образою в минулому.',
      },
      {
        aspectUk: 'Остання репліка сцени (Button)',
        detailUk:
          '«You’re not an asshole, Mark. You’re just trying so hard to be.» — уся арка фільму стиснута в одному спостереженні сторонньої людини.',
      },
    ],
    sceneExcerptEn:
      'INT. DEPOSITION ROOM - DAY\nEveryone has packed up. Only MARK and junior associate MARYLIN DELPY remain.\nMARYLIN: Settle.\nMARK: I didn’t steal anyone’s idea.\nMARYLIN: You’re not an asshole, Mark. You’re just trying so hard to be.',
    sceneAnalysisUk:
      'Зверни увагу на тишу після репліки Мерілін: уперше за дві години Соркін дає герою замовкнути, бо контратакувати більше нічим.',
    selfCheckQuestionsUk: [
      'Де діалог звучить як пінг-понг, а де пауза важить більше за слова?',
      'Як стороння персонажка (юрістка) стає дзеркалом правди для протагоніста?',
    ],
  },
  {
    id: 'anatomy-of-a-fall-fight',
    filmTitle: 'Анатомія падіння (Anatomy of a Fall)',
    year: 2023,
    writerDirector: 'Жюстін Тріє, Артур Арарі',
    sceneTitleUk: 'Сцена сварки на диктофоні в залі суду',
    focusPrincipleUk: 'Спільна провина та аргументи, де обидва мають рацію',
    whatToWatchFor: [
      {
        aspectUk: 'Обидві сторони говорять правду зі свого боку',
        detailUk:
          'Уважно слухай, як жоден із подружжя не є «лиходієм». Сандра захищає право на час і мову; Самюель тоне у власному нереалізованому жалі. Саме тому сцена нестерпно жива.',
      },
      {
        aspectUk: 'Перехід від побутової дрібниці до екзистенції',
        detailUk:
          'Сварка починається з гучної музики й сина, а за 3 хвилини доходить до того, хто в кого вкрав життя. Завжди шукай у сценаріях цей міст від малого до великого.',
      },
      {
        aspectUk: 'Рамка судового залу',
        detailUk:
          'Ми чуємо сварку не просто як флешбек, а як доказ у суді — кожне речення має подвійний сенс: для подружжя тоді й для присяжних зараз.',
      },
    ],
    sceneExcerptEn:
      'INT. COURTROOM / FLASHBACK KITCHEN\nThe audio recording plays. SANDRA’s voice is calm, clipped.\nSANDRA: You are not a victim, Samuel. You chose to stay here.\nSAMUEL: I gave you the time you needed to write!\nIn the courtroom, Sandra keeps her eyes down as her own words echo against her.',
    sceneAnalysisUk:
      'Ключовий урок для письма: ніколи не пиши сварку, де один герой говорить розумні речі, а інший — дурниці. Найсильніша драма народжується з зіткнення двох чесних болів.',
    selfCheckQuestionsUk: [
      'На чиєму боці ти опиняєшся на початку сцени й у яку хвилину переходиш на бік іншого?',
      'Як аудіоформат (те, що чують і не бачать у залі суду) підсилює неоднозначність?',
    ],
  },
  {
    id: 'past-lives-walk',
    filmTitle: 'Минулі життя (Past Lives)',
    year: 2023,
    writerDirector: 'Селін Сонг',
    sceneTitleUk: 'Фінальна прогулянка до таксі та дорога назад до квартири',
    focusPrincipleUk: 'Стриманість дії та те, що залишається невисловленим',
    whatToWatchFor: [
      {
        aspectUk: 'Геометрія двох хвилин тиші',
        detailUk:
          'Побач, скільки екранного часу займає просто очікування машини біля ліхтаря: два кроки вперед, погляд, мінімум слів — емоція читається з дистанції між тілами.',
      },
      {
        aspectUk: 'Проста репліка замість пафосного монологу',
        detailUk:
          'Замість «я завжди тебе любила» героїня каже «Побачимося, напевно, у наступному житті». Контекст усього фільму заряджає просту фразу величезною вагою.',
      },
      {
        aspectUk: 'Емоційна розрядка лише в безпечному просторі',
        detailUk:
          'Поміть, що Нора не плаче перед Хе Соном — вона тримається до останньої секунди й розсипається лише тоді, коли повертається в обійми чоловіка.',
      },
    ],
    sceneExcerptEn:
      'EXT. EAST VILLAGE STREET - NIGHT\nNORA and HAE SUNG stand under the streetlamp. The Uber pulls up, headlights cutting the quiet.\nHAE SUNG: What if this is a past life too?\nNORA watches the taillights disappear around the corner, then slowly turns back toward her apartment.',
    sceneAnalysisUk:
      'Урок стриманості: коли сценарій чесно вибудував стосунки протягом 90 хвилин, у фіналі не потрібні пояснення — достатньо точного жесту й мовчання.',
    selfCheckQuestionsUk: [
      'Чому прощання відбувається на вулиці, а не в квартирі?',
      'Яку роль у цій сцені грає чоловік Нори, хоча він фізично чекає вдома?',
    ],
  },
];

export interface RecommendedFilmItem {
  id: string;
  title: string;
  year: number;
  genre: string;
}

export const RECOMMENDED_FILMS_TO_WATCH: RecommendedFilmItem[] = [
  { id: 'parasite', title: 'Паразити (Parasite)', year: 2019, genre: 'Сатиричний трилер' },
  { id: 'whiplash', title: 'Одержимість (Whiplash)', year: 2014, genre: 'Психологічна драма' },
  { id: 'social-network', title: 'Соціальна мережа (The Social Network)', year: 2010, genre: 'Біографічна драма' },
  { id: 'anatomy-of-a-fall', title: 'Анатомія падіння (Anatomy of a Fall)', year: 2023, genre: 'Судова драма' },
  { id: 'past-lives', title: 'Минулі життя (Past Lives)', year: 2023, genre: 'Романтична драма' },
  { id: 'michael-clayton', title: 'Майкл Клейтон (Michael Clayton)', year: 2007, genre: 'Юридичний трилер' },
  { id: 'tar', title: 'Тар (Tár)', year: 2022, genre: 'Психологічна драма' },
  { id: 'get-out', title: 'Пастка (Get Out)', year: 2017, genre: 'Соціальний трилер' },
  { id: 'aftersun', title: 'Після сонця (Aftersun)', year: 2022, genre: 'Інтимна драма' },
  { id: 'nightcrawler', title: 'Стрінгер (Nightcrawler)', year: 2014, genre: 'Неонуар' },
  { id: 'her', title: 'Вона (Her)', year: 2013, genre: 'Наукова фантастика / драма' },
  { id: 'no-country', title: 'Старим тут не місце (No Country for Old Men)', year: 2007, genre: 'Нео-вестерн' },
  { id: 'worst-person', title: 'Найгірша людина у світі (The Worst Person in the World)', year: 2021, genre: 'Драмеді' },
  { id: 'banshees', title: 'Банші Інішерина (The Banshees of Inisherin)', year: 2022, genre: 'Чорна трагікомедія' },
  { id: 'prisoners', title: 'Полонянки (Prisoners)', year: 2013, genre: 'Детективний трилер' },
  { id: 'lady-bird', title: 'Леді Берд (Lady Bird)', year: 2017, genre: 'Драма дорослішання' },
  { id: 'zodiac', title: 'Зодіак (Zodiac)', year: 2007, genre: 'Детектив' },
  { id: 'marriage-story', title: 'Шлюбна історія (Marriage Story)', year: 2019, genre: 'Сімейна драма' },
  { id: 'ex-machina', title: 'Ex Machina', year: 2014, genre: 'Камерна фантастика' },
  { id: 'holdovers', title: 'Залишені (The Holdovers)', year: 2023, genre: 'Драмеді' },
];

export const UNIVERSAL_SCREENPLAY_QUESTIONS: Array<{
  key: string;
  labelUk: string;
  placeholderUk: string;
}> = [
  {
    key: 'goal',
    labelUk: '1. Чого хоче головний герой (у фільмі загалом або в ключовій сцені)?',
    placeholderUk: 'Напр.: прагне отримати визнання, не втративши контроль над правдою...',
  },
  {
    key: 'obstacle',
    labelUk: '2. Що саме йому заважає — зовнішня перешкода та внутрішній опір?',
    placeholderUk: 'Напр.: обставини, антагоніст або власний страх показати слабкість...',
  },
  {
    key: 'shift',
    labelUk: '3. Де і як змінюється баланс сил або розвертається сюжет?',
    placeholderUk: 'Напр.: після якої репліки чи події контроль переходить до іншої сторони...',
  },
  {
    key: 'subtext',
    labelUk: '4. Що працює через підтекст, предмети або візуальну дію без слів?',
    placeholderUk: 'Напр.: паузи, предмети в кадрі, контраст між тим, що сказано, і дією...',
  },
  {
    key: 'technique',
    labelUk: '5. Який сценарний прийом я беру у свій інструментарій?',
    placeholderUk: 'Напр.: затримання інформації, зміна ритму діалогу, сетап і пейоф...',
  },
  {
    key: 'insights',
    labelUk: '6. Мої головні інсайти для власного сценарію',
    placeholderUk: 'Короткий підсумок, що спрацювало найбільше і як застосувати це у власних 5 сторінках...',
  },
];

export const DEFAULT_CUSTOM_SECTIONS = [
  {
    id: 'sec-yoga',
    key: 'yoga',
    title: 'Йога',
    subtitle: 'Щоденна рутина',
    goalText: 'Проста відмітка дня',
    visible: true,
    isCustom: false,
  },
  {
    id: 'sec-english',
    key: 'english',
    title: 'Англійська B2 → C1',
    subtitle: 'Слова дня, ігри й переклад',
    goalText: '6 ігор зі слів · Питання · Фрази · Фідбек',
    visible: true,
    isCustom: false,
  },
  {
    id: 'sec-debates',
    key: 'debates',
    title: 'Дебати',
    subtitle: '1 год живого спілкування',
    goalText: 'Тема · Нові фрази · Інсайти',
    visible: true,
    isCustom: false,
  },
  {
    id: 'sec-self-dev',
    key: 'self_dev',
    title: 'Щось нове',
    subtitle: 'Коротка нотатка дня',
    goalText: 'Один інсайт, відео або відкриття за день',
    visible: true,
    isCustom: false,
  },
  {
    id: 'sec-screenwriting',
    key: 'screenwriting',
    title: 'Сценаристика',
    subtitle: 'Читання · Розбір · 5+ стор./день',
    goalText: 'Прочитати, проаналізувати фільм і написати 5+ сторінок · Мої ідеї',
    visible: true,
    isCustom: false,
  },
  {
    id: 'sec-progress',
    key: 'progress',
    title: 'Прогрес і серії',
    subtitle: 'Аналітика',
    goalText: 'Усі треки та статистика словника',
    visible: true,
    isCustom: false,
  },
];

