// Shared pieces for the government form packs (sahaaya.js, ipgrs.js,
// cpgrams.js, digit.js): the field shape, where-it-came-from labels, and each
// portal's text rules.
import { pick } from '../i18n.js';

// One form field, in the portal's own wording.
//   label    - the field name exactly as the portal shows it
//   value    - what we fill in ('' when we cannot)
//   source   - who fills it, shown as a coloured dot on the review and officer screens:
//       auto       found automatically (ward from the landmark, PIN code, map point)
//       understood from the citizen's speech (category, description)
//       told       the citizen said or confirmed it
//       fixed      always the same for this deployment
//       optional   the portal does not need it
//       route      asked only if the complaint is sent to this portal (name, gender)
//       officer    the officer or helper checks it when filing
//   extra    - { step } groups fields as the portal's own pages do;
//              { evidence } is the citizen's words a fact came from.
export const field = (label, value, source, extra = {}) => ({ label, value: value ?? '', source, ...extra });

// Placeholder for a detail the citizen chose not to give.
export const ask = 'Not given (citizen skipped)';

// The person's details as the forms write them (English), with their source:
// 'told' when the citizen gave it, 'route' when skipped (asked again only if
// the complaint is filed on that portal).
const GENDER_EN = { male: 'Male', female: 'Female', other: 'Other' };
export const personField = (label, value, extra) => field(label, value || ask, value ? 'told' : 'route', extra);
// CPGRAMS calls the third option "Transgender".
export const genderEn = (d, form = '') => (form === 'cpgrams' && d.gender === 'other' ? 'Transgender' : GENDER_EN[d.gender] || '');
export const yesNoEn = (v) => (v === 'yes' ? 'Yes' : v === 'no' ? 'No' : '');


// The address in one English line, as the portals want it.
// A GPS or map point has no words of its own: the street and area the map
// found stand in ("100 Feet Road, Indiranagar, Bengaluru 560038").
export const placeLine = (d) => {
  const loc = d.location || {};
  const spoken = loc.gps ? '' : loc.spoken || '';
  const street = typeof loc.street === 'string' ? loc.street : '';
  if (loc.free) return [spoken || street, loc.city].filter(Boolean).join(', ');
  if (loc.confirmed) return `Near ${pick(loc.landmark, 'en').replace(/^the /, '')}, ${pick(loc.street, 'en')}, ${pick(loc.wardName, 'en')}, Bengaluru`;
  const ward = loc.wardName ? pick(loc.wardName, 'en') : '';
  return [spoken, street, ward, ward ? `Bengaluru${loc.pincode ? ` ${loc.pincode}` : ''}` : ''].filter(Boolean).join(', ');
};

// Where the citizen lives, in one English line: "same area" means near the problem.
export const homeLine = (d) => (d.home === 'same' ? `Same area as the problem: ${placeLine(d)}` : d.home || '');

// An earlier complaint, as the forms write it.
export const earlierEn = (e) => (!e ? '' : !e.before ? 'No earlier complaint' : e.ref || 'Yes, number not known');

// The map point as "lat, lng" (five decimals, about 1 m), or '' when unknown.
export const pin = (d) => (d.location?.lat ? `${d.location.lat.toFixed(5)}, ${d.location.lng.toFixed(5)}` : '');

// ---------------------------------------------------------------- portal text rules
// Karnataka Praja Seva (iPGRS): 25-250 words; English/Kannada letters, numbers,
// spaces, commas, full stops only (checked on the live form, 28 Nov 2026).
export function forIpgrs(text) {
  let t = text.replace(/[^A-Za-z0-9ಀ-೿ ,.]/g, ' ').replace(/\s+/g, ' ').trim();
  const pad = 'This complaint was reported by voice through the Heli Saaku assistant, and the citizen checked every detail before it was filed.';
  if (t.split(' ').length < 25) t = `${t} ${pad}`;
  const words = t.split(' ');
  return words.length > 250 ? `${words.slice(0, 250).join(' ')}.` : t;
}

// CPGRAMS: English letters, numbers and a few symbols; max 4000 characters.
export function forCpgrams(text) {
  return text.replace(/[^A-Za-z0-9 ,.\-_()/:&@#$%*?+=!'"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 4000);
}

