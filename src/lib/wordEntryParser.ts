import type { SynonymItem, WordItem } from '../types/app.ts';

export interface ParsedWordEntry {
  term: string;
  translation: string;
  ipa: string;
  partOfSpeech: string;
  synonyms: string[];
  antonyms: string[];
  usage: string;
}

/** Нормалізує текст: прибирає зайві пробіли та уніфікує розділювач «—». */
export function normalizeSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function normalizeIpa(raw: string | null | undefined): string {
  const cleaned = normalizeSpaces(String(raw || ''));
  if (!cleaned) return '';
  const inner = cleaned.replace(/^\[|\]$/g, '').replace(/^\/|\/$/g, '').trim();
  if (!inner) return '';
  return `/${inner}/`;
}

export function stripToTermKey(term: string): string {
  return normalizeSpaces(term).toLowerCase();
}

export function stripToPosKey(pos: string | null | undefined): string {
  return normalizeSpaces(pos || '').toLowerCase();
}

export function wordDuplicateKey(term: string, partOfSpeech?: string | null): string {
  return `${stripToTermKey(term)}::${stripToPosKey(partOfSpeech)}`;
}

function parseListField(raw: string): string[] {
  const cleaned = raw
    .replace(/^(Синоніми|Synonyms|Антоніми|Antonyms)\s*:\s*/i, '')
    .replace(/^\[|\]$/g, '')
    .trim();
  if (!cleaned || cleaned === '—' || cleaned === '-' || /^немає$/i.test(cleaned)) {
    return [];
  }
  return cleaned
    .split(/[,;]/)
    .map((s) => normalizeSpaces(s.replace(/^["']|["']$/g, '')))
    .filter(Boolean);
}

/**
 * Парсить один рядок у форматі:
 * [вираз] — [переклад] — [транскрипція IPA] — [частина мови] — Синоніми: [...] — Антоніми: [...] — Вживання: [...]
 * Підтримує також «–» та « - » як розділювачі, а також JSON-масиви/об'єкти.
 */
export function parseFormattedWordLine(line: string): ParsedWordEntry | null {
  let trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//') || /^-{3,}$/.test(trimmed)) {
    return null;
  }
  if (/^\*\*Примітка:\*\*/i.test(trimmed)) return null;

  // Прибираємо маркер списку («- », «* », «• »)
  trimmed = trimmed.replace(/^[-*•]\s+/, '').trim();
  if (!trimmed) return null;

  // Розділяємо за довгим тире «—», коротким «–» або « - » (з пробілами, щоб не ламати дефіси в словах)
  const parts = trimmed
    .split(/\s+[—–]\s+|\s+-\s+/)
    .map((p) => normalizeSpaces(p))
    .filter(Boolean);

  if (parts.length < 2) return null;

  const term = normalizeSpaces(parts[0].replace(/\*\*/g, '').replace(/`/g, '').replace(/^["'«]|["'»]$/g, ''));
  const translation = normalizeSpaces(parts[1].replace(/\*\*/g, '').replace(/`/g, ''));
  if (!term || !translation || term.length > 100) return null;
  if (/^\[(вираз|слово|word|term|expression)\]$/i.test(term) || /^\[(переклад|translation)\]$/i.test(translation)) {
    return null;
  }

  let ipa = '';
  let partOfSpeech = '';
  let synonyms: string[] = [];
  let antonyms: string[] = [];
  let usage = '';

  for (let i = 2; i < parts.length; i += 1) {
    const part = parts[i];
    if (/^(Синоніми|Synonyms)\s*:/i.test(part)) {
      synonyms = [...synonyms, ...parseListField(part)];
    } else if (/^(Антоніми|Antonyms)\s*:/i.test(part)) {
      antonyms = [...antonyms, ...parseListField(part)];
    } else if (/^(Вживання|Usage)\s*:/i.test(part)) {
      usage = normalizeSpaces(part.replace(/^(Вживання|Usage)\s*:\s*/i, ''));
    } else if (!ipa && (/^\[.*\]$/.test(part) || /^\/.*\/$/.test(part))) {
      ipa = normalizeIpa(part);
    } else if (!partOfSpeech) {
      partOfSpeech = part;
    } else if (!usage) {
      usage = part;
    }
  }

  return {
    term,
    translation,
    ipa,
    partOfSpeech: partOfSpeech || (term.includes(' ') ? 'phrase' : 'word'),
    synonyms: Array.from(new Set(synonyms)),
    antonyms: Array.from(new Set(antonyms)),
    usage,
  };
}

export function parseWordBatchInput(rawInput: string): ParsedWordEntry[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  // 1) Спроба розпарсити як JSON масив або об'єкт
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const json = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(json) ? json : [json];
      const entries: ParsedWordEntry[] = [];
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const term = normalizeSpaces(String(obj.term ?? obj.en ?? ''));
        const translation = normalizeSpaces(String(obj.translation ?? obj.uk ?? ''));
        if (!term || !translation) continue;
        entries.push({
          term,
          translation,
          ipa: normalizeIpa(String(obj.ipa ?? '')),
          partOfSpeech: normalizeSpaces(String(obj.part_of_speech ?? obj.partOfSpeech ?? '')) || (term.includes(' ') ? 'phrase' : 'word'),
          synonyms: Array.isArray(obj.synonyms)
            ? obj.synonyms.map((s) => normalizeSpaces(String(s))).filter(Boolean)
            : [],
          antonyms: Array.isArray(obj.antonyms)
            ? obj.antonyms.map((s) => normalizeSpaces(String(s))).filter(Boolean)
            : [],
          usage: normalizeSpaces(String(obj.usage ?? obj.usageUk ?? '')),
        });
      }
      if (entries.length > 0) return entries;
    } catch {
      // Fallback до рядкового парсера
    }
  }

  // 2) Рядковий формат
  const lines = trimmed.split(/\r?\n/);
  const entries: ParsedWordEntry[] = [];
  for (const line of lines) {
    const parsed = parseFormattedWordLine(line);
    if (parsed) entries.push(parsed);
  }
  return entries;
}

export function toSynonymItems(names: string[]): SynonymItem[] {
  const seen = new Set<string>();
  const out: SynonymItem[] = [];
  for (const raw of names) {
    const clean = normalizeSpaces(raw);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push({
      synonymEn: clean,
      translationUk: '',
      frequencyLabel: 'Часто',
      nuanceUk: 'Близький синонім за контекстом',
    });
  }
  return out;
}

/** Заглушка перекладу, яку ставить імпорт фідбеку, коли перекладу ще немає. */
export const UK_PLACEHOLDER = 'уточнити переклад';

export function isPlaceholderUk(uk: string | null | undefined): boolean {
  const v = normalizeSpaces(uk || '').toLowerCase();
  return !v || v === UK_PLACEHOLDER;
}

/** «Загальна» частина мови (порожня або «фраза / вираз») — не заважає знайти дублікат. */
function isGenericPos(pos: string | null | undefined): boolean {
  const v = stripToPosKey(pos);
  return !v || v.includes('фраз') || v === 'phrase' || v === 'expression';
}

/** Чи бракує слову даних (переклад / IPA / частина мови), щоб його варто було доповнити. */
export function isWordIncomplete(w: WordItem): boolean {
  return (
    isPlaceholderUk(w.uk) ||
    !(w.ipa || '').trim() ||
    !(w.partOfSpeech || '').trim()
  );
}

export function findDuplicateByTermAndPos(
  words: WordItem[],
  term: string,
  partOfSpeech: string
): WordItem | undefined {
  const targetTerm = stripToTermKey(term);
  const targetPos = stripToPosKey(partOfSpeech);
  // 1) Точний збіг term + part_of_speech
  const exact = words.find(
    (w) =>
      stripToTermKey(w.en) === targetTerm &&
      stripToPosKey(w.partOfSpeech) === targetPos
  );
  if (exact) return exact;
  // 2) Якщо в існуючого слова або нового не вказано (або вказано загально: «фраза / вираз») частину мови, звіряємо за term
  return words.find(
    (w) =>
      stripToTermKey(w.en) === targetTerm &&
      (isGenericPos(w.partOfSpeech) || isGenericPos(partOfSpeech))
  );
}

/**
 * Оновлює ЛИШЕ відсутні поля дубліката (не перезаписує наявні значення).
 * Повертає true, якщо було додано бодай одне відсутнє поле.
 */
export function mergeMissingFieldsIntoWord(existing: WordItem, entry: ParsedWordEntry): boolean {
  let changed = false;

  if (isPlaceholderUk(existing.uk) && entry.translation && !isPlaceholderUk(entry.translation)) {
    existing.uk = entry.translation;
    changed = true;
  }
  if (!existing.ipa?.trim() && entry.ipa) {
    existing.ipa = entry.ipa;
    changed = true;
  }
  if (isGenericPos(existing.partOfSpeech) && entry.partOfSpeech && !isGenericPos(entry.partOfSpeech)) {
    existing.partOfSpeech = entry.partOfSpeech;
    changed = true;
  }
  if (!existing.usageUk?.trim() && entry.usage) {
    existing.usageUk = entry.usage;
    changed = true;
  }

  // Синоніми: додаємо лише ті, яких ще немає
  if (entry.synonyms.length > 0) {
    const currentSyns = existing.synonyms || [];
    const seen = new Set(currentSyns.map((s) => s.synonymEn.trim().toLowerCase()));
    const extras = entry.synonyms.filter((s) => !seen.has(s.toLowerCase()));
    if (extras.length > 0) {
      existing.synonyms = [...currentSyns, ...toSynonymItems(extras)];
      changed = true;
    }
  }

  // Антоніми: додаємо лише відсутні
  if (entry.antonyms.length > 0) {
    const currentAnts = existing.antonymsJson || [];
    const seen = new Set(currentAnts.map((a) => a.trim().toLowerCase()));
    const extras = entry.antonyms.filter((a) => !seen.has(a.toLowerCase()));
    if (extras.length > 0) {
      existing.antonymsJson = [...currentAnts, ...extras];
      changed = true;
    }
  }

  if (existing.repetitionCount === undefined) {
    existing.repetitionCount = existing.card?.reps ?? 0;
    changed = true;
  }
  if (!existing.priority) {
    existing.priority =
      (existing.repetitionCount ?? 0) === 0
        ? 'high'
        : (existing.repetitionCount ?? 0) <= 2
          ? 'medium'
          : 'normal';
    changed = true;
  }

  return changed;
}

export function buildWordItemFromParsedEntry(
  entry: ParsedWordEntry,
  nextId: number,
  source = 'parsed_import'
): WordItem {
  const now = new Date().toISOString();
  return {
    id: nextId,
    en: entry.term,
    uk: entry.translation,
    whereFound: 'Імпорт словника',
    ipa: entry.ipa || null,
    readingUk: '',
    audioUrl: null,
    partOfSpeech: entry.partOfSpeech || null,
    usageUk: entry.usage || null,
    examplesJson: [],
    collocationsJson: [],
    antonymsJson: entry.antonyms,
    similarMistakesJson: [],
    zipfScore: null,
    frequencyLabel: 'Часто',
    isNgsl: false,
    spokenUsage: 'часто',
    isAiEstimated: false,
    isIpaAiGenerated: false,
    needsReview: false,
    register: 'нейтральне',
    dataSource: source,
    status: 'нове',
    repetitionCount: 0,
    priority: 'high',
    lastReviewedAt: null,
    aiVerified: false,
    aiCorrectedIpa: false,
    aiCheckedAt: null,
    correctDaysJson: [],
    recentErrorDatesJson: [],
    sentenceSuccessCount: 0,
    createdAt: now,
    synonyms: toSynonymItems(entry.synonyms),
    categories: [
      {
        id: nextId * 10 + 1,
        name: entry.term.includes(' ') ? 'сталий вираз' : entry.partOfSpeech || 'слово',
        type: 'тип',
      },
    ],
    card: {
      due: now,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      state: 0,
    },
  };
}
