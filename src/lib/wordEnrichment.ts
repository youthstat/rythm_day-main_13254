import { CURATED_VOCABULARY, type CuratedVocabularyEntry } from '../data/curatedVocabulary.ts';
import type { SynonymItem, WordItem } from '../types/app.ts';
import {
  normalizeIpa,
  normalizeSpaces,
  stripToPosKey,
  stripToTermKey,
  toSynonymItems,
} from './wordEntryParser.ts';

export interface VerificationResult {
  word: WordItem;
  verified: boolean;
  correctedIpa: boolean;
  needsReview: boolean;
}

const FALLBACK_LINGUISTIC_BANK: Record<
  string,
  {
    ipa?: string;
    partOfSpeech?: string;
    synonyms: string[];
    antonyms: string[];
    examples: Array<{ en: string; uk: string }>;
    collocations: string[];
  }
> = {
  resilient: {
    ipa: '/rɪˈzɪliənt/',
    partOfSpeech: 'adjective',
    synonyms: ['adaptable', 'tough', 'flexible', 'hardy'],
    antonyms: ['fragile', 'vulnerable', 'brittle'],
    examples: [
      {
        en: 'Consistent small habits build a far more resilient daily routine.',
        uk: 'Послідовні невеликі звички формують значно стійкіший щоденний ритм.',
      },
      {
        en: 'She remained resilient despite unexpected setbacks during the project.',
        uk: 'Вона залишалася стійкою попри несподівані труднощі під час проєкту.',
      },
    ],
    collocations: ['resilient mindset', 'remarkably resilient', 'resilient system'],
  },
  eloquent: {
    ipa: '/ˈeləkwənt/',
    partOfSpeech: 'adjective',
    synonyms: ['articulate', 'expressive', 'fluent', 'persuasive'],
    antonyms: ['inarticulate', 'hesitant', 'awkward'],
    examples: [
      {
        en: 'Her eloquent argument shifted the tone of the entire debate.',
        uk: 'Її красномовний аргумент змінив тон усієї дискусії.',
      },
      {
        en: 'He gave an eloquent speech about responsibility and trust.',
        uk: 'Він виголосив виразну промову про відповідальність і довіру.',
      },
    ],
    collocations: ['eloquent speech', 'eloquent argument', 'eloquent speaker'],
  },
  determined: {
    ipa: '/dɪˈtɜːrmɪnd/',
    partOfSpeech: 'adjective / verb',
    synonyms: ['resolute', 'committed', 'decisive', 'focused'],
    antonyms: ['hesitant', 'indecisive', 'uncertain'],
    examples: [
      {
        en: 'Adjective: She is determined to master fluent English before autumn.',
        uk: 'Прикметник: Вона рішуче налаштована опанувати вільну англійську до осені.',
      },
      {
        en: 'Verb (past): The jury determined that the evidence was insufficient.',
        uk: 'Дієслово: Журі визначило, що доказів було недостатньо.',
      },
    ],
    collocations: ['be determined to', 'fiercely determined', 'determine the outcome'],
  },
};

function findCuratedMatch(term: string, partOfSpeech?: string | null): CuratedVocabularyEntry | undefined {
  const key = stripToTermKey(term);
  const posKey = stripToPosKey(partOfSpeech);
  if (!key) return undefined;

  const exactTerm = CURATED_VOCABULARY.filter((item) => stripToTermKey(item.term) === key);
  if (exactTerm.length === 1) return exactTerm[0];
  if (exactTerm.length > 1 && posKey) {
    const posMatched = exactTerm.find((item) => stripToPosKey(item.part_of_speech).includes(posKey));
    if (posMatched) return posMatched;
    return exactTerm[0];
  }

  // Підтримка пошуку за частиною складеного виразу типу "apart from / besides"
  return CURATED_VOCABULARY.find((item) => {
    const variants = item.term.split('/').map((v) => stripToTermKey(v));
    return variants.includes(key);
  });
}

function mergeSynonymList(existing: SynonymItem[] | undefined, extraNames: string[]): SynonymItem[] {
  const current = existing ? [...existing] : [];
  const seen = new Set(current.map((s) => normalizeSpaces(s.synonymEn).toLowerCase()));
  const additions = toSynonymItems(
    extraNames.filter((name) => {
      const clean = normalizeSpaces(name).toLowerCase();
      return clean && !seen.has(clean);
    })
  );
  return [...current, ...additions].slice(0, 5);
}

function mergeStringArray(existing: string[] | null | undefined, extras: string[], max = 6): string[] {
  const current = (existing || []).map((x) => normalizeSpaces(x)).filter(Boolean);
  const seen = new Set(current.map((x) => x.toLowerCase()));
  for (const raw of extras) {
    const clean = normalizeSpaces(raw);
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      current.push(clean);
    }
  }
  return current.slice(0, max);
}

function mergeExamples(
  existing: Array<{ en: string; uk: string }> | null | undefined,
  extras: Array<{ en: string; uk: string }>
): Array<{ en: string; uk: string }> {
  const current = (existing || []).filter((e) => e?.en?.trim());
  const seen = new Set(current.map((e) => normalizeSpaces(e.en).toLowerCase()));
  for (const ex of extras) {
    const cleanEn = normalizeSpaces(ex.en);
    if (cleanEn && !seen.has(cleanEn.toLowerCase())) {
      seen.add(cleanEn.toLowerCase());
      current.push({ en: cleanEn, uk: normalizeSpaces(ex.uk) });
    }
  }
  return current.slice(0, 3);
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4000): Promise<T | null> {
  if (typeof fetch === 'undefined') return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Безкоштовний машинний переклад EN → UK (MyMemory). Повертає null, якщо офлайн або переклад сумнівний.
 * Використовується лише як запасний варіант для слів із фідбеку, у яких немає перекладу.
 */
export async function translateToUkrainian(text: string): Promise<string | null> {
  const clean = normalizeSpaces(text);
  if (!clean || clean.length > 200) return null;
  const data = await fetchJsonWithTimeout<{
    responseStatus?: number | string;
    responseData?: { translatedText?: string; match?: number };
  }>(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|uk`, 5000);
  const translated = normalizeSpaces(data?.responseData?.translatedText || '');
  if (!translated) return null;
  if (/MYMEMORY WARNING|INVALID|QUERY LENGTH/i.test(translated)) return null;
  if (translated.toLowerCase() === clean.toLowerCase()) return null;
  if (!/[а-яіїєґ]/i.test(translated)) return null;
  return translated;
}

interface FreeDictResponseItem {
  phonetic?: string;
  phonetics?: Array<{ text?: string; audio?: string }>;
  meanings?: Array<{
    partOfSpeech?: string;
    synonyms?: string[];
    antonyms?: string[];
    definitions?: Array<{
      definition?: string;
      example?: string;
      synonyms?: string[];
      antonyms?: string[];
    }>;
  }>;
}

interface DatamuseWord {
  word: string;
  score?: number;
}

function buildFallbackExamples(word: WordItem): Array<{ en: string; uk: string }> {
  const term = word.en.trim();
  const uk = word.uk.trim() || 'цього поняття';
  const pos = (word.partOfSpeech || '').toLowerCase();
  if (pos.includes('noun') || pos.includes('іменник')) {
    return [
      {
        en: `Understanding ${term} helped us avoid a costly misunderstanding.`,
        uk: `Розуміння «${uk}» допомогло нам уникнути дорогої помилки.`,
      },
      {
        en: `They discussed ${term} carefully before finalizing the plan.`,
        uk: `Вони уважно обговорили «${uk}» перед затвердженням плану.`,
      },
    ];
  }
  return [
    {
      en: `In a real conversation, you can naturally use "${term}" to express "${uk}".`,
      uk: `У реальній розмові вираз «${term}» природно передає значення «${uk}».`,
    },
    {
      en: `She tried to remember how "${term}" sounds in a debate context.`,
      uk: `Вона намагалася пригадати, як «${term}» звучить у контексті дебатів.`,
    },
  ];
}

function buildFallbackCollocations(word: WordItem): string[] {
  const term = word.en.trim();
  if (term.includes(' ')) {
    return [`use "${term}" in context`, `${term} naturally`];
  }
  const pos = (word.partOfSpeech || '').toLowerCase();
  if (pos.includes('verb') || pos.includes('дієслово')) {
    return [`${term} effectively`, `${term} carefully`, `try to ${term}`];
  }
  if (pos.includes('adj') || pos.includes('прикмет')) {
    return [`remarkably ${term}`, `${term} approach`, `${term} decision`];
  }
  return [`clear ${term}`, `important ${term}`, `deal with ${term}`];
}

/**
 * Перевіряє IPA, синоніми, антоніми, приклади та словосполучення через кураторську базу + онлайн AI/словникові API.
 * Якщо офлайн або дані неповні/сумнівні — залишає aiVerified = false (і ставить у чергу / на перевірку).
 */
export async function verifyWordWithLinguisticAI(word: WordItem): Promise<VerificationResult> {
  const now = new Date().toISOString();
  const updated: WordItem = { ...word };
  const curated = findCuratedMatch(word.en, word.partOfSpeech);
  const bankMatch = FALLBACK_LINGUISTIC_BANK[stripToTermKey(word.en)];

  let verifiedFromSource = false;
  let correctedIpa = Boolean(word.aiCorrectedIpa);

  if (curated) {
    verifiedFromSource = true;
    const oldIpa = normalizeIpa(updated.ipa);
    const verifiedIpa = normalizeIpa(curated.ipa);
    if (verifiedIpa && oldIpa !== verifiedIpa) {
      if (oldIpa) correctedIpa = true;
      updated.ipa = verifiedIpa;
    } else if (curated.aiCorrectedIpa) {
      correctedIpa = true;
    }

    if (!updated.partOfSpeech?.trim()) {
      updated.partOfSpeech = curated.part_of_speech;
    } else if (stripToTermKey(updated.en) === 'determined') {
      updated.partOfSpeech = curated.part_of_speech;
    }
    if (!updated.usageUk?.trim()) {
      updated.usageUk = curated.usage;
    }

    updated.synonyms = mergeSynonymList(updated.synonyms, curated.synonyms);
    updated.antonymsJson = mergeStringArray(updated.antonymsJson, curated.antonyms, 5);
    updated.examplesJson = mergeExamples(updated.examplesJson, curated.examples);
    updated.collocationsJson = mergeStringArray(updated.collocationsJson, curated.collocations, 5);
  } else if (bankMatch) {
    verifiedFromSource = true;
    const oldIpa = normalizeIpa(updated.ipa);
    const verifiedIpa = normalizeIpa(bankMatch.ipa);
    if (verifiedIpa && oldIpa !== verifiedIpa) {
      if (oldIpa) correctedIpa = true;
      updated.ipa = verifiedIpa;
    }
    if (!updated.partOfSpeech?.trim() && bankMatch.partOfSpeech) {
      updated.partOfSpeech = bankMatch.partOfSpeech;
    }
    updated.synonyms = mergeSynonymList(updated.synonyms, bankMatch.synonyms);
    updated.antonymsJson = mergeStringArray(updated.antonymsJson, bankMatch.antonyms, 5);
    updated.examplesJson = mergeExamples(updated.examplesJson, bankMatch.examples);
    updated.collocationsJson = mergeStringArray(updated.collocationsJson, bankMatch.collocations, 5);
  }

  // Якщо слово не з локальної кураторської бази або має неповні дані — робимо онлайн-запит
  const needsRemoteEnrichment =
    !curated &&
    (!updated.ipa ||
      (updated.synonyms?.length ?? 0) < 3 ||
      (updated.antonymsJson?.length ?? 0) < 1 ||
      (updated.examplesJson?.length ?? 0) < 2);

  if (needsRemoteEnrichment) {
    const queryTerm = word.en.split('/')[0].trim();
    const firstToken = queryTerm.split(/\s+/)[0];
    const lookupTerm = queryTerm.includes(' ') ? queryTerm : firstToken;

    const dictData = await fetchJsonWithTimeout<FreeDictResponseItem[]>(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(lookupTerm)}`
    );

    if (dictData && Array.isArray(dictData) && dictData.length > 0) {
      verifiedFromSource = true;
      const entry = dictData[0];
      const remoteIpa = normalizeIpa(
        entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || ''
      );
      const oldIpa = normalizeIpa(updated.ipa);
      if (remoteIpa && !queryTerm.includes(' ')) {
        if (oldIpa && oldIpa !== remoteIpa) {
          correctedIpa = true;
        }
        updated.ipa = remoteIpa;
      }
      if (!updated.audioUrl) {
        const audio = entry.phonetics?.find((p) => p.audio)?.audio;
        if (audio) updated.audioUrl = audio;
      }
      if (!updated.partOfSpeech?.trim() && entry.meanings?.[0]?.partOfSpeech) {
        updated.partOfSpeech = entry.meanings[0].partOfSpeech;
      }

      const remoteSyns: string[] = [];
      const remoteAnts: string[] = [];
      const remoteExamples: Array<{ en: string; uk: string }> = [];

      for (const meaning of entry.meanings || []) {
        if (meaning.synonyms) remoteSyns.push(...meaning.synonyms);
        if (meaning.antonyms) remoteAnts.push(...meaning.antonyms);
        for (const def of meaning.definitions || []) {
          if (def.synonyms) remoteSyns.push(...def.synonyms);
          if (def.antonyms) remoteAnts.push(...def.antonyms);
          if (def.example && remoteExamples.length < 2) {
            remoteExamples.push({
              en: def.example,
              uk: `Контекст вживання «${updated.en}» (${updated.uk})`,
            });
          }
        }
      }

      updated.synonyms = mergeSynonymList(updated.synonyms, remoteSyns);
      updated.antonymsJson = mergeStringArray(updated.antonymsJson, remoteAnts, 5);
      if (remoteExamples.length > 0) {
        updated.examplesJson = mergeExamples(updated.examplesJson, remoteExamples);
      }
    }

    // Добираємо синоніми та антоніми через Datamuse API, якщо їх ще мало
    if ((updated.synonyms?.length ?? 0) < 3 || (updated.antonymsJson?.length ?? 0) === 0) {
      const [dmSyn, dmAnt] = await Promise.all([
        fetchJsonWithTimeout<DatamuseWord[]>(
          `https://api.datamuse.com/words?rel_syn=${encodeURIComponent(queryTerm)}&max=6`
        ),
        fetchJsonWithTimeout<DatamuseWord[]>(
          `https://api.datamuse.com/words?rel_ant=${encodeURIComponent(queryTerm)}&max=5`
        ),
      ]);
      if (dmSyn && dmSyn.length > 0) {
        verifiedFromSource = true;
        updated.synonyms = mergeSynonymList(
          updated.synonyms,
          dmSyn.map((d) => d.word)
        );
      }
      if (dmAnt && dmAnt.length > 0) {
        verifiedFromSource = true;
        updated.antonymsJson = mergeStringArray(
          updated.antonymsJson,
          dmAnt.map((d) => d.word),
          5
        );
      }
    }
  }

  // Гарантуємо наявність прикладів і словосполучень при розширенні
  if ((updated.examplesJson?.length ?? 0) < 2) {
    updated.examplesJson = mergeExamples(updated.examplesJson, buildFallbackExamples(updated));
  }
  if ((updated.collocationsJson?.length ?? 0) === 0) {
    updated.collocationsJson = mergeStringArray(
      updated.collocationsJson,
      buildFallbackCollocations(updated),
      4
    );
  }

  const hasCoreFields = Boolean(updated.en?.trim() && updated.uk?.trim());
  const hasRichData =
    Boolean(updated.ipa?.trim()) &&
    (updated.synonyms?.length ?? 0) >= 2 &&
    (updated.examplesJson?.length ?? 0) >= 1;

  const isVerified = verifiedFromSource && hasCoreFields && hasRichData;
  const needsReview = !hasCoreFields || !updated.ipa?.trim() || (!isVerified && !curated);

  updated.aiCorrectedIpa = correctedIpa;
  updated.aiVerified = isVerified;
  updated.aiCheckedAt = isVerified ? now : updated.aiCheckedAt ?? null;
  updated.needsReview = needsReview;

  return {
    word: updated,
    verified: isVerified,
    correctedIpa,
    needsReview,
  };
}

/** Використовується кнопкою «Розширити картку»: підтягує 3–5 синонімів, антоніми, IPA, приклади й словосполучення. */
export async function expandWordCardData(word: WordItem): Promise<WordItem> {
  const result = await verifyWordWithLinguisticAI(word);
  const expanded = { ...result.word };

  if ((expanded.examplesJson?.length ?? 0) < 2) {
    expanded.examplesJson = mergeExamples(expanded.examplesJson, buildFallbackExamples(expanded));
  }
  if ((expanded.collocationsJson?.length ?? 0) < 2) {
    expanded.collocationsJson = mergeStringArray(
      expanded.collocationsJson,
      buildFallbackCollocations(expanded),
      4
    );
  }
  return expanded;
}
