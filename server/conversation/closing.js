// The person's details and the last questions.
//
// At the start (state PERSON, phase "start"), before the complaint, the
// assistant asks what the state and central forms require, one short
// question at a time, like Karnataka Praja Seva does:
//   name and gender (asked together), father's or husband's name   required
//   60 or older? served in the armed forces?                        can skip
//   mobile number, only if not given on the first screen            can skip
//   where they live ("same area", or their address)                 can skip
// and after the problem and place are known:
//   the PIN code (only if the map could not find it)                can skip
//   "complained about this before?" and the number if they have it  can skip
// If the first thing someone says is the problem itself ("Road alli pothole
// ide…"), it is taken as the complaint (engine.js), and these questions are
// asked after the photo instead (phase "end").
//
// After the place is known, the street, ward, zone and PIN code are found
// from the map (geocode.js); the PIN code is asked only if that fails, and
// a PIN given by the citizen is then used to find the rest. The last question is always
// "Is there anything else you would like to add?" (state EXTRA).
//
// Rules:
//   - Name, gender and father's or husband's name are required, as on the
//     state form: "skip" gets a polite "this is needed" and the question again.
//     The one exception is a danger report: someone near a live wire is never
//     held up; after two tries the complaint goes ahead.
//   - Gender is only what the person says or taps (male, female, other, the
//     options the forms accept), never guessed from a name.
//   - These answers stay out of "your words" and are never sent to an AI.
//   - The mobile number is asked with its purpose; saying it is the consent.
import { ISSUES } from '../catalog.js';
import { say, pick } from '../i18n.js';
import { detectHazard, detectIssues, isNo, isSkip, isYes, norm, wordAt } from '../nlu.js';
import { parseName, detectGender, parseHome, parseEarlier, GENDER_LABEL, YES_NO_LABEL, SAME_AREA_LABEL } from '../person.js';
import { applySpokenChange } from '../form.js';
import { placeFromPoint, pointFromPin, findPlace } from '../geocode.js';
import { matchPlace, WARDS } from '../places.js';
import { absorbFacts } from './facts.js';
import { toReview } from './review.js';

// Buttons. Their ids come back as `choice`: "g:female", "y:yes".
const genderChips = (lang) => Object.keys(GENDER_LABEL).map((id) => ({ id: `g:${id}`, label: pick(GENDER_LABEL[id], lang) }));
const homeChips = (lang) => [{ id: 'h:same', label: pick(SAME_AREA_LABEL, lang) }];
const yesNoChips = (lang) => ['yes', 'no'].map((id) => ({ id: `y:${id}`, label: pick(YES_NO_LABEL[id], lang) }));

// A yes or no, spoken or tapped. null when it is neither.
const yesNo = (text, choice) => {
  if (choice === 'y:yes') return 'yes';
  if (choice === 'y:no') return 'no';
  if (isNo(text)) return 'no';
  if (isYes(text)) return 'yes';
  return null;
};
const genderFrom = (text, choice) => {
  if (choice?.startsWith('g:') && GENDER_LABEL[choice.slice(2)]) return choice.slice(2);
  const g = detectGender(text);
  return GENDER_LABEL[g] ? g : null; // "prefer not to say" is not an option on the forms
};
// A 10-digit mobile number, from digits however they were spoken or typed.
const phoneFrom = (text) => { const digits = String(text).replace(/\D/g, ''); return digits.length >= 10 ? digits.slice(-10) : null; };
// A 6-digit Indian PIN code.
const pinFrom = (text) => /(?:^|\D)([1-9]\d{5})(?:\D|$)/.exec(String(text).replace(/\s(?=\d)/g, ''))?.[1] || null;

// Each question: the draft field it fills, what it says (and says again when
// a required answer is missing), how to read the answer, its buttons, whether
// the forms require it, and when it is asked at all.
const QUESTIONS = [
  { key: 'name', ask: 'askPerson', again: 'needName', read: (t) => parseName(t, { asked: true }), required: true },
  { key: 'gender', ask: 'askGender', again: 'needGender', read: genderFrom, chips: genderChips, required: true },
  { key: 'relative', ask: 'askRelative', again: 'needRelative', read: (t) => parseName(t, { asked: true }), required: true },
  { key: 'senior', ask: 'askSenior', read: yesNo, chips: yesNoChips },
  { key: 'exServiceman', ask: 'askExService', read: yesNo, chips: yesNoChips },
  { key: 'phone', ask: 'askPhone', read: phoneFrom, needed: (d) => !d.phone },
  // Where they live (CPGRAMS writes to it). Not asked on a danger report.
  { key: 'home', ask: 'askHome', read: parseHome, chips: homeChips, needed: (d) => !d.hazard },
  // About the problem and place: only once they are known.
  { key: 'pincode', ask: 'askPin', read: pinFrom, place: true, needed: (d) => d.location && !d.location.pincode },
  { key: 'earlier', ask: 'askEarlier', read: (t, c) => parseEarlier(t, c, { isYes, isNo }), chips: yesNoChips, place: true, needed: (d) => !d.hazard },
];

// The next question still to ask, or null. `place` includes the place questions.
function nextQuestion(d, { place = false } = {}) {
  return QUESTIONS.find((q) => (place || !q.place) && !d[q.key] && !d.skipped?.includes(q.key) && (!q.needed || q.needed(d))) || null;
}

// Say question `q` (with its buttons). The gender question thanks by name.
function ask(s, q, lead = '', again = false) {
  s.state = 'PERSON';
  s.asking = q.key;
  let key = again && q.again ? q.again : q.ask;
  if (key === 'askGender' && !s.draft.name) key = 'askGenderOnly';
  return {
    say: [lead, say(key, s.lang, { name: s.draft.name || '' })].filter(Boolean).join(' '),
    chips: q.chips ? q.chips(s.lang) : undefined,
  };
}

// The first message of a conversation: the name and gender question.
export function firstQuestion(s) {
  s.state = 'PERSON';
  s.phase = 'start';
  s.asking = 'name';
  s.tries.person = 0;
  return say('greetPerson', s.lang);
}

const COMPLAINT_WORDS = /\b(problem|complaint|issue|samasye|samasya|dooru|shikayat|pirachanai)\b|ಸಮಸ್ಯೆ|ದೂರು|समस्या|शिकायत|பிரச்சனை|புகார்/i;

// At the start: does this sound like the complaint itself rather than an
// answer about the person? Then the complaint comes first.
export function soundsLikeComplaint(s, text) {
  if (s.phase !== 'start' || !text) return false;
  if (s.draft.hazard || detectHazard(text) || detectIssues(text).length) return true;
  if (s.asking !== 'name') return false;
  // "Problem hai", "ondu samasye ide": a complaint, even if vague.
  if (COMPLAINT_WORDS.test(text)) return true;
  // Three or more words with no "my name is" and no gender word ("Kattale ide
  // raatri") is a complaint, not a name. A long name said alone is then
  // simply asked for again after the photo.
  return !parseName(text) && !detectGender(text) && text.trim().split(/\s+/).length >= 3;
}

// Fill what the map knows about the place and the citizen was not asked:
// street, ward (area), zone and PIN code. From the map point if there is one;
// else from the place words (other cities), else from the PIN code. Parts
// already known (from our own landmark data) are never replaced.
async function fillPlace(s) {
  const d = s.draft;
  let loc = d.location;
  const missing = (l) => !l.pincode || !l.street || !l.ward || !l.zone || !l.taluk;
  if (!loc || !missing(loc) || s.placeTried?.includes(loc.pincode || '-')) return;
  s.placeTried = [...(s.placeTried || []), loc.pincode || '-'];
  let parts = null;
  if (Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
    parts = await placeFromPoint(loc.lat, loc.lng);
  } else if (loc.spoken && !loc.pincode) {
    const hit = await findPlace(loc.spoken, { city: loc.city || s.region.city, state: s.region.state });
    if (hit) { loc = { ...loc, lat: hit.lat, lng: hit.lng, approx: true }; parts = hit; }
  } else if (loc.pincode) {
    const p = await pointFromPin(loc.pincode);
    if (p) { loc = { ...loc, lat: p.lat, lng: p.lng, approx: true }; parts = await placeFromPoint(p.lat, p.lng); }
  }
  d.location = withMapParts(loc, parts);
}

// Add the map's street, area, zone and PIN to a location, only where empty.
// An area that is one of our wards ("Malleswaram") becomes that ward, with
// its number; any other area is kept as the ward name for the officer to check.
export function withMapParts(loc, p) {
  if (!p) return loc;
  const out = { ...loc };
  if (!out.pincode && p.pincode) { out.pincode = p.pincode; out.pinFrom = 'map'; }
  if (!out.street && p.street) { out.street = p.street; out.streetFrom = 'map'; }
  if (!out.ward && p.area) {
    const known = matchPlace(p.area).ward;
    if (known) Object.assign(out, { ward: known, wardName: WARDS[known].name, wardNo: WARDS[known].wardNo, zone: out.zone || WARDS[known].zone });
    else Object.assign(out, { ward: p.area, wardName: p.area, wardFrom: 'map' });
  }
  if (!out.zone && p.zone) out.zone = p.zone;
  if (!out.taluk && p.taluk) out.taluk = p.taluk;
  return out;
}

// After the photo: any details not asked yet (if the complaint came first),
// the PIN code if the map could not find it, then "anything else?".
export async function toPerson(s, lead) {
  s.phase = 'end';
  s.tries.person = 0;
  await fillPlace(s);
  const q = nextQuestion(s.draft, { place: true });
  return q ? ask(s, q, lead) : toExtra(s, lead);
}

// One answer at PERSON.
export async function onPerson(s, input, text) {
  const d = s.draft;
  const place = s.phase === 'end';
  const q = QUESTIONS.find((x) => x.key === s.asking) || nextQuestion(d, { place });
  if (!q) return done(s, '');
  const value = q.read(text, input.choice);
  // The first question asks name and gender together: take both.
  if (q.key === 'name' && !d.gender) d.gender = genderFrom(text, null);
  // "My name is Anita" said at a later question still counts.
  if (q.key !== 'name' && q.key !== 'relative' && !d.name && text) d.name = parseName(text);
  if (value) {
    d[q.key] = value;
    if (q.key === 'phone') d.consentAt = new Date().toISOString();
    if (q.key === 'pincode' && d.location) { d.location = { ...d.location, pincode: value }; await fillPlace(s); }
    s.tries.person = 0;
  } else {
    s.tries.person += 1;
    const mustAnswer = q.required && !(d.hazard && s.tries.person >= 2);
    if (mustAnswer || (!isSkip(text || '') && s.tries.person < 2)) return ask(s, q, '', true);
    d.skipped = [...(d.skipped || []), q.key];
    s.tries.person = 0;
  }
  const lead = q.key === 'name' && value ? say('personThanks', s.lang, { name: value }) : '';
  const next = nextQuestion(d, { place });
  if (next) return ask(s, next, next.key === 'gender' ? '' : lead);
  return done(s, lead);
}

// The person's details are complete: start the complaint, or (at the end)
// go on to "anything else?".
function done(s, lead) {
  if (s.phase === 'start') {
    s.phase = 'done';
    s.state = 'ISSUE';
    s.asking = null;
    return { say: say('startIssue', s.lang, { name: s.draft.name || '' }) };
  }
  return toExtra(s, lead);
}

// ---------------------------------------------------------------- EXTRA
// "That's all", "nothing", "bas", "ashte", "avvalavu thaan": nothing to add.
const NOTHING = ['nothing', 'nothing else', 'thats all', 'that is all', 'no more', 'bas', 'itna hi', 'kuch nahi', 'बस', 'इतना ही', 'कुछ नहीं', 'ashte', 'ashtu', 'enu illa', 'ಅಷ್ಟೇ', 'ಏನೂ ಇಲ್ಲ', 'avvalavu thaan', 'onnum illa', 'அவ்வளவுதான்', 'ஒன்றும் இல்லை', 'வேறு இல்லை'];
// Only a short answer counts: "no, but the hole is very deep" is a detail.
const saysNothing = (text) => text.split(/\s+/).length <= 4
  && (isNo(text) || isSkip(text) || NOTHING.some((w) => wordAt(norm(text), w) >= 0));

// Ask the last question.
export function toExtra(s, lead) {
  s.state = 'EXTRA';
  s.asking = null;
  return { say: [lead, say('askExtra', s.lang)].filter(Boolean).join(' ') };
}

// The answer: nothing more (to the review), or more details. A detail that
// corrects a fact ("actually it's three weeks") changes it; a new problem
// ("there is garbage too") is offered after this one is filed; everything is
// kept word for word for the officer (d.extra).
export async function onExtra(s, input, text) {
  const d = s.draft;
  if (!text || saysNothing(text)) {
    if (text && d.words.at(-1) === text) d.words.pop(); // "no" is not part of the complaint
    return toReview(s, '');
  }
  d.extra = [...(d.extra || []), text];
  absorbFacts(d, text, s.hints);
  // Worked out on a copy, because a problem word here means another problem,
  // not a change of this one.
  const copy = structuredClone(d);
  for (const k of applySpokenChange(copy, text)) {
    if (k === 'since') d.since = copy.since;
    if (k === 'where') d.location = copy.location;
    if (k === 'harm') d.harm = copy.harm;
    if (k === 'size') d.size = copy.size;
  }
  const more = detectIssues(text).filter((id) => id !== d.issue && !ISSUES[id].hazard && !s.queue.includes(id));
  s.queue.push(...more);
  return toReview(s, say('extraNoted', s.lang));
}
