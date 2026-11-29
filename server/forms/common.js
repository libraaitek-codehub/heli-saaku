// The common form: every detail of the complaint in one place, in plain
// English, grouped as The problem, The place and You. It is what the citizen
// checks on the review screen (in their own language, forms/edits.js) and the
// first tab the officer sees. The portal forms (Sahaaya, Praja Seva, CPGRAMS,
// DIGIT) are each built from the same facts.
import { editableFields } from './edits.js';
import { describe } from './describe.js';
import { field } from './fields.js';

export function commonForm(d, region = {}) {
  const rows = editableFields(d, 'en', region);
  // Labels the officer reads (the citizen's form says "Your name").
  const OFFICER_LABEL = { name: 'Name', extra: 'Anything else the citizen added', exServiceman: 'Ex-serviceman', home: 'Citizen\'s address', earlier: 'Complained before' };
  const fields = rows.map((r) => field(OFFICER_LABEL[r.key] || r.label, r.given ? r.value : '', r.auto ? 'auto' : r.given ? 'told' : 'route', { step: r.group === 'you' ? 'The citizen' : r.groupLabel }));
  // The written-out description, as filed, right after the problem.
  fields.splice(1, 0, field('Description (as filed)', describe(d, 'en'), 'understood', { step: rows[0].groupLabel }));
  fields.push(field('Original words', (d.words || []).join(' … '), 'told', { step: 'The citizen' }));
  return fields;
}
