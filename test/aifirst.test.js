// AI-first mode (UNDERSTANDING=ai-first), with the AI faked so the tests
// run offline. The "real-run regression" tests each repeat a mistake a real
// AI made during testing, and check that our cross-checks now stop it.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startSession, step } from '../server/engine.js';
import { Store } from '../server/store.js';
import { pastClosing } from './helpers.js';

// A fake Sarvam LLM: answers per latest sentence from a table, so these tests
// need no key and no network. Anything not in the table -> "nothing found".
const EMPTY = { intent: 'other', issue: 'none', evidence_issue: '', landmark: 'none', option: 'none', evidence_place: '', since_value: 0, since_unit: 'unknown', evidence_since: '', harm_kind: 'unknown', harm_vehicle: 'none', evidence_harm: '', size: 'unknown', evidence_size: '' };
let table = {};
let down = false;
const realFetch = globalThis.fetch;

beforeEach(() => {
  process.env.UNDERSTANDING = 'ai-first';
  process.env.SARVAM_API_KEY = 'test';
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.GEMINI_API_KEY;
  down = false;
  globalThis.fetch = async (url, opts) => {
    if (down) throw new Error('network down');
    const body = JSON.parse(opts.body);
    if (body.response_format.json_schema.name !== 'turn_reading') return { ok: false, status: 500 }; // review-step call: use rules
    const latest = body.messages[1].content.split('Latest sentence: ')[1];
    const reading = { ...EMPTY, ...(table[latest] || {}) };
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reading) } }] }) };
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.UNDERSTANDING;
  delete process.env.SARVAM_API_KEY;
});


function session(lang) {
  const { session: s } = startSession({ lang });
  s.store = new Store(null);
  return s;
}

test('AI-first understands what keyword rules cannot ("dark at night" = streetlight)', async () => {
  table = { 'Namma beedi alli raatri poora kattale, ondu vaara aaytu': { intent: 'problem', issue: 'streetlight', evidence_issue: 'raatri poora kattale', since_value: 1, since_unit: 'week', evidence_since: 'ondu vaara aaytu' } };
  const s = session('kn');
  const r = await step(s, { text: 'Namma beedi alli raatri poora kattale, ondu vaara aaytu' });
  assert.equal(s.draft.issue, 'streetlight');
  assert.deepEqual(s.draft.since, { value: 1, unit: 'week' });
  assert.equal(r.state, 'LOCATION');
  assert.equal(s.draft.understoodBy, 'sarvam');
});

test('AI picks the right one of two temples from a description, not a letter', async () => {
  table = {
    'Gundi ide, Ganesha temple hatra': { intent: 'problem', issue: 'pothole', evidence_issue: 'Gundi ide' },
    'the one opposite the flower market': { intent: 'place', option: 'B', evidence_place: 'opposite the flower market' },
  };
  const s = session('en');
  let r = await step(s, { text: 'Gundi ide, Ganesha temple hatra' });
  assert.equal(r.options.length, 2);
  r = await step(s, { text: 'the one opposite the flower market' });
  assert.equal(s.draft.location.landmarkId, 'ganesha-market');
});

test('an AI answer without real evidence is ignored (no invented places or facts)', async () => {
  table = {
    'Big pothole on our road': { intent: 'problem', issue: 'pothole', evidence_issue: 'Big pothole', since_value: 3, since_unit: 'month', evidence_since: 'three months' },
    'near my house': { intent: 'place', landmark: 'iskcon', evidence_place: 'ISKCON temple' },
  };
  const s = session('en');
  await step(s, { text: 'Big pothole on our road' });
  assert.equal(s.draft.since, null, '"three months" was never said');
  const r = await step(s, { text: 'near my house' });
  assert.equal(r.state, 'LOCATION', 'ISKCON was never said, so it still asks');
  assert.equal(s.draft.location, null);
});

test('a long sentence with "yes" in it is a change, not a go-ahead to file', async () => {
  table = {
    'Kasa ide Navrang hatra, 5 dina aaytu': { intent: 'problem', issue: 'garbage', evidence_issue: 'Kasa ide', landmark: 'navrang', evidence_place: 'Navrang hatra', since_value: 5, since_unit: 'day', evidence_since: '5 dina' },
    'yes but actually it has been two weeks now please change that': { intent: 'yes', since_value: 2, since_unit: 'week', evidence_since: 'two weeks' },
    'haan': { intent: 'yes' },
  };
  const s = session('kn');
  await step(s, { text: 'Kasa ide Navrang hatra, 5 dina aaytu' });
  let r = await pastClosing(s, await step(s, { text: 'beda' }));
  assert.equal(r.state, 'REVIEW');
  r = await step(s, { text: 'yes but actually it has been two weeks now please change that' });
  assert.equal(r.state, 'REVIEW');
  assert.deepEqual(r.changed, ['since']);
  r = await step(s, { text: 'haan' });
  assert.equal(r.state, 'FILED');
});

test('AI down: the rules carry the whole conversation', async () => {
  down = true;
  const s = session('kn');
  let r = await step(s, { text: 'Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide' });
  assert.equal(s.draft.issue, 'pothole');
  r = await step(s, { text: 'Ganesha temple hatra' });
  r = await step(s, { text: 'bus stop' });
  r = await pastClosing(s, await step(s, { text: 'beda' }));
  r = await step(s, { text: 'haan, file it' });
  assert.equal(r.state, 'FILED');
  assert.equal(s.draft.understoodBy, undefined);
});

test('danger words still win, even if the AI misses them', async () => {
  table = { 'Current wire bidde ide road mele': { intent: 'problem', issue: 'none' } };
  const s = session('kn');
  const r = await step(s, { text: 'Current wire bidde ide road mele' });
  assert.equal(r.hazard, true);
  assert.equal(s.draft.issue, 'wire');
});

test('real-run regression: AI may not pick one of two temples by guessing', async () => {
  table = {
    'Kattale ide raatri': { intent: 'problem', issue: 'streetlight', evidence_issue: 'Kattale ide raatri' },
    'Ganesha gudi hatra': { intent: 'place', landmark: 'ganesha-busstop', evidence_place: 'Ganesha gudi hatra' },
  };
  const s = session('kn');
  await step(s, { text: 'Kattale ide raatri' });
  const r = await step(s, { text: 'Ganesha gudi hatra' });
  assert.equal(r.options?.length, 2, 'asks which temple');
  assert.equal(s.draft.location, null);
});

test('real-run regression: a plain "beda" on the review screen does not invent "no one hurt"', async () => {
  table = {
    'Kasa ide Navrang hatra, 5 dina aaytu': { intent: 'problem', issue: 'garbage', evidence_issue: 'Kasa ide', landmark: 'navrang', evidence_place: 'Navrang hatra', since_value: 5, since_unit: 'day', evidence_since: '5 dina' },
    'beda': { intent: 'no', harm_kind: 'none', evidence_harm: '' },
    'illa beda': { intent: 'no', harm_kind: 'none', evidence_harm: 'illa' },
  };
  const s = session('kn');
  await step(s, { text: 'Kasa ide Navrang hatra, 5 dina aaytu' });
  await pastClosing(s, await step(s, { text: 'beda' }));
  const r = await step(s, { text: 'illa beda' });
  assert.equal(r.state, 'REVIEW');
  assert.equal(s.draft.harm, null);
  assert.equal(r.changed, undefined);
});

test('real-run regression: when the rules can read the number, the rules win', async () => {
  table = {
    'Kasa ide Navrang hatra, 5 dina aaytu': { intent: 'problem', issue: 'garbage', evidence_issue: 'Kasa ide', landmark: 'navrang', evidence_place: 'Navrang hatra', since_value: 5, since_unit: 'day', evidence_since: '5 dina' },
    'illa, eradu vaara aaytu': { intent: 'change', since_value: 1, since_unit: 'week', evidence_since: 'vaara aaytu' },
  };
  const s = session('kn');
  await step(s, { text: 'Kasa ide Navrang hatra, 5 dina aaytu' });
  await pastClosing(s, await step(s, { text: 'beda' }));
  const r = await step(s, { text: 'illa, eradu vaara aaytu' });
  assert.deepEqual(s.draft.since, { value: 2, unit: 'week' });
  assert.deepEqual(r.changed, ['since']);
});

test('real-run regression: an explicit word the rules know beats the AI\'s guess', async () => {
  table = { 'Navrang ke paas kachra gaadi ek hafte se nahi aayi': { intent: 'problem', issue: 'drain', evidence_issue: 'kachra gaadi' } };
  const s = session('hi');
  await step(s, { text: 'Navrang ke paas kachra gaadi ek hafte se nahi aayi' });
  assert.equal(s.draft.issue, 'garbage');
  assert.deepEqual(s.queue, [], 'nothing extra offered');
});
