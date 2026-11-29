// What the browser needs to know at start: languages, regions, which speech
// and AI engines are on, and the deploying department's name and logo.
import { LANGS } from '../i18n.js';
import { REGIONS } from '../regions.js';
import { aiFirst, llmProvider } from '../llm.js';
import { speechEngines } from '../speech.js';

// GET /api/config.
export function configRoutes() {
  return [
    ['GET', /^\/api\/config$/, () => ({
      languages: LANGS,
      // Empty by default: the prototype never presents itself as official.
      org: orgFromEnv(),
      regions: Object.values(REGIONS).map((r) => ({ id: r.id, name: r.name, forms: r.forms })),
      engines: engines(),
    })],
  ];
}

// Which engines are on, with a plain-English note for each (for anyone
// checking a deployment: GET /api/config).
function engines() {
  const sp = speechEngines();
  const ai = llmProvider();
  return {
    listen: sp.stt, // 'browser' | 'sarvam' | 'wispr'
    listenFallback: sp.sttFallback,
    speak: sp.tts, // 'browser' | 'sarvam'
    ai: ai || 'rules', // 'claude' | 'gemini' | 'sarvam' | 'rules'
    understanding: aiFirst() ? 'ai-first' : 'rules-first',
    notes: {
      listen: { browser: "The phone's own speech recognition", sarvam: 'Sarvam saaras:v4 (code-mixed speech)', wispr: 'Wispr Flow' }[sp.stt],
      speak: { browser: "The phone's own voice", sarvam: 'Sarvam bulbul:v3' }[sp.tts],
      ai: { claude: 'Claude understands and writes the description', gemini: 'Gemini understands and writes the description', sarvam: 'Sarvam (sarvam-105b) understands and writes the description' }[ai] || 'No AI key: rules fill the form',
    },
  };
}

// The deploying department's own name and logo (shown as "Provided by").
function orgFromEnv() {
  const name = (process.env.ORG_NAME || '').replace(/[<>]/g, '').trim().slice(0, 60);
  const raw = (process.env.ORG_LOGO_URL || '').trim();
  const logo = /^(https?:\/\/|\/)[^\s"'<>]{1,400}$/.test(raw) ? raw : '';
  return name || logo ? { name, logo } : null;
}
