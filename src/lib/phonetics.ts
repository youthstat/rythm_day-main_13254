/**
 * Генерує зрозумілу практичну транскрипцію «Як читати англійську» українськими літерами з наголосом.
 * Використовує IPA (якщо є) або правила читання англійської орфографії як надійний резерв.
 */
export function ipaOrWordToUkrainianReading(en: string, ipa?: string | null): string {
  const cleanIpa = (ipa || '').replace(/^\/+|\/+$/g, '').trim();
  if (cleanIpa) {
    const wordsIpa = cleanIpa.split(/\s+/).filter(Boolean);
    const converted = wordsIpa.map((token) => convertIpaTokenToUk(token));
    if (converted.every(Boolean)) {
      return converted.join(' ');
    }
  }
  return approximateEnglishSpellingToUk(en);
}

function convertIpaTokenToUk(ipaToken: string): string {
  // Split by syllable dots or stress marks while remembering primary stress
  const raw = ipaToken.replace(/[,]/g, '.');
  // Replace multi-char IPA sequences first
  const mapSeq: Array<[RegExp, string]> = [
    [/tʃ/g, 'ч'],
    [/dʒ/g, 'дж'],
    [/eɪ/g, 'ей'],
    [/aɪ/g, 'ай'],
    [/ɔɪ/g, 'ой'],
    [/aʊ/g, 'ау'],
    [/oʊ|əʊ/g, 'оу'],
    [/ɪə/g, 'іа'],
    [/eə|ɛə/g, 'еа'],
    [/ʊə/g, 'уа'],
    [/ɜːr|ɜr|ɜː/g, 'ер'],
    [/ɑːr|ɑr/g, 'ар'],
    [/ɔːr|ɔr/g, 'ор'],
    [/iː/g, 'і'],
    [/uː/g, 'у'],
    [/ɑː|ɑ/g, 'а'],
    [/ɔː|ɒ|ɔ/g, 'о'],
    [/æ/g, 'е'],
    [/ʌ/g, 'а'],
    [/ə/g, 'е'],
    [/ɪ/g, 'і'],
    [/ɛ|e/g, 'е'],
    [/ʊ|u/g, 'у'],
    [/θ/g, 'с'],
    [/ð/g, 'з'],
    [/ʃ/g, 'ш'],
    [/ʒ/g, 'ж'],
    [/ŋ/g, 'нґ'],
    [/j/g, 'й'],
    [/w/g, 'в'],
    [/ɹ|r/g, 'р'],
    [/ɡ|g/g, 'ґ'],
    [/k/g, 'к'],
    [/p/g, 'п'],
    [/b/g, 'б'],
    [/t/g, 'т'],
    [/d/g, 'д'],
    [/f/g, 'ф'],
    [/v/g, 'в'],
    [/s/g, 'с'],
    [/z/g, 'з'],
    [/h/g, 'г'],
    [/m/g, 'м'],
    [/n/g, 'н'],
    [/l/g, 'л'],
    [/ː/g, ''],
    [/ˈ/g, 'ˈ'],
    [/ˌ/g, '.'],
  ];

  let out = raw;
  for (const [re, rep] of mapSeq) {
    out = out.replace(re, rep);
  }

  // Emphasize stressed segment if ˈ exists
  if (out.includes('ˈ')) {
    const parts = out
      .split('.')
      .filter(Boolean)
      .flatMap((part) => {
        if (!part.includes('ˈ')) return [part];
        const idx = part.indexOf('ˈ');
        const before = part.slice(0, idx);
        const after = part.slice(idx + 1);
        const res: string[] = [];
        if (before) res.push(before);
        if (after) res.push(after.toUpperCase());
        return res;
      });
    return parts.join('-').replace(/--+/g, '-');
  }

  return out.replace(/\./g, '-').replace(/--+/g, '-');
}

function approximateEnglishSpellingToUk(en: string): string {
  const words = en.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return words
    .map((w) => {
      let s = w;
      // Handle silent trailing 'e' and vowel+consonant+e BEFORE replacing letters with Cyrillic
      s = s
        .replace(/([a-z])e\b/g, '$1')
        .replace(/tion\b/g, 'шн')
        .replace(/sion\b/g, 'жн')
        .replace(/ous\b/g, 'ас')
        .replace(/igh/g, 'ай')
        .replace(/ough/g, 'аф')
        .replace(/sh/g, 'ш')
        .replace(/ch/g, 'ч')
        .replace(/th/g, 'з')
        .replace(/ph/g, 'ф')
        .replace(/qu/g, 'кв')
        .replace(/ee|ea/g, 'і')
        .replace(/oo/g, 'у')
        .replace(/ai|ay/g, 'ей')
        .replace(/ou|ow/g, 'ау')
        .replace(/oi|oy/g, 'ой')
        .replace(/c(?=[eiy])/g, 'с')
        .replace(/c/g, 'к')
        .replace(/dge/g, 'дж')
        .replace(/g(?=[eiy])/g, 'дж')
        .replace(/g/g, 'ґ')
        .replace(/j/g, 'дж')
        .replace(/w/g, 'в')
        .replace(/x/g, 'кс')
        .replace(/y\b/g, 'і')
        .replace(/y/g, 'й')
        .replace(/a/g, 'а')
        .replace(/e/g, 'е')
        .replace(/i/g, 'і')
        .replace(/o/g, 'о')
        .replace(/u/g, 'а')
        .replace(/b/g, 'б')
        .replace(/d/g, 'д')
        .replace(/f/g, 'ф')
        .replace(/h/g, 'г')
        .replace(/k/g, 'к')
        .replace(/l/g, 'л')
        .replace(/m/g, 'м')
        .replace(/n/g, 'н')
        .replace(/p/g, 'п')
        .replace(/r/g, 'р')
        .replace(/s/g, 'с')
        .replace(/t/g, 'т')
        .replace(/v/g, 'в')
        .replace(/z/g, 'з');
      return s || w;
    })
    .join(' ');
}
