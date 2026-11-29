// Facts from what the citizen says. The conversation (engine.js) calls these
// to fill the draft complaint; the review step (review.js) uses applyHints.
//
// Two sources of understanding meet here:
//   rules  nlu.js: exact keyword and number matching, in 4 languages, no key
//   AI     llm.js readTurn (AI-first mode): `h`, the AI's reading of a sentence,
//          already checked against the citizen's own words
// Where both have an answer, the rules win for explicit words and numbers;
// each such rule below exists because a real test caught the AI wrong.
import { ISSUES } from '../catalog.js';
import { pick } from '../i18n.js';
import { detectHarm, detectSince, detectSize, saysNobodyHurt, subcategoryFor } from '../nlu.js';
import { LANDMARKS, locationFromLandmark, matchPlace } from '../places.js';
import { applyEdit } from '../form.js';

// An empty draft complaint. Everything the citizen says is collected here.
//   words     every sentence they said (shown as "your words", kept for the officer)
//   evidence  for each fact, the sentence it came from
//   asked     detail questions already asked (never asked twice)
//   consentAt when they agreed to share their phone number (null = not shared)
//   name, gender, relative (father's or husband's name), senior, exServiceman
//             the person's details for the state and central forms (closing.js)
//   extra     what they added at "anything else?", word for word
//   skipped   questions they chose to skip (never asked again)
export function newDraft(lang, phone, consentAt = null) {
  return { consentAt, issue: null, category: null, subcategory: null, size: null, since: null, harm: null, location: null, photo: null, hazard: false, words: [], lang, phone: phone || null, evidence: {}, asked: [],
    name: null, gender: null, relative: null, senior: null, exServiceman: null, home: null, earlier: null, extra: [], skipped: [] };
}

// Set the problem type, with the official Sahaaya category and sub-category.
// A dangerous type (live wire, open manhole) also marks the draft urgent.
export const setIssue = (d, id, text) => {
  d.issue = id;
  d.category = ISSUES[id].category;
  d.subcategory = subcategoryFor(id, text || '');
  if (ISSUES[id].hazard) d.hazard = true;
  if (text) d.evidence.issue = text;
};

// Pull every fact we can out of one utterance (people say several at once).
// `h` is the AI's reading of this sentence (AI-first mode); rules fill gaps.
export function absorbFacts(d, text, h = null) {
  // Numbers: the rules read digits and number words exactly, so when they can
  // read one, they win (in testing the AI heard "eradu vaara", two weeks, as one).
  if (!d.since) { const s = detectSince(text) || h?.since; if (s) { d.since = s; d.evidence.since = text; } }
  if (!d.harm) {
    const hh = h?.harm && h.harm.kind !== 'none' ? h.harm : detectHarm(text);
    if (hh) { d.harm = hh; d.evidence.harm = text; }
    // "Nobody hurt" said without being asked is an answer too.
    else if (h?.harm?.kind === 'none' || saysNobodyHurt(text)) { d.harm = { kind: 'none' }; d.evidence.harm = text; }
  }
  if (!d.size && d.issue === 'pothole') { const z = h?.size || detectSize(text); if (z) d.size = z; }
}

// The AI's landmark, cross-checked with the place rules: if the words could
// mean several landmarks (two Ganesha temples), the AI must not pick one by
// guessing; if the rules find exactly one different landmark, trust them.
export function checkedLandmark(s, text) {
  const id = s.hints?.landmarkId;
  const rules = s.region.places ? matchPlace(text).matches : [];
  if (!id) return { matches: rules };
  if (rules.length > 1 && rules.some((l) => l.id === id)) return { matches: rules }; // ambiguous: ask which
  if (rules.length === 1 && rules[0].id !== id) return { matches: rules };
  return { matches: [LANDMARKS.find((l) => l.id === id)] };
}

// What the AI is told about the conversation for one sentence.
export function turnContext(s, text) {
  const lm = (l) => ({ id: l.id, label: `${pick(l.name, 'en')}, ${pick(l.street, 'en')}, ${l.ward}` });
  return {
    latest: text,
    words: s.draft.words,
    lang: s.lang,
    step: s.state,
    asked: s.lastSay,
    landmarks: s.region.places ? LANDMARKS.map(lm) : [],
    options: s.options ? s.options.map((id) => lm(LANDMARKS.find((l) => l.id === id))) : [],
  };
}

// A change the AI read from a spoken sentence on the review screen.
export function applyHints(d, h, text) {
  const changed = [];
  const since = detectSince(text) || h.since;
  if (since && (since.value !== d.since?.value || since.unit !== d.since?.unit)) { d.since = since; changed.push('since'); }
  if (h.landmarkId && h.landmarkId !== d.location?.landmarkId && !(matchPlace(text).matches.length > 1)) { d.location = locationFromLandmark(LANDMARKS.find((l) => l.id === h.landmarkId), text); changed.push('where'); }
  // Only a real harm changes the form; "no harm" is taken only as an answer to that question.
  if (h.harm && h.harm.kind !== 'none' && h.harm.kind !== d.harm?.kind) { d.harm = h.harm; changed.push('harm'); }
  if (h.size && d.issue === 'pothole' && h.size !== d.size) { d.size = h.size; changed.push('size'); }
  if (h.issue && h.issue !== d.issue && !ISSUES[h.issue].hazard && h.intent === 'change') { applyEdit(d, 'problem', h.issue); changed.push('problem'); }
  return changed;
}

