// Rule-based understanding. Works with no API key and no network, in English,
// Kannada, Hindi and Tamil (own script or Latin letters). The optional LLM in
// llm.js improves on this; it never replaces the hazard check.
import { ISSUES } from './catalog.js';

// Lower-case, drop punctuation, single spaces, and pad with a space at each
// end, so " word " matches whole words. Letters and marks of every script are
// kept (Kannada vowel signs are marks, not punctuation).
export function norm(text) {
  return ` ${String(text || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim()} `;
}

// Latin-script words must start at a word boundary ("tree" is not in
// "street"); Indic-script words may sit inside a longer word, because
// Kannada, Hindi and Tamil add endings to the word itself.
export const wordAt = (t, w) => {
  const k = w.toLowerCase();
  return /^[a-z0-9 ']+$/.test(k) ? t.indexOf(k.startsWith(' ') ? k : ` ${k}`) : t.indexOf(k);
};
// Does the (normalised) text contain any of the words?
const has = (t, words) => words.some((w) => wordAt(t, w) >= 0);
// Where the earliest of the words appears (-1 if none). Used to pick the
// problem the citizen named first.
const firstIndex = (t, words) => {
  let best = -1;
  for (const w of words) {
    const i = wordAt(t, w);
    if (i >= 0 && (best < 0 || i < best)) best = i;
  }
  return best;
};

// ---------------------------------------------------------------- hazards
// A keyword net that runs on every utterance, before anything else, and
// never depends on the LLM. Over-triggering is safer than missing one.
const WIRE = ['wire', 'cable', 'tanthi', 'ತಂತಿ', 'ವೈರ್', 'taar', 'tar ', 'तार', 'வயர்', 'கம்பி', 'kambi'];
// Words that make a wire dangerous ("current", "shock"); a wire alone is not.
const LIVE = ['current', 'shock', 'spark', 'live', 'electric', 'karent', 'ಕರೆಂಟ್', 'ವಿದ್ಯುತ್', 'ಶಾಕ್', 'करंट', 'बिजली', 'झटका', 'கரண்ட்', 'மின்', 'ஷாக்', 'bijli', 'fallen', 'bidd', 'ಬಿದ್ದ', 'gira', 'गिर', 'vizhu', 'விழு'];
// An open manhole is always treated as a danger.
const MANHOLE = ['manhole', 'man hole', 'ಮ್ಯಾನ್‌ಹೋಲ್', 'ಮ್ಯಾನ್ ಹೋಲ್', 'मैनहोल', 'மேன்ஹோல்', 'open chamber'];
// Fire, gas, collapse: urgent even when we cannot name the problem type.
const OTHER_DANGER = [
  ['gas leak', 'gas smell', 'ಗ್ಯಾಸ್', 'गैस', 'கேஸ்', 'எரிவாயு'],
  ['fire', 'ಬೆಂಕಿ', 'benki', 'आग', 'aag ', 'தீ ', 'தீப்பிடி'],
  ['collapse', 'collapsing', 'ಕುಸಿ', 'गिरने वाली', 'இடிந்து'],
];

// 'wire' | 'manhole' | 'other' when the sentence reports danger to life, else null.
export function detectHazard(text) {
  const t = norm(text);
  if (has(t, WIRE) && has(t, LIVE)) return 'wire';
  if (has(t, MANHOLE)) return 'manhole';
  if (OTHER_DANGER.some((words) => has(t, words))) return 'other';
  return null;
}

// ---------------------------------------------------------------- issues
// Every issue mentioned, in the order spoken (for "and also the garbage…").
export function detectIssues(text) {
  const t = norm(text);
  const hazard = detectHazard(text);
  const found = [];
  if (hazard === 'wire' || hazard === 'manhole') found.push({ id: hazard, at: -1 });
  for (const [id, issue] of Object.entries(ISSUES)) {
    if (!issue.keywords.length) continue;
    const at = firstIndex(t, issue.keywords);
    if (at >= 0) found.push({ id, at });
  }
  // "water" inside "water stagnation on the road" is a road problem, not supply.
  const filtered = found.filter((f) => !(f.id === 'water' && found.some((g) => g.id === 'pothole' || g.id === 'drain')));
  // A live wire is also "electric": don't double-file it as a streetlight.
  const final = filtered.filter((f) => !(f.id === 'streetlight' && filtered.some((g) => g.id === 'wire')));
  return final.sort((a, b) => a.at - b.at).map((f) => f.id);
}

// The Sahaaya sub-category, refined by the words when they say more (for
// example "garbage vehicle not come" rather than plain "garbage").
export function subcategoryFor(id, text) {
  const issue = ISSUES[id];
  const t = norm(text);
  if (id === 'garbage' && has(t, issue.notCollected)) return 'Garbage vehicle not arrived';
  if (id === 'dog' && has(t, issue.bite)) return 'Stray/Rabid dog bite';
  return issue.subcategory;
}

// ---------------------------------------------------------------- since when
const NUM = {
  1: ['1', 'one', 'a ', 'an ', 'ondu', 'ಒಂದು', 'ek ', 'एक', 'onnu', 'ஒரு', 'ஒன்று', 'oru'],
  2: ['2', 'two', 'eradu', 'ಎರಡು', 'do ', 'दो', 'rendu', 'irandu', 'இரண்டு', 'ரெண்டு'],
  3: ['3', 'three', 'mooru', 'ಮೂರು', 'teen', 'तीन', 'moonu', 'மூன்று', 'மூணு'],
  4: ['4', 'four', 'naalku', 'ನಾಲ್ಕು', 'char', 'चार', 'naalu', 'நான்கு', 'நாலு'],
  5: ['5', 'five', 'aidu', 'ಐದು', 'paanch', 'पांच', 'पाँच', 'anju', 'ஐந்து', 'அஞ்சு'],
  6: ['6', 'six', 'aaru', 'ಆರು', 'chhe', 'छह', 'छे', 'aaru', 'ஆறு'],
  7: ['7', 'seven', 'elu', 'ಏಳು', 'saat', 'सात', 'ezhu', 'ஏழு'],
  10: ['10', 'ten', 'hattu', 'ಹತ್ತು', 'das ', 'दस', 'pathu', 'பத்து'],
  15: ['15', 'fifteen', 'hadinaidu', 'ಹದಿನೈದು', 'pandrah', 'पंद्रह', 'padhinaindhu', 'பதினைந்து'],
};
// Day, week and month in each language. Only "since when" uses them.
const UNIT = {
  day: ['day', 'days', 'dina', 'ದಿನ', 'din', 'दिन', 'naal', 'நாள்', 'நாளா', 'நாட்'],
  week: ['week', 'weeks', 'vaara', 'ವಾರ', 'hafta', 'hafte', 'हफ्ते', 'हफ़्ते', 'हफ्ता', 'सप्ताह', 'vaaram', 'வாரம', 'வாரமா'],
  month: ['month', 'months', 'tingalu', 'tingal', 'ತಿಂಗಳ', 'mahina', 'mahine', 'महीने', 'महीना', 'maasam', 'மாதம', 'மாசம'],
};
// Spoken numbers ("eradu", "do", "rendu") and their value.
const NUM_WORDS = {
  en: { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 10: 'ten', 15: 'fifteen' },
  kn: { 1: 'ಒಂದು', 2: 'ಎರಡು', 3: 'ಮೂರು', 4: 'ನಾಲ್ಕು', 5: 'ಐದು', 6: 'ಆರು', 7: 'ಏಳು', 10: 'ಹತ್ತು', 15: 'ಹದಿನೈದು' },
  hi: { 1: 'एक', 2: 'दो', 3: 'तीन', 4: 'चार', 5: 'पाँच', 6: 'छह', 7: 'सात', 10: 'दस', 15: 'पंद्रह' },
  ta: { 1: 'ஒரு', 2: 'இரண்டு', 3: 'மூன்று', 4: 'நான்கு', 5: 'ஐந்து', 6: 'ஆறு', 7: 'ஏழு', 10: 'பத்து', 15: 'பதினைந்து' },
};

// The first duration in the sentence wins, so "three weeks, not two" -> 3 weeks.
export function detectSince(text) {
  const t = norm(text);
  let best = null;
  for (const [unit, words] of Object.entries(UNIT)) {
    for (const w of words) {
      let from = 0;
      for (;;) {
        const i = wordAt(t.slice(from), w) >= 0 ? from + wordAt(t.slice(from), w) : -1;
        if (i < 0) break;
        from = i + 1;
        const before = t.slice(Math.max(0, i - 18), i + 1);
        let n = null;
        let nAt = -1;
        let nLen = 0;
        for (const [num, nw] of Object.entries(NUM)) {
          for (const x of nw) {
            const j = before.lastIndexOf(x);
            const bounded = j >= 0 && (j === 0 || before[j - 1] === ' ' || !/^[a-z0-9]/.test(x));
            if (bounded && (j > nAt || (j === nAt && x.length > nLen))) { n = Number(num); nAt = j; nLen = x.length; }
          }
        }
        if (!n) continue; // "many days" has no number: ask, don't guess
        const pos = i - (before.length - nAt);
        if (!best || pos < best.pos) best = { pos, value: n, unit };
      }
    }
  }
  if (!best) {
    if (has(t, ['yesterday', 'ninne', 'ನಿನ್ನೆ', 'kal ', 'कल', 'nethu', 'நேற்று'])) return { value: 1, unit: 'day' };
    if (has(t, ['today', 'ivattu', 'ಇವತ್ತು', 'ಇಂದು', 'aaj', 'आज', 'indru', 'இன்று'])) return { value: 0, unit: 'day' };
    return null;
  }
  return { value: best.value, unit: best.unit };
}

// "2 weeks" in the citizen's language (for summaries and the review form).
export function sinceText(since, lang = 'en') {
  if (!since) return '';
  const { value, unit } = since;
  if (value === 0) return { en: 'since today', kn: 'ಇಂದಿನಿಂದ', hi: 'आज से', ta: 'இன்று முதல்' }[lang];
  const n = NUM_WORDS[lang]?.[value] ?? String(value);
  if (lang === 'kn') return `${n} ${{ day: 'ದಿನ', week: 'ವಾರ', month: 'ತಿಂಗಳು' }[unit]}`;
  if (lang === 'hi') return `${n} ${{ day: 'दिन', week: value === 1 ? 'हफ़्ता' : 'हफ़्ते', month: value === 1 ? 'महीना' : 'महीने' }[unit]}`;
  if (lang === 'ta') return `${n} ${{ day: 'நாள்', week: 'வாரம்', month: 'மாதம்' }[unit]}`;
  return `${n} ${unit}${value === 1 ? '' : 's'}`;
}

// ---------------------------------------------------------------- harm
const ACCIDENT = ['accident', 'fell off', 'skid', 'apaghata', 'ಅಪಘಾತ', 'durghatna', 'दुर्घटना', 'एक्सीडेंट', 'gir gay', 'गिर गए', 'vibathu', 'விபத்து'];
// Words for people being hurt, bitten, or vehicles falling, by type.
const INJURY = ['injur', 'hurt', 'blood', 'pettu', 'ಪೆಟ್ಟು', 'gaaya', 'chot', 'चोट', 'ghayal', 'घायल', 'kaayam', 'காயம்'];
const BITE = ['bite', 'bitten', 'ಕಚ್ಚ', 'kachch', 'काट', 'kaat', 'கடி'];
// "Nobody hurt" answers; counted only when we asked about harm.
const NO_HARM = [' no ', 'nothing', 'illa', 'ಇಲ್ಲ', 'nahi', 'नहीं', 'illai', 'இல்லை', 'none'];
// Which vehicles were involved, so the description says "Bikes have fallen".
const VEHICLE = { bike: ['bike', 'scooter', 'two wheeler', 'ಬೈಕ್', 'बाइक', 'பைக்'], car: ['car', 'ಕಾರ್', 'कार', 'கார்'], auto: ['auto', 'ಆಟೋ', 'ऑटो', 'ஆட்டோ'] };

// Returns { kind: 'accident'|'injury'|'bite'|'none', vehicle? }
// Clear "nobody was hurt" phrases. A harm word inside one of these is not
// harm ("no one hurt", "koi ghayal nahi", "yaarigu pettagilla"). Only clear
// phrases count, so "light illa, bike accident aaytu" is still an accident.
const NEGATED_HARM = ['no one', 'noone', 'nobody', 'no accident', 'no injur', 'not hurt', 'none hurt', 'koi nahi', 'kisi ko nahi', 'nahi hua', 'nahi hui', 'ghayal nahi', 'chot nahi', 'accident nahi', 'accident illa', 'accident aagilla', 'pettagilla', 'pettu aagilla', 'yaarigu', 'yarigu', 'ಯಾರಿಗೂ', 'ಆಗಿಲ್ಲ', 'किसी को', 'कोई नहीं', 'नहीं हुआ', 'नहीं हुई', 'யாருக்கும்', 'விபத்து இல்லை', 'காயம் இல்லை', 'yaarukkum'];

export function detectHarm(text) {
  const t = norm(text);
  if (has(t, NEGATED_HARM)) return null;
  const vehicle = Object.entries(VEHICLE).find(([, w]) => has(t, w))?.[0];
  if (has(t, BITE)) return { kind: 'bite' };
  if (has(t, INJURY)) return { kind: 'injury', vehicle };
  if (has(t, ACCIDENT)) return { kind: 'accident', vehicle };
  return null;
}

// A clear "no one was hurt" answer (and no harm word in the same sentence).
// Phrases that clearly say nobody was hurt, so they count even when we did
// not ask ("big pothole, two weeks, nobody hurt"). Plain "not happened" words
// ("safai nahi hui") are left out: they are about other things too.
const NOBODY_HURT = ['nobody hurt', 'nobody was hurt', 'nobody got hurt', 'nobody injured', 'nobody is hurt', 'no one hurt', 'no one was hurt', 'no one got hurt', 'no one injured', 'no one is hurt', 'noone hurt', 'no accident', 'no injur', 'not hurt', 'none hurt', 'kisi ko chot nahi', 'kisi ko kuch nahi hua', 'ghayal nahi', 'chot nahi', 'accident nahi', 'accident illa', 'accident aagilla', 'pettagilla', 'pettu aagilla', 'yaarigu pettu', 'yarigu pettu', 'ಯಾರಿಗೂ ಪೆಟ್ಟ', 'ಅಪಘಾತ ಆಗಿಲ್ಲ', 'किसी को चोट नहीं', 'कोई घायल नहीं', 'दुर्घटना नहीं', 'யாருக்கும் காயம்', 'விபத்து இல்லை', 'காயம் இல்லை', 'yaarukkum kaayam']
export const saysNobodyHurt = (text) => has(norm(text), NOBODY_HURT);

export function detectNoHarm(text) {
  const t = norm(text);
  return (has(t, NO_HARM) || has(t, NEGATED_HARM)) && !detectHarm(text);
}

// The harm as one sentence in the given language ("Bikes have had accidents.").
export function harmText(harm, lang = 'en') {
  if (!harm || harm.kind === 'none') return '';
  const v = harm.vehicle;
  const vehicle = v ? { en: { bike: 'Bikes', car: 'Cars', auto: 'Autos' }[v], kn: { bike: 'ಬೈಕ್', car: 'ಕಾರ್', auto: 'ಆಟೋ' }[v], hi: { bike: 'बाइक', car: 'कार', auto: 'ऑटो' }[v], ta: { bike: 'பைக்', car: 'கார்', auto: 'ஆட்டோ' }[v] }[lang] : null;
  const map = {
    accident: {
      en: vehicle ? `${vehicle} are having accidents because of it.` : 'Accidents are happening because of it.',
      kn: vehicle ? `ಇದರಿಂದ ${vehicle} ಅಪಘಾತಗಳಾಗುತ್ತಿವೆ.` : 'ಇದರಿಂದ ಅಪಘಾತಗಳಾಗುತ್ತಿವೆ.',
      hi: vehicle ? `इससे ${vehicle} की दुर्घटनाएँ हो रही हैं।` : 'इससे दुर्घटनाएँ हो रही हैं।',
      ta: vehicle ? `இதனால் ${vehicle} விபத்துகள் நடக்கின்றன.` : 'இதனால் விபத்துகள் நடக்கின்றன.',
    },
    injury: { en: 'People have been hurt because of it.', kn: 'ಇದರಿಂದ ಜನರಿಗೆ ಪೆಟ್ಟಾಗಿದೆ.', hi: 'इससे लोगों को चोट लगी है।', ta: 'இதனால் மக்கள் காயமடைந்துள்ளனர்.' },
    bite: { en: 'A dog has bitten someone.', kn: 'ನಾಯಿ ಒಬ್ಬರನ್ನು ಕಚ್ಚಿದೆ.', hi: 'कुत्ते ने किसी को काटा है।', ta: 'நாய் ஒருவரைக் கடித்துள்ளது.' },
  };
  return map[harm.kind]?.[lang] || '';
}

// ---------------------------------------------------------------- size
export function detectSize(text) {
  const t = norm(text);
  if (has(t, ['very big', 'huge', 'tumba dodda', 'ತುಂಬಾ ದೊಡ್ಡ', 'bahut bada', 'बहुत बड़ा', 'romba periya', 'ரொம்ப பெரிய', 'மிகப் பெரிய'])) return 'very large';
  if (has(t, ['big', 'large', 'dodda', 'ದೊಡ್ಡ', 'bada', 'bade', 'बड़ा', 'बड़े', 'periya', 'பெரிய', 'deep'])) return 'large';
  if (has(t, ['small', 'chikka', 'ಚಿಕ್ಕ', 'chhota', 'छोटा', 'chinna', 'சின்ன', 'சிறிய'])) return 'small';
  return null;
}
// Small / medium / large in each language (pothole size).
export const SIZE_WORDS = {
  small: { en: 'small', kn: 'ಸಣ್ಣ', hi: 'छोटा', ta: 'சிறிய' },
  large: { en: 'large', kn: 'ದೊಡ್ಡ', hi: 'बड़ा', ta: 'பெரிய' },
  'very large': { en: 'very large', kn: 'ತುಂಬಾ ದೊಡ್ಡ', hi: 'बहुत बड़ा', ta: 'மிகப் பெரிய' },
};

// ---------------------------------------------------------------- yes / no / skip
const YES = ['yes', 'yeah', 'yep', 'ok', 'okay', 'correct', 'right', 'file it', 'file', 'submit', 'haan', 'ha ', 'han ', 'haa', 'हाँ', 'हां', 'ठीक', 'houdu', 'howdu', 'ಹೌದು', 'sari', 'ಸರಿ', 'aamaa', 'aama', 'aam ', 'ஆமா', 'ஆம்', 'சரி', 'dakhalisi', 'ದಾಖಲಿಸಿ', 'दर्ज', 'பதிவு'];
// Plain "no" and "don't"; "beda" and "venda" are Kannada and Tamil.
const NO = ['no', 'nope', 'not now', 'illa', 'ಇಲ್ಲ', 'beda', 'ಬೇಡ', 'nahi', 'nahin', 'नहीं', 'mat', 'illai', 'இல்லை', 'venda', 'வேண்டாம்'];
// "Skip", "later", "no photo": moving past the photo step.
const SKIP = ['skip', 'no photo', 'later', 'beda', 'ಬೇಡ', 'chhodo', 'छोड़ो', 'छोड़', 'baad', 'venda', 'வேண்டாம்', 'illa', 'ಇಲ್ಲ', 'nahi', 'नहीं', 'no '];

// "Yes" (to file), but not "yes, but not there": a negative word cancels it.
export const isYes = (text) => { const t = norm(text); return has(t, YES) && !has(t, [' not ', ' no ', 'nahi', 'illa', 'beda', 'venda']); };
// A plain "no".
export const isNo = (text) => { const t = norm(text); return has(t, NO.map((w) => ` ${w} `)) || t.trim() === 'no'; };
// Skip the photo.
export const isSkip = (text) => has(norm(text), SKIP);
// "I don't know", "not sure": an honest answer, so the question is not asked again.
const DONT_KNOW = ['dont know', 'do not know', 'not sure', 'no idea', 'skip', 'gottilla', 'gothilla', 'ಗೊತ್ತಿಲ್ಲ', 'pata nahi', 'पता नहीं', 'maloom nahi', 'मालूम नहीं', 'theriyadhu', 'theriyala', 'தெரியாது', 'தெரியல'];
export const isDontKnow = (text) => has(norm(text), DONT_KNOW);

// Too little to act on: "problem ide", "nobody comes", a single word.
export function isVague(text) {
  const t = norm(text).trim();
  return t.split(' ').filter(Boolean).length < 2 || detectIssues(text).length === 0;
}
