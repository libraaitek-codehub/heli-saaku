// eGov DIGIT PGR: the open-source complaint system that many city
// governments in India run. Field names follow its published API
// (pgr-services v2, request/_create), so a city on DIGIT can take the
// complaint as it is. The complaint type is one of DIGIT's real service
// codes (regions.js DIGIT_CODES); codes marked `check` need the officer.
import { pick } from '../i18n.js';
import { DIGIT_CODES } from '../regions.js';
import { describe, maskPhone } from './describe.js';
import { field, pin, personField } from './fields.js';

export function digitForm(d, region = {}) {
  const loc = d.location || {};
  const code = DIGIT_CODES[d.issue] || DIGIT_CODES.other;
  const c = { step: 'Complaint (service)' };
  const a = { step: 'Address' };
  const p = { step: 'Citizen and workflow' };
  return [
    field('serviceCode (complaint type)', code.serviceCode, code.check ? 'officer' : 'understood', { ...c, evidence: d.evidence?.issue }),
    field('menuPath (group)', code.menuPath || 'Others', code.check ? 'officer' : 'understood', c),
    field('description (max 4000)', describe(d, 'en').slice(0, 4000), 'understood', c),
    field('source (channel)', 'web (Heli Saaku voice assistant)', 'fixed', c),
    field('Photos (documents)', d.photo ? '1 photo' : 'None', d.photo ? 'told' : 'optional', c),
    field('address.doorNo', 'Not needed', 'optional', a),
    field('address.buildingName', 'Not needed', 'optional', a),
    field('address.street', loc.free ? (loc.spoken || '') : pick(loc.street, 'en') || '', loc.spoken || loc.street ? 'told' : 'officer', a),
    field('address.landmark', loc.free ? (loc.spoken || '') : (loc.landmark ? pick(loc.landmark, 'en').replace(/^the /, '') : ''), loc.spoken || loc.landmark ? 'told' : 'officer', a),
    field('address.locality (code from the city\'s boundary list)', loc.ward || '', 'officer', a),
    field('address.city', region.city || loc.city || '', region.city || loc.city ? 'auto' : 'officer', a),
    field('address.district', region.district || '', region.district ? 'auto' : 'officer', a),
    field('address.state', region.state || '', region.state ? 'auto' : 'officer', a),
    field('address.pincode', loc.pincode || '', loc.pincode ? 'auto' : 'officer', a),
    field('address.geoLocation (lat, lng)', pin(d), pin(d) ? 'auto' : 'officer', a),
    personField('citizen.name', d.name, p),
    personField('citizen.mobileNumber', d.phone ? maskPhone(d.phone) : '', p),
    field('workflow.action', 'APPLY', 'fixed', p),
  ];
}
