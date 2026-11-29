// Running outside Bengaluru: a city on eGov DIGIT in another state, and
// "anywhere in India" (CPGRAMS only). Checks the right forms are filled and
// that an unknown state is asked for, never guessed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startSession, step } from '../server/engine.js';
import { Store } from '../server/store.js';
import { pastClosing } from './helpers.js';

delete process.env.ANTHROPIC_API_KEY;


async function talk(opts, lines) {
  const store = new Store(null);
  const { session: s } = startSession(opts);
  s.store = store;
  let r;
  for (const l of lines) r = await pastClosing(s, await step(s, typeof l === 'string' ? { text: l } : l));
  return { r, s, store };
}

test('a DIGIT city in another state: own words for the place, DIGIT + CPGRAMS forms', async () => {
  const { r } = await talk({ lang: 'hi', region: 'digit', state: 'Punjab', city: 'Ludhiana' },
    ['Sadak par bada gaddha hai, do hafte se', 'Model Town market ke saamne', 'illa', 'chhodo']);
  assert.equal(r.state, 'REVIEW');
  assert.deepEqual(r.review.forms.map((f) => f.id), ['common', 'digit', 'cpgrams']);
  const digit = Object.fromEntries(r.review.forms[1].fields.map((f) => [f.label, f.value]));
  assert.equal(digit['serviceCode (complaint type)'], 'DamagedRoad');
  assert.equal(digit['address.city'], 'Ludhiana');
  assert.equal(digit['address.state'], 'Punjab');
  assert.equal(digit['workflow.action'], 'APPLY');
  const cp = Object.fromEntries(r.review.forms[2].fields.map((f) => [f.label, f.value]));
  assert.equal(cp.State, 'Punjab');
  assert.match(r.review.descriptionEn, /pothole at "Model Town market ke saamne", Ludhiana/);
  assert.doesNotMatch(r.review.descriptionEn, /Bengaluru|Malleshwaram/);
});

test('anywhere in India: CPGRAMS only, and an unknown state is asked, not guessed', async () => {
  const { r } = await talk({ lang: 'en', region: 'india' }, ['No water supply for 3 days', 'Gandhi Nagar, near the bus depot', 'skip']);
  assert.equal(r.state, 'REVIEW');
  assert.deepEqual(r.review.forms.map((f) => f.id), ['common', 'cpgrams']);
  const state = r.review.forms[1].fields.find((f) => f.label === 'State');
  assert.equal(state.source, 'route');
});

test('Bengaluru stays the default, with its three forms', async () => {
  const { r } = await talk({ lang: 'kn' }, ['Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide', 'Ganesha temple hatra', 'bus stop', 'beda']);
  assert.deepEqual(r.review.forms.map((f) => f.id), ['common', 'sahaaya', 'ipgrs', 'cpgrams']);
});

test('a filed complaint remembers its region', async () => {
  const { r, store } = await talk({ lang: 'hi', region: 'digit', state: 'Punjab', city: 'Ludhiana' },
    ['Kachra 5 din se nahi utha', 'Model Town', 'chhodo', 'haan']);
  assert.equal(r.state, 'FILED');
  assert.equal(store.get(r.filed.id).region.city, 'Ludhiana');
});

test('bad region values fall back safely', async () => {
  const { s } = await talk({ lang: 'en', region: 'mars', state: '<script>', city: 'x'.repeat(200) }, []);
  assert.equal(s.region.id, 'bengaluru');
  const d = await talk({ lang: 'en', region: 'digit', state: '<b>x</b>' }, []);
  assert.equal(d.s.region.state, null);
});
