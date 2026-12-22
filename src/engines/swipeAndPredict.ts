import { DictionaryEntry, TextShortcut } from '../types/nexokey';

export interface Point {
  x: number;
  y: number;
}

// Normalized QWERTY key coordinates (x: 0..10, y: 0..3)
export const QWERTY_KEY_COORDS: Record<string, Point> = {
  q: { x: 0.5, y: 0.5 }, w: { x: 1.5, y: 0.5 }, e: { x: 2.5, y: 0.5 }, r: { x: 3.5, y: 0.5 },
  t: { x: 4.5, y: 0.5 }, y: { x: 5.5, y: 0.5 }, u: { x: 6.5, y: 0.5 }, i: { x: 7.5, y: 0.5 },
  o: { x: 8.5, y: 0.5 }, p: { x: 9.5, y: 0.5 },
  a: { x: 0.9, y: 1.5 }, s: { x: 1.9, y: 1.5 }, d: { x: 2.9, y: 1.5 }, f: { x: 3.9, y: 1.5 },
  g: { x: 4.9, y: 1.5 }, h: { x: 5.9, y: 1.5 }, j: { x: 6.9, y: 1.5 }, k: { x: 7.9, y: 1.5 },
  l: { x: 8.9, y: 1.5 },
  z: { x: 1.6, y: 2.5 }, x: { x: 2.6, y: 2.5 }, c: { x: 3.6, y: 2.5 }, v: { x: 4.6, y: 2.5 },
  b: { x: 5.6, y: 2.5 }, n: { x: 6.6, y: 2.5 }, m: { x: 7.6, y: 2.5 },
};

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function resample(points: Point[], n = 20): Point[] {
  if (points.length === 0) return [];
  if (points.length === 1) return Array(n).fill(points[0]);

  const lengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist(points[i - 1], points[i]);
    lengths.push(total);
  }
  if (total < 0.001) return Array(n).fill(points[0]);

  const out: Point[] = [];
  for (let k = 0; k < n; k++) {
    const target = (k / (n - 1)) * total;
    let idx = 1;
    while (idx < lengths.length - 1 && lengths[idx] < target) idx++;
    const segLen = lengths[idx] - lengths[idx - 1] || 1;
    const t = (target - lengths[idx - 1]) / segLen;
    out.push({
      x: points[idx - 1].x + (points[idx].x - points[idx - 1].x) * t,
      y: points[idx - 1].y + (points[idx].y - points[idx - 1].y) * t,
    });
  }
  return out;
}

function wordIdealPath(word: string): Point[] | null {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (clean.length < 2) return null;
  const pts: Point[] = [];
  for (const ch of clean) {
    const c = QWERTY_KEY_COORDS[ch];
    if (!c) return null;
    pts.push(c);
  }
  return resample(pts, 20);
}

/**
 * Matches a normalized swipe trail (x: 0..10, y: 0..3) against English dictionary words.
 */
export function matchSwipeGesture(
  rawPoints: Point[],
  dictionary: string[],
  limit = 4
): string[] {
  if (rawPoints.length < 4) return [];
  const start = rawPoints[0];
  const end = rawPoints[rawPoints.length - 1];
  const gesture = resample(rawPoints, 20);

  const scored: Array<{ word: string; score: number }> = [];

  for (const word of dictionary) {
    const clean = word.toLowerCase();
    if (clean.length < 2 || clean.length > 14) continue;
    const firstKey = QWERTY_KEY_COORDS[clean[0]];
    const lastKey = QWERTY_KEY_COORDS[clean[clean.length - 1]];
    if (!firstKey || !lastKey) continue;

    // Fast endpoint gate
    const startDist = dist(start, firstKey);
    const endDist = dist(end, lastKey);
    if (startDist > 1.7 || endDist > 1.7) continue;

    const ideal = wordIdealPath(clean);
    if (!ideal) continue;

    let shapeSum = 0;
    for (let i = 0; i < 20; i++) {
      shapeSum += dist(gesture[i], ideal[i]);
    }
    const avgShape = shapeSum / 20;
    const score = startDist * 1.4 + endDist * 1.4 + avgShape * 1.25;
    scored.push({ word, score });
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, limit).map((s) => s.word);
}

const NEXT_WORD_MAP: Record<string, string[]> = {
  i: ['am', 'will', 'love', 'need', 'have', 'think'],
  you: ['are', 'can', 'will', 'know', 'want'],
  we: ['are', 'can', 'should', 'will'],
  how: ['are', 'is', 'about', 'can'],
  good: ['morning', 'night', 'evening', 'idea', 'luck'],
  thank: ['you', 'so', 'god'],
  thanks: ['for', 'a', 'so'],
  see: ['you', 'soon', 'that'],
  please: ['send', 'check', 'help', 'share'],
  can: ['you', 'we', 'i'],
  what: ['is', 'are', 'about', 'time'],
  ami: ['তোমাকে', 'বাংলা', 'ভালোবাসি'],
  'আমি': ['তোমাকে', 'বাংলা', 'এখন', 'আজ', 'ভালো'],
  'তুমি': ['কেমন', 'কোথায়', 'কি', 'আজ'],
  'কেমন': ['আছো', 'আছেন', 'লাগছে'],
  'ভালো': ['আছি', 'আছেন', 'লাগছে', 'হয়েছে'],
  'বাংলা': ['ভাষা', 'কীবোর্ড', 'গান'],
  'ধন্যবাদ': ['ভাই', 'আপু', 'বন্ধু', 'আপনাকে'],
  'আজকে': ['কি', 'আমার', 'সন্ধ্যায়'],
};

const AUTOCORRECT_MAP: Record<string, string> = {
  teh: 'the',
  adn: 'and',
  recieve: 'receive',
  definately: 'definitely',
  seperate: 'separate',
  untill: 'until',
  becuase: 'because',
  thier: 'their',
  wiht: 'with',
  taht: 'that',
  waht: 'what',
  dont: "don't",
  cant: "can't",
  wont: "won't",
  im: "I'm",
  ive: "I've",
  yuo: 'you',
  form: 'from',
  msessage: 'message',
  keybaord: 'keyboard',
  tommorow: 'tomorrow',
  langauge: 'language',
  bngla: 'bangla',
  nexokye: 'nexokey',
};

export function getActiveWordToken(text: string, cursorPos: number): {
  token: string;
  start: number;
  end: number;
  prevWord: string;
} {
  const before = text.slice(0, cursorPos);
  const after = text.slice(cursorPos);
  const startMatch = before.match(/[^\s.,!?;:()[\]{}"']+$/);
  const endMatch = after.match(/^[^\s.,!?;:()[\]{}"']+/);
  const start = startMatch ? before.length - startMatch[0].length : cursorPos;
  const end = endMatch ? cursorPos + endMatch[0].length : cursorPos;
  const token = text.slice(start, end);

  const prevSlice = text.slice(0, start).trim();
  const prevParts = prevSlice.split(/\s+/);
  const prevWord = prevParts.length > 0 ? prevParts[prevParts.length - 1].toLowerCase() : '';

  return { token, start, end, prevWord };
}

export function getSuggestions(params: {
  token: string;
  prevWord: string;
  language: 'en' | 'bn-native' | 'bn-phonetic';
  baseWordsEn: string[];
  baseWordsBn: string[];
  personalDict: DictionaryEntry[];
  shortcuts: TextShortcut[];
  autoCorrect: boolean;
  nextWordPrediction: boolean;
}): { items: string[]; autoCorrection?: string; shortcutExpansion?: string } {
  const {
    token,
    prevWord,
    language,
    baseWordsEn,
    baseWordsBn,
    personalDict,
    shortcuts,
    autoCorrect,
    nextWordPrediction,
  } = params;

  const lower = token.toLowerCase();
  if (!token) {
    if (!nextWordPrediction) return { items: [] };
    const next = NEXT_WORD_MAP[prevWord] || (language === 'en' ? ['I', 'Hello', 'Thanks'] : ['আমি', 'কেমন', 'ধন্যবাদ']);
    return { items: next.slice(0, 4) };
  }

  const matchedShortcut = shortcuts.find(
    (s) =>
      s.trigger.toLowerCase() === lower &&
      (s.language === 'any' || (language === 'en' ? s.language === 'en' : s.language === 'bn'))
  );

  const pool =
    language === 'en'
      ? [
          ...personalDict.filter((d) => d.language === 'en').map((d) => d.word),
          ...baseWordsEn,
        ]
      : [
          ...personalDict.filter((d) => d.language === 'bn').map((d) => d.word),
          ...baseWordsBn,
        ];

  const uniqueMatches: string[] = [];
  const seen = new Set<string>();

  if (matchedShortcut) {
    uniqueMatches.push(matchedShortcut.expansion);
    seen.add(matchedShortcut.expansion.toLowerCase());
  }

  let autoCorrection: string | undefined;
  if (autoCorrect && language === 'en' && AUTOCORRECT_MAP[lower]) {
    autoCorrection = AUTOCORRECT_MAP[lower];
    uniqueMatches.push(autoCorrection);
    seen.add(autoCorrection.toLowerCase());
  }

  for (const w of pool) {
    const wl = w.toLowerCase();
    if (wl.startsWith(lower) && !seen.has(wl)) {
      uniqueMatches.push(w);
      seen.add(wl);
      if (uniqueMatches.length >= 4) break;
    }
  }

  return {
    items: uniqueMatches.slice(0, 4),
    autoCorrection,
    shortcutExpansion: matchedShortcut?.expansion,
  };
}
