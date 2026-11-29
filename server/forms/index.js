// The government forms, one pack per portal. A region (regions.js) lists
// which packs it uses: Bengaluru gets Sahaaya, Karnataka Praja Seva and
// CPGRAMS; a DIGIT city gets DIGIT and CPGRAMS; anywhere else gets CPGRAMS.
//
// To add a portal: read its live form, write one file like sahaaya.js
// (fields in the portal's order and wording), and add it to PACKS below.
import { sahaayaForm } from './sahaaya.js';
import { ipgrsForm } from './ipgrs.js';
import { cpgramsForm } from './cpgrams.js';
import { digitForm } from './digit.js';
import { commonForm } from './common.js';

const PACKS = {
  common: { name: 'Common form (all details)', build: (d, r) => commonForm(d, r) },
  sahaaya: { name: 'Sahaaya (Bengaluru)', build: (d) => sahaayaForm(d) },
  ipgrs: { name: 'Karnataka Praja Seva', build: (d) => ipgrsForm(d) },
  digit: { name: 'eGov DIGIT city portal', build: (d, r) => digitForm(d, r) },
  cpgrams: { name: 'CPGRAMS (central)', build: (d, r) => cpgramsForm(d, r) },
};

// The filled forms for where this deployment runs, the common form first:
// [{ id, name, fields, ready, total }].
export function formsFor(d, region) {
  return ['common', ...(region?.forms || ['sahaaya', 'ipgrs', 'cpgrams'])].map((id) => {
    const fields = PACKS[id].build(d, region || {});
    return { id, name: PACKS[id].name, fields, ...formSummary(fields) };
  });
}

// "We filled N of M boxes for you": counts what is ready without the citizen typing.
export function formSummary(fields) {
  const ready = fields.filter((f) => ['auto', 'understood', 'told', 'fixed'].includes(f.source) && f.value).length;
  return { ready, total: fields.length };
}

export { sahaayaForm, ipgrsForm, cpgramsForm, digitForm };
