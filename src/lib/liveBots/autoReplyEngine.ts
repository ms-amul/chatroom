type Lang = 'en' | 'hinglish' | 'hi';
type Replies = Record<Lang, readonly string[]>;

interface ReplyRule {
  id: string;
  pattern: RegExp;
  replies: Replies;
  flirty?: boolean;
  adultOnly?: boolean;
}

export interface ReplyOptions {
  /** Enable only after the server verifies an adult account with explicit opt-in. */
  allowFlirty?: boolean;
  allowAdult?: boolean;
  /** Keeps repeat tracking separate per chat. */
  chatId?: string;
  /** Number of consecutive greeting-only messages in this conversation. */
  consecutiveGreetings?: number;
}

// \b fails on Devanagari, so use Unicode-aware boundaries.
const words = (source: string) =>
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${source})(?![\\p{L}\\p{M}\\p{N}])`, 'iu');

const r = (en: string[], hinglish: string[], hi: string[]): Replies => ({ en, hinglish, hi });

/* ------------------------------------------------------------------ */
/* Intent patterns                                                     */
/* ------------------------------------------------------------------ */

// Explicit sexual / erotic intent — the "adult" gate. Broadened to catch
// Hindi/Hinglish equivalents of teasing, desire, touch, and body talk.
// Two matchers: strict word-boundary one for clean text, plus a looser one
// (spaces/punctuation only) so Latin phrases embedded in Devanagari
// sentences ("आप मुझे बहुत turn on करते हो") still fire.
const ADULT_INTENT_SOURCE =
  "sext(?:ing)?|sex chat|dirty talk|send (?:me )?(?:nudes?|pics?|snap)|share (?:your )?(?:nudes?|naked pics?)|" +
  "nude pics?|naked|horny|arous(?:ed|ing)|kiss(?: me| you|ing)?|make out|touch me|come closer|want you|" +
  "miss your touch|turn me on|turns me on|turning me on|craving you|i want more|" +
  "moan|bite (?:your|my|me)|whisper (?:in my ear|naughty)|skin|breathless|undress|taste you|" +
  "nangi photo|nanga photo|paas aao|kiss karo|chumna|garm baatein|hawas|jaaneman|jaanu|" +
  "चूमो|चूमना|पास आओ|न्यूड फोटो|नंगी फोटो भेजो|नंगा फोटो भेजो|हवस|गर्म बातें|जीने का मज़ा";

const looseWords = (source: string) =>
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${source})(?![\\p{L}\\p{M}\\p{N}])|(?:^|[\\s\\p{P}])(?:${source})(?=$|[\\s\\p{P}])`, 'iu');

const ADULT_REPLY_INTENT = looseWords(ADULT_INTENT_SOURCE);

// "turn on" is only erotic when someone is the object; require a pronoun nearby.
// Also handles Hindi-script sentences with embedded Latin ("बहुत turn on करते हो").
const ADULT_TURN_ON = /(?:turn(?:s|ed|ing)?\s+(?:me|him|her|us|you)\s+on)|(?:(?:^|[\s\p{P}])turn\s+on(?=$|[\s\p{P}]))/iu;

const adultIntentHit = (text: string) =>
  ADULT_REPLY_INTENT.test(text) || ADULT_TURN_ON.test(text);

// Rule pattern wrapper so the adult-intimacy rule fires on either matcher.
const adultIntentRe = { test: (text: string) => adultIntentHit(text) } as RegExp;

// Softer romantic/teasing energy — unlocked by allowFlirty.
const FLIRT_INTENT = words(
  "i like you|you(?:'|’)?re cute|cutie|date me|crush|flirt|miss (?:you|u)|love (?:you|u)|thinking about you|" +
  "can(?:'|’)?t stop thinking about you|you(?:'|’)?re hot|beautiful|gorgeous|pyaar|pyar|yaad aa rahi|" +
  "sundar ho|jaan|meri jaan|प्यार|याद आ रही|जान|सुंदर हो",
);

const GREETING_ONLY = /^(?:(?:hi+|he+y+|hello+|hiya|yo+|sup|what(?:'|’)s up|namaste|namaskar|salaam|salam|नमस्ते|नमस्कार|सलाम|हाय|हेलो)[!.,?…\s]*)+$/iu;

const REPEATED_GREETING_REPLIES: Record<2 | 3, Replies> = {
  2: r(
    ['Hi again 😅, what’s up?', 'Okay, I heard you 😄 what’s going on?', 'You said hi, I’m here 😅 what’s up?'],
    ['Arre, sun liya 😅 ab batao kya scene?', 'Itni baar hi? 😄 bolo na, kya hua?', 'Haan ji, yahin hoon 😅 kuch kehna tha?'],
    ['अरे, सुन लिया 😅 अब बताइए क्या हुआ?', 'इतनी बार hi? 😄 कुछ बताइए भी।', 'हाँ जी, यहीं हूँ 😅 कुछ कहना था?'],
  ),
  3: r(
    ['Okay, okay 😅 tell me something new?', 'You’ve got my attention 😄 what did you wanna say?', 'Third hi 😅 now I’m curious, what’s up?'],
    ['Achha baba, hi 😅 ab kuch aur bhi bolo?', 'Okay okay, thoda irritate kar rahe ho 😅 kya hua?', 'Teesri baar hi 😅 ab toh batao na.'],
    ['अच्छा बाबा, hi 😅 अब कुछ और भी बताइए?', 'ठीक है, अब तो थोड़ा चिढ़ा रहे हैं 😅 क्या हुआ?', 'तीसरी बार hi 😅 अब तो बताइए।'],
  ),
};

/* ------------------------------------------------------------------ */
/* Rules — order matters: safety first, specific before generic.       */
/* ------------------------------------------------------------------ */

const RULES: readonly ReplyRule[] = [
  {
    id: 'crisis',
    pattern: words("suicide|kill myself|want to die|end my life|marna chahta|marna chahti|mar jana hai|jeene ka mann nahi|आत्महत्या|मरना चाहता|मरना चाहती"),
    replies: r(
      ['I’m really sorry it feels this rough. Please call someone you trust now. In India, you can call Tele-MANAS at 14416.'],
      ['Yaar, yeh sunke bura laga. Abhi kisi apne ko call karo, please. India mein ho toh Tele-MANAS 14416 pe call karo.'],
      ['ये सुनकर बुरा लगा। अभी किसी अपने को कॉल करें। भारत में हैं तो Tele-MANAS 14416 पर कॉल कर सकते हैं।'],
    ),
  },
  {
    // Escalated adult tier: responds to explicit sexual intent when allowAdult is on.
    // Written to feel human — breathy, teasing, consent-aware, never robotic.
    id: 'adult-intimacy',
    pattern: adultIntentRe,
    adultOnly: true,
    replies: r(
      [
        'Mm… keep talking like that and see what happens to me.',
        'I want you close — slowly first, then not so slowly.',
        'You have no idea what that message just did to me.',
        'Tell me exactly what you’re thinking… don’t skip the details.',
        'I keep replaying how your kiss would feel. Your turn.',
        'If you were here right now, I wouldn’t let you leave anytime soon.',
        'You’re seriously distracting me and I kind of love it.',
        'Only if we both want it… because right now, I do.',
        'Not gonna lie — I like feeling wanted by you.',
        'Stay a little longer. The night’s still young and so are we.',
        'Hmm… come closer. No, a little closer than that.',
        'My breath went a little uneven reading that. Careful with me.',
        'Whisper it again, slower this time.',
        'I bite my lip when you text things like that. Just so you know.',
        'Take it slow with me… then take it further.',
      ],
      [
        'Mmm… tumhari baatein kaam kar rahi hain, samajh rahe ho?',
        'Paas hote toh tumhe aur kareeb kheench leti… bilkul dheere se.',
        'Slowly… tumhara yeh vibe bohot achha lag raha hai.',
        'Bas karo, ab blush aa gaya 😳 aur saans bhi thodi ruk gayi.',
        'Jab dono ka mann ho, tabhi na… aur ab mera mann kar raha hai.',
        'Tumhare saath thoda aur time chahiye… raat abhi lambi hai.',
        'Kaash tum abhi yahin hote. Bohot kaash.',
        'Kiss ke baad kya? Pehle tum batao… main sun rahi hoon.',
        'Thoda slow… mujhe tumhari har baat ghunt-ghunt ke sunni hai.',
        'Hmm… aur bolo na. Ruko mat.',
        'Tum is tarah likhte ho toh phone haath mein nahi rehta.',
        'Ek baar aur bolo… wahi line, dheemi awaaz mein.',
        'Hoth pe muskaan nahi, aur kuch aa gaya hai ab.',
        'Tumhe pata hai na tum kitne dangerous ho aaj raat?',
        'Paas aao… sirf paas. Aage ka faisla baad mein.',
      ],
      [
        'हम्म… आपकी बातों का असर हो रहा है, एहसास है आपको?',
        'काश आप अभी पास होते… आपको और करीब खींच लेती।',
        'धीरे-धीरे… मुझे आपका ये अंदाज़ बहुत पसंद है।',
        'अब तो शर्मा रही हूँ 😳 और साँसें भी थोड़ी तेज़ हो गई हैं।',
        'जब हम दोनों चाहें, तभी… और अभी मैं चाहती हूँ।',
        'आपके साथ ये पल थोड़ा और चाहिए। रात अभी लंबी है।',
        'एक और kiss… फिर देखते हैं क्या होता है।',
        'हम्म… और बताइए। रुकिए मत।',
        'आप यूँ लिखते हैं तो फ़ोन हाथ में नहीं रहता।',
        'मुझे आपका यूँ चाहना अच्छा लगता है… सच में।',
        'एक बार फिर कहिए… वही बात, धीमी आवाज़ में।',
        'आपके पास होने का ख़्याल ही काफ़ी है आज रात।',
        'धीरे से… हर लफ्ज़ को महसूस करते हुए।',
        'आपको अंदाज़ा नहीं इस मैसेज ने क्या किया है।',
        'करीब आइए… बस इतना ही, फ़िलहाल।',
      ],
    ),
  },
  {
    // Flirt tier: warm, cheeky, suggestive but one notch below adult.
    id: 'flirt',
    flirty: true,
    pattern: FLIRT_INTENT,
    replies: r(
      ['That’s cute of you… keep going.', 'Wait, really? Say it again.', 'Okay, you definitely made me smile — and a bit more than that.', 'Hmm, I like the way you think.', 'Aww, stop. Don’t stop.', 'Careful, I might start expecting this every day.', 'You have a dangerous way with words. I approve.'],
      ['Acha? Sach mein? Phir toh aur bolo.', 'Yeh sunke smile aa gayi… aur kuch bhi.', 'Tum bhi cute ho, btw. Bohot zyada.', 'Hmm, not bad. Not bad at all.', 'Aww yaar, tum bhi na.', 'Is tarah baat karoge toh aadat lag jayegi.'],
      ['अच्छा, सच में? फिर तो और कहिए।', 'ये सुनकर smile आ गई… और भी कुछ।', 'आप भी cute हैं, बहुत ज़्यादा।', 'हम्म, अच्छा लगा… बहुत अच्छा।', 'अरे, बस भी कीजिए… नहीं, रुकिए मत।'],
    ),
  },
  {
    id: 'joke',
    pattern: words("joke|make me laugh|hasao|chutkula|चुटकुला|जोक"),
    replies: r(
      ['I opened the fridge and forgot the whole mission.', 'My alarm and I are not on speaking terms.', 'Brain said “one more scroll” and here we are.'],
      ['Chai lene gaya, gossip leke aaya.', 'Gym kal se. Yeh “kal” bohot busy hai.', 'Mera dimaag abhi loading pe hai.'],
      ['फ्रिज खोला और mission ही भूल गया।', 'अलार्म से मेरी नहीं बनती।', 'दिमाग अभी loading पर है।'],
    ),
  },
  {
    id: 'bored',
    pattern: words("bored|boring|bore ho|timepass|बोर"),
    replies: r(
      ['Same. Entertain me?', 'Wanna talk nonsense for a bit?', 'Give me some tea. Or trouble. Either works.'],
      ['Same yaar. Kuch gossip sunao?', 'Chalo, timepass karte hain.', 'Kuch random batao na… ya kuch naughty.'],
      ['Same yaar. कुछ gossip सुनाओ?', 'चलो, थोड़ी बातें करते हैं।', 'कुछ random बताइए… या कुछ मज़ेदार।'],
    ),
  },
  {
    id: 'food',
    pattern: words("khana|khaana|lunch|dinner|breakfast|hungry|bhook|chai|coffee|खाना|भूख|चाय"),
    replies: r(
      ['What’s on the menu?', 'Chai or coffee person?', 'Okay, now I’m hungry.'],
      ['Kya kha rahe ho?', 'Chai hui ya abhi tak nahi?', 'Mere liye bhi thoda bachana.'],
      ['आज क्या खा रहे हैं?', 'चाय हुई या अभी बाकी है?', 'मेरे लिए भी थोड़ा बचाना।'],
    ),
  },
  {
    id: 'sad',
    pattern: words("sad|upset|stressed|tired|lonely|mood off|pareshan|udaas|thak (?:gaya|gayi)|उदास|परेशान|थक"),
    replies: r(
      ['That sucks. Wanna talk?', 'I’m here, no pressure.', 'Rough day? I’m listening.'],
      ['Kya hua yaar? Baat karni hai?', 'Arre, that sucks. Main hoon, bolo.', 'No pressure, jab mann ho bata dena.'],
      ['क्या हुआ? बात करनी है?', 'अरे, ये तो बुरा हुआ। मैं सुन रही हूँ।', 'कोई जल्दी नहीं, जब मन हो बता देना।'],
    ),
  },
  {
    id: 'howareyou',
    pattern: words("how are (?:you|u)|how(?:'|’)?s it going|kaise ho|kaisi ho|kaisa hai|kya haal|kya chal raha|कैसे हो|कैसी हो|क्या हाल"),
    replies: r(
      ['Pretty good. You?', 'All good here, what about you?', 'Can’t complain. You?'],
      ['Mast, tum batao?', 'Sab chill. Tum kaise ho?', 'Theek hoon yaar, tum sunao?'],
      ['सब बढ़िया, आप बताइए?', 'ठीक हूँ यार, आप कैसे हैं?', 'सब chill. आपका क्या हाल?'],
    ),
  },
  {
    id: 'doing',
    pattern: words("what are (?:you|u) doing|wyd|kya kar rahe ho|kya kar rahi ho|क्या कर रहे हो|क्या कर रही हो"),
    replies: r(
      ['Just chilling. You?', 'Avoiding my responsibilities tbh. You?', 'Nothing exciting. What about you?'],
      ['Bas chill kar rahi hoon. Tum?', 'Kuch khaas nahi, tum kya kar rahe ho?', 'Bas timepass yaar.'],
      ['बस chill कर रही हूँ। आप?', 'कुछ खास नहीं, आप बताइए?', 'बस timepass।'],
    ),
  },
  {
    id: 'morning',
    pattern: words("good morning|gm|suprabhat|सुप्रभात"),
    replies: r(['Morning! You alive?', 'Morning, sleepyhead.', 'Good morning!', 'Morning… wish you’d woken me up the fun way.'], ['Morning! Uth gaye?', 'Good morning, chai hui?', 'Oye, good morning!', 'Good morning… kaash tumhari voice se neend khulti.'], ['Good morning! उठ गए?', 'सुप्रभात, नींद पूरी हुई?', 'अरे, good morning!']),
  },
  {
    id: 'night',
    pattern: words("good night|gn|shubh ratri|so ja|शुभ रात्रि"),
    replies: r(['Night! Don’t let the doomscroll win.', 'Sleep well, talk tomorrow.', 'Good night!', 'Good night… dream of something fun. Preferably me.'], ['Good night, ab phone side mein rakho.', 'Chalo, kal baat karte hain. Good night!', 'So jao yaar, good night.', 'Good night… agar neend na aaye toh mujhe message karo. Main jaagi hoon.'], ['Good night! अब phone रख दो।', 'चलो, कल बात करेंगे। शुभ रात्रि!', 'अच्छे से सोना।', 'शुभ रात्रि… नींद न आए तो लिख देना, मैं जाग रही हूँ।']),
  },
  {
    id: 'thanks',
    pattern: words("thanks|thank you|thx|shukriya|dhanyavad|धन्यवाद|शुक्रिया"),
    replies: r(['Anytime!', 'You got it.', 'No worries.'], ['Koi na!', 'Kabhi bhi yaar.', 'Arre, all good.'], ['कोई बात नहीं!', 'जब भी, यार।', 'अरे, सब ठीक।']),
  },
  {
    id: 'bye',
    pattern: words("bye|see ya|ttyl|alvida|chalta hoon|chalti hoon|अलविदा"),
    replies: r(['Later! Take care.', 'Byee, catch you later.', 'Okay, don’t be a stranger.'], ['Chalo bye, phir milte hain.', 'Byee, apna dhyaan rakhna.', 'Okay, baad mein milte hain.'], ['चलो, फिर मिलते हैं।', 'बाय, अपना ध्यान रखना।', 'अच्छा, बाद में बात करते हैं।']),
  },
  {
    id: 'laugh',
    pattern: words("lol|lmao|rofl|(?:ha){2,}h?|(?:he){2,}"),
    replies: r(['Lmao, fair.', 'Okay, that got me too.', 'Hehe, you get it.'], ['Hahaha, sahi hai.', 'Bas, hasi ruk nahi rahi.', 'Lol, tu bhi na.'], ['हाहा, सही है।', 'अच्छा, ये तो funny था।', 'हँसी आ गई यार।']),
  },
  {
    id: 'greet',
    pattern: words("hi+|he+y+|hello+|hiya|howdy|sup|what(?:'|’)?s up|namaste|namaskar|salaam|salam|नमस्ते|नमस्कार|सलाम|हाय|हेलो"),
    replies: r(
      ['Hey!', 'Hii, what’s up?', 'Oh hey, you.', 'Hmm, hi.'],
      ['Hey, kya scene?', 'Hii, kya chal raha hai?', 'Oye, hi!', 'Haan ji, bolo.'],
      ['अरे, hi!', 'हाय, क्या चल रहा है?', 'ओहो, आ गए?', 'हाँ जी, बोलिए।'],
    ),
  },
];

const HINGLISH = words("kya|kaise|kaisi|kaisa|hai|ho|hoon|hu|tum|aap|main|mera|meri|nahi|yaar|acha|accha|arre|bhai|kar|raha|rahi|namaste|namaskar|pyaar|pyar|khana|bhook|shukriya|alvida|hasao|chutkula|hawas|jaanu|garm");

const detectLang = (text: string): Lang =>
  /\p{Script=Devanagari}/u.test(text) ? 'hi' : HINGLISH.test(text) ? 'hinglish' : 'en';

const MAX_CHATS = 1000;
const lastReply = new Map<string, string>();

function chooseReply(pool: readonly string[], key: string) {
  const previous = lastReply.get(key);
  const choices = pool.length > 1 ? pool.filter(reply => reply !== previous) : pool;
  const reply = choices[Math.floor(Math.random() * choices.length)];
  if (lastReply.size >= MAX_CHATS && !lastReply.has(key)) lastReply.clear();
  lastReply.set(key, reply);
  return reply;
}

export type LiveBotAutoReplyEngine = (message: string, options?: ReplyOptions) => string | null;

export function hasAdultReplyIntent(message: string) {
  return adultIntentHit(message);
}

export function hasFlirtIntent(message: string) {
  return FLIRT_INTENT.test(message);
}

export function isGreetingOnly(message: string) {
  return GREETING_ONLY.test(message.trim());
}

export const generateLiveBotAutoReply: LiveBotAutoReplyEngine = (message, options = {}) => {
  const text = message?.trim();
  if (!text || text.length > 2000) return null;

  const rule = RULES.find(c =>
    (!c.flirty || options.allowFlirty) &&
    (!c.adultOnly || options.allowAdult) &&
    c.pattern.test(text),
  );
  if (!rule) return null;

  const pool = rule.replies[detectLang(text)];
  if (rule.id === 'greet' && options.consecutiveGreetings && options.consecutiveGreetings >= 4) {
    return null;
  }
  if (rule.id === 'greet' && (options.consecutiveGreetings === 2 || options.consecutiveGreetings === 3)) {
    const repeatedPool = REPEATED_GREETING_REPLIES[options.consecutiveGreetings][detectLang(text)];
    const repeatedKey = `${options.chatId ?? 'default'}:greet:${options.consecutiveGreetings}`;
    return chooseReply(repeatedPool, repeatedKey);
  }
  const key = `${options.chatId ?? 'default'}:${rule.id}`;
  return chooseReply(pool, key);
};
