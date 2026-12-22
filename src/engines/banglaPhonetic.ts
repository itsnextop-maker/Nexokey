/**
 * Unicode-safe Bangla phonetic transliteration engine (Avro-inspired).
 * Runs 100% locally and offline with zero external dependencies.
 */

const EXACT_PHONETIC_WORDS: Record<string, string> = {
  ami: 'আমি',
  amra: 'আমরা',
  amar: 'আমার',
  amader: 'আমাদের',
  amake: 'আমাকে',
  tumi: 'তুমি',
  tomar: 'তোমার',
  tomader: 'তোমাদের',
  tomake: 'তোমাকে',
  apni: 'আপনি',
  apnar: 'আপনার',
  apnake: 'আপনাকে',
  she: 'সে',
  tini: 'তিনি',
  tar: 'তার',
  tara: 'তারা',
  bangla: 'বাংলা',
  banglay: 'বাংলায়',
  bangladesh: 'বাংলাদেশ',
  bhasha: 'ভাষা',
  kemon: 'কেমন',
  achen: 'আছেন',
  acho: 'আছো',
  achis: 'আছিস',
  achi: 'আছি',
  bhalo: 'ভালো',
  valo: 'ভালো',
  bhalobasha: 'ভালোবাসা',
  valobasha: 'ভালোবাসা',
  bhalobashi: 'ভালোবাসি',
  valobashi: 'ভালোবাসি',
  dhonnobad: 'ধন্যবাদ',
  dhonno: 'ধন্য',
  shagotom: 'স্বাগতম',
  nomoshkar: 'নমস্কার',
  salam: 'সালাম',
  assalamu: 'আসসালামু',
  alaikum: 'আলাইকুম',
  kotha: 'কথা',
  kothay: 'কোথায়',
  ki: 'কি',
  kono: 'কোনো',
  kobe: 'কবে',
  keno: 'কেন',
  kivabe: 'কিভাবে',
  korbo: 'করবো',
  kori: 'করি',
  koro: 'করো',
  korchi: 'করছি',
  kore: 'করে',
  kaj: 'কাজ',
  shomoy: 'সময়',
  somoy: 'সময়',
  din: 'দিন',
  raat: 'রাত',
  rat: 'রাত',
  sokal: 'সকাল',
  shokal: 'সকাল',
  bikal: 'বিকাল',
  shondha: 'সন্ধ্যা',
  aaj: 'আজ',
  aj: 'আজ',
  ajke: 'আজকে',
  kal: 'কাল',
  kalke: 'কালকে',
  ekhon: 'এখন',
  ekhane: 'এখানে',
  okhane: 'ওখানে',
  gaan: 'গান',
  gan: 'গান',
  gai: 'গাই',
  boi: 'বই',
  desh: 'দেশ',
  manush: 'মানুষ',
  bondhu: 'বন্ধু',
  poribar: 'পরিবার',
  bari: 'বাড়ি',
  ghor: 'ঘর',
  shohore: 'শহরে',
  dhaka: 'ঢাকা',
  chattogram: 'চট্টগ্রাম',
  sylhet: 'সিলেট',
  khub: 'খুব',
  shundor: 'সুন্দর',
  sundor: 'সুন্দর',
  jibon: 'জীবন',
  shopno: 'স্বপ্ন',
  sopno: 'স্বপ্ন',
  asha: 'আশা',
  mon: 'মন',
  hridoy: 'হৃদয়',
  prem: 'প্রেম',
  khabar: 'খাবার',
  pani: 'পানি',
  cha: 'চা',
  ha: 'হ্যাঁ',
  hya: 'হ্যাঁ',
  na: 'না',
  noi: 'নয়',
  hobe: 'হবে',
  hoyeche: 'হয়েছে',
  holo: 'হলো',
  hoye: 'হয়ে',
  jabo: 'যাবো',
  jai: 'যাই',
  jawa: 'যাওয়া',
  ashe: 'আসে',
  asho: 'আসো',
  asbo: 'আসবো',
  dekhi: 'দেখি',
  dekho: 'দেখো',
  dekha: 'দেখা',
  shuni: 'শুনি',
  shono: 'শোনো',
  likhi: 'লিখি',
  lekha: 'লেখা',
  poth: 'পথ',
  akash: 'আকাশ',
  bristi: 'বৃষ্টি',
  brishti: 'বৃষ্টি',
  nodii: 'নদী',
  nodi: 'নদী',
  ful: 'ফুল',
  chand: 'চাঁদ',
  surjo: 'সূর্য',
  shurjo: 'সূর্য',
  alo: 'আলো',
  chaya: 'ছায়া',
  shanti: 'শান্তি',
  sukh: 'সুখ',
  dukkho: 'দুঃখ',
  ekta: 'একটা',
  ekti: 'একটি',
  onek: 'অনেক',
  shob: 'সব',
  sob: 'সব',
  shobai: 'সবাই',
  sobai: 'সবাই',
  aro: 'আরো',
  ar: 'আর',
  ebong: 'এবং',
  kintu: 'কিন্তু',
  tobe: 'তবে',
  jodi: 'যদি',
  tai: 'তাই',
  thik: 'ঠিক',
  achha: 'আচ্ছা',
  acha: 'আচ্ছা',
  sotti: 'সত্যি',
  bujhlam: 'বুঝলাম',
  bujhi: 'বুঝি',
  jani: 'জানি',
  jano: 'জানো',
  parbo: 'পারবো',
  pari: 'পারি',
  chai: 'চাই',
  dorkar: 'দরকার',
  proyojon: 'প্রয়োজন',
  shohoj: 'সহজ',
  kothin: 'কঠিন',
  notun: 'নতুন',
  purono: 'পুরোনো',
  boro: 'বড়',
  choto: 'ছোট',
  shuru: 'শুরু',
  shesh: 'শেষ',
  sesh: 'শেষ',
  dhaka1: 'ঢাকা',
  next: 'নেক্সট',
  nexokey: 'নেক্সোকি',
  hello: 'হ্যালো',
  hi: 'হাই',
  thanks: 'থ্যাংকস',
  sorry: 'সরি',
  please: 'প্লিজ',
};

const CONSONANTS: Array<[string, string]> = [
  ['chh', 'ছ'],
  ['khn', 'খ্ন'],
  ['sh', 'শ'],
  ['kh', 'খ'],
  ['gh', 'ঘ'],
  ['ch', 'চ'],
  ['jh', 'ঝ'],
  ['th', 'থ'],
  ['dh', 'ধ'],
  ['ph', 'ফ'],
  ['bh', 'ভ'],
  ['ng', 'ং'],
  ['Sh', 'ষ'],
  ['Th', 'ঠ'],
  ['Dh', 'ঢ'],
  ['T', 'ট'],
  ['D', 'ড'],
  ['N', 'ণ'],
  ['R', 'ড়'],
  ['k', 'ক'],
  ['g', 'গ'],
  ['c', 'চ'],
  ['j', 'জ'],
  ['t', 'ত'],
  ['d', 'দ'],
  ['n', 'ন'],
  ['p', 'প'],
  ['f', 'ফ'],
  ['b', 'ব'],
  ['v', 'ভ'],
  ['m', 'ম'],
  ['y', 'য'],
  ['r', 'র'],
  ['l', 'ল'],
  ['s', 'স'],
  ['h', 'হ'],
  ['w', 'ও'],
  ['z', 'জ'],
  ['q', 'ক'],
  ['x', 'ক্স'],
];

const VOWELS: Array<[string, string, string]> = [
  // [roman, standalone, kar/matra]
  ['oi', 'ঐ', 'ৈ'],
  ['ou', 'ঔ', 'ৌ'],
  ['aa', 'আ', 'া'],
  ['ee', 'ঈ', 'ী'],
  ['oo', 'উ', 'ু'],
  ['O', 'ও', 'ো'],
  ['I', 'ঈ', 'ী'],
  ['U', 'ঊ', 'ূ'],
  ['a', 'আ', 'া'],
  ['i', 'ই', 'ি'],
  ['u', 'উ', 'ু'],
  ['e', 'এ', 'ে'],
  ['o', 'অ', ''],
];

const BANGLA_DIGITS: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

export function transliterateWord(raw: string): string {
  if (!raw) return '';
  if (raw === '.') return '।';

  const lower = raw.toLowerCase();
  if (EXACT_PHONETIC_WORDS[raw]) return EXACT_PHONETIC_WORDS[raw];
  if (EXACT_PHONETIC_WORDS[lower]) return EXACT_PHONETIC_WORDS[lower];

  let i = 0;
  let out = '';
  let afterConsonant = false;

  while (i < raw.length) {
    const rest = raw.slice(i);

    if (rest.startsWith('^^')) {
      out += 'ঁ';
      i += 2;
      afterConsonant = false;
      continue;
    }

    if (rest.startsWith(':')) {
      out += 'ঃ';
      i += 1;
      afterConsonant = false;
      continue;
    }

    if (rest.startsWith('`')) {
      out += '্';
      i += 1;
      afterConsonant = false;
      continue;
    }

    const digit = BANGLA_DIGITS[raw[i]];
    if (digit) {
      out += digit;
      i += 1;
      afterConsonant = false;
      continue;
    }

    // Check vowels
    let matchedVowel: [string, string, string] | null = null;
    for (const v of VOWELS) {
      if (rest.startsWith(v[0])) {
        matchedVowel = v;
        break;
      }
      if (rest.toLowerCase().startsWith(v[0].toLowerCase()) && v[0] === v[0].toLowerCase()) {
        matchedVowel = v;
        break;
      }
    }

    if (matchedVowel) {
      const [tok, standalone, kar] = matchedVowel;
      out += afterConsonant ? kar : standalone;
      i += tok.length;
      afterConsonant = false;
      continue;
    }

    // Check consonants
    let matchedCons: [string, string] | null = null;
    for (const c of CONSONANTS) {
      if (rest.startsWith(c[0])) {
        matchedCons = c;
        break;
      }
    }
    if (!matchedCons) {
      for (const c of CONSONANTS) {
        if (rest.toLowerCase().startsWith(c[0].toLowerCase())) {
          matchedCons = c;
          break;
        }
      }
    }

    if (matchedCons) {
      const [tok, glyph] = matchedCons;
      // If two identical consonants or typical cluster (e.g. "nt", "st", "nd", "pr", "tr", "kr", "gr")
      if (afterConsonant && i > 0 && tok !== 'ng') {
        const prev = raw[i - 1].toLowerCase();
        const curr = tok[0].toLowerCase();
        const isClusterPair =
          prev === curr ||
          (curr === 'r' && 'kgpbtdf'.includes(prev)) ||
          (curr === 'y' && 'kgchjtdnpbm'.includes(prev)) ||
          ((prev === 'k' || prev === 'p') && curr === 't') ||
          ((prev === 'n' || prev === 'm' || prev === 's') && 'tdkpgb'.includes(curr));
        if (isClusterPair) {
          out += '্';
        }
      }
      out += glyph;
      i += tok.length;
      afterConsonant = true;
      continue;
    }

    // Pass through punctuation or unknown symbols cleanly
    if (raw[i] === '.') {
      out += '।';
    } else {
      out += raw[i];
    }
    i += 1;
    afterConsonant = false;
  }

  return out;
}

export function getPhoneticCandidates(buffer: string): string[] {
  if (!buffer) return [];
  const primary = transliterateWord(buffer);
  const set = new Set<string>([primary]);

  // Offer exact romanized spelling so mixed-language typing is effortless
  const lower = buffer.toLowerCase();
  if (lower.startsWith('s') && !lower.startsWith('sh')) {
    set.add(transliterateWord('sh' + buffer.slice(1)));
  }
  if (lower.endsWith('o') && buffer.length > 2) {
    set.add(transliterateWord(buffer.slice(0, -1) + 'O'));
  }
  set.add(buffer);
  return Array.from(set).slice(0, 4);
}
