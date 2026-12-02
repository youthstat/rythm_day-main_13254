import type { WordItem } from '../types/app.ts';

/** Скільки слів максимум в одному документі Firestore (і ще ліміт за розміром). */
export const MAX_WORDS_PER_DOC = 100;
export const MAX_CHARS_PER_DOC = 400_000; // Firestore дозволяє 1 МБ — лишаємо запас

/** Група = перша англійська літера слова; усе інше (цифри, апострофи, кирилиця) → «other». */
export function groupKey(en: string): string {
  const c = en.trim().charAt(0).toLowerCase();
  return /^[a-z]$/.test(c) ? c : 'other';
}

function wordKey(w: WordItem): string {
  const term = w.en.trim().toLowerCase().replace(/\s+/g, ' ');
  const pos = (w.partOfSpeech || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return pos ? `${term}::${pos}` : term;
}

/**
 * Прибирає дублікати за (term + part_of_speech).
 * Лишається запис із більшою кількістю повторень (repetitionCount / reps); при рівності — перший у списку.
 * Порядок решти слів зберігається.
 */
export function dedupeWords(words: WordItem[]): WordItem[] {
  const bestIndex = new Map<string, number>();
  words.forEach((w, i) => {
    const key = wordKey(w);
    if (!key) return;
    const prev = bestIndex.get(key);
    const scoreCur = w.repetitionCount ?? w.card?.reps ?? 0;
    const scorePrev = prev !== undefined ? (words[prev].repetitionCount ?? words[prev].card?.reps ?? 0) : -1;
    if (prev === undefined || scoreCur > scorePrev) {
      bestIndex.set(key, i);
    }
  });
  return words.filter((w, i) => {
    const key = wordKey(w);
    return !key || bestIndex.get(key) === i;
  });
}

/**
 * Розкладає слова по групах і частинах: id документа → слова.
 * Усередині групи слова за id (старі першими), тож нове слово потрапляє в кінець
 * останньої частини і переписується лише вона.
 */
export function buildWordShards(words: WordItem[]): Map<string, WordItem[]> {
  const byGroup = new Map<string, WordItem[]>();
  for (const w of dedupeWords(words)) {
    const key = groupKey(w.en);
    const list = byGroup.get(key);
    if (list) list.push(w);
    else byGroup.set(key, [w]);
  }

  const shards = new Map<string, WordItem[]>();
  for (const [key, list] of [...byGroup.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    list.sort((a, b) => a.id - b.id);
    let part = 1;
    let current: WordItem[] = [];
    let size = 0;
    const flush = () => {
      if (current.length === 0) return;
      shards.set(`${key}_${String(part).padStart(2, '0')}`, current);
      part += 1;
      current = [];
      size = 0;
    };
    for (const w of list) {
      const len = JSON.stringify(w).length;
      if (current.length >= MAX_WORDS_PER_DOC || (current.length > 0 && size + len > MAX_CHARS_PER_DOC)) {
        flush();
      }
      current.push(w);
      size += len;
    }
    flush();
  }
  return shards;
}

/** Збирає слова з усіх документів-груп назад у один список (нові зверху, без дублікатів). */
export function mergeWordShards(lists: WordItem[][]): WordItem[] {
  return dedupeWords(lists.flat().sort((a, b) => b.id - a.id));
}
