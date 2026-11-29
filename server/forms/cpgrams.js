// CPGRAMS (pgportal.gov.in): the central government's grievance portal.
// The citizen logs in, then fills a one-page form with 21 fields. It works
// for every state: the state and district come from where Heli Saaku is
// deployed (regions.js), never from a guess.
import { describe, maskPhone } from './describe.js';
import { field, ask, homeLine, forCpgrams, personField, genderEn, yesNoEn } from './fields.js';

export function cpgramsForm(d, region = {}) {
  const loc = d.location || {};
  // No region given at all = the Bengaluru pilot. A region with no state set
  // means "ask", never a guess.
  const known = 'state' in region;
  const state = known ? region.state : 'Karnataka';
  const district = known ? region.district : 'Bengaluru Urban';
  const p = { step: 'Personal and communication details' };
  const g = { step: 'Grievance details' };
  return [
    personField('Name', d.name, p),
    personField('Gender', genderEn(d, 'cpgrams'), p),
    field('Country', 'India', 'fixed', p),
    field('State', state || ask, state ? 'auto' : 'route', p),
    field('District', district || ask, district ? 'auto' : 'route', p),
    // The citizen's own postal address (replies go there), not the problem's place.
    personField('Address', homeLine(d), p),
    field('Pincode', loc.pincode, loc.pincode ? 'auto' : 'officer', p),
    field('Email ID', 'Not needed', 'optional', p),
    personField('Mobile Number', d.phone ? maskPhone(d.phone) : '', p),
    field('Phone Number', 'Not needed', 'optional', p),
    personField('Ex-serviceman?', yesNoEn(d.exServiceman), p),
    personField('Senior citizen?', yesNoEn(d.senior), p),
    field('Concerned authority', 'State Government', 'understood', g),
    field('Ministry / Department / State Government', `State Governments/Others > ${state || 'the citizen\'s state'}`, state ? 'understood' : 'route', g),
    field('Subordinate Department / Office', region.id && region.id !== 'bengaluru' ? 'City municipal corporation' : 'Greater Bengaluru Authority (BBMP)', 'officer', g),
    field('Grievance Description (English only, max 4000)', forCpgrams(describe(d, 'en')), 'understood', g),
    // An earlier complaint about the same problem, if the citizen made one.
    field('Reference Number (earlier complaint)', d.earlier?.ref || (d.earlier?.before ? 'Citizen complained before; number not known' : 'None'), d.earlier?.before ? 'told' : 'optional', g),
    field('Reference Date', d.earlier?.before ? 'Not known' : 'None', 'optional', g),
    field('Attachment (PDF up to 4 MB)', d.photo ? 'Photo converted to PDF' : 'None', d.photo ? 'told' : 'optional', g),
    field('Security code (captcha)', 'Typed by the person filing; we never fill captchas', 'route', g),
    field('Declaration: facts are true', 'Citizen confirmed by saying "haan"', 'told', g),
  ];
}
