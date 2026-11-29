// The conversation. The code owns the flow (a fixed set of states and exit
// rules). Understanding comes from the rules in nlu.js, helped by an AI when a
// key is set. With UNDERSTANDING=ai-first the AI reads every sentence first
// and the rules only fill what it didn't give.
//
//   ISSUE -> LOCATION -> DETAILS -> PHOTO -> PERSON (name, gender) -> EXTRA (anything else?)
//         -> REVIEW (editable form) -> FILED -> NEXT?
//
// The hazard check runs on every utterance, in every state, before anything else.
//
// Files of the conversation:
//   engine.js               this file: the states ISSUE, LOCATION, DETAILS, PHOTO, NEXT
//   conversation/facts.js   the draft complaint and how facts are taken from a sentence
//   conversation/closing.js PERSON and EXTRA: name and gender, "anything else?"
//   conversation/review.js  REVIEW and FILED: the editable form, changes, filing
//
// Every handler takes (s, input, text) and returns a reply for the phone:
//   { say, state, chips?, options?, askPhoto?, review?, filed?, changed?, hazard? }
// `say` is what the assistant says (and speaks); the rest drives the screen.
import { randomUUID } from 'node:crypto';
import { ISSUES, PICKABLE } from './catalog.js';
import { say, pick } from './i18n.js';
import { detectHazard, detectIssues, detectNoHarm, isDontKnow, isNo, isSkip, isYes, sinceText } from './nlu.js';
import { LANDMARKS, fromGps, groupLabel, locationFromLandmark, matchPlace, pickOption, unclearLocation } from './places.js';
import { summary } from './form.js';
import { newDraft, setIssue, absorbFacts, checkedLandmark, turnContext } from './conversation/facts.js';
import { toReview, onReview } from './conversation/review.js';
import { toPerson, onPerson, onExtra, firstQuestion, soundsLikeComplaint } from './conversation/closing.js';
export { reviewPayload, editField } from './conversation/review.js';
import { regionFor } from './regions.js';
import { aiFirst, analyze, llmEnabled, llmProvider, readTurn } from './llm.js';

// Which question (i18n.js key) asks for which detail, the first time and
// once more when the answer did not say it.
const DETAIL_TEXT = { since: 'since', harm: 'harm', size: 'size' };
const DETAIL_AGAIN = { since: 'sinceAgain', harm: 'harmAgain', size: 'sizeAgain' };
// Buttons for the second try. Their ids come back as `choice`.
const SINCE_CHOICES = [[0, 'day'], [2, 'day'], [1, 'week'], [2, 'week'], [1, 'month'], [3, 'month']];
const detailChips = (key, lang) => {
  if (key === 'since') return SINCE_CHOICES.map(([value, unit]) => ({ id: `since:${value}:${unit}`, label: sinceText({ value, unit }, lang) }));
  if (key === 'harm') return [{ id: 'harm:yes', label: pick({ en: 'Yes', kn: 'ಹೌದು', hi: 'हाँ', ta: 'ஆம்' }, lang) }, { id: 'harm:no', label: pick({ en: 'No one hurt', kn: 'ಯಾರಿಗೂ ಇಲ್ಲ', hi: 'किसी को नहीं', ta: 'யாருக்கும் இல்லை' }, lang) }];
  if (key === 'size') return ['small', 'large', 'very large'].map((id, i) => ({ id: `size:${id}`, label: pick([{ en: 'Small', kn: 'ಚಿಕ್ಕದು', hi: 'छोटा', ta: 'சிறியது' }, { en: 'Big', kn: 'ದೊಡ್ಡದು', hi: 'बड़ा', ta: 'பெரியது' }, { en: 'Very big', kn: 'ತುಂಬಾ ದೊಡ್ಡದು', hi: 'बहुत बड़ा', ta: 'மிகப் பெரியது' }][i], lang) }));
  return [];
};

// A new conversation. The session object, kept in memory on the server:
//   lang      the page language; every reply is in it
//   region    where this deployment runs (regions.js): which forms, which map data
//   state     the current step (see the diagram above)
//   draft     the complaint being built (conversation/facts.js newDraft)
//   queue     more problems named in the first sentence, asked about after filing
//   tries     how often we asked for the problem / the place / each detail (we give up kindly after 2)
//   options   landmark ids offered in "which one?" (two Ganesha temples)
//   hints     the AI's reading of the latest sentence (AI-first mode only)
//   lastSay   the last thing we said (the AI is told what was asked)

export function startSession({ lang = 'en', phone = null, consentAt = null, region = 'bengaluru', state = null, city = null } = {}) {
  const s = { id: randomUUID(), lang, phone, consentAt, region: regionFor(region, { state, city }), state: 'PERSON', draft: newDraft(lang, phone, consentAt), queue: [], tries: { issue: 0, loc: 0, person: 0 }, options: null, filed: [], hints: null, createdAt: Date.now() };
  // The conversation starts with who is complaining (name, gender…), then the problem.
  s.lastSay = firstQuestion(s);
  return { session: s, reply: { say: s.lastSay, state: s.state } };
}

// Buttons for "pick one" after two unclear tries.
const chipsForIssues = (lang) => PICKABLE.map((id) => ({ id, label: pick(ISSUES[id].label, lang) }));

// "Which one?" choices: the landmark's own hint ("A, near the bus stop on 5th
// Cross") or a letter and its name.
function optionList(matches, lang) {
  return matches.map((l, i) => ({ id: l.id, label: l.hint ? pick(l.hint, lang) : `${String.fromCharCode(65 + i)}, ${pick(l.name, lang)}` }));
}

// ---------------------------------------------------------------- main step
// input: { text?, choice?, gps?: {lat,lng}, photo?: url, skipPhoto?: bool }
export async function step(s, input = {}) {
  const d = s.draft;
  const text = (input.text || '').trim();
  const out = { say: '', state: s.state };
  const prefix = [];

  // "Your words" keeps what the citizen said, not taps or "skip".
  // Answers at PERSON (name, phone…) are personal details, not complaint words;
  // but someone who starts with the problem itself is complaining (see route).
  const personal = s.state === 'PERSON' && !soundsLikeComplaint(s, text);
  if (text && !input.choice && !personal && !(s.state === 'PHOTO' && isSkip(text))) d.words.push(text);

  // 1. Safety first, always.
  if (text && !d.hazard) {
    const hz = detectHazard(text);
    if (hz) {
      d.hazard = true;
      if (!d.issue && (hz === 'wire' || hz === 'manhole')) setIssue(d, hz, text);
      prefix.push(say('hazard', s.lang));
      out.hazard = true;
    }
  }

  // 2. AI-first mode: the AI reads this sentence before anything else does.
  s.hints = null;
  if (text && !input.choice && !personal && aiFirst()) {
    s.hints = await readTurn(turnContext(s, text));
    const h = s.hints;
    if (h && (h.issue || h.landmarkId || h.optionId || h.since || h.harm || h.size || h.yes)) d.understoodBy = llmProvider();
  }

  const reply = await route(s, input, text);
  out.say = [...prefix, reply.say].filter(Boolean).join(' ');
  s.lastSay = out.say;
  return { ...out, ...reply, say: out.say, state: s.state, hazard: out.hazard || d.hazard || undefined };
}

// Send the sentence to the handler for the current step.
async function route(s, input, text) {
  switch (s.state) {
    case 'ISSUE': return onIssue(s, input, text);
    case 'LOCATION': return onLocation(s, input, text);
    case 'DETAILS': return onDetails(s, input, text);
    case 'PHOTO': return onPhoto(s, input, text);
    case 'PERSON':
      // At the start, a sentence that is the complaint itself comes first; the
      // person's details are then asked after the photo.
      if (soundsLikeComplaint(s, text)) { s.phase = 'later'; s.state = 'ISSUE'; return onIssue(s, input, text); }
      return onPerson(s, input, text);
    case 'EXTRA': return onExtra(s, input, text);
    case 'REVIEW': return onReview(s, input, text);
    case 'NEXT': return onNext(s, input, text);
    default: return { say: say('bye', s.lang) };
  }
}

// ISSUE: what is the problem? People often say the place and details in the
// same sentence, so everything we can use is taken here, and steps already
// answered are skipped.
async function onIssue(s, input, text) {
  const d = s.draft;
  if (!d.issue) {
    if (input.choice && ISSUES[input.choice]) setIssue(d, input.choice, text);
    else {
      const ids = detectIssues(text);
      const h = s.hints;
      // An explicit word the rules know ("kachra", "gundi") beats the AI's
      // guess: in testing the AI called "kachra gaadi nahi aayi" a drain.
      // The AI decides only what the rules can't name ("dark street at night").
      if (!ids.length && h?.issue) {
        setIssue(d, h.issue, text);
      } else if (ids.length) {
        setIssue(d, ids[0], text);
        s.queue = ids.slice(1).filter((id) => !ISSUES[id].hazard);
      } else if (d.hazard) {
        setIssue(d, 'other', text); // fire, gas, collapse: urgent even if we can't name it
      } else if (text && llmEnabled() && !s.hints) {
        const facts = await analyze({ words: d.words, lang: s.lang });
        if (facts?.issue) { setIssue(d, facts.issue, text); d.subcategory = facts.subcategory; d.understoodBy = llmProvider(); }
      }
    }
  }
  if (!d.issue) {
    s.tries.issue += 1;
    if (s.tries.issue >= 2) return { say: say('pickOne', s.lang), chips: chipsForIssues(s.lang) };
    return { say: say('vague', s.lang) };
  }
  absorbFacts(d, text, s.hints);
  // They may have said the place already: "…Ganesha temple hatra, 5th cross".
  const { matches } = s.region.places ? checkedLandmark(s, text) : { matches: [] };
  if (matches.length === 1) {
    d.location = locationFromLandmark(matches[0], text);
    return afterLocation(s, '');
  }
  s.state = 'LOCATION';
  if (matches.length > 1) return askWhich(s, matches);
  return { say: say('askWhere', s.lang, { summary: summary(d, s.lang) }) };
}

// Several landmarks fit ("near the Ganesha temple"): ask which, never guess.
function askWhich(s, matches) {
  s.options = matches.map((l) => l.id);
  const options = optionList(matches, s.lang);
  return {
    say: say('disambig', s.lang, { n: matches.length, name: groupLabel(matches[0].group, s.lang), options: options.map((o) => o.label).join('; ') }),
    options,
  };
}

// Regions without landmark data: keep the citizen's own words (and GPS).
function freeLocation(s, spoken, gps) {
  return { confirmed: true, free: true, spoken, city: s.region.city, ward: null, zone: null, pincode: null, lat: gps?.lat ?? null, lng: gps?.lng ?? null };
}

// LOCATION: where is it? In order: a region with no map data keeps the words;
// GPS finds the nearest known landmark; an answer to "which one?"; a landmark
// in the sentence; after two unclear tries, keep the words for the officer.
async function onLocation(s, input, text) {
  const d = s.draft;
  if (!s.region.places) {
    if (input.gps) {
      d.location = { ...freeLocation(s, 'Location from phone GPS', input.gps), gps: true };
      return afterLocation(s, '');
    }
    if (text.replace(/\s/g, '').length < 3) return { say: say('locUnclear', s.lang) };
    d.location = freeLocation(s, text);
    return afterLocation(s, say('locNoted', s.lang, { place: text }));
  }
  if (input.gps) {
    const g = fromGps(input.gps);
    if (g.landmark) { d.location = { ...locationFromLandmark(g.landmark, 'GPS'), lat: input.gps.lat, lng: input.gps.lng }; }
    else { d.location = { ...unclearLocation('Location from phone GPS', g.ward), lat: input.gps.lat, lng: input.gps.lng, gps: true }; }
    return afterLocation(s, d.location.confirmed ? say('locOk', s.lang, { place: pick(d.location.landmark, s.lang), ward: pick(d.location.wardName, s.lang) }) : '');
  }
  if (s.options) {
    const opts = s.options.map((id) => LANDMARKS.find((l) => l.id === id));
    const h = s.hints;
    const chosen = (input.choice && opts.find((o) => o.id === input.choice))
      || (h?.optionId && opts.find((o) => o.id === h.optionId))
      || (h?.landmarkId && opts.find((o) => o.id === h.landmarkId))
      || (text && pickOption(text, opts));
    if (chosen) {
      s.options = null;
      d.location = locationFromLandmark(chosen, d.words.join(' '));
      return afterLocation(s, say('locOk', s.lang, { place: pick(chosen.name, s.lang), ward: pick(d.location.wardName, s.lang) }));
    }
    const fresh = matchPlace(text).matches;
    if (fresh.length === 1) { s.options = null; d.location = locationFromLandmark(fresh[0], text); return afterLocation(s, ''); }
    return askWhich(s, opts);
  }
  const { matches } = checkedLandmark(s, text);
  const { ward } = matchPlace(text);
  if (matches.length === 1) {
    d.location = locationFromLandmark(matches[0], text);
    return afterLocation(s, say('locOk', s.lang, { place: pick(matches[0].name, s.lang), ward: pick(d.location.wardName, s.lang) }));
  }
  if (matches.length > 1) return askWhich(s, matches);
  s.tries.loc += 1;
  if (s.tries.loc >= 2) {
    d.location = unclearLocation(d.words.slice(-2).join(', '), ward);
    return afterLocation(s, say('locGiveUp', s.lang));
  }
  return { say: say('locUnclear', s.lang) };
}

// The place is settled: ask the details still missing, or go on.
function afterLocation(s, lead) {
  const d = s.draft;
  absorbFacts(d, d.words.join(' '));
  if (d.hazard) return toPerson(s, lead); // never ask a person near a live wire for a photo
  s.state = 'DETAILS';
  const next = nextDetailQuestion(s);
  if (next) return { ...next, say: [lead, next.say].filter(Boolean).join(' ') };
  return toPhoto(s, lead);
}

// The details still missing, each asked at most twice: once plainly, once
// more ("Sorry, I did not catch how long…") with buttons. The first time, up
// to two questions in one turn; a second try is asked on its own, one at a
// time, so the citizen never hears two apologies at once. "I don't know" is
// an answer: not asked again.
function nextDetailQuestion(s) {
  const d = s.draft;
  const known = { since: d.since, harm: d.harm, size: d.size };
  const tries = (s.tries.detail ||= {});
  const open = (ISSUES[d.issue].details || [])
    .filter((k) => !known[k] && !d.skipped?.includes(k) && (tries[k] || 0) < 2);
  const fresh = open.filter((k) => !tries[k]);
  const pending = fresh.length ? fresh.slice(0, 2) : open.slice(0, 1);
  s.detailAsking = pending;
  if (!pending.length) return null;
  for (const k of pending) {
    tries[k] = (tries[k] || 0) + 1;
    if (!d.asked.includes(k)) d.asked.push(k);
  }
  const again = pending.find((k) => tries[k] > 1);
  return {
    say: pending.map((k) => say(tries[k] > 1 ? DETAIL_AGAIN[k] : DETAIL_TEXT[k], s.lang)).join(' '),
    chips: again ? detailChips(again, s.lang) : undefined,
  };
}

// DETAILS: answers to "since when?", "was anyone hurt?", "how big?". "No"
// counts as "no one hurt" only when we asked about harm.
async function onDetails(s, input, text) {
  const d = s.draft;
  const [kind, a, b] = String(input.choice || '').split(':');
  if (kind === 'since' && !d.since) { d.since = { value: Number(a), unit: b }; d.evidence.since = text; }
  if (kind === 'harm' && !d.harm) { d.harm = a === 'no' ? { kind: 'none' } : { kind: 'accident' }; d.evidence.harm = text; }
  if (kind === 'size' && !d.size) { d.size = a; d.evidence.size = text; }
  absorbFacts(d, text, s.hints);
  const asking = s.detailAsking || [];
  if (!d.harm && asking.includes('harm') && (s.hints?.harm?.kind === 'none' || detectNoHarm(text) || isNo(text))) d.harm = { kind: 'none' };
  if (!d.harm && asking.includes('harm') && asking.length === 1 && isYes(text)) { d.harm = { kind: 'accident' }; d.evidence.harm = text; }
  // "I don't know" / "skip": leave what is still missing for the officer.
  if (text && isDontKnow(text)) d.skipped = [...(d.skipped || []), ...asking.filter((k) => !d[k])];
  const next = nextDetailQuestion(s);
  if (next) return next;
  return toPhoto(s, '');
}

// PHOTO: offer to add a photo (optional; "skip" moves on).
function toPhoto(s, lead) {
  s.state = 'PHOTO';
  return { say: [lead, say('askPhoto', s.lang)].filter(Boolean).join(' '), askPhoto: true };
}

// The photo, or a skip. Any other words may still carry facts ("it's been two
// weeks"), so they are read before moving to REVIEW.
async function onPhoto(s, input, text) {
  const d = s.draft;
  if (input.photo) d.photo = input.photo;
  else if (text && !isSkip(text) && !s.hints?.skip) absorbFacts(d, text, s.hints);
  return toPerson(s, '');
}

// NEXT: after filing, the citizen had named another problem. "Yes" starts a
// new draft for it, keeping the same place and words.
async function onNext(s, input, text) {
  if (s.hints?.yes || isYes(text) || input.choice === 'yes') {
    const id = s.queue.shift();
    const prev = s.draft;
    s.draft = newDraft(s.lang, s.phone, s.consentAt);
    setIssue(s.draft, id, prev.words.join(' '));
    s.draft.words = [...prev.words];
    s.draft.location = prev.location;
    // The same person: their details carry over, so they are not asked again.
    for (const k of ['name', 'gender', 'relative', 'senior', 'exServiceman', 'phone', 'home', 'earlier', 'consentAt', 'skipped']) s.draft[k] = prev[k];
    s.draft.hazard = false;
    s.state = 'DETAILS';
    s.tries.detail = {};
    const q = nextDetailQuestion(s);
    if (q) return q;
    return toPhoto(s, '');
  }
  s.queue = [];
  s.state = 'FILED';
  return { say: say('bye', s.lang) };
}
