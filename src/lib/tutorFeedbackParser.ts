import type { TutorFeedbackWordToAdd, TutorRuleItem } from '../types/app.ts';

export interface StructuredTutorFeedback {
  wordsToLearn: TutorFeedbackWordToAdd[];
  rules: TutorRuleItem[];
  grammarFocus: string[];
  recommendations: string[];
  hasExplicitWordsSection: boolean;
  titleHintUk: string | null;
}

const WORDS_SECTION_HEADER =
  /^(?:words\s+to\s+learn|new\s+words(?:\s+to\s+learn)?|vocabulary(?:\s+to\s+learn)?|key\s+vocabulary|нові\s+слова|слова\s+(?:для\s+вивчення|на\s+вивчення)|лексика(?:\s+дня)?)\s*:?\s*$/i;

const INCORRECT_SECTION_HEADER =
  /^(?:words\s+used\s+incorrectly|incorrect\s+words|common\s+mistakes|mistakes\s+to\s+fix|слова,\s*вжиті\s+неправильно|неправильно\s+вжиті\s+слова|помилки\s+у\s+словах)\s*:?\s*$/i;

const RECOMMENDATIONS_SECTION_HEADER =
  /^(?:recommendations(?:,\s*ranked\s+by\s+importance)?|key\s+recommendations|grammar\s+fixes|рекомендації(?:\s+за\s+важливістю)?)\s*:?\s*$/i;

const OTHER_IGNORE_SECTION_HEADER =
  /^(?:where\s+i\s+went\s+wrong|teacher'?s\s+notes|tutor'?s\s+notes|my\s+own\s+notes|what\s+i\s+missed)\s*:?\s*$/i;

const TABLE_COL_HEADER =
  /^(?:english|word|phrase|expression)\s*[\t| ]+(?:українською|ukrainian|translation|переклад)(?:\s*[\t| ]+(?:example|приклад|usage|context))?\s*$/i;

const SINGLE_CELL_WORDS_HEADER =
  /^(?:english|word|phrase|expression|українською|ukrainian|translation|переклад|example|приклад|usage|context)\s*:?\s*$/i;

const INCORRECT_COL_HEADER =
  /^(?:you\s+said|wrong|сказано)\s*[\t| ]+(?:better|correct|краще|правильно)(?:\s*[\t| ]+(?:why|note|rule|чому|пояснення))?\s*$/i;

const SINGLE_CELL_INCORRECT_HEADER =
  /^(?:you\s+said|wrong|сказано|better|correct|краще|правильно|why|note|rule|чому|пояснення)\s*:?\s*$/i;

const MD_TABLE_SEPARATOR = /^\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?::?-{2,}:?)?\s*\|?$/;

function stripMarkdownFormatting(s: string): string {
  return s
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHeadingAndListPrefix(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^[-•*▪▫◦]\s+/, '')
    .trim();
}

function normalizeWordKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

function hasCyrillic(s: string): boolean {
  return /[а-яіїєґА-ЯІЇЄҐ]/.test(s);
}

function hasLatin(s: string): boolean {
  return /[a-zA-Z]/.test(s);
}

function parseWordsTableRow(line: string): TutorFeedbackWordToAdd | null {
  if (MD_TABLE_SEPARATOR.test(line)) return null;

  const cleaned = stripMarkdownFormatting(
    line
      .replace(/^[-•*▪▫◦]\s+/, '')
      .replace(/^\d+[.)]\s+/, '')
  );
  if (!cleaned || TABLE_COL_HEADER.test(cleaned)) return null;

  // 1. Tab or pipe separated: "| en | uk | example |" or "en \t uk \t example"
  if (cleaned.includes('\t') || cleaned.includes('|')) {
    const sep = cleaned.includes('\t') ? '\t' : '|';
    const parts = cleaned
      .split(sep)
      .map((p) => stripMarkdownFormatting(p))
      .filter(Boolean);
    if (parts.length >= 2 && hasLatin(parts[0])) {
      const en = parts[0];
      const uk = parts[1];
      const exampleEn = parts[2] || '';
      if (SINGLE_CELL_WORDS_HEADER.test(en) && SINGLE_CELL_WORDS_HEADER.test(uk)) return null;
      return {
        en,
        uk,
        ipa: '',
        readingUk: '',
        isPhrase: en.includes(' '),
        reasonUk: 'Зі списку репетитора (Words to learn)',
        ...(exampleEn ? { exampleEn } : {}),
      };
    }
  }

  // 2. Explicit dash/colon separator before Ukrainian text: "en — uk" or "en - uk | example"
  const dashMatch = cleaned.match(
    /^([A-Za-z][A-Za-z0-9\s'’/().,-]{1,75}?)\s+[–—-]\s+([А-ЯІЇЄҐа-яіїєґ].+)$/
  );
  if (dashMatch) {
    const en = dashMatch[1].trim();
    let ukPart = dashMatch[2].trim();
    let exampleEn = '';
    const splitEx = ukPart.match(
      /^(.+?)\s+(?:—|\||•|Example:)\s*([A-Z"“][A-Za-z0-9\s'’",.;:!?()/–—-]+)$/i
    );
    if (splitEx && !hasCyrillic(splitEx[2])) {
      ukPart = splitEx[1].trim();
      exampleEn = splitEx[2].trim();
    }
    return {
      en,
      uk: ukPart,
      ipa: '',
      readingUk: '',
      isPhrase: en.includes(' '),
      reasonUk: 'Зі списку репетитора',
      ...(exampleEn ? { exampleEn } : {}),
    };
  }

  // 3. Space-separated table row: "EnglishPhrases  УкраїнськийПереклад  Optional English Example."
  const latinThenCyr = cleaned.match(
    /^([A-Za-z][A-Za-z0-9\s'’/().,-]{1,80}?)\s+([А-ЯІЇЄҐа-яіїєґ].+)$/
  );
  if (latinThenCyr) {
    const en = latinThenCyr[1].trim();
    const rest = latinThenCyr[2].trim();

    let uk = rest;
    let exampleEn = '';

    const trailingExample = rest.match(
      /^(.+?[а-яіїєґА-ЯІЇЄҐ)»"'’.,!?])\s+([A-Z"“][A-Za-z0-9'’",.;:!?()/\-–—\s]{6,})$/
    );
    if (trailingExample && !hasCyrillic(trailingExample[2])) {
      uk = trailingExample[1].trim();
      exampleEn = trailingExample[2].trim();
    }

    return {
      en,
      uk,
      ipa: '',
      readingUk: '',
      isPhrase: en.includes(' '),
      reasonUk: 'Зі списку репетитора (Words to learn)',
      ...(exampleEn ? { exampleEn } : {}),
    };
  }

  // 4. Bare English word/phrase inside explicit Words to learn section
  if (
    hasLatin(cleaned) &&
    !hasCyrillic(cleaned) &&
    cleaned.length <= 55 &&
    cleaned.split(/\s+/).length <= 6
  ) {
    return {
      en: cleaned,
      uk: '',
      ipa: '',
      readingUk: '',
      isPhrase: cleaned.includes(' '),
      reasonUk: 'Зі списку репетитора (Words to learn)',
    };
  }

  return null;
}

function parseArrowPair(line: string): { wrong: string; better: string; tail?: string } | null {
  const cleanedLine = stripMarkdownFormatting(line.replace(/^[-•*▪▫◦]\s+/, ''));
  const arrowMatch = cleanedLine.match(/^(.+?)\s*(?:→|->|=>)\s*(.+)$/);
  if (!arrowMatch) return null;

  const cleanSide = (s: string) =>
    stripMarkdownFormatting(s)
      .replace(/^["“«']+/, '')
      .replace(/["”»']+$/, '')
      .trim();

  // Handle cases like `"wrong" (note) → "better"`
  let leftRaw = arrowMatch[1].trim();
  let leftNote = '';
  const leftParen = leftRaw.match(/^("[^"]+"|.+?)\s+\(([^)]+)\)$/);
  if (leftParen) {
    leftRaw = leftParen[1].trim();
    leftNote = leftParen[2].trim();
  }

  const wrong = cleanSide(leftRaw);
  let rightRaw = arrowMatch[2].trim();
  let tail: string | undefined = leftNote || undefined;

  // Trailing parenthetical note on the right side (in English or Ukrainian)
  const tailMatch = rightRaw.match(/^("[^"]+"|.+?)\s+\(([^)]{3,})\)$/);
  if (tailMatch) {
    rightRaw = tailMatch[1].trim();
    tail = tail ? `${tail}; ${tailMatch[2].trim()}` : tailMatch[2].trim();
  }

  const better = cleanSide(rightRaw);
  if (!wrong || !better) return null;
  return { wrong, better, tail };
}

export function extractStructuredTutorFeedback(rawText: string): StructuredTutorFeedback {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const wordsToLearn: TutorFeedbackWordToAdd[] = [];
  const seenWordKeys = new Set<string>();
  const rules: TutorRuleItem[] = [];
  const grammarFocus: string[] = [];
  const recommendations: string[] = [];

  let section: 'intro' | 'recommendations' | 'words_to_learn' | 'words_incorrect' | 'other' = 'intro';
  let hasExplicitWordsSection = false;
  let titleHintUk: string | null = null;

  let currentRec: {
    title: string;
    pairs: Array<{ wrong: string; better: string; tail?: string }>;
    notes: string[];
    drill: string;
  } | null = null;

  const flushCurrentRec = () => {
    if (!currentRec) return;
    const title = stripMarkdownFormatting(currentRec.title.replace(/^\d+[.)]\s*/, ''));
    if (title) {
      grammarFocus.push(title);
      recommendations.push(currentRec.drill ? `${title} — Drill: ${currentRec.drill}` : title);
    }
    const wrongEn = currentRec.pairs
      .slice(0, 4)
      .map((p) => p.wrong)
      .join(' / ');
    const betterEn = currentRec.pairs
      .slice(0, 4)
      .map((p) => p.better)
      .join(' / ');
    const ruleUk = currentRec.notes.join(' ').trim() || title;

    if (title && (wrongEn || currentRec.drill || ruleUk)) {
      rules.push({
        titleUk: title,
        wrongEn: wrongEn || '—',
        betterEn: betterEn || '—',
        ruleUk,
        drillEn: currentRec.drill,
      });
    }
    currentRec = null;
  };

  // Detect topic line (supports "# English feedback: grades debate, Nov 30")
  for (const l of lines.slice(0, 5)) {
    const cleanHeading = stripMarkdownFormatting(l.replace(/^#{1,6}\s+/, ''));
    const topicM = cleanHeading.match(/english\s+feedback\s*:\s*(.+)/i);
    if (topicM) {
      titleHintUk = `Відпрацювання після уроку: ${topicM[1].trim()}`;
      break;
    }
  }

  const isJunkHeaderTerm = (raw: string) => {
    const lower = normalizeWordKey(raw);
    return (
      !lower ||
      /^english\s+feedback\b/i.test(lower) ||
      /^recommendations\b/i.test(lower) ||
      /^words\s+to\s+learn\b/i.test(lower) ||
      /^words\s+used\s+incorrectly\b/i.test(lower) ||
      /^where\s+i\s+went\s+wrong\b/i.test(lower)
    );
  };

  const pushWord = (item: TutorFeedbackWordToAdd | null) => {
    if (!item || !item.en) return;
    if (isJunkHeaderTerm(item.en)) return;
    const key = normalizeWordKey(item.en);
    if (!key || seenWordKeys.has(key)) return;
    seenWordKeys.add(key);
    wordsToLearn.push(item);
  };

  const pushBetterExpressions = (wrong: string, betterRaw: string, why: string) => {
    const candidates = betterRaw
      .split(/\s+\/\s+|\s+or\s+/i)
      .map((c) => stripMarkdownFormatting(c).replace(/^["“«']+|["”»']+$/g, '').trim())
      .filter((c) => c && hasLatin(c) && !hasCyrillic(c) && c.length >= 2 && c.split(/\s+/).length <= 6);

    for (const candidate of candidates) {
      pushWord({
        en: candidate,
        uk: '',
        ipa: '',
        readingUk: '',
        isPhrase: candidate.includes(' '),
        reasonUk: `Замість «${wrong}» — ${why || 'точніший вибір слова (Words used incorrectly)'}`,
        exampleEn: candidate,
      });
    }
  };

  const wordsSectionLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const isHeadingLine = /^#{1,6}\s+/.test(rawLine);
    const headingClean = stripMarkdownFormatting(rawLine.replace(/^#{1,6}\s+/, ''));
    const lineClean = stripMarkdownFormatting(stripHeadingAndListPrefix(rawLine));

    if (RECOMMENDATIONS_SECTION_HEADER.test(headingClean)) {
      flushCurrentRec();
      section = 'recommendations';
      continue;
    }
    if (WORDS_SECTION_HEADER.test(headingClean)) {
      flushCurrentRec();
      section = 'words_to_learn';
      hasExplicitWordsSection = true;
      continue;
    }
    if (INCORRECT_SECTION_HEADER.test(headingClean)) {
      flushCurrentRec();
      section = 'words_incorrect';
      continue;
    }
    if (OTHER_IGNORE_SECTION_HEADER.test(headingClean)) {
      flushCurrentRec();
      section = 'other';
      continue;
    }

    if (section === 'other') {
      continue;
    }

    if (section === 'words_to_learn') {
      if (isHeadingLine) {
        section = 'other';
        continue;
      }
      if (MD_TABLE_SEPARATOR.test(rawLine)) continue;
      if (TABLE_COL_HEADER.test(lineClean.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim())) continue;
      if (wordsSectionLines.length < 3 && SINGLE_CELL_WORDS_HEADER.test(lineClean)) continue;
      wordsSectionLines.push(rawLine);
      continue;
    }

    if (section === 'words_incorrect') {
      if (isHeadingLine) {
        section = 'other';
        continue;
      }
      if (MD_TABLE_SEPARATOR.test(rawLine)) continue;
      const flatHeaderCheck = lineClean.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
      if (INCORRECT_COL_HEADER.test(flatHeaderCheck) || SINGLE_CELL_INCORRECT_HEADER.test(lineClean)) {
        continue;
      }

      const stripQuotes = (s: string) =>
        stripMarkdownFormatting(s).replace(/^["“«']+|["”»']+$/g, '').trim();

      // Pipe or tab separated Markdown table: "| eradicate grades | abolish / get rid of grades | eradicate is for diseases |"
      if (rawLine.includes('\t') || rawLine.includes('|')) {
        const sep = rawLine.includes('\t') ? '\t' : '|';
        const parts = rawLine
          .split(sep)
          .map((p) => stripQuotes(p))
          .filter(Boolean);
        if (parts.length >= 2) {
          const w0 = parts[0];
          const b1 = parts[1];
          if (SINGLE_CELL_INCORRECT_HEADER.test(w0) && SINGLE_CELL_INCORRECT_HEADER.test(b1)) continue;
          rules.push({
            titleUk: `Вибір слова: «${w0}» → «${b1}»`,
            wrongEn: w0,
            betterEn: b1,
            ruleUk: parts[2] || 'Зауваження репетитора щодо вживання слова',
            drillEn: b1,
          });
          pushBetterExpressions(w0, b1, parts[2] || 'правильний варіант із розділу Words used incorrectly');
          continue;
        }
      }

      const arrow = parseArrowPair(rawLine);
      if (arrow) {
        rules.push({
          titleUk: `Вибір слова: «${arrow.wrong}» → «${arrow.better}»`,
          wrongEn: arrow.wrong,
          betterEn: arrow.better,
          ruleUk: arrow.tail || 'Неправильно вжите слово з фідбеку репетитора',
          drillEn: arrow.better,
        });
        pushBetterExpressions(arrow.wrong, arrow.better, arrow.tail || 'правильний варіант із фідбеку');
        continue;
      }

      const mSpace = lineClean.match(
        /^([A-Za-z"“'’][A-Za-z0-9\s"“”'’.,!?/-]{1,45}?)\s{2,}([A-Za-z"“'’][A-Za-z0-9\s"“”'’.,!?/-]{1,45}?)\s{2,}(.+)$/
      );
      if (mSpace) {
        rules.push({
          titleUk: `Вибір слова: «${mSpace[1].trim()}» → «${mSpace[2].trim()}»`,
          wrongEn: mSpace[1].trim(),
          betterEn: mSpace[2].trim(),
          ruleUk: mSpace[3].trim(),
          drillEn: mSpace[2].trim(),
        });
        pushBetterExpressions(mSpace[1].trim(), mSpace[2].trim(), mSpace[3].trim());
        continue;
      }

      const quoteStart = lineClean.match(
        /^([A-Za-z'’-]+(?:\s+[A-Za-z'’-]+)?)\s+([A-Za-z'’-]+(?:\s+[A-Za-z'’-]+)?)\s+([("“].+)$/
      );
      if (quoteStart) {
        rules.push({
          titleUk: `Вибір слова: «${quoteStart[1]}» → «${quoteStart[2]}»`,
          wrongEn: quoteStart[1],
          betterEn: quoteStart[2],
          ruleUk: quoteStart[3],
          drillEn: quoteStart[2],
        });
        pushBetterExpressions(quoteStart[1], quoteStart[2], quoteStart[3]);
        continue;
      }
      continue;
    }

    // Numbered recommendation item (handles both "1. Title" and "### 1. Title")
    const numberedRec = headingClean.match(/^(\d+)[.)]\s+(.+)$/);
    if (numberedRec) {
      flushCurrentRec();
      section = 'recommendations';
      currentRec = {
        title: numberedRec[2].trim(),
        pairs: [],
        notes: [],
        drill: '',
      };
      continue;
    }

    if (section === 'recommendations' && currentRec) {
      const bulletStripped = stripMarkdownFormatting(rawLine.replace(/^[-•*▪▫◦]\s+/, ''));
      if (/^drill\s*:/i.test(bulletStripped)) {
        currentRec.drill = bulletStripped.replace(/^drill\s*:\s*/i, '').trim();
        continue;
      }
      // Handle multiple arrow pairs on one line separated by " / "
      if (bulletStripped.includes(' / ') && (bulletStripped.includes('→') || bulletStripped.includes('->'))) {
        const subParts = bulletStripped.split(/\s+\/\s+/);
        let addedSub = false;
        for (const sp of subParts) {
          const arrow = parseArrowPair(sp);
          if (arrow) {
            currentRec.pairs.push(arrow);
            addedSub = true;
          }
        }
        if (addedSub) continue;
      }

      const arrow = parseArrowPair(rawLine);
      if (arrow) {
        currentRec.pairs.push(arrow);
        continue;
      }
      if (bulletStripped) {
        currentRec.notes.push(bulletStripped);
      }
      continue;
    }

    if (section === 'intro') {
      const arrow = parseArrowPair(rawLine);
      if (arrow) {
        rules.push({
          titleUk: 'Виправлення від репетитора',
          wrongEn: arrow.wrong,
          betterEn: arrow.better,
          ruleUk: arrow.tail || 'Рекомендоване формулювання з фідбеку',
          drillEn: arrow.better,
        });
      }
    }
  }

  flushCurrentRec();

  if (wordsSectionLines.length > 0) {
    const singleLineHits = wordsSectionLines.filter(
      (l) => l.includes('\t') || l.includes('|') || (hasLatin(l) && hasCyrillic(l))
    ).length;

    if (singleLineHits >= Math.max(1, Math.floor(wordsSectionLines.length * 0.4))) {
      for (const wl of wordsSectionLines) {
        pushWord(parseWordsTableRow(wl));
      }
    } else {
      let idx = 0;
      while (idx < wordsSectionLines.length) {
        const cur = stripMarkdownFormatting(wordsSectionLines[idx].replace(/^[-•*]\s+/, ''));
        const next = wordsSectionLines[idx + 1]
          ? stripMarkdownFormatting(wordsSectionLines[idx + 1])
          : '';
        const third = wordsSectionLines[idx + 2]
          ? stripMarkdownFormatting(wordsSectionLines[idx + 2])
          : '';

        if (hasLatin(cur) && !hasCyrillic(cur) && next && hasCyrillic(next) && !hasLatin(next)) {
          let exampleEn = '';
          let step = 2;
          if (third && hasLatin(third) && !hasCyrillic(third) && third.split(/\s+/).length >= 4) {
            exampleEn = third;
            step = 3;
          }
          pushWord({
            en: cur.trim(),
            uk: next.trim(),
            ipa: '',
            readingUk: '',
            isPhrase: cur.trim().includes(' '),
            reasonUk: 'Зі списку репетитора (Words to learn)',
            ...(exampleEn ? { exampleEn } : {}),
          });
          idx += step;
          continue;
        }
        pushWord(parseWordsTableRow(wordsSectionLines[idx]));
        idx += 1;
      }
    }
  } else {
    for (const line of lines) {
      if (/^#{1,6}\s+/.test(line)) continue;
      if (line.includes('→') || line.includes('->')) continue;
      const cleaned = stripMarkdownFormatting(stripHeadingAndListPrefix(line));
      if (isJunkHeaderTerm(cleaned)) continue;
      const m = cleaned.match(/^([A-Za-z][A-Za-z\s'’/()-]{1,50}?)\s+[-–—:]\s+([А-ЯІЇЄҐа-яіїєґ].+)$/);
      if (m) {
        pushWord({
          en: m[1].trim(),
          uk: m[2].trim(),
          ipa: '',
          readingUk: '',
          isPhrase: m[1].trim().includes(' '),
          reasonUk: 'Виділено з нотатки репетитора',
        });
      }
    }
  }

  return {
    wordsToLearn,
    rules,
    grammarFocus,
    recommendations,
    hasExplicitWordsSection,
    titleHintUk,
  };
}
