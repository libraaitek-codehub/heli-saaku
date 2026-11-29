// Speech engines. Which ones run depends only on the keys that are set:
//
//   keys set                 listening (speech to text)   speaking (text to speech)
//   none                     phone's own                  phone's own
//   SARVAM only              Sarvam (saaras:v4)           Sarvam (bulbul:v3)
//   WISPR + SARVAM           Wispr Flow                   Sarvam (bulbul:v3)
//   WISPR only               Wispr Flow                   phone's own
//
// If a cloud engine fails, the next one is tried, and the phone's own engine
// is always the last fallback (the app handles that side). Audio is never
// logged or stored.

// The cloud speech services and the language codes they expect.
const SARVAM = 'https://api.sarvam.ai';
const WISPR = 'https://platform-api.wisprflow.ai/api/v1/dash/api';
const SPEECH_CODE = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN', ta: 'ta-IN' };

// Which engines are on, from the keys (see the table above).
export function speechEngines(env = process.env) {
  const sarvam = Boolean(env.SARVAM_API_KEY);
  const wispr = Boolean(env.WISPR_API_KEY);
  return {
    stt: wispr ? 'wispr' : sarvam ? 'sarvam' : 'browser',
    sttFallback: wispr && sarvam ? 'sarvam' : null,
    tts: sarvam ? 'sarvam' : 'browser',
  };
}

// Words we expect to hear, so the engines spell local names right:
// Sarvam "keyterms" (max 50, 64 chars each), Wispr "dictionary_context".
// Only short proper names. Descriptive phrases ("Ganesha temple by the bus
// stop") must never be hints: in testing, Sarvam pulled a transcript towards
// such a phrase and invented "by the bus stop", which the citizen never said.
const PLACE_NAMES = ['Malleshwaram', 'Rajaji Nagar', 'Rajajinagar', 'Ganesha', 'Ganapathi', 'Kadu Malleshwara', 'Mantri Square', 'Sampige Road', 'ISKCON', 'Navrang', 'Chord Road', 'Dr Rajkumar Road', '5th Cross', '8th Main', '15th Cross', '2nd Block'];
// English problem words that speech engines often misspell in mixed speech.
const ISSUE_WORDS = ['pothole', 'garbage', 'streetlight', 'manhole'];

// The hints for a region: place names only where we have the map data.
export function expectedWords(region) {
  const words = region && region.places !== 'bengaluru' ? ISSUE_WORDS : [...ISSUE_WORDS, ...PLACE_NAMES];
  return words.map((w) => w.slice(0, 64)).slice(0, 50);
}

// A speech service error, reported to the phone as 502 (it then falls back
// to its own engine). The status code is logged, never the audio.
function fail(engine, status) {
  const e = new Error(`${engine} speech request failed (${status})`);
  e.status = 502;
  return e;
}

// Speech to text. `wav` is a 16 kHz mono WAV Buffer (the app converts to it).
export async function transcribe({ wav, lang = 'kn', region, env = process.env, fetchImpl = fetch }) {
  const { stt, sttFallback } = speechEngines(env);
  const order = [stt, sttFallback].filter((e) => e && e !== 'browser');
  if (!order.length) { const e = new Error('No speech engine key is set'); e.status = 400; throw e; }
  let lastErr;
  for (const engine of order) {
    try {
      const text = engine === 'wispr'
        ? await wisprStt({ wav, lang, region, env, fetchImpl })
        : await sarvamStt({ wav, lang, region, env, fetchImpl });
      return { text: (text || '').trim(), engine };
    } catch (err) {
      lastErr = err;
      console.warn(`[speech] ${engine} listening failed: ${err.message}`); // never the audio
    }
  }
  throw lastErr;
}

// Sarvam saaras:v4, code-mixed mode: keeps "Road alli dodda pothole ide"
// as spoken instead of translating it.
async function sarvamStt({ wav, lang, region, env, fetchImpl }) {
  const form = new FormData();
  form.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
  form.append('model', 'saaras:v4');
  form.append('mode', 'codemix'); // keeps "Road alli dodda pothole ide" as spoken
  form.append('language_code', SPEECH_CODE[lang] || 'unknown');
  form.append('keyterms', JSON.stringify(expectedWords(region)));
  const res = await fetchImpl(`${SARVAM}/speech-to-text`, {
    method: 'POST',
    headers: { 'api-subscription-key': env.SARVAM_API_KEY },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw fail('Sarvam', res.status);
  const data = await res.json();
  return data.transcript;
}

// Wispr Flow: base64 WAV in, text out, with the same place-name hints.
async function wisprStt({ wav, lang, region, env, fetchImpl }) {
  const res = await fetchImpl(WISPR, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.WISPR_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audio: Buffer.from(wav).toString('base64'),
      language: [lang],
      context: { dictionary_context: expectedWords(region) },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw fail('Wispr Flow', res.status);
  const data = await res.json();
  return data.text;
}

// Text to speech with Sarvam Bulbul. Returns a WAV Buffer.
const cache = new Map(); // the same questions repeat; don't pay twice
export async function synthesize({ text, lang = 'kn', env = process.env, fetchImpl = fetch }) {
  if (speechEngines(env).tts !== 'sarvam') { const e = new Error('No speech voice key is set'); e.status = 400; throw e; }
  const clean = String(text || '').trim().slice(0, 2500);
  if (!clean) { const e = new Error('Nothing to say'); e.status = 400; throw e; }
  const speaker = /^[a-z_]{2,30}$/.test(env.SARVAM_SPEAKER || '') ? env.SARVAM_SPEAKER : undefined; // default voice: "shubh"
  const key = `${lang}|${speaker || ''}|${clean}`;
  if (cache.has(key)) return cache.get(key);
  const res = await fetchImpl(`${SARVAM}/text-to-speech`, {
    method: 'POST',
    headers: { 'api-subscription-key': env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: clean,
      language_code: SPEECH_CODE[lang] || 'en-IN',
      model: 'bulbul:v3',
      ...(speaker ? { speaker } : {}),
      pace: 0.95,
      speech_sample_rate: 22050,
      output_audio_codec: 'wav',
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw fail('Sarvam voice', res.status);
  const data = await res.json();
  const audio = Buffer.from(data.audios?.[0] || '', 'base64');
  if (!audio.length) throw fail('Sarvam voice', 'empty');
  cache.set(key, audio);
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return audio;
}
