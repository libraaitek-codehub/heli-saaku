// The speech and AI engine choice, and the exact requests sent to Sarvam,
// Wispr Flow and the Sarvam LLM (with fetch faked: no network, no keys).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speechEngines, transcribe, synthesize, expectedWords } from '../server/speech.js';
import { llmProvider } from '../server/llm.js';
import { REGIONS } from '../server/regions.js';

const WAV = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(100)]);

test('engine choice follows the keys', () => {
  assert.deepEqual(speechEngines({}), { stt: 'browser', sttFallback: null, tts: 'browser' });
  assert.deepEqual(speechEngines({ SARVAM_API_KEY: 's' }), { stt: 'sarvam', sttFallback: null, tts: 'sarvam' });
  assert.deepEqual(speechEngines({ SARVAM_API_KEY: 's', WISPR_API_KEY: 'w' }), { stt: 'wispr', sttFallback: 'sarvam', tts: 'sarvam' });
  assert.deepEqual(speechEngines({ WISPR_API_KEY: 'w' }), { stt: 'wispr', sttFallback: null, tts: 'browser' });
});

test('AI provider: Claude, Gemini, or rules', () => {
  assert.equal(llmProvider({}), null);
  assert.equal(llmProvider({ GEMINI_API_KEY: 'g' }), 'gemini');
  assert.equal(llmProvider({ ANTHROPIC_API_KEY: 'a' }), 'claude');
  assert.equal(llmProvider({ ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g' }), 'claude');
  assert.equal(llmProvider({ ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g', LLM_PROVIDER: 'gemini' }), 'gemini');
  assert.equal(llmProvider({ LLM_PROVIDER: 'gemini' }), null, 'asking for Gemini without its key falls back to rules');
  assert.equal(llmProvider({ SARVAM_API_KEY: 's' }), 'sarvam', 'a Sarvam key alone also turns on Sarvam\'s LLM');
  assert.equal(llmProvider({ GEMINI_API_KEY: 'g', SARVAM_API_KEY: 's' }), 'gemini');
  assert.equal(llmProvider({ GEMINI_API_KEY: 'g', SARVAM_API_KEY: 's', LLM_PROVIDER: 'sarvam' }), 'sarvam');
  assert.equal(llmProvider({ SARVAM_API_KEY: 's', LLM_PROVIDER: 'rules' }), null);
});

test('Sarvam listening: saaras:v4, code-mix mode, language, local place names', async () => {
  let seen;
  const fetchImpl = async (url, opts) => { seen = { url, opts }; return { ok: true, json: async () => ({ transcript: ' Road alli dodda pothole ide ' }) }; };
  const r = await transcribe({ wav: WAV, lang: 'kn', region: REGIONS.bengaluru, env: { SARVAM_API_KEY: 'key1' }, fetchImpl });
  assert.deepEqual(r, { text: 'Road alli dodda pothole ide', engine: 'sarvam' });
  assert.equal(seen.url, 'https://api.sarvam.ai/speech-to-text');
  assert.equal(seen.opts.headers['api-subscription-key'], 'key1');
  const form = seen.opts.body;
  assert.equal(form.get('model'), 'saaras:v4');
  assert.equal(form.get('mode'), 'codemix');
  assert.equal(form.get('language_code'), 'kn-IN');
  const terms = JSON.parse(form.get('keyterms'));
  assert.ok(terms.includes('Malleshwaram') && terms.length <= 50 && terms.every((t) => t.length <= 64));
});

test('Wispr + Sarvam: Wispr listens; if Wispr fails, Sarvam takes over', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push(url);
    if (url.includes('wisprflow')) {
      const body = JSON.parse(opts.body);
      assert.equal(opts.headers.Authorization, 'Bearer wkey');
      assert.deepEqual(body.language, ['ta']);
      assert.ok(body.context.dictionary_context.length > 0);
      assert.equal(Buffer.from(body.audio, 'base64').subarray(0, 4).toString(), 'RIFF');
      return { ok: false, status: 503 };
    }
    return { ok: true, json: async () => ({ transcript: 'மின் கம்பி' }) };
  };
  const r = await transcribe({ wav: WAV, lang: 'ta', env: { WISPR_API_KEY: 'wkey', SARVAM_API_KEY: 's' }, fetchImpl });
  assert.equal(r.engine, 'sarvam');
  assert.equal(calls.length, 2);

  const ok = await transcribe({ wav: WAV, lang: 'ta', env: { WISPR_API_KEY: 'wkey', SARVAM_API_KEY: 's' },
    fetchImpl: async () => ({ ok: true, json: async () => ({ text: 'from wispr' }) }) });
  assert.deepEqual(ok, { text: 'from wispr', engine: 'wispr' });
});

test('Sarvam voice: bulbul:v3, language_code, cached', async () => {
  let n = 0;
  let body;
  const fetchImpl = async (url, opts) => { n++; body = JSON.parse(opts.body); return { ok: true, json: async () => ({ audios: [Buffer.from('RIFFwav').toString('base64')] }) }; };
  const env = { SARVAM_API_KEY: 's' };
  const a = await synthesize({ text: 'ನಮಸ್ಕಾರ! ಏನು ಸಮಸ್ಯೆ?', lang: 'kn', env, fetchImpl });
  const b = await synthesize({ text: 'ನಮಸ್ಕಾರ! ಏನು ಸಮಸ್ಯೆ?', lang: 'kn', env, fetchImpl });
  assert.equal(a.toString(), 'RIFFwav');
  assert.equal(b, a);
  assert.equal(n, 1, 'the same sentence is fetched once');
  assert.equal(body.model, 'bulbul:v3');
  assert.equal(body.language_code, 'kn-IN');
  assert.equal(body.output_audio_codec, 'wav');
  assert.equal('speaker' in body, false, 'default voice unless SARVAM_SPEAKER is set');
});

test('no keys: cloud speech refuses cleanly (the app uses the phone)', async () => {
  await assert.rejects(transcribe({ wav: WAV, env: {} }), /No speech engine/);
  await assert.rejects(synthesize({ text: 'hi', env: {} }), /No speech voice/);
});

test('place-name hints only where we have place data', () => {
  assert.ok(expectedWords(REGIONS.bengaluru).includes('Rajaji Nagar'));
  assert.ok(!expectedWords(REGIONS.india).includes('Malleshwaram'));
  // Regression: a descriptive hint ("Ganesha temple by the bus stop") made Sarvam
  // invent "by the bus stop" in a real test. Hints must be short names only.
  for (const w of expectedWords(REGIONS.bengaluru)) assert.ok(w.split(' ').length <= 3 && !/ by | near | the /i.test(` ${w} `), w);
});

test('Sarvam LLM: request shape, and its answer is checked like any other', async () => {
  const { analyzeWithSarvam } = await import('../server/llm.js');
  const transcript = 'Road alli dodda pothole ide, two weeks aaytu';
  let sent;
  const answer = { issue: 'pothole', subcategory: 'Potholes', size: 'large', since_value: 2, since_unit: 'week', harm_kind: 'unknown', harm_vehicle: 'none', evidence_issue: 'pothole ide', evidence_since: 'two weeks', evidence_harm: '', description_en: 'A large pothole. It has been there for two weeks. Please repair it.', description_local: '' };
  const fetchImpl = async (url, opts) => { sent = { url, opts, body: JSON.parse(opts.body) }; return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }] }) }; };
  const facts = await analyzeWithSarvam('prompt', transcript, '', { env: { SARVAM_API_KEY: 'k' }, fetchImpl });
  assert.equal(sent.url, 'https://api.sarvam.ai/v1/chat/completions');
  assert.equal(sent.opts.headers['api-subscription-key'], 'k');
  assert.equal(sent.body.model, 'sarvam-105b');
  assert.equal(sent.body.response_format.type, 'json_schema');
  assert.equal(sent.body.response_format.json_schema.strict, true);
  assert.equal(facts.issue, 'pothole');
  assert.deepEqual(facts.since, { value: 2, unit: 'week' });

  const cut = await analyzeWithSarvam('p', transcript, '', { env: { SARVAM_API_KEY: 'k' }, fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'length', message: { content: '' } }] }) }) });
  assert.equal(cut, null, 'a cut-off answer falls back to rules');
});
