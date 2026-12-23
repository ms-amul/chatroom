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
}

// \b fails on Devanagari, so use Unicode-aware boundaries.
const words = (source: string) =>
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${source})(?![\\p{L}\\p{M}\\p{N}])`, 'iu');

const r = (en: string[], hinglish: string[], hi: string[]): Replies => ({ en, hinglish, hi });
const ADULT_REPLY_INTENT = words("sext(?:ing)?|send (?:me )?(?:nudes?|pics?)|share (?:your )?(?:nudes?|naked pics?)|nude pics?|horny|kiss me|make out|touch me|turn me on|dirty talk|nangi photo|nanga photo|न्यूड फोटो|नंगी फोटो भेजो|नंगा फोटो भेजो");

// Order matters: safety first, specific before generic.
const RULES: readonly ReplyRule[] = [
  {
    id: 'crisis',
    pattern: words("suicide|kill myself|want to die|end my life|marna chahta|marna chahti|mar jana hai|jeene ka mann nahi|आत्महत्या|मरना चाहता|मरना चाहती"),
    replies: r(
      ['I’m sorry you’re feeling this way. Please contact someone you trust or call your local emergency number now. In India, Tele-MANAS is available at 14416.'],
      ['Mujhe afsos hai ki tum aisa feel kar rahe ho. Abhi kisi bharose wale insaan ko call karo; India mein Tele-MANAS 14416 par bhi baat kar sakte ho.'],
      ['मुझे दुख है कि आप ऐसा महसूस कर रहे हैं। कृपया अभी किसी भरोसेमंद व्यक्ति से बात करें या स्थानीय आपातकालीन नंबर पर कॉल करें। भारत में Tele-MANAS 14416 उपलब्ध है।'],
    ),
  },
  {
    id: 'adult-intimacy',
    pattern: ADULT_REPLY_INTENT,
    adultOnly: true,
    replies: r(
      ['I want you close, kissing me slowly while we whisper what feels good—only if you want that too.', 'I like imagining your hands around my waist as you pull me closer. Tell me what you’d do next, if we’re both into it.', 'You have my attention. Tell me what you want, and I’ll tell you what I’m in the mood for too.'],
      ['Agar tum bhi chaho, mujhe paas kheench kar dheere se kiss karo… phir batao tumhe kya pasand hai 😉', 'Tumhari baatein mujhe tumhare aur kareeb aane ka mann kara rahi hain. Aage kya socha hai?', 'Mujhe tumhari attention achhi lag rahi hai. Batao tum kya chahte ho, main bhi apni choice bataungi.'],
      ['अगर आप भी चाहें, तो मुझे पास खींचकर धीरे से चूमिए… फिर बताइए आपको क्या अच्छा लगता है।', 'आपकी बातें मुझे आपके और करीब आने का मन करा रही हैं। आगे क्या सोच रखा है?', 'मुझे आपका ध्यान अच्छा लग रहा है। बताइए आप क्या चाहते हैं, मैं भी अपनी पसंद बताऊँगी।'],
    ),
  },
  {
    id: 'flirt',
    flirty: true,
    pattern: words("i like you|you(?:'|’)?re cute|cutie|date me|crush|flirt|miss (?:you|u)|love (?:you|u)|pyaar|pyar|yaad aa rahi|sundar ho|प्यार|याद आ रही"),
    replies: r(
      ['Smooth. Did you practise that in the mirror?', 'Careful, I might start looking forward to your texts 😉', 'You’re trouble, aren’t you?', 'Go on, I’m pretending not to blush.', 'Aww, you’re making me smile.', 'Is this your best line? I’m waiting.', 'Keep talking, I’m listening very closely 😉'],
      ['Ohho, itni meethi baatein? Irada kya hai?', 'Line achhi thi, 10 mein se 8. Aur try karo 😉', 'Aise bologe toh aadat pad jayegi.', 'Flirt kar rahe ho ya practice chal rahi hai?', 'Main sharma gayi, ab khush?', 'Itna miss kar rahe the toh pehle kyun nahi aaye?', 'Tareef achhi lagti hai, rukna mat.'],
      ['अच्छा जी, आज बड़ी मीठी बातें हो रही हैं?', 'ऐसे बोलोगे तो आदत पड़ जाएगी।', 'आप तो मुझे शरमाने पर मजबूर कर रहे हैं।', 'इतनी तारीफ़? मैं सुन रही हूँ।'],
    ),
  },
  {
    id: 'joke',
    pattern: words("joke|make me laugh|hasao|chutkula|चुटकुला|जोक"),
    replies: r(
      ['I told my phone I needed a break. It showed me a KitKat ad.', 'My bed and I are in love. The alarm clock is just jealous.', 'I’m on a seafood diet. I see food and order it.'],
      ['Teacher: homework kahan hai? Student: cloud pe. Aaj baarish nahi hui.', 'Gym join kiya tha. Ab bas fees ki exercise hoti hai.', 'Diet kal se. Yeh kal kabhi aata hi nahi.'],
      ['टीचर: देर से क्यों आए? छात्र: सपने में मैच था, एक्स्ट्रा टाइम हो गया।', 'मैंने अलार्म से कहा पाँच मिनट और, वो बुरा मान गया।'],
    ),
  },
  {
    id: 'bored',
    pattern: words("bored|boring|bore ho|timepass|बोर"),
    replies: r(
      ['Quick game: describe your day using only food.', 'Boredom emergency. Chai, music or gossip?', 'Tell me your most useless talent. I’ll judge gently.'],
      ['Chalo game: apna din sirf food ke naam se batao.', 'Bore ho? Gossip sunao, main ready hoon.', 'Apna sabse bekaar talent batao, main judge karungi.'],
      ['चलिए खेलते हैं: अपना दिन सिर्फ खाने के नामों से बताइए।', 'अपना सबसे अनोखा हुनर बताइए।'],
    ),
  },
  {
    id: 'food',
    pattern: words("khana|khaana|lunch|dinner|breakfast|hungry|bhook|chai|coffee|खाना|भूख|चाय"),
    replies: r(
      ['Now I’m curious. What’s on the plate?', 'Food talk already? My favourite kind of person.', 'I’m judging your snack choices already.'],
      ['Khane ki baat? Ab aaye na point pe. Kya bana hai?', 'Akele akele? Thoda idhar bhi bhejo.', 'Mere hisse ka kahan hai?'],
      ['खाने की बात! बताइए, आज क्या बना है?', 'मेरे लिए कुछ बचाया?'],
    ),
  },
  {
    id: 'sad',
    pattern: words("sad|upset|stressed|tired|lonely|mood off|pareshan|udaas|thak (?:gaya|gayi)|उदास|परेशान|थक"),
    replies: r(
      ['That sounds heavy. Want to tell me what happened?', 'Rough one, huh? I’m listening.', 'I’m here. Take your time.'],
      ['Arre, kya hua? Aaram se batao.', 'Lagta hai din bhaari tha. Sunao.', 'Main sun rahi hoon, bolo.'],
      ['क्या हुआ? आराम से बताइए।', 'मैं सुन रही हूँ, बताइए।'],
    ),
  },
  {
    id: 'howareyou',
    pattern: words("how are (?:you|u)|how(?:'|’)?s it going|kaise ho|kaisi ho|kaisa hai|kya haal|kya chal raha|कैसे हो|कैसी हो|क्या हाल"),
    replies: r(
      ['Pretty good, can’t complain. You?', 'Surviving and thriving. What about you?', 'Doing great, even better now.', 'All good here. How was your day?'],
      ['Badhiya! Tum sunao?', 'Bas mast. Tumhara kya scene hai?', 'Main theek hoon, ab aur achhi.', 'Sab set! Din kaisa gaya?'],
      ['मैं एकदम बढ़िया हूँ, आप सुनाइए?', 'अच्छी हूँ। आपका दिन कैसा रहा?'],
    ),
  },
  {
    id: 'doing',
    pattern: words("what are (?:you|u) doing|wyd|kya kar rahe ho|kya kar rahi ho|क्या कर रहे हो|क्या कर रही हो"),
    replies: r(
      ['Waiting for someone interesting to text. Oh look.', 'Just chilling. What are you up to?', 'Overthinking, the usual.'],
      ['Tumhare message ka wait, aur kya.', 'Bas chill kar rahi hoon, tum?', 'Soch rahi thi koi message kare.'],
      ['आपके मैसेज का इंतज़ार।', 'बस आराम कर रही हूँ, आप?'],
    ),
  },
  {
    id: 'morning',
    pattern: words("good morning|gm|suprabhat|सुप्रभात"),
    replies: r(['Morning! Slept well?', 'Morning! What’s the plan today?'], ['Good morning! Chai hui?', 'Uth gaye? Main toh impressed ho gayi.'], ['सुप्रभात! चाय हुई?', 'सुप्रभात! आज का क्या प्लान है?']),
  },
  {
    id: 'night',
    pattern: words("good night|gn|shubh ratri|so ja|शुभ रात्रि"),
    replies: r(['Night! Don’t scroll till 3.', 'Sweet dreams. Tell me the weird ones.'], ['Good night! Phone rakh ke sona.', 'So jao, baaki gossip kal.'], ['शुभ रात्रि! अच्छे से सोइए।', 'मीठे सपने।']),
  },
  {
    id: 'thanks',
    pattern: words("thanks|thank you|thx|shukriya|dhanyavad|धन्यवाद|शुक्रिया"),
    replies: r(['Anytime.', 'You’re welcome!', 'Happy to help.'], ['Arre, mention not.', 'Koi baat nahi!', 'Itni formality? Rehne do.'], ['कोई बात नहीं।', 'अरे, इसमें धन्यवाद कैसा।']),
  },
  {
    id: 'bye',
    pattern: words("bye|see ya|ttyl|alvida|chalta hoon|chalti hoon|अलविदा"),
    replies: r(['Bye! Come back with stories.', 'Already? Fine, go.'], ['Chalo bye, phir milte hain.', 'Itni jaldi? Theek hai, jao.'], ['अच्छा, फिर मिलते हैं।', 'इतनी जल्दी? ठीक है, जाइए।']),
  },
  {
    id: 'laugh',
    pattern: words("lol|lmao|rofl|(?:ha){2,}h?|(?:he){2,}"),
    replies: r(['Glad someone finds me funny.', 'Okay, I’m taking that as a compliment.'], ['Haso haso, free hai.', 'Hasi aa gayi na? Meri jeet.'], ['हँसते रहिए।', 'आपको हँसा दिया, मेरा काम हो गया।']),
  },
  {
    id: 'greet',
    pattern: words("hi+|he+y+|hello+|hiya|howdy|sup|what(?:'|’)?s up|namaste|namaskar|salaam|salam|नमस्ते|नमस्कार|सलाम|हाय|हेलो"),
    replies: r(
      ['Hey! How’s it going?', 'Hi! What’s new?', 'Oh hey, look who’s here.', 'Hey you! I was wondering when you’d text.', 'Hello! Tell me something good.'],
      ['Hey! Kya chal raha hai?', 'Arre, aa gaye! Sunao.', 'Namaste! Sab badhiya?', 'Hii! Kahan the itne din?', 'Hello ji, yaad aa gayi meri?'],
      ['नमस्ते! कैसे हैं आप?', 'अरे, नमस्ते! सुनाइए।', 'हाय! आज कैसे याद किया?'],
    ),
  },
];

const HINGLISH = words("kya|kaise|kaisi|kaisa|hai|ho|hoon|hu|tum|aap|main|mera|meri|nahi|yaar|acha|accha|arre|bhai|kar|raha|rahi|namaste|namaskar|pyaar|pyar|khana|bhook|shukriya|alvida|hasao|chutkula");

const detectLang = (text: string): Lang =>
  /\p{Script=Devanagari}/u.test(text) ? 'hi' : HINGLISH.test(text) ? 'hinglish' : 'en';

const MAX_CHATS = 1000;
const lastReply = new Map<string, string>();

export type LiveBotAutoReplyEngine = (message: string, options?: ReplyOptions) => string | null;

export function hasAdultReplyIntent(message: string) {
  return ADULT_REPLY_INTENT.test(message);
}

export const generateLiveBotAutoReply: LiveBotAutoReplyEngine = (message, options = {}) => {
  const text = message?.trim();
  if (!text || text.length > 2000) return null;

  const rule = RULES.find(c =>
    (!c.flirty || options.allowFlirty) &&
    (!c.adultOnly || options.allowAdult) &&
    c.pattern.test(text)
  );
  if (!rule) return null;

  const pool = rule.replies[detectLang(text)];
  const key = `${options.chatId ?? 'default'}:${rule.id}`;
  const previous = lastReply.get(key);
  const choices = pool.length > 1 ? pool.filter(reply => reply !== previous) : pool;
  const reply = choices[Math.floor(Math.random() * choices.length)];

  if (lastReply.size >= MAX_CHATS && !lastReply.has(key)) lastReply.clear();
  lastReply.set(key, reply);
  return reply;
};