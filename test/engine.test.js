// The conversation and the rules, with no AI and no network.
// Each scenario is a real kind of citizen (an auto driver in Kannada, a
// Tamil speaker near a live wire, someone vague, someone with two problems)
// talking through engine.step() exactly as the phone does.
// Run all tests with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startSession, step, editField } from '../server/engine.js';
import { Store } from '../server/store.js';
import { pastClosing } from './helpers.js';
import { detectHazard, detectIssues, detectSince, detectHarm, detectNoHarm, isYes } from '../server/nlu.js';
import { forIpgrs, forCpgrams } from '../server/form.js';
import { validate } from '../server/llm.js';

delete process.env.ANTHROPIC_API_KEY; // tests run the no-key path

function session(lang = 'kn') {
  const store = new Store(null);
  const { session: s } = startSession({ lang, phone: '9876504417' });
  s.store = store;
  return { s, store };
}

async function talk(s, ...lines) {
  let r;
  for (const l of lines) r = await pastClosing(s, await step(s, typeof l === 'string' ? { text: l } : l));
  return r;
}

test('hazard check: live wire and open manhole in four languages', () => {
  assert.equal(detectHazard('Bijli ka taar sadak par gira hua hai, current aa raha hai'), 'wire');
  assert.equal(detectHazard('மின் கம்பி சாலையில் விழுந்துள்ளது, கரண்ட் வருது'), 'wire');
  assert.equal(detectHazard('ವಿದ್ಯುತ್ ತಂತಿ ರಸ್ತೆಗೆ ಬಿದ್ದಿದೆ'), 'wire');
  assert.equal(detectHazard('There is an open manhole near the school'), 'manhole');
  assert.equal(detectHazard('Road alli dodda pothole ide'), null);
});

test('issues: several in one sentence, in spoken order, no false "tree" in "street"', () => {
  assert.deepEqual(detectIssues('The streetlight is not working and also garbage is not collected, and a pothole near the school'), ['streetlight', 'garbage', 'pothole']);
  assert.deepEqual(detectIssues('ನಮ್ಮ ಏರಿಯಾದಲ್ಲಿ ಕಸ ತೆಗೆದಿಲ್ಲ'), ['garbage']);
  assert.deepEqual(detectIssues('எங்கள் தெருவில் குப்பை எடுக்கவில்லை'), ['garbage']);
});

test('since when: first duration wins, numbers read correctly', () => {
  assert.deepEqual(detectSince('two weeks aaytu'), { value: 2, unit: 'week' });
  assert.deepEqual(detectSince('Three weeks, not two'), { value: 3, unit: 'week' });
  assert.deepEqual(detectSince('10 days'), { value: 10, unit: 'day' });
  assert.deepEqual(detectSince('ek hafte se'), { value: 1, unit: 'week' });
  assert.deepEqual(detectSince('ಎರಡು ವಾರದಿಂದ'), { value: 2, unit: 'week' });
  assert.equal(detectSince('kasa thumba dina inda tegedilla'), null, 'no number: ask, never guess');
});

test('harm and yes are not confused with similar words', () => {
  assert.equal(detectHarm('bike accident aagtide').vehicle, 'bike');
  assert.equal(detectHarm('a tree has fallen'), null);
  assert.equal(isYes('haan, file it'), true);
  assert.equal(isYes('no, not yet'), false);
});

test('Kannada auto driver: pothole, two Ganesha temples, voice edit, merged with 5 earlier reports', async () => {
  const { s } = session('kn');
  let r = await talk(s, 'Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide');
  assert.equal(r.state, 'LOCATION');
  r = await talk(s, 'Ganesha temple hatra');
  assert.equal(r.options.length, 2, 'asks which of the two temples');
  r = await talk(s, 'bus stop');
  assert.equal(r.state, 'PHOTO', 'size, since and harm were already said, so no detail questions');
  r = await talk(s, 'beda');
  assert.equal(r.state, 'REVIEW');
  assert.equal(r.review.duplicateCount, 5);
  assert.match(r.review.descriptionEn, /large pothole on 5th Cross, Malleshwaram, near the Ganesha temple by the bus stop/);
  assert.match(r.review.descriptionEn, /two weeks/);
  assert.match(r.review.descriptionLocal, /ಗುಂಡಿ/);
  r = await talk(s, 'Three weeks, not two');
  assert.deepEqual(r.changed, ['since']);
  assert.match(r.review.descriptionEn, /three weeks/);
  r = await talk(s, 'haan, file it');
  assert.equal(r.state, 'FILED');
  assert.equal(r.filed.merged, true);
  assert.equal(r.filed.count, 6);
});

test('Tamil live wire: danger message first, no photo request, filed URGENT', async () => {
  const { s, store } = session('ta');
  let r = await talk(s, 'மின் கம்பி சாலையில் விழுந்துள்ளது, கரண்ட் வருது');
  assert.equal(r.hazard, true);
  assert.match(r.say, /112/);
  r = await talk(s, 'ISKCON கோயில் பக்கத்துல');
  assert.equal(r.state, 'REVIEW', 'no photo request for someone near a live wire (only the closing questions)');
  r = await talk(s, 'ஆம்');
  assert.equal(r.filed.urgent, true);
  assert.equal(store.officerList()[0].id, r.filed.id, 'urgent complaint is first on the officer list');
});

test('vague complaint: one clarifying question, then tap choices', async () => {
  const { s } = session('hi');
  let r = await talk(s, 'problem hai');
  assert.equal(r.state, 'ISSUE');
  assert.equal(r.chips, undefined);
  r = await talk(s, 'kuch nahi');
  assert.ok(r.chips.length >= 7);
  r = await talk(s, { choice: 'garbage', text: 'कचरा' });
  assert.equal(r.state, 'LOCATION');
});

test('several problems: files the first, then offers the next', async () => {
  const { s } = session('en');
  let r = await talk(s, 'The streetlight is not working and also garbage is not collected near Mantri mall', '10 days', 'skip');
  assert.equal(r.state, 'REVIEW');
  r = await talk(s, 'yes');
  assert.equal(r.state, 'NEXT');
  assert.match(r.say, /garbage/);
});

test('unknown place: asks once more, then keeps the words for the officer', async () => {
  const { s } = session('en');
  await talk(s, 'Big pothole on our road for two weeks');
  let r = await talk(s, 'near my house');
  assert.equal(r.state, 'LOCATION');
  r = await talk(s, 'the yellow building');
  assert.notEqual(r.state, 'LOCATION');
  assert.equal(s.draft.location.confirmed, false);
});

test('typed field edits on the review form', async () => {
  const { s } = session('en');
  await talk(s, 'Garbage not collected near Navrang for 5 days', 'skip');
  let r = editField(s, 'where', 'near the market on 8th main');
  assert.deepEqual(r.changed, ['where']);
  assert.match(r.review.descriptionEn, /8th Main/);
  r = editField(s, 'since', 'one month');
  assert.match(r.review.descriptionEn, /one month/);
  r = editField(s, 'description', 'My own words <script>');
  assert.equal(r.review.descriptionEn, 'My own words script');
});

test('portal rules: Praja Seva 25-250 words and allowed characters; CPGRAMS English only', () => {
  const short = forIpgrs('A pothole on 5th Cross! Please repair it?');
  assert.ok(short.split(' ').length >= 25);
  assert.doesNotMatch(short, /[!?]/);
  assert.equal(forCpgrams('ರಸ್ತೆ pothole'), 'pothole');
});

test('LLM output is only used when backed by the citizen\'s words', () => {
  const transcript = 'Road alli dodda pothole ide, two weeks aaytu';
  const ok = validate({ issue: 'pothole', subcategory: 'Potholes', size: 'large', since_value: 2, since_unit: 'week', harm_kind: 'unknown', harm_vehicle: 'none', evidence_issue: 'pothole ide', evidence_since: 'two weeks', evidence_harm: '', description_en: 'A large pothole. It has been there for two weeks. Please repair it.', description_local: '' }, transcript);
  assert.equal(ok.issue, 'pothole');
  assert.deepEqual(ok.since, { value: 2, unit: 'week' });
  const made_up = validate({ issue: 'dog', subcategory: 'Stray/Rabid dog bite', size: 'unknown', since_value: 3, since_unit: 'month', harm_kind: 'injury', harm_vehicle: 'none', evidence_issue: 'dog bit me', evidence_since: 'three months', evidence_harm: 'blood', description_en: 'A 2 metre pothole injured 4 people.', description_local: '' }, transcript);
  assert.equal(made_up.issue, undefined);
  assert.equal(made_up.since, undefined);
  assert.equal(made_up.harm, undefined);
  assert.equal(made_up.description, undefined, 'numbers the citizen never said are rejected');
});

test('evidence check ignores punctuation only, and the local text must be in its own script', () => {
  const transcript = 'Namma beedi alli raatri poora kattale, hengasaru odaadoke bhaya padtaare';
  const base = { issue: 'streetlight', subcategory: 'Street Light Not Working', size: 'unknown', since_value: 0, since_unit: 'unknown', harm_kind: 'unknown', harm_vehicle: 'none', evidence_since: '', evidence_harm: '', description_en: 'The street is dark all night. Please fix the light.' };
  assert.equal(validate({ ...base, evidence_issue: 'raatri poora  kattale' }, transcript).issue, 'streetlight', 'extra space is fine');
  assert.equal(validate({ ...base, evidence_issue: 'Raatri poora kattale.' }, transcript).issue, 'streetlight', 'case and full stop are fine');
  assert.equal(validate({ ...base, evidence_issue: 'raatri kattale' }, transcript).issue, undefined, 'missing words are not');
  const latin = validate({ ...base, evidence_issue: 'kattale', description_local: 'Namaskara, namma beedi alli kattale' }, transcript, '', 'kn');
  assert.equal(latin.description.local, '', 'Kannada in Latin letters is dropped (the rules write it instead)');
  const kn = validate({ ...base, evidence_issue: 'kattale', description_local: 'ನಮ್ಮ ಬೀದಿಯಲ್ಲಿ ರಾತ್ರಿ ಪೂರ್ತಿ ಕತ್ತಲೆ.' }, transcript, '', 'kn');
  assert.match(kn.description.local, /ಕತ್ತಲೆ/);
});

test('an AI description that is not a real sentence ("unknown") is not used', () => {
  const out = validate({ issue: 'streetlight', subcategory: 'x', size: 'unknown', since_value: 0, since_unit: 'unknown', harm_kind: 'unknown', harm_vehicle: 'none', evidence_issue: 'streetlight', evidence_since: '', evidence_harm: '', description_en: 'unknown', description_local: '' }, 'the streetlight is not working');
  assert.equal(out.description, undefined);
  const short = validate({ issue: 'drain', subcategory: 'x', size: 'unknown', since_value: 0, since_unit: 'unknown', harm_kind: 'unknown', harm_vehicle: 'none', evidence_issue: 'drain', evidence_since: '', evidence_harm: '', description_en: 'Please repair it.', description_local: '' }, 'the drain is overflowing');
  assert.equal(short.description, undefined, 'a bare request without the facts is not used');
});

test('"no one hurt" is not harm, in four languages; a real accident still is', () => {
  for (const t of ['no one hurt', 'nobody was hurt', 'no accidents', 'koi ghayal nahi hua', 'yaarigu pettagilla', 'யாருக்கும் காயம் இல்லை']) {
    assert.equal(detectHarm(t), null, t);
    assert.ok(detectNoHarm(t), `${t} is an answer: no one hurt`);
  }
  assert.equal(detectHarm('light illa, bike accident aaytu').kind, 'accident');
  assert.equal(detectHarm('one person got hurt').kind, 'injury');
});

test('"nobody hurt" said up front is not asked again; "safai nahi hui" is not about harm', async () => {
  const { saysNobodyHurt } = await import('../server/nlu.js');
  assert.ok(saysNobodyHurt('big pothole, two weeks, nobody hurt'));
  assert.ok(saysNobodyHurt('ಯಾರಿಗೂ ಪೆಟ್ಟಾಗಿಲ್ಲ'));
  assert.ok(!saysNobodyHurt('safai nahi hui do hafte se'), 'plain "not happened" is about other things');
  assert.ok(!saysNobodyHurt('nobody came, but a bike fell and he got hurt'), 'real harm wins');
});
