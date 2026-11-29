// The person's details: asked first (name and gender, father's or husband's
// name, 60+, ex-serviceman, phone), required like the state form; the PIN
// code found from the map point; and "anything else?" at the end. Also the
// other order: someone who starts with the problem is asked after the photo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startSession, step } from '../server/engine.js';
import { Store } from '../server/store.js';
import { parseName, detectGender, parseEarlier } from '../server/person.js';
import { pinFromPoint, findPlace, placeFromPoint, pointFromPin } from '../server/geocode.js';
import { withMapParts } from '../server/conversation/closing.js';
import { unclearLocation } from '../server/places.js';

delete process.env.ANTHROPIC_API_KEY;
delete process.env.UNDERSTANDING;

function start(opts = {}) {
  const { session: s, reply } = startSession({ lang: 'kn', ...opts });
  s.store = new Store(null);
  return { s, reply };
}
const say = (s, text, choice) => step(s, choice ? { choice, text } : { text });

test('an earlier complaint number, as said', () => {
  const yn = { isYes: (t) => /yes|haan/.test(t), isNo: (t) => /^(no|illa)\b/.test(t) };
  assert.deepEqual(parseEarlier('yes, number BBMP 2026 0451', null, yn), { before: true, ref: 'BBMP 2026 0451' });
  assert.deepEqual(parseEarlier('haan, 10234567', null, yn), { before: true, ref: '10234567' });
  assert.deepEqual(parseEarlier('haan, number gottilla', null, yn), { before: true, ref: null });
  assert.deepEqual(parseEarlier('illa', null, yn), { before: false });
});

test('name and gender from speech, in four languages, never guessed', () => {
  assert.equal(parseName('Nanna hesaru Ravi, gandu', { asked: true }), 'Ravi');
  assert.equal(parseName('mera naam Sunita hai', { asked: true }), 'Sunita');
  assert.equal(parseName('என் பெயர் முருகன், ஆண்', { asked: true }), 'முருகன்');
  assert.equal(parseName('ravi kumar', { asked: true }), 'Ravi Kumar');
  assert.equal(parseName('skip', { asked: true }), null);
  assert.equal(parseName('problem hai', { asked: true }), null);
  assert.equal(detectGender('Nanna hesaru Ravi, gandu'), 'male');
  assert.equal(detectGender('I am female'), 'female', '"female" is not read as "male"');
  assert.equal(detectGender('Lakshmi'), null, 'a name alone says nothing about gender');
});

test('the details come first, then the problem; name, gender and father’s name are required', async () => {
  const { s, reply } = start();
  assert.equal(s.state, 'PERSON');
  assert.match(reply.say, /ಹೆಸರೇನು/, 'the first question is the name');
  let r = await say(s, 'skip');
  assert.equal(s.asking, 'name', 'the name cannot be skipped');
  assert.match(r.say, /ದಯವಿಟ್ಟು/, 'asked again, politely');
  r = await say(s, 'Ravi');
  assert.ok(r.chips.some((c) => c.id === 'g:female') && !r.chips.some((c) => c.id === 'g:unsaid'), 'the forms’ own options: male, female, other');
  r = await say(s, 'prefer not to say');
  assert.equal(s.asking, 'gender', 'the form needs an answer');
  r = await say(s, 'ಪುರುಷ', 'g:male');
  r = await say(s, 'beda');
  assert.equal(s.asking, 'relative', "father's or husband's name is required too");
  r = await say(s, 'Ramesh');
  r = await say(s, 'No', 'y:no'); // 60+: can be skipped, but answered
  r = await say(s, 'skip'); // armed forces: skipped
  r = await say(s, '98765 04417');
  assert.ok(Date.parse(s.draft.consentAt) > 0, 'giving the number after hearing why is the consent');
  assert.equal(s.asking, 'home', 'then where they live');
  r = await say(s, 'ಅದೇ ಏರಿಯಾ', 'h:same');
  assert.equal(r.state, 'ISSUE');
  assert.match(r.say, /Ravi/, 'thanks by name, then asks the problem');
  assert.deepEqual(s.draft.words, [], 'personal answers are not complaint words (never sent to an AI)');

  for (const text of ['Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide', 'Ganesha temple hatra', 'bus stop', 'beda']) r = await say(s, text);
  assert.equal(s.asking, 'earlier', 'PIN known from the landmark; asked about an earlier complaint');
  r = await say(s, 'haan, BBMP/2026/04417');
  assert.deepEqual(s.draft.earlier, { before: true, ref: 'BBMP/2026/04417' });
  assert.equal(r.state, 'EXTRA');
  r = await say(s, 'illa');
  assert.equal(r.state, 'REVIEW');
  const rows = Object.fromEntries(r.review.fields.map((f) => [f.key, f]));
  for (const k of ['name', 'gender', 'relative', 'senior', 'phone', 'ward', 'pincode']) assert.ok(rows[k].given, `${k} is filled`);
  assert.equal(rows.exServiceman.given, false, 'the skipped one shows as not given');
  const cp = Object.fromEntries(r.review.forms.find((f) => f.id === 'cpgrams').fields.map((f) => [f.label, f.value]));
  assert.equal(cp.Gender, 'Male');
  const ip = Object.fromEntries(r.review.forms.find((f) => f.id === 'ipgrs').fields.map((f) => [f.label, f.value]));
  assert.equal(ip['Father / Spouse Name'], 'Ramesh');
  assert.match(cp.Address, /^Same area as the problem: Near Ganesha temple by the bus stop/, "CPGRAMS writes to the citizen's address");
  assert.equal(cp['Reference Number (earlier complaint)'], 'BBMP/2026/04417');
  assert.ok(rows.home.given && rows.earlier.given);
});

test('someone who starts with the problem is asked their details after the photo', async () => {
  const { s } = start({ phone: '9876504417' });
  let r = await say(s, 'Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide');
  assert.equal(r.state, 'LOCATION', 'the problem is taken first');
  for (const text of ['Ganesha temple hatra', 'bus stop']) r = await say(s, text);
  r = await say(s, 'beda'); // no photo
  assert.equal(s.asking, 'name');
  for (const text of ['Nanna hesaru Ravi, gandu', 'Ramesh', 'illa', 'illa', '12, 4th Cross, Rajajinagar', 'illa']) r = await say(s, text);
  assert.equal(s.draft.home, '12, 4th Cross, Rajajinagar', 'an address said in words');
  assert.deepEqual(s.draft.earlier, { before: false });
  assert.equal(r.state, 'EXTRA');
});

test('a danger report is never held up by the details', async () => {
  const { s } = start({ lang: 'ta', phone: '9876504417' });
  let r = await say(s, 'மின் கம்பி சாலையில் விழுந்திருக்கு, கரண்ட் வருது');
  assert.equal(r.hazard, true);
  r = await say(s, 'ISKCON கோயில் பக்கத்துல');
  for (let i = 0; i < 12 && s.state === 'PERSON'; i++) r = await say(s, 'வேண்டாம்');
  assert.equal(s.state, 'EXTRA', 'after two tries each, a danger report goes ahead');
});

test('"anything else?" keeps the words, uses the facts, and offers a new problem later', async () => {
  const { s } = start({ phone: '9876504417' });
  for (const text of ['Nanna hesaru Ravi, gandu', 'Ramesh', 'illa', 'illa', 'same', 'Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide', 'Ganesha temple hatra', 'bus stop', 'beda', 'illa']) await say(s, text);
  const r = await say(s, 'actually it has been three weeks, and there is garbage too');
  assert.equal(r.state, 'REVIEW');
  assert.deepEqual(s.draft.since, { value: 3, unit: 'week' }, 'a corrected fact is used');
  assert.equal(s.draft.issue, 'pothole', 'the problem stays the same');
  assert.deepEqual(s.queue, ['garbage'], 'the new problem is offered after filing');
  assert.match(r.review.descriptionEn, /The citizen also said: "actually it has been three weeks/);
});

test('PIN code from a map point, and from place words in another city (OpenStreetMap)', async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    const body = url.includes('/reverse') ? { address: { postcode: '560 003' } } : [{ lat: '30.87', lon: '75.84', address: { postcode: '141002' } }];
    return { ok: true, json: async () => body };
  };
  const env = {}; // the lookup is off in tests unless an env is passed like this
  assert.equal(await pinFromPoint(13.0035, 77.571, { env, fetchImpl }), '560003');
  const hit = await findPlace('Model Town market', { city: 'Ludhiana', state: 'Punjab' }, { env, fetchImpl });
  assert.deepEqual(hit, { lat: 30.87, lng: 75.84, street: null, area: null, zone: null, taluk: null, pincode: '141002' });
  assert.match(decodeURIComponent(urls[1]), /Model Town market, Ludhiana, Punjab, India/);
  assert.equal(await pinFromPoint(13, 77.5, { env: { GEOCODER: 'off' }, fetchImpl }), null, 'GEOCODER=off turns it off');
});

test('street, ward and zone from the map point or the PIN code', async () => {
  const address = { road: '100 Feet Road', suburb: 'Indiranagar', city_district: 'Bengaluru Central City Corporation', county: 'Bangalore East', postcode: '560038' };
  const fetchImpl = async (url) => ({ ok: true, json: async () => (url.includes('/reverse') ? { address } : [{ lat: '12.97', lon: '77.64' }]) });
  const env = {};
  const parts = await placeFromPoint(12.9719, 77.6412, { env, fetchImpl });
  assert.deepEqual(parts, { street: '100 Feet Road', area: 'Indiranagar', zone: 'Central', taluk: 'Bengaluru East', pincode: '560038' });
  assert.deepEqual(await pointFromPin('560038', { env, fetchImpl }), { lat: 12.97, lng: 77.64 });
  // An unknown area is kept as the ward name for the officer to check.
  const loc = withMapParts(unclearLocation('100 feet road', null), parts);
  assert.equal(loc.street, '100 Feet Road');
  assert.equal(loc.wardName, 'Indiranagar');
  assert.equal(loc.wardFrom, 'map');
  assert.equal(loc.zone, 'Central');
  // An area that is one of our wards becomes that ward, with its number.
  const ours = withMapParts(unclearLocation('13th cross', null), { street: '13th Cross Road', area: 'Malleswaram', zone: 'West', pincode: '560003' });
  assert.equal(ours.ward, 'Malleshwaram');
  assert.equal(ours.wardNo, '45');
  // What our own map data knows is never replaced.
  const kept = withMapParts({ ...unclearLocation('x', 'Rajaji Nagar'), street: 'Chord Road' }, parts);
  assert.equal(kept.street, 'Chord Road');
  assert.equal(kept.ward, 'Rajaji Nagar');
});

test('a detail not answered is asked once more, with buttons; "I don\'t know" is an answer', async () => {
  const { s } = start({ phone: '9876504417' });
  for (const text of ['Nanna hesaru Ravi, gandu', 'Ramesh', 'illa', 'illa', 'same', 'Road alli dodda pothole ide', 'Ganesha temple hatra']) await say(s, text);
  let r = await say(s, 'bus stop');
  assert.equal(s.state, 'DETAILS');
  r = await say(s, 'tumba kashta aagide'); // says neither how long nor about harm
  assert.equal(s.state, 'DETAILS', 'asked again, not moved on');
  assert.match(r.say, /ಕ್ಷಮಿಸಿ/);
  assert.ok(r.chips.some((c) => c.id === 'since:1:week'), 'buttons for how long');
  r = await say(s, 'ಒಂದು ವಾರ', 'since:1:week');
  assert.deepEqual(s.draft.since, { value: 1, unit: 'week' });
  if (s.state === 'DETAILS') r = await say(s, 'gottilla');
  assert.equal(s.state, 'PHOTO', 'after "I don\'t know" it moves on');
});
