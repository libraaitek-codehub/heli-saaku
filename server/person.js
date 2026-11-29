// The citizen's name and gender, from what they say. Praja Seva and CPGRAMS
// require both, so the assistant asks for them by voice near the end:
//   "Nanna hesaru Ravi, gandu"  -> name "Ravi", gender male
//   "Mera naam Sunita hai"      -> name "Sunita" (gender asked next)
//   "Ravi"                      -> name "Ravi" (a short answer to "your name?")
// Gender is only ever what the person says; it is never guessed from a name.
// These answers are kept out of "your words" and are never sent to an AI.
import { norm, wordAt } from './nlu.js';

// Gender words, in the order they are checked. "Rather not say" comes first,
// so "I don't want to say if I'm male" is not read as male; "female" is checked
// before "male" (whole words only, so " male" never matches inside "female").
const GENDER_WORDS = [
  ['unsaid', ['prefer not', 'rather not', 'dont want to say', 'do not want to say', 'not say', 'helalla', 'ಹೇಳಲ್ಲ', 'ಹೇಳುವುದಿಲ್ಲ', 'nahi batana', 'नहीं बताना', 'नहीं बताऊँगा', 'solla maatten', 'சொல்ல மாட்டேன்', 'சொல்ல விரும்பவில்லை']],
  ['other', ['other', 'transgender', 'trans', 'ಇತರ', 'ಇತರೆ', 'ತೃತೀಯ', 'अन्य', 'ट्रांसजेंडर', 'மற்றவை', 'திருநங்கை']],
  ['female', ['female', 'woman', 'lady', 'girl', 'ladies', 'mahila', 'hennu', 'ಹೆಣ್ಣು', 'ಮಹಿಳೆ', 'ಸ್ತ್ರೀ', 'महिला', 'औरत', 'aurat', 'stree', 'स्त्री', 'பெண்', 'penn', 'pen']],
  ['male', ['male', 'man', 'gents', 'boy', 'purusha', 'purush', 'gandu', 'gandasu', 'ಗಂಡು', 'ಪುರುಷ', 'पुरुष', 'आदमी', 'aadmi', 'mard', 'ஆண்', 'aan']],
];

// How each answer is written: in the citizen's language on their review form,
// and in English on the government forms.
export const GENDER_LABEL = {
  male: { en: 'Male', kn: 'ಪುರುಷ', hi: 'पुरुष', ta: 'ஆண்' },
  female: { en: 'Female', kn: 'ಮಹಿಳೆ', hi: 'महिला', ta: 'பெண்' },
  other: { en: 'Other', kn: 'ಇತರೆ', hi: 'अन्य', ta: 'மற்றவை' },
};
// Only these three are options on the forms (Praja Seva: Male / Female / Other;
// CPGRAMS: Male / Female / Transgender). "Prefer not to say" is detected so
// the assistant can explain that the form needs an answer.

// The "same area" button for where the citizen lives.
export const SAME_AREA_LABEL = { en: 'Same area', kn: 'ಅದೇ ಏರಿಯಾ', hi: 'वही इलाका', ta: 'அதே பகுதி' };
const SAME_AREA = ['same', 'ade', 'adhe', 'ಅದೇ', 'ಇಲ್ಲೇ', 'ille', 'wahi', 'vahi', 'वही', 'यहीं', 'yahin', 'paas', 'पास', 'inge', 'ingey', 'அதே', 'இங்கே', 'nearby', 'near by', 'close by', 'hattira', 'ಹತ್ತಿರ'];

// Where the citizen lives: "same" (near the problem), their address as said, or null.
export function parseHome(text, choice) {
  if (choice === 'h:same') return 'same';
  const raw = String(text || '').trim();
  if (!raw) return null;
  const t = norm(raw);
  if (raw.split(/\s+/).length <= 4 && SAME_AREA.some((w) => wordAt(t, w) >= 0)) return 'same';
  // An address is a few words or has a number ("12, 4th Cross"); a bare "no" is not one.
  return raw.length >= 6 && !/^(no|skip|illa|beda|nahi|venda)\b/i.test(raw) ? raw.slice(0, 200) : null;
}

// An earlier complaint about the same problem: { before: false }, or
// { before: true, ref } with the number if they have it; null if unclear.
export function parseEarlier(text, choice, { isYes, isNo }) {
  const raw = String(text || '');
  // The number as said: digits (spoken in groups: "2026 0451"), with a word
  // just before them if it looks like a prefix ("BBMP", "PGR"), not "number".
  const m = /(?:([A-Za-z]{2,8})(\s*[/-]\s*|\s+)?)?(\d[\d\s/-]{2,}\d)/.exec(raw);
  if (m) {
    const prefix = m[1] && !/^(number|no|num|yes|haan|ha|ide|hai|is|its|sankhye|nambar|en)$/i.test(m[1]) ? `${m[1].toUpperCase()}${(m[2] || ' ').trim() || ' '}` : '';
    return { before: true, ref: `${prefix}${m[3].replace(/\s+/g, ' ').trim()}`.slice(0, 40) };
  }
  // The first word decides "yes, but no number" vs "no, first time".
  const first = raw.trim().split(/[\s,.]+/)[0] || '';
  if (choice === 'y:yes' || (!choice && isYes(first) && !isNo(first))) return { before: true, ref: null };
  if (choice === 'y:no' || (!choice && isNo(raw))) return { before: false };
  if (isYes(raw)) return { before: true, ref: null };
  return null;
}

// Yes / no buttons and their words on the forms.
export const YES_NO_LABEL = {
  yes: { en: 'Yes', kn: 'ಹೌದು', hi: 'हाँ', ta: 'ஆம்' },
  no: { en: 'No', kn: 'ಇಲ್ಲ', hi: 'नहीं', ta: 'இல்லை' },
};

// "male" | "female" | "other" | "unsaid", or null when no gender word was said.
export function detectGender(text) {
  const t = norm(text);
  for (const [id, words] of GENDER_WORDS) if (words.some((w) => wordAt(t, w) >= 0)) return id;
  return null;
}

// "My name is …" in each language (Latin letters and own script).
const NAME_LEADS = [
  /(?:my name is|my name's|name is|i am|i'm|this is|myself)\s+(.+)/i,
  /(?:nanna hesaru|nan hesaru|nanna hesru|nan hesru|hesaru)\s+(.+)/i,
  /(?:ನನ್ನ ಹೆಸರು|ನನ್ ಹೆಸರು|ಹೆಸರು)\s+(.+)/,
  /(?:mera naam|mera nam|naam)\s+(.+)/i,
  /(?:मेरा नाम|नाम)\s+(.+)/,
  /(?:en peyar|en per|enathu peyar|peyar)\s+(.+)/i,
  /(?:என் பெயர்|என் பேர்|பெயர்)\s+(.+)/,
];

// Words that end a name in speech: "… hai", "… ide", "… and I'm male".
const NAME_ENDS = /\s*(?:,|\.|;|\band\b|\bhai\b|\bhoon\b|\bhun\b|\bide\b|\baagide\b|\bji\b|है|हूँ|हूं|ಇದೆ|ಆಗಿದೆ|ஆகும்|\bsir\b|\bmadam\b).*$/i;

// Words that are not a name, even in a short answer.
const NOT_A_NAME = /\b(skip|no|yes|haan|beda|illa|nahi|venda|ok|okay|problem|complaint|issue|samasye|samasya|help|road|garbage|light)\b|ಬೇಡ|ಇಲ್ಲ|ಸಮಸ್ಯೆ|नहीं|हाँ|समस्या|வேண்டாம்|இல்லை|பிரச்சனை/i;

// Capitalise each Latin word ("ravi kumar" -> "Ravi Kumar"); other scripts as said.
const title = (s) => s.replace(/\b([a-z])([a-z]*)/g, (_, a, b) => a.toUpperCase() + b);

// The name in a sentence, or null. `asked` is true when the question was
// "what is your name?": then a short answer on its own counts as the name.
export function parseName(text, { asked = false } = {}) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  let found = null;
  for (const re of NAME_LEADS) { const m = re.exec(raw); if (m) { found = m[1]; break; } }
  if (!found && asked) found = raw;
  if (!found) return null;
  // Drop gender words and endings, keep at most three words.
  let name = found.replace(NAME_ENDS, '');
  for (const [, words] of GENDER_WORDS) for (const w of words) name = name.replace(new RegExp(`(^|\\s)${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`, 'gi'), ' ');
  name = name.replace(/[^\p{L}\p{M}\s.'-]/gu, ' ').replace(/\s+/g, ' ').trim();
  // Small words left over from "I am a woman" or "prefer not to say".
  const FILLER = new Set(['a', 'an', 'the', 'to', 'say', 'not', 'prefer', 'rather', 'want']);
  const words = name.split(' ').filter((w) => w && !FILLER.has(w.toLowerCase()));
  if (!words.length || words.length > 3 || NOT_A_NAME.test(name)) return null;
  return title(words.join(' ')).slice(0, 60);
}
