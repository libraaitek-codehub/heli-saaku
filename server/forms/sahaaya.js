// Sahaaya: Bengaluru's own complaint system (BBMP / Greater Bengaluru).
// 15 fields in three groups, in the portal's order and wording. Category and
// sub-category are Sahaaya's real ones (data/sahaaya_taxonomy.json), chosen
// in catalog.js from what the citizen said.
import { pick } from '../i18n.js';
import { describe, maskPhone } from './describe.js';
import { field, placeLine, pin } from './fields.js';

export function sahaayaForm(d) {
  const loc = d.location || {};
  return [
    field('Category', d.category, 'understood', { evidence: d.evidence?.issue, step: 'Complaint' }),
    field('Sub Category', d.subcategory, 'understood', { evidence: d.evidence?.issue, step: 'Complaint' }),
    field('Description', describe(d, 'en'), 'understood', { step: 'Complaint' }),
    field('Image', d.photo ? '1 photo attached' : 'No photo', d.photo ? 'told' : 'optional', { step: 'Complaint' }),
    field('Address', placeLine(d), loc.confirmed ? 'told' : 'officer', { step: 'Location' }),
    field('Landmark', loc.confirmed ? pick(loc.landmark, 'en').replace(/^the /, '') : '', loc.confirmed ? 'told' : 'officer', { step: 'Location' }),
    field('Ward Name', loc.ward, loc.ward ? 'auto' : 'officer', { step: 'Location' }),
    field('Zone Name', loc.zone, loc.zone ? 'auto' : 'officer', { step: 'Location' }),
    field('Pincode', loc.pincode, loc.pincode ? 'auto' : 'officer', { step: 'Location' }),
    field('Location (map)', pin(d), pin(d) ? 'auto' : 'officer', { step: 'Location' }),
    field('Complainant Name', d.name || 'Not given', d.name ? 'told' : 'optional', { step: 'Citizen' }),
    field('Complainant Mobile', d.phone ? maskPhone(d.phone) : 'Not given', d.phone ? 'auto' : 'optional', { step: 'Citizen' }),
    field('Preferred language', { en: 'English', kn: 'Kannada', hi: 'Hindi', ta: 'Tamil' }[d.lang] || 'English', 'auto', { step: 'Citizen' }),
    field('Grievance Mode', 'Voice (Heli Saaku)', 'fixed', { step: 'Citizen' }),
    field('Original words', (d.words || []).join(' … '), 'told', { step: 'Citizen' }),
  ];
}
