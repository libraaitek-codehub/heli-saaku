// Optional AI step: understands messy mixed-language speech better than
// keyword rules, and writes the description more naturally.
//   ANTHROPIC_API_KEY -> Claude · GEMINI_API_KEY -> Gemini · SARVAM_API_KEY -> Sarvam (sarvam-105b)
//   several set: Claude, then Gemini, then Sarvam, unless LLM_PROVIDER picks one
//   (claude | gemini | sarvam | rules). None set -> rules only.
// Whichever runs, our code checks everything it returns before using it.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ISSUES } from './catalog.js';

// The models. Gemini and Sarvam can be changed in .env (GEMINI_MODEL, SARVAM_LLM_MODEL).
const MODEL = 'claude-opus-5-5';
const GEMINI_MODEL = () => process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const SARVAM_MODEL = () => process.env.SARVAM_LLM_MODEL || 'sarvam-105b';
// Sahaaya's real categories and sub-categories; the AI must choose from these.
const taxonomy = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../data/sahaaya_taxonomy.json', import.meta.url)), 'utf8'));

let clientPromise = null;
let geminiPromise = null;

// Which AI runs: LLM_PROVIDER if its key is set, else the first key found
// (Claude, then Gemini, then Sarvam). LLM_PROVIDER=rules turns AI off.
const geminiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';
export function llmProvider(env = process.env) {
  const has = {
    claude: Boolean(env.ANTHROPIC_API_KEY),
    gemini: Boolean(env.GEMINI_API_KEY || env.GOOGLE_API_KEY),
    sarvam: Boolean(env.SARVAM_API_KEY),
  };
  if (env.LLM_PROVIDER === 'rules') return null;
  if (has[env.LLM_PROVIDER]) return env.LLM_PROVIDER;
  return ['claude', 'gemini', 'sarvam'].find((p) => has[p]) || null;
}
// Is any AI on?
export const llmEnabled = () => llmProvider() !== null;

// Which AI can look at a photo: Claude or Gemini (whichever key is set, the
// chosen provider first). Sarvam's model is text-only, so with only a Sarvam
// key there is no photo analysis.
export function visionProvider(env = process.env) {
  const p = llmProvider(env);
  if (p === 'claude' || p === 'gemini') return p;
  if (env.LLM_PROVIDER === 'rules') return null;
  if (env.ANTHROPIC_API_KEY) return 'claude';
  if (env.GEMINI_API_KEY || env.GOOGLE_API_KEY) return 'gemini';
  return null;
}

// The SDKs are loaded only when first needed, so the app starts (and the
// tests run) without them being used.
async function gemini() {
  if (!geminiPromise) {
    geminiPromise = import('@google/genai').then(({ GoogleGenAI }) => new GoogleGenAI({ apiKey: geminiKey() }));
  }
  return geminiPromise;
}

async function client() {
  if (!clientPromise) {
    clientPromise = import('@anthropic-ai/sdk').then(({ default: Anthropic }) => new Anthropic({ timeout: 25000, maxRetries: 1 }));
  }
  return clientPromise;
}

// The values the AI may choose from (its answer is a structured object).
const ISSUE_IDS = Object.keys(ISSUES);
const SUBCATS = [...new Set(ISSUE_IDS.flatMap((id) => taxonomy.categories[ISSUES[id].category] || [ISSUES[id].subcategory]))];

// The shape of the AI's answer at REVIEW: problem, sub-category, since when,
// harm, size, a description in English and in the citizen's language, and for
// each fact the exact words ("evidence") it came from.
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['issue', 'subcategory', 'size', 'since_value', 'since_unit', 'harm_kind', 'harm_vehicle', 'evidence_issue', 'evidence_since', 'evidence_harm', 'description_en', 'description_local'],
  properties: {
    issue: { type: 'string', enum: ISSUE_IDS },
    subcategory: { type: 'string', enum: SUBCATS },
    size: { type: 'string', enum: ['unknown', 'small', 'large', 'very large'] },
    since_value: { type: 'integer' },
    since_unit: { type: 'string', enum: ['unknown', 'day', 'week', 'month'] },
    harm_kind: { type: 'string', enum: ['unknown', 'none', 'accident', 'injury', 'bite'] },
    harm_vehicle: { type: 'string', enum: ['none', 'bike', 'car', 'auto'] },
    evidence_issue: { type: 'string' },
    evidence_since: { type: 'string' },
    evidence_harm: { type: 'string' },
    description_en: { type: 'string' },
    description_local: { type: 'string' },
  },
};

// Instructions for that step. The rules that matter most: never add a fact,
// quote the citizen's words as evidence, and write local text in its own script.
const SYSTEM = `You fill a civic complaint form for Bengaluru from what a citizen said by voice. They may mix Kannada, Hindi, Tamil and English, in any script.

Pick the issue and the Sahaaya sub-category that fit what they said. For each fact you report, copy into the matching evidence field the exact words from the citizen's speech that state it; use an empty string and "unknown" when they did not say it.

Write description_en: one short paragraph in plain English for the ward office, using every fact the citizen gave (what, where, since when, harm) and nothing they did not say: no sizes in metres, no injuries, no counts, no dates they didn't give. End with a polite request such as "Please repair it." Write description_local: the same paragraph in the citizen's language (language code given), written in that language's own script (Kannada script for kn, Devanagari for hi, Tamil script for ta), or an empty string if the language is English. Do not add greetings or anything the citizen did not say.`;

// One call to whichever AI is set up, asking for JSON in `schema`. Returns
// the parsed object, or null on any failure, refusal, cut-off or timeout:
// callers then fall back to the rules.
// `image` (optional): { mime, base64 } for a photo; only Claude and Gemini can
// see images (see visionProvider), Sarvam's model reads text only.
export async function callJson({ system, prompt, schema, name, image = null, timeoutMs = 30000, provider = llmProvider(), env = process.env, fetchImpl = fetch }) {
  if (!provider) return null;
  try {
    if (provider === 'claude') {
      const anthropic = await client();
      const response = await anthropic.beta.messages.create({
        model: MODEL,
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema } },
        system,
        messages: [{ role: 'user', content: image
          ? [{ type: 'image', source: { type: 'base64', media_type: image.mime, data: image.base64 } }, { type: 'text', text: prompt }]
          : prompt }],
      }, { timeout: timeoutMs });
      if (response.stop_reason === 'refusal') return null;
      const text = response.content.find((b) => b.type === 'text')?.text;
      return text ? JSON.parse(text) : null;
    }
    if (provider === 'gemini') {
      const ai = await gemini();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL(),
        contents: image ? [{ role: 'user', parts: [{ inlineData: { mimeType: image.mime, data: image.base64 } }, { text: prompt }] }] : prompt,
        config: { systemInstruction: system, responseMimeType: 'application/json', responseJsonSchema: schema, maxOutputTokens: 4000, abortSignal: AbortSignal.timeout(timeoutMs) },
      });
      return response.text ? JSON.parse(response.text) : null; // blocked or empty -> null
    }
    // Sarvam's own LLM, through its chat API with a JSON schema.
    const res = await fetchImpl('https://api.sarvam.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'api-subscription-key': env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.SARVAM_LLM_MODEL || SARVAM_MODEL(),
        messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
        response_format: { type: 'json_schema', json_schema: { name, schema, strict: true } },
        reasoning_effort: 'low', // thinking shares the token budget; keep it short
        max_tokens: 4000,
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const choice = data.choices?.[0];
    if (!choice || choice.finish_reason !== 'stop' || !choice.message?.content) return null; // cut off or filtered
    return JSON.parse(choice.message.content);
  } catch (err) {
    console.warn(`[llm] ${provider} failed, falling back to rules: ${String(err.message).slice(0, 160)}`);
    return null;
  }
}

// The whole complaint at once (used at the review step, and in rules-first
// mode when the rules can't tell what the problem is).
export async function analyze({ words, lang, place }) {
  const transcript = words.join('\n');
  const prompt = `Language code: ${lang}\nConfirmed place: ${place || 'not confirmed yet'}\nWhat the citizen said:\n${transcript}`;
  const out = await callJson({ system: SYSTEM, prompt, schema: SCHEMA, name: 'complaint_facts' });
  return out ? validate(out, transcript, place, lang) : null;
}

// The same, always through Sarvam (used by the tests and to compare providers).
export async function analyzeWithSarvam(prompt, transcript, place, { lang = '', env = process.env, fetchImpl = fetch } = {}) {
  const out = await callJson({ system: SYSTEM, prompt, schema: SCHEMA, name: 'complaint_facts', provider: 'sarvam', env, fetchImpl });
  return out ? validate(out, transcript, place, lang) : null;
}

// "Did the citizen really say this?" Ignores case, punctuation and spacing
// only; every word of the evidence must still appear, in order.
const flat = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const said = (span, transcript) => {
  const s = flat(span);
  return s.length > 1 && ` ${flat(transcript)} `.includes(` ${s} `);
};
// Each language's own script: Kannada text must be in Kannada letters, not Latin.
const SCRIPT = { kn: /[\u0C80-\u0CFF]/, hi: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/ };

// Our checks, always: values must be from the official lists, and every fact
// must be backed by words that really appear in the transcript.
export function validate(out, transcript, place = '', lang = '') {
  const facts = { evidence: {} };
  if (ISSUES[out.issue] && said(out.evidence_issue, transcript)) {
    facts.issue = out.issue;
    const allowed = taxonomy.categories[ISSUES[out.issue].category] || [];
    facts.subcategory = allowed.includes(out.subcategory) ? out.subcategory : ISSUES[out.issue].subcategory;
    facts.evidence.issue = out.evidence_issue;
  }
  if (out.since_unit !== 'unknown' && out.since_value >= 0 && said(out.evidence_since, transcript)) {
    facts.since = { value: out.since_value, unit: out.since_unit };
    facts.evidence.since = out.evidence_since;
  }
  if (out.harm_kind !== 'unknown' && (out.harm_kind === 'none' || said(out.evidence_harm, transcript))) {
    facts.harm = { kind: out.harm_kind, vehicle: out.harm_vehicle === 'none' ? undefined : out.harm_vehicle };
    if (out.harm_kind !== 'none') facts.evidence.harm = out.evidence_harm;
  }
  if (out.size !== 'unknown') facts.size = out.size;
  // A description may not contain numbers the citizen never said, and must be
  // a real sentence (in a real run the AI once returned just "unknown").
  const digits = (s) => (s.match(/\d+/g) || []);
  // Nor programming words that leaked from the request (a real run wrote "a pothole on the JSON").
  const LEAK = /\b(json|null|undefined|nan|schema|evidence_\w+|description_\w+)\b|[{}<>]/i;
  const ok = (s, min = 3) => s && s.trim().split(/\s+/).length >= min && s.split(/\s+/).length <= 120 && !LEAK.test(s) && digits(s).every((n) => transcript.includes(n) || String(place).includes(n));
  // English needs a real sentence about the problem (a real run once gave only "Please repair it.").
  if (ok(out.description_en, 8)) {
    // The citizen's-language version must be in that language's own script.
    let local = out.description_local?.trim() || '';
    if (local && SCRIPT[lang] && !SCRIPT[lang].test(local)) local = '';
    if (local && !ok(local)) local = '';
    facts.description = { en: out.description_en.trim(), local };
  }
  return facts;
}

// ---------------------------------------------------------------- AI-first
// UNDERSTANDING=ai-first: the AI reads every sentence, in the context of the
// conversation so far. Rules only fill what the AI didn't give. (Default is
// rules-first: the app must work with no keys, and fast.)
export const aiFirst = (env = process.env) => env.UNDERSTANDING === 'ai-first' && llmProvider(env) !== null;

// AI-first mode: instructions for reading one sentence in context (what was
// asked, which landmarks exist, which options were offered).
const TURN_SYSTEM = `You are the listening part of a voice assistant that files civic complaints in Indian cities. Citizens speak Kannada, Hindi, Tamil, English or a mix, in any script. You get the current step, the question the assistant just asked, the conversation so far, and the citizen's latest sentence.

Read ONLY the latest sentence and report what it says:
- intent: "problem" (describes a problem), "place" (says where), "detail" (answers since when / harm / size), "yes" (agrees or asks to file), "no" (declines), "skip" (skip the photo), "change" (corrects something already said), or "other".
- issue: the kind of problem, if the latest sentence names or describes one (e.g. dark street at night = streetlight; drain water on the road = drain); else "none".
- landmark: if the place matches one in the given list, its id; else "none". option: if the assistant offered lettered options and the citizen picks one, its letter; else "none".
- since, harm, size: only if stated in the latest sentence. Keep the number and unit as said ("one week" = 1 week, not 7 days). harm "none" only if the sentence says nobody was hurt, not for a plain "no".
- If a place could mean more than one landmark in the list (e.g. "the Ganesha temple" when there are two), use landmark "none": the assistant will ask which. Never pick one by guessing.
For every value you report, copy into its evidence field the exact words from the latest sentence that state it. If something is not in the latest sentence, use "none", "unknown" or an empty string. Never guess.`;

// Its answer: what this sentence says, each fact with its evidence. The
// landmark must be one of ours (by id), never a free-text guess.
const TURN_SCHEMA = (landmarkIds) => ({
  type: 'object',
  additionalProperties: false,
  required: ['intent', 'issue', 'evidence_issue', 'landmark', 'option', 'evidence_place', 'since_value', 'since_unit', 'evidence_since', 'harm_kind', 'harm_vehicle', 'evidence_harm', 'size', 'evidence_size'],
  properties: {
    intent: { type: 'string', enum: ['problem', 'place', 'detail', 'yes', 'no', 'skip', 'change', 'other'] },
    issue: { type: 'string', enum: [...ISSUE_IDS, 'none'] },
    evidence_issue: { type: 'string' },
    landmark: { type: 'string', enum: [...landmarkIds, 'none'] },
    option: { type: 'string', enum: ['A', 'B', 'C', 'none'] },
    evidence_place: { type: 'string' },
    since_value: { type: 'integer' },
    since_unit: { type: 'string', enum: ['unknown', 'day', 'week', 'month'] },
    evidence_since: { type: 'string' },
    harm_kind: { type: 'string', enum: ['unknown', 'none', 'accident', 'injury', 'bite'] },
    harm_vehicle: { type: 'string', enum: ['none', 'bike', 'car', 'auto'] },
    evidence_harm: { type: 'string' },
    size: { type: 'string', enum: ['unknown', 'small', 'large', 'very large'] },
    evidence_size: { type: 'string' },
  },
});

// ctx: { latest, words, lang, step, asked, landmarks: [{id, label}], options: [{id, label}] }
export async function readTurn(ctx, opts = {}) {
  const landmarkIds = ctx.landmarks.map((l) => l.id);
  const prompt = [
    `Language code: ${ctx.lang}`,
    `Current step: ${ctx.step}`,
    `The assistant just asked: ${ctx.asked || '(nothing yet)'}`,
    ctx.options?.length ? `Lettered options offered: ${ctx.options.map((o, i) => `${'ABC'[i]} = ${o.label}`).join('; ')}` : 'No lettered options offered.',
    ctx.landmarks.length ? `Known landmarks (id: name): ${ctx.landmarks.map((l) => `${l.id}: ${l.label}`).join('; ')}` : 'No landmark list for this city.',
    `Conversation so far (citizen's words):\n${ctx.words.slice(0, -1).join('\n') || '(none)'}`,
    `Latest sentence: ${ctx.latest}`,
  ].join('\n');
  const out = await callJson({ system: TURN_SYSTEM, prompt, schema: TURN_SCHEMA(landmarkIds), name: 'turn_reading', timeoutMs: 6000, ...opts });
  return out ? validateTurn(out, ctx) : null;
}

// Same rule as everywhere: a fact counts only if its evidence is really in
// the latest sentence; ids and letters only from what was offered.
export function validateTurn(out, ctx) {
  const latest = ctx.latest;
  const words = latest.trim().split(/\s+/).length;
  const h = { intent: ['problem', 'place', 'detail', 'yes', 'no', 'skip', 'change', 'other'].includes(out.intent) ? out.intent : 'other', evidence: {} };
  if (ISSUES[out.issue] && said(out.evidence_issue, latest)) { h.issue = out.issue; h.evidence.issue = out.evidence_issue; }
  const ids = ctx.landmarks.map((l) => l.id);
  if (ids.includes(out.landmark) && said(out.evidence_place, latest)) h.landmarkId = out.landmark;
  const idx = 'ABC'.indexOf(out.option);
  if (idx >= 0 && ctx.options?.[idx] && (said(out.evidence_place, latest) || words <= 4)) h.optionId = ctx.options[idx].id;
  if (out.since_unit !== 'unknown' && out.since_value >= 0 && said(out.evidence_since, latest)) h.since = { value: out.since_value, unit: out.since_unit };
  if (out.harm_kind === 'none' && said(out.evidence_harm, latest)) h.harm = { kind: 'none' };
  else if (['accident', 'injury', 'bite'].includes(out.harm_kind) && said(out.evidence_harm, latest)) {
    h.harm = { kind: out.harm_kind, vehicle: out.harm_vehicle === 'none' ? undefined : out.harm_vehicle };
  }
  if (out.size !== 'unknown' && said(out.evidence_size, latest)) h.size = out.size;
  // Filing is a real action: an AI "yes" counts only for a short reply that
  // changes nothing (a long sentence with "yes" in it is treated as a change).
  h.yes = h.intent === 'yes' && words <= 8 && !h.since && !h.landmarkId && !h.harm && !h.size;
  h.no = h.intent === 'no';
  h.skip = h.intent === 'skip';
  return h;
}
