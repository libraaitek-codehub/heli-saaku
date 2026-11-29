// The REVIEW and FILED steps: the citizen sees the whole complaint (written
// out, the short editable form and the full government forms), changes
// anything by voice or typing, and files it with "haan" or the File button.
//
// At REVIEW the AI (when a key is set) gets one more look at everything said,
// to fill facts the rules missed and to write a smoother description. Its
// wording is tied to the facts (factsKey), so any later edit falls back to
// the rules' wording instead of showing stale text.
import { ISSUES } from '../catalog.js';
import { say, pick } from '../i18n.js';
import { isYes } from '../nlu.js';
import { applyEdit, applySpokenChange, describe, editableFields, factsKey, formsFor, sahaayaForm, wardLabel } from '../form.js';
import { analyze, llmEnabled, llmProvider } from '../llm.js';
import { applyHints } from './facts.js';

// Move to REVIEW. `lead` is said first (for example "Noted: near the market").
export async function toReview(s, lead) {
  const d = s.draft;
  s.state = 'REVIEW';
  if (llmEnabled()) {
    const place = d.location?.confirmed ? describePlace(d) : '';
    const facts = await analyze({ words: d.words, lang: s.lang, place });
    if (facts) {
      if (!d.since && facts.since) { d.since = facts.since; d.evidence.since = facts.evidence.since; }
      if (!d.harm && facts.harm) { d.harm = facts.harm; d.evidence.harm = facts.evidence.harm; }
      if (!d.size && facts.size && d.issue === 'pothole') d.size = facts.size;
      if (facts.description) d.llmText = { ...facts.description, key: factsKey(d) };
      d.understoodBy = llmProvider();
    }
  }
  const dup = s.store?.findDuplicate(d);
  const parts = [lead];
  if (dup) parts.push(say('duplicate', s.lang, { n: dup.count }));
  parts.push(say('review', s.lang, { description: describe(d, s.lang) }));
  return { say: parts.filter(Boolean).join(' '), review: reviewPayload(s) };
}

const describePlace = (d) => `${pick(d.location.street, 'en')}, ${pick(d.location.wardName, 'en')}`;

// Everything the review screen shows, sent with each reply at REVIEW.
export function reviewPayload(s) {
  const d = s.draft;
  const dup = s.store?.findDuplicate(d);
  return {
    descriptionEn: describe(d, 'en'),
    descriptionLocal: s.lang !== 'en' ? describe(d, s.lang) : null,
    words: d.words,
    fields: editableFields(d, s.lang, s.region),
    sahaaya: sahaayaForm(d),
    forms: formsFor(d, s.region),
    region: { id: s.region.id, name: s.region.name },
    hazard: d.hazard,
    duplicateCount: dup ? dup.count : 0,
    understoodBy: d.understoodBy || 'rules',
  };
}

// A sentence at REVIEW: a change ("three weeks, not two"), or "yes" to file.
// A short "haan" files only when it changes nothing; "haan, but it's near the
// market" is a change, not a yes.
export async function onReview(s, input, text) {
  if (input.file) return fileIt(s);
  if (text) {
    const h = s.hints;
    const changed = h ? applyHints(s.draft, h, text) : [];
    if (!changed.length) {
      const ruleChanges = applySpokenChange(structuredClone(s.draft), text);
      if (h?.yes || (isYes(text) && !ruleChanges.length)) return fileIt(s);
      changed.push(...applySpokenChange(s.draft, text));
    }
    if (changed.length) return { say: say('changed', s.lang, { description: describe(s.draft, s.lang) }), review: reviewPayload(s), changed };
  }
  return { say: say('reviewHelp', s.lang), review: reviewPayload(s) };
}

// Typed or spoken change to one named field on the review form.
export function editField(s, key, value) {
  if (s.state !== 'REVIEW') return { error: 'Not on the review step' };
  if (value) s.draft.words.push(value);
  const changed = applyEdit(s.draft, key, value);
  const reply = changed.length
    ? say('changed', s.lang, { description: describe(s.draft, s.lang) })
    : say('reviewHelp', s.lang);
  return { say: reply, state: s.state, review: reviewPayload(s), changed };
}

// File the complaint. The store merges it with an open report of the same
// problem within 50 m. If the citizen named more problems at the start, ask
// about the next one (state NEXT); otherwise we are done (FILED).
function fileIt(s) {
  const d = s.draft;
  const { complaint, merged } = s.store.file({ ...d, region: s.region });
  s.filed.push(complaint.id);
  const msg = merged
    ? say('merged', s.lang, { id: complaint.id, n: complaint.count })
    : say('filed', s.lang, { id: complaint.id, ward: wardLabel(d, s.lang) });
  const filed = { id: complaint.id, merged, count: complaint.count, urgent: complaint.urgent, status: complaint.status };
  if (s.queue.length) {
    s.state = 'NEXT';
    return { say: `${msg} ${say('nextIssue', s.lang, { issue: pick(ISSUES[s.queue[0]].label, s.lang) })}`, filed };
  }
  s.state = 'FILED';
  return { say: msg, filed };
}

