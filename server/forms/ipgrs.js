// Karnataka Praja Seva (iPGRS, ipgrs.karnataka.gov.in): the state's
// grievance portal. A 3-step form with 24 fields, read on the live site
// (28 Nov 2026). Some dropdowns below "Department" load only after a choice
// on the live site, so those are marked for the officer to confirm.
import { WARDS } from '../places.js';
import { describe, maskPhone } from './describe.js';
import { field, placeLine, pin, forIpgrs, personField, genderEn } from './fields.js';

export function ipgrsForm(d) {
  const loc = d.location || {};
  const s1 = { step: '1 · Grievance & location' };
  const s2 = { step: '2 · Classification' };
  const s3 = { step: '3 · Complainant details' };
  return [
    field('Describe what happened (25-250 words)', forIpgrs(describe(d, 'en')), 'understood', s1),
    field('Upload attachment (PDF, PNG, JPG)', d.photo ? '1 photo' : 'None', d.photo ? 'told' : 'optional', s1),
    field('Pin it on the map', pin(d), pin(d) ? 'auto' : 'officer', s1),
    field('District', 'BENGALURU URBAN', 'auto', s1),
    // From the map (OpenStreetMap's county); our two pilot wards are in Bengaluru North.
    field('Taluk', loc.taluk || (loc.ward && WARDS[loc.ward] ? 'Bengaluru North' : ''), loc.taluk || WARDS[loc.ward] ? 'auto' : 'officer', s1),
    field('Village / Gram Panchayat', 'Not applicable (city ward)', 'fixed', s1),
    field('Pincode', loc.pincode, loc.pincode ? 'auto' : 'officer', s1),
    field('Address', placeLine(d), loc.confirmed ? 'told' : 'officer', s1),
    field('Search for a grievance', `${d.category} > ${d.subcategory}`, 'understood', s2),
    field('Department', 'Urban Development Department', 'understood', s2),
    field('Line Department', 'Greater Bengaluru Authority (BBMP)', 'auto', s2),
    field('Service Name', d.category, 'understood', s2),
    field('GSC No (Sakala)', 'Not applicable', 'fixed', s2),
    field('Grievance', d.subcategory, 'understood', s2),
    field('Grievance Category', d.category, 'understood', s2),
    field('Grievance Sub Category', d.subcategory, 'understood', s2),
    field('Choose Officer', loc.ward ? `Ward engineer, ${loc.ward}` : '', loc.ward ? 'auto' : 'officer', s2),
    field('Register anonymously?', 'No', 'fixed', s3),
    personField('Mobile Number', d.phone ? maskPhone(d.phone) : '', s3),
    field('OTP', 'Read out by the citizen when filing', 'route', s3),
    personField('Confirm Mobile Number', d.phone ? maskPhone(d.phone) : '', s3),
    personField('Name', d.name, s3),
    personField('Gender', genderEn(d), s3),
    personField('Father / Spouse Name', d.relative, s3),
  ];
}
