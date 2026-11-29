// The officer's assessment of a complaint: how serious it is, whether it
// looks genuine, what the photo shows, and what to do next.
//
// Two layers, like the rest of Heli Saaku:
//   rules  always on, instant, no key: scores from the facts (danger, harm,
//          how many people reported it, how long, the size) and lists the
//          signals that make a report credible or doubtful
//   AI     when a key is set: reads the citizen's words (and, with a Claude or
//          Gemini key, looks at the photo) and writes a short analysis.
//          Its answer is checked: it can move the seriousness only a little
//          from the rules (never down for a danger to life), and a photo verdict is
//          used only when the AI actually saw a photo.
// Genuineness is a set of signals, never a verdict: the officer confirms by
// calling the citizen. Personal details (name, phone) are never sent to the AI.
import fs from 'node:fs';
import path from 'node:path';
import { ISSUES } from './catalog.js';
import { callJson, llmProvider, visionProvider } from './llm.js';

export const LEVELS = ['low', 'medium', 'high', 'critical'];
const levelOf = (score) => (score >= 9 ? 'critical' : score >= 7 ? 'high' : score >= 4 ? 'medium' : 'low');

// How serious each problem type is to start with (out of 10).
const BASE = { wire: 10, manhole: 9, drain: 6, tree: 6, water: 6, pothole: 5, dog: 5, garbage: 4, streetlight: 4, other: 3 };

// What the officer should do, by level (the AI may write a more specific one).
const ACTION = {
  critical: 'Send a team today. For a live wire, alert the electricity company (BESCOM) at once.',
  high: 'Inspect within 48 hours.',
  medium: 'Inspect within a week.',
  low: 'Add to the regular work schedule.',
};

const weeks = (since) => (!since ? 0 : since.unit === 'month' ? since.value * 4 : since.unit === 'week' ? since.value : since.value / 7);

// ---------------------------------------------------------------- rules
export function rulesAssessment(c) {
  const reasons = [];
  let score = BASE[c.issue] ?? 3;
  reasons.push(`${ISSUES[c.issue]?.label.en || 'Problem'}: starts at ${score}/10`);
  const r = c.reporters?.find((x) => x.name) || c.reporters?.[0] || {};
  if (c.harm && c.harm.kind && c.harm.kind !== 'none') { score += 2; reasons.push('People or vehicles have been hurt (+2)'); }
  if (c.count >= 6) { score += 2; reasons.push(`${c.count} people reported it (+2)`); } else if (c.count >= 3) { score += 1; reasons.push(`${c.count} people reported it (+1)`); }
  if (weeks(c.since) >= 2) { score += 1; reasons.push('Unresolved for 2 weeks or more (+1)'); }
  if (c.size === 'large') { score += 1; reasons.push('Described as large (+1)'); }
  if (c.urgent) { score = Math.max(score, 9); reasons.push('Danger to life reported: at least 9/10'); }
  score = Math.max(1, Math.min(10, score));

  // Signals for the officer, not a verdict.
  const plus = [];
  const minus = [];
  const loc = c.location || {};
  if (loc.confirmed && !loc.free) plus.push('Named a known landmark'); else if (loc.free && loc.spoken) plus.push('Described the place in their own words'); else minus.push('Place could not be matched');
  if (loc.lat && String(loc.spoken).includes('GPS')) plus.push('Shared phone GPS');
  if (c.photo) plus.push('Sent a photo');
  if (c.count > 1) plus.push(`${c.count - 1} other people reported the same problem nearby`);
  if (r.phone || c.phone) plus.push('Gave a mobile number (can be called back)'); else minus.push('No mobile number to call back');
  if (r.name) plus.push('Gave their name');
  if (c.since || (c.harm && c.harm.kind)) plus.push('Gave specific details (since when, harm)');
  const said = (r.words || []).join(' ').split(/\s+/).filter(Boolean).length;
  if (said < 5) minus.push('Very few words');
  const genuine = minus.length >= 2 && plus.length <= 1 ? 'doubtful' : plus.length >= 3 && !minus.length ? 'likely' : 'unclear';

  const level = levelOf(score);
  return {
    by: 'rules',
    level, score, reasons,
    genuine, signals: { plus, minus },
    summary: '',
    photo: c.photo ? { seen: false, note: 'Photo attached. Photo analysis needs a Claude or Gemini key.' } : null,
    action: ACTION[level],
  };
}

// ---------------------------------------------------------------- AI
const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['level', 'score', 'reasons', 'genuine', 'genuine_reasons', 'summary', 'photo_shows', 'photo_matches', 'action'],
  properties: {
    level: { type: 'string', enum: LEVELS },
    score: { type: 'integer' },
    reasons: { type: 'array', items: { type: 'string' } },
    genuine: { type: 'string', enum: ['likely', 'unclear', 'doubtful'] },
    genuine_reasons: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
    photo_shows: { type: 'string' },
    photo_matches: { type: 'string', enum: ['yes', 'no', 'unclear', 'no_photo'] },
    action: { type: 'string' },
  },
};

const SYSTEM = `You help a city ward officer in India triage a civic complaint that a citizen reported by voice (they may mix Kannada, Hindi, Tamil and English).
Rate how serious it is (level and a score from 1 to 10): danger to life (live wires, open manholes, gas, fire) is critical; injuries, many reporters, long delays and large size make it more serious.
Say whether it looks genuine from the details only: a specific place, consistent details, several reporters and a photo that matches make it likely; vague or contradictory words make it unclear or doubtful. Never call a person a liar; the officer will verify by phone.
Write summary: two or three plain sentences for the officer about what the citizen said, using only what they said.
If a photo is attached, describe in photo_shows what it shows in one sentence, and say in photo_matches whether it matches the complaint. If there is no photo, use photo_shows "" and photo_matches "no_photo".
Write action: one short recommended next step. Keep reasons short (under 15 words each, at most 4).`;

function photoFile(c, photoDir) {
  if (!c.photo || !photoDir) return null;
  const file = path.join(photoDir, path.basename(c.photo));
  const ext = path.extname(file).slice(1).toLowerCase();
  const mime = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[ext];
  try { return mime ? { mime, base64: fs.readFileSync(file).toString('base64') } : null; } catch { return null; }
}

// The full assessment: the rules, improved by the AI when one is set up.
export async function assess(c, { photoDir } = {}) {
  const rules = rulesAssessment(c);
  const provider = llmProvider();
  if (!provider) return rules;
  const r = c.reporters?.find((x) => x.name) || c.reporters?.[0] || {};
  // Only the complaint itself: no name, no phone.
  const facts = {
    problem: c.issue, category: c.category, subcategory: c.subcategory, urgent: c.urgent,
    description: c.description, citizen_words: r.words || [], added: r.extra || [],
    since: c.since, harm: c.harm, size: c.size, people_reported: c.count,
    place: c.location?.landmark?.en || c.location?.spoken || 'not matched', place_confirmed: Boolean(c.location?.confirmed),
  };
  const vision = visionProvider();
  const image = vision ? photoFile(c, photoDir) : null;
  const out = await callJson({
    system: SYSTEM,
    prompt: `Complaint:\n${JSON.stringify(facts, null, 1)}\n${image ? 'A photo from the citizen is attached.' : c.photo ? 'The citizen attached a photo, but you cannot see it.' : 'No photo.'}`,
    schema: SCHEMA, name: 'complaint_assessment', image, provider: image ? vision : provider, timeoutMs: 25000,
  });
  if (!out) return rules;

  // Checks: the AI may move the score at most 2 below or 3 above the rules
  // (in a real run it rated an overflowing drain near a school 3/10), and
  // never lowers a danger to life at all.
  const aiScore = Math.max(1, Math.min(10, Number(out.score) || rules.score));
  const bounded = Math.max(rules.score - 2, Math.min(rules.score + 3, aiScore));
  const score = c.urgent ? Math.max(bounded, rules.score) : bounded;
  const short = (list) => (Array.isArray(list) ? list : []).map((x) => String(x).slice(0, 140)).filter(Boolean).slice(0, 4);
  return {
    ...rules,
    by: image ? vision : provider,
    level: levelOf(score),
    score,
    reasons: short(out.reasons).length ? short(out.reasons) : rules.reasons,
    genuine: ['likely', 'unclear', 'doubtful'].includes(out.genuine) ? out.genuine : rules.genuine,
    aiSignals: short(out.genuine_reasons),
    summary: String(out.summary || '').slice(0, 600),
    photo: c.photo
      ? (image ? { seen: true, shows: String(out.photo_shows || '').slice(0, 300), matches: out.photo_matches } : rules.photo)
      : null,
    action: String(out.action || '').slice(0, 200) || rules.action,
  };
}
