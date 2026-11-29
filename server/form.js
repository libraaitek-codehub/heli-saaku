// The forms layer in one import. Everything lives in server/forms/:
//   describe.js   the written-out description (English and the citizen's language)
//   fields.js     the field shape, source labels and each portal's text rules
//   sahaaya.js · ipgrs.js · cpgrams.js · digit.js   one file per government form
//   index.js      which forms a region uses, and the "filled N of M" count
//   edits.js      the citizen's editable review form and how edits apply
// Rule for all of them: use every fact the citizen gave, add nothing.
export { describe, summary, factsKey, placeText, wardLabel, maskPhone } from './forms/describe.js';
export { forIpgrs, forCpgrams } from './forms/fields.js';
export { formsFor, formSummary, sahaayaForm, ipgrsForm, cpgramsForm, digitForm } from './forms/index.js';
export { editableFields, applyEdit, applySpokenChange } from './forms/edits.js';
