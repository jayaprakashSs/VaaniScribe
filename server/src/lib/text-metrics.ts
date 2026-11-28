const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const LATIN_REGEX = /[A-Za-z]/;
const ARABIC_REGEX = /[\u0600-\u06FF]/;
const BENGALI_REGEX = /[\u0980-\u09FF]/;
const TAMIL_REGEX = /[\u0B80-\u0BFF]/;

const COMMON_HINGLISH_MARKERS = new Set([
  'aaj',
  'kal',
  'kya',
  'kaise',
  'hai',
  'hain',
  'hoon',
  'hum',
  'aap',
  'tum',
  'mera',
  'meri',
  'mere',
  'karna',
  'karte',
  'karo',
  'nahi',
  'nahin',
  'haan',
  'aur',
  'lekin',
  'abhi',
  'bahut',
  'theek',
  'namaste',
  'shukriya',
  'dhanyavaad',
  'samajh',
  'baat',
  'batao',
  'kyunki',
  'par',
  'se',
  'ko',
  'ka',
  'ki',
  'ke',
  'mein',
  'yeh',
  'woh',
]);

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Infers language codes from transcript text using Unicode script detection
 * plus lightweight Hinglish lexical markers when Romanized Hindi is mixed with English.
 */
export function detectLanguagesFromText(text: string): string[] {
  const found = new Set<string>();

  if (DEVANAGARI_REGEX.test(text)) {
    found.add('hi');
  }
  if (ARABIC_REGEX.test(text)) {
    found.add('ur');
  }
  if (BENGALI_REGEX.test(text)) {
    found.add('bn');
  }
  if (TAMIL_REGEX.test(text)) {
    found.add('ta');
  }
  if (LATIN_REGEX.test(text)) {
    found.add('en');
    const tokens = text.toLowerCase().match(/[a-z]+/g) ?? [];
    const hinglishMatches = tokens.filter((t) => COMMON_HINGLISH_MARKERS.has(t));
    if (hinglishMatches.length >= 2) {
      found.add('hi');
    }
  }

  return Array.from(found);
}

export function deriveTitleFromContent(content: string): string {
  const normalized = content.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return 'Untitled Transcription';
  }
  const words = normalized.split(' ').slice(0, 8).join(' ');
  return words.length > 72 ? `${words.slice(0, 69)}...` : words;
}
