const STORAGE_KEY = 'goszip-moderation-v1';

const FUNNY_WARNINGS = [
  "Whoa there! Calm down & be respectful — it's a public lounge ✨",
  'Easy tiger! Keep the vibes chill and respectful in here 🌿',
  'Oops! That word is a bit too spicy for this room. Be nice! 🌶️',
  'Take a breather! Friendly & respectful words only here 💬',
  'Hey hey, keep it classy! Respectful vibes keep the chat fun ✌️',
];

const RAW_MODERATION_WORDS: readonly string[] = [
  // profanity
  'fuck', 'fucker', 'fucking', 'fucked', 'fuckoff', 'fck', 'fuk', 'fuker', 'motherfucker', 'mofo',
  'shit', 'bullshit', 'shitty', 'shithead', 'dipshit', 'bitch', 'bitches', 'bitchass', 'sonofabitch',
  'asshole', 'arsehole', 'bastard', 'dick', 'dickhead', 'cock', 'pussy', 'cunt', 'whore', 'slut', 'slutty',
  'jackass', 'dumbass', 'smartass', 'douchebag', 'asswipe', 'scumbag', 'prick', 'twat', 'wanker',
  'motherfucking', 'cocksucker', 'shitface',
  // sexual
  'porn', 'porno', 'pornography', 'nude', 'nudes', 'horny', 'blowjob', 'handjob', 'boobs', 'tits',
  'cum', 'jizz', 'dildo', 'vibrator', 'orgasm', 'masturbate', 'masturbation', 'deepthroat',
  'sexting', 'threesome', 'hentai', 'milf', 'bdsm', 'anal', 'penis', 'vagina', 'genitals',
  'ejaculation', 'fingering', 'prostitute',
  // harassment
  'retard', 'retarded', 'idiot', 'moron', 'imbecile', 'loser', 'worthless', 'useless',
  'parasite', 'disgusting freak', 'go kill yourself', 'nobody likes you', 'you deserve to die',
  // hateSpeech
  'nigger', 'nigga', 'faggot', 'dyke', 'tranny', 'chink', 'kike', 'spic',
  'wetback', 'gook', 'raghead', 'towelhead', 'cracker',
  // threats
  'kill you', 'kill your family', 'murder you', 'shoot you', 'stab you', 'burn your house',
  'rape you', 'beat you to death', 'i will kill you', 'i will hurt you', 'i will find you',
  // hindi
  'madarchod', 'maderchod', 'bhenchod', 'behenchod', 'bhenchodd', 'bhosdike', 'bhosdi', 'bsdk',
  'bhosda', 'bhosad', 'bhosadike', 'chutiya', 'chutiye', 'chutiyapa', 'gandu', 'gaand', 'gaandu',
  'harami', 'haramkhor', 'kamina', 'kamine', 'kameena', 'kutte', 'kutti', 'kutiya', 'randi', 'raand',
  'lauda', 'loda', 'lund', 'lawda', 'chut', 'choot', 'jhatu', 'jhaatu', 'tatti', 'suar',
  'mc', 'bc', 'bkl', 'mkc', 'bkc', 'chodu', 'chod', 'chudai', 'chudwa', 'gandmasti', 'tatte',
  'mutthi', 'gaandfat', 'gandphatu', 'gaandmar', 'bhadwa', 'bhadwe', 'ullu ka pattha',
  'teri maa', 'teri behen', 'maa ke lode', 'behen ke lode',
  // telugu
  'lanja', 'lanjakodaka', 'lanjakoduku', 'lanjodaka', 'lanjodka', 'puka', 'pooka', 'pooku',
  'modda', 'madda', 'gudda', 'guddha', 'dengey', 'dengu', 'denga', 'dengutha', 'dengudu',
  'erripuka', 'erripooka', 'errihooka', 'erripuku', 'hooka', 'sulli', 'bokka', 'kojja',
  'badcow', 'pichoda', 'pichakuntla', 'sollu', 'mundakodaka', 'munda', 'yedava', 'vedhava',
  'laffoot', 'dobbey', 'dobbu', 'daridrapu', 'nee amma', 'nee ayya', 'nee yamma', 'nee modda', 'nee gudda',
  // religiousHate
  'katua', 'mleccha', 'rice bag convert', 'cow piss drinker', 'religious filth',
  'dirty hindu', 'dirty muslim', 'dirty christian', 'dirty sikh',
  'all muslims are terrorists', 'all hindus are terrorists', 'all christians are terrorists', 'all sikhs are terrorists',
  'kill all muslims', 'kill all hindus', 'kill all christians', 'kill all sikhs',
  'destroy all muslims', 'destroy all hindus', 'destroy all christians', 'destroy all sikhs',
  // casteHate
  'casteist pig', 'untouchable dog', 'low caste dog', 'lower caste filth', 'upper caste filth',
  'caste should be killed', 'kill all dalits', 'kill all brahmins', 'dalit dogs', 'brahmin dogs',
];

function normalizeText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/@/g, 'a')
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/[$5]/g, 's')
    .replace(/7/g, 't')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/\s+/g, ' ')
    .trim();
}

interface CompiledIndex {
  wordSet: Set<string>;
  longWords: string[];
  phrases: string[];
}

let memoryIndex: CompiledIndex | null = null;

function getModerationIndex(): CompiledIndex {
  if (memoryIndex) return memoryIndex;

  let words: string[] = [];
  let phrases: string[] = [];

  if (typeof window !== 'undefined') {
    try {
      const cached = window.localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as { words?: string[]; phrases?: string[] };
        if (Array.isArray(parsed.words) && Array.isArray(parsed.phrases)) {
          words = parsed.words;
          phrases = parsed.phrases;
        }
      }
    } catch {
      // Ignore storage restrictions.
    }
  }

  if (!words.length && !phrases.length) {
    const wordList = new Set<string>();
    const phraseList = new Set<string>();
    for (const raw of RAW_MODERATION_WORDS) {
      const norm = normalizeText(raw);
      if (!norm) continue;
      if (norm.includes(' ')) phraseList.add(norm);
      else wordList.add(norm);
    }
    words = [...wordList];
    phrases = [...phraseList];

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ words, phrases }));
      } catch {
        // Ignore quota/private-mode storage errors.
      }
    }
  }

  const wordSet = new Set(words);
  const longWords = words.filter(w => w.length >= 4);
  memoryIndex = { wordSet, longWords, phrases };
  return memoryIndex;
}

export function checkProfanity(input: string): { flagged: boolean; message: string } {
  const normalized = normalizeText(input);
  if (!normalized) return { flagged: false, message: '' };

  const { wordSet, longWords, phrases } = getModerationIndex();
  const padded = ` ${normalized} `;
  for (const phrase of phrases) {
    if (padded.includes(` ${phrase} `)) {
      return { flagged: true, message: FUNNY_WARNINGS[Math.floor(Math.random() * FUNNY_WARNINGS.length)] };
    }
  }

  const tokens = normalized.split(' ');
  for (const token of tokens) {
    if (wordSet.has(token) || wordSet.has(token.replace(/(.)\1+/g, '$1'))) {
      return { flagged: true, message: FUNNY_WARNINGS[Math.floor(Math.random() * FUNNY_WARNINGS.length)] };
    }
  }

  const compact = tokens.join('');
  if (compact.length >= 4) {
    for (const word of longWords) {
      if (compact.includes(word)) {
        return { flagged: true, message: FUNNY_WARNINGS[Math.floor(Math.random() * FUNNY_WARNINGS.length)] };
      }
    }
  }

  return { flagged: false, message: '' };
}
