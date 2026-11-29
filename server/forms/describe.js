// The written-out complaint: one clear description, in English for the city
// and in the citizen's own language for them to check.
//
// The one rule in this file: use every fact the citizen gave, and add
// nothing. Each sentence is built from a fact in the draft (problem, place,
// since when, harm); a fact that is missing is left out, never guessed.
//
// The draft `d` is the object the conversation fills (see engine.js newDraft):
//   issue, category, subcategory, size, since, harm, location, words, lang ...
import { ISSUES } from '../catalog.js';
import { WARDS } from '../places.js';
import { SIZE_WORDS, harmText, sinceText } from '../nlu.js';
import { pick } from '../i18n.js';

// Capital first letter (sentences are joined from pieces).
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// The place in one line, in the given language. Three kinds of place:
//   free      - outside the pilot map: the citizen's words (and city) as said
//   confirmed - a known landmark: street, ward and landmark from the map data
//   unclear   - inside the pilot area but not matched: the words, plus the
//               street and ward (from our map data or OpenStreetMap)
export function placeText(loc, lang) {
  if (!loc) return null;
  // A GPS or map point has no words of its own: the street the map found stands in.
  const spoken = loc.gps ? '' : (loc.spoken || '').trim();
  const mapStreet = typeof loc.street === 'string' ? loc.street : '';
  if (loc.free) return [spoken || mapStreet, loc.city].filter(Boolean).join(', ') || null;
  if (loc.confirmed) {
    const ward = pick(loc.wardName, lang);
    const street = pick(loc.street, lang);
    const lm = pick(loc.landmark, lang);
    if (lang === 'en') return `${street}, ${ward}, near ${lm}`;
    if (lang === 'kn') return `${ward} ${street}, ${lm} ಹತ್ತಿರ`;
    if (lang === 'hi') return `${ward} ${street}, ${lm} के पास`;
    return `${ward} ${street}, ${lm} அருகில்`;
  }
  const ward = loc.wardName ? pick(loc.wardName, lang) : '';
  return [spoken, mapStreet, ward].filter(Boolean).join(', ') || null;
}

// Only mention the garbage vehicle if the citizen did.
const saidVehicle = (d) => /vehicle|truck|gaadi|gadi|ಗಾಡಿ|ವಾಹನ|गाड़ी|गाडी|வண்டி|lorry/i.test((d.words || []).join(' '));

// The first English sentence: what the problem is and where.
function enFirstSentence(d, place) {
  // A place in the citizen's own words (no map data) is quoted, not translated.
  if (d.location?.free && place) {
    const city = d.location.city ? `, ${d.location.city}` : '';
    place = `"${d.location.spoken}"${city}`;
  }
  const at = place ? (d.location?.free ? ` at ${place}` : ` on ${place}`) : '';
  const size = d.size ? `${SIZE_WORDS[d.size].en} ` : '';
  switch (d.issue) {
    case 'pothole': return `A ${size}pothole${at}.`;
    case 'wire': return `A live electric wire has fallen on the road${place ? ` at ${place}` : ''}.`;
    case 'manhole': return `An open manhole${at}.`;
    case 'garbage': return saidVehicle(d)
      ? `The garbage vehicle has not come${place ? ` to ${place}` : ''}, and garbage has not been cleared.`
      : `Garbage has not been cleared${at}.`;
    case 'streetlight': return `The streetlight is not working${at}.`;
    case 'drain': return `The drain is blocked and overflowing${at}.`;
    case 'water': return `There is no water supply${place ? ` at ${place}` : ''}.`;
    case 'tree': return `A tree or branch has fallen${at}.`;
    case 'dog': return `Stray dogs are troubling people${at}.`;
    default: return `There is a civic problem${at}.`;
  }
}

// "It has been like this for about two weeks." Each language has its own
// word order, so the number and unit are placed by hand.
function sinceSentence(since, lang) {
  if (!since) return '';
  if (since.value === 0) return { en: 'It started today.', kn: 'ಇದು ಇಂದು ಶುರುವಾಗಿದೆ.', hi: 'यह आज शुरू हुआ।', ta: 'இது இன்று தொடங்கியது.' }[lang];
  const x = sinceText(since, lang);
  if (lang === 'en') return `It has been like this for about ${x}.`;
  if (lang === 'kn') {
    const [n] = x.split(' ');
    return `ಸುಮಾರು ${n} ${{ day: 'ದಿನದಿಂದ', week: 'ವಾರದಿಂದ', month: 'ತಿಂಗಳಿನಿಂದ' }[since.unit]} ಹೀಗಿದೆ.`;
  }
  if (lang === 'hi') return `लगभग ${x} से ऐसा है।`;
  const [n] = x.split(' ');
  return `சுமார் ${n} ${{ day: 'நாளாக', week: 'வாரமாக', month: 'மாதமாக' }[since.unit]} இப்படி உள்ளது.`;
}

// A fingerprint of the facts. AI wording is tied to it, so after any edit the
// old AI text is no longer used (see describe below).
export const factsKey = (d) => JSON.stringify([d.issue, d.subcategory, d.size, d.since, d.harm, d.location?.landmarkId, d.location?.spoken, d.extra]);

// The written-out description. `lang` is 'en' for the city, or the citizen's.
export function describe(d, lang = 'en') {
  if (lang === 'en' && d.descriptionOverride) return d.descriptionOverride;
  // Claude's wording (when a key is set) is used only while the facts it was
  // written from are unchanged; after any edit the rules rewrite it.
  if (d.llmText && d.llmText.key === factsKey(d)) {
    if (lang === 'en') return d.llmText.en;
    if (d.llmText.local) return d.llmText.local;
  }
  const issue = ISSUES[d.issue] || ISSUES.other;
  const place = placeText(d.location, lang);
  let first;
  if (lang === 'en') {
    first = enFirstSentence(d, place);
  } else {
    const size = d.issue === 'pothole' && d.size ? `${SIZE_WORDS[d.size][lang]} ` : '';
    const end = { kn: '.', hi: '।', ta: '.' }[lang];
    first = `${place ? `${place} ` : ''}${size}${pick(issue.phrase, lang)}${end}`;
  }
  const parts = [first, sinceSentence(d.since, lang), harmText(d.harm, lang), extraSentence(d.extra, lang), pick(issue.ask, lang)];
  if (lang === 'en' && d.location && !d.location.confirmed && !d.location.free) parts.push('The exact place needs to be checked by the officer.');
  return parts.filter(Boolean).map((s) => cap(s.trim())).join(' ');
}

// Short summary for "Got it: …".
export function summary(d, lang) {
  const issue = ISSUES[d.issue] || ISSUES.other;
  const bits = [];
  if (d.size && lang === 'en') bits.push(SIZE_WORDS[d.size].en);
  else if (d.size && d.issue === 'pothole') bits.push(SIZE_WORDS[d.size][lang]);
  bits.push(pick(issue.label, lang));
  const s = [bits.join(' ')];
  if (d.since) s.push(sinceText(d.since, lang));
  if (d.harm && d.harm.kind !== 'none') s.push({ en: 'accidents', kn: 'ಅಪಘಾತ', hi: 'दुर्घटनाएँ', ta: 'விபத்துகள்' }[lang] || 'accidents');
  return s.join(', ');
}

// What the citizen added at "anything else?", quoted as they said it (never
// reworded, so nothing is added). The English write-up quotes only Latin-script
// words, since the portals accept English only; otherwise it points the
// officer to the citizen's own words.
function extraSentence(extra, lang) {
  const text = (extra || []).join(' ').trim();
  if (!text) return '';
  if (lang !== 'en') return { kn: `ನೀವು ಸೇರಿಸಿದ್ದು: "${text}".`, hi: `आपने यह भी कहा: "${text}"।`, ta: `நீங்கள் சேர்த்தது: "${text}".` }[lang];
  return /^[\x20-\x7E]+$/.test(text) ? `The citizen also said: "${text}".` : "The citizen added more details in their own language (see the citizen's words).";
}

// The ward's name in the citizen's language, for "sent to the ___ ward office".
export function wardLabel(d, lang) {
  if (d.location?.ward) return pick(WARDS[d.location.ward].name, lang);
  if (d.location?.city) return d.location.city;
  return { en: 'local', kn: 'ಸ್ಥಳೀಯ', hi: 'स्थानीय', ta: 'உள்ளூர்' }[lang];
}

// A phone number as officers and forms show it: only the last four digits.
export function maskPhone(p) {
  const digits = String(p).replace(/\D/g, '');
  return digits.length >= 4 ? `•••• •• ${digits.slice(-4)}` : '';
}

