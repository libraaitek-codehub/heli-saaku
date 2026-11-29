// Cloud speech through Sarvam or Wispr Flow. The keys stay on this server.
import { LANGS } from '../i18n.js';
import { transcribe, synthesize } from '../speech.js';
import { need, clip } from '../http.js';

// POST /api/stt and /api/tts. The STT route uses the conversation's region
// for place-name hints.
export function speechRoutes({ sessions }) {
  return [
    // Speech to text: WAV in, words out.
    ['POST', /^\/api\/stt$/, async (body) => {
      const audio = typeof body.audio === 'string' ? Buffer.from(body.audio, 'base64') : null;
      need(audio && audio.length > 44 && audio.length <= 3 * 1024 * 1024, 400, 'Audio missing or too long (max about 30 seconds)');
      need(audio.subarray(0, 4).toString() === 'RIFF', 400, 'Audio must be a WAV recording');
      const s = body.sessionId ? sessions.get(body.sessionId) : null;
      return transcribe({ wav: audio, lang: LANGS[body.lang] ? body.lang : 'kn', region: s?.region });
    }],
    // Text to speech: returns WAV audio.
    ['POST', /^\/api\/tts$/, async (body) => ({
      binary: await synthesize({ text: clip(body.text, 2500), lang: LANGS[body.lang] ? body.lang : 'kn' }),
      type: 'audio/wav',
    })],
  ];
}
