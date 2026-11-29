// The citizen's review screen: the short editable form in their own
// language, and how a typed or spoken change updates the draft.
//
// Every change goes through the same understanding as the conversation
// (nlu.js), so "three weeks" typed in a box and "moore vaara" said aloud
// end up as the same fact.
import { ISSUES } from '../catalog.js';
import { WARDS, matchPlace, locationFromLandmark, unclearLocation } from '../places.js';
import { detectHarm, detectNoHarm, detectSince, detectSize, detectIssues, harmText, isNo, isYes, sinceText, SIZE_WORDS, subcategoryFor } from '../nlu.js';
import { pick } from '../i18n.js';
import { maskPhone } from './describe.js';
import { parseName, detectGender, parseHome, parseEarlier, GENDER_LABEL, YES_NO_LABEL } from '../person.js';
import { forCpgrams } from './fields.js';

// The review form, in the citizen's language: every detail of the complaint
// in one place, grouped as Problem, Place and You. The review screen shows
// it filled; tapping Edit shows only the rows that can be changed.
// `note` is a small English line kept for accuracy (the official Sahaaya category).
const L = (en, kn, hi, ta) => ({ en, kn, hi, ta });
const GROUPS = {
  problem: L('The problem', 'ಸಮಸ್ಯೆ', 'समस्या', 'பிரச்சனை'),
  place: L('The place', 'ಸ್ಥಳ', 'जगह', 'இடம்'),
  you: L('You', 'ನೀವು', 'आप', 'நீங்கள்'),
};
const LABELS = {
  problem: L('Problem', 'ಸಮಸ್ಯೆ', 'समस्या', 'பிரச்சனை'),
  since: L('Since when', 'ಎಷ್ಟು ದಿನದಿಂದ', 'कब से', 'எப்போதிலிருந்து'),
  harm: L('Danger or accidents', 'ಅಪಾಯ ಅಥವಾ ಅಪಘಾತ', 'खतरा या दुर्घटना', 'ஆபத்து அல்லது விபத்து'),
  size: L('Size', 'ಗಾತ್ರ', 'आकार', 'அளவு'),
  photo: L('Photo', 'ಫೋಟೋ', 'फ़ोटो', 'புகைப்படம்'),
  earlier: L('Complained before?', 'ಮೊದಲು ದೂರು ಕೊಟ್ಟಿದ್ದೀರಾ?', 'पहले शिकायत की?', 'முன்பே புகார்?'),
  home: L('Where you live', 'ನಿಮ್ಮ ವಿಳಾಸ', 'आपका पता', 'உங்கள் முகவரி'),
  extra: L('Anything else you added', 'ನೀವು ಸೇರಿಸಿದ್ದು', 'आपने और जो बताया', 'நீங்கள் சேர்த்தது'),
  where: L('Landmark', 'ಹೆಗ್ಗುರುತು', 'पास की पहचान', 'அடையாளம்'),
  street: L('Street', 'ರಸ್ತೆ', 'सड़क', 'தெரு'),
  ward: L('Ward', 'ವಾರ್ಡ್', 'वार्ड', 'வார்டு'),
  zone: L('Zone', 'ವಲಯ', 'ज़ोन', 'மண்டலம்'),
  pincode: L('PIN code', 'ಪಿನ್ ಕೋಡ್', 'पिन कोड', 'பின் கோடு'),
  area: L('City, district, state', 'ನಗರ, ಜಿಲ್ಲೆ, ರಾಜ್ಯ', 'शहर, ज़िला, राज्य', 'நகரம், மாவட்டம், மாநிலம்'),
  name: L('Your name', 'ನಿಮ್ಮ ಹೆಸರು', 'आपका नाम', 'உங்கள் பெயர்'),
  gender: L('Gender', 'ಲಿಂಗ', 'लिंग', 'பாலினம்'),
  relative: L("Father's or husband's name", 'ತಂದೆ ಅಥವಾ ಪತಿಯ ಹೆಸರು', 'पिता या पति का नाम', 'தந்தை அல்லது கணவர் பெயர்'),
  senior: L('Senior citizen (60+)', 'ಹಿರಿಯ ನಾಗರಿಕ (60+)', 'वरिष्ठ नागरिक (60+)', 'மூத்த குடிமக்கள் (60+)'),
  exServiceman: L('Ex-serviceman', 'ಮಾಜಿ ಸೈನಿಕ', 'पूर्व सैनिक', 'முன்னாள் ராணுவ வீரர்'),
  phone: L('Mobile number', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ', 'मोबाइल नंबर', 'கைபேசி எண்'),
  language: L('Language', 'ಭಾಷೆ', 'भाषा', 'மொழி'),
};
const WORDS = {
  notGiven: L('Not given', 'ಹೇಳಿಲ್ಲ', 'नहीं बताया', 'சொல்லப்படவில்லை'),
  noHarm: L('No one hurt', 'ಯಾರಿಗೂ ಪೆಟ್ಟಾಗಿಲ್ಲ', 'किसी को चोट नहीं', 'யாருக்கும் காயமில்லை'),
  danger: L('DANGER: urgent', 'ಅಪಾಯ: ತುರ್ತು', 'खतरा: अर्जेंट', 'ஆபத்து: அவசரம்'),
  photoYes: L('1 photo attached', '1 ಫೋಟೋ ಸೇರಿಸಲಾಗಿದೆ', '1 फ़ोटो जुड़ी', '1 புகைப்படம் இணைக்கப்பட்டது'),
  photoNo: L('No photo', 'ಫೋಟೋ ಇಲ್ಲ', 'फ़ोटो नहीं', 'புகைப்படம் இல்லை'),
  officer: L('Officer will check', 'ಅಧಿಕಾರಿ ಪರಿಶೀಲಿಸುತ್ತಾರೆ', 'अधिकारी जाँचेंगे', 'அதிகாரி சரிபார்ப்பார்'),
  wardNo: L('Ward', 'ವಾರ್ಡ್', 'वार्ड', 'வார்டு'),
  sameArea: L('Same area as the problem', 'ಸಮಸ್ಯೆಯ ಅದೇ ಏರಿಯಾ', 'समस्या वाला ही इलाका', 'பிரச்சனையின் அதே பகுதி'),
  notBefore: L('No, first time', 'ಇಲ್ಲ, ಇದೇ ಮೊದಲು', 'नहीं, पहली बार', 'இல்லை, முதல் முறை'),
  beforeNoRef: L('Yes (number not known)', 'ಹೌದು (ಸಂಖ್ಯೆ ಗೊತ್ತಿಲ್ಲ)', 'हाँ (नंबर नहीं पता)', 'ஆம் (எண் தெரியாது)'),
  nothingMore: L('Nothing more', 'ಇನ್ನೇನೂ ಇಲ್ಲ', 'और कुछ नहीं', 'வேறு எதுவும் இல்லை'),
};
const LANG_NAME = { en: 'English', kn: 'ಕನ್ನಡ', hi: 'हिन्दी', ta: 'தமிழ்' };

// The rows of the review form. Each row: { key, group, groupLabel, label, value, given } plus
//   note      the official category (English), under the problem
//   unclear   the place still needs checking (shown in amber)
//   hasPhoto  a photo is attached
//   auto      found automatically and not edited by hand (ward, zone, language)
export function editableFields(d, lang, region = {}) {
  const loc = d.location || {};
  const w = (k) => pick(WORDS[k], lang);
  let group = 'problem';
  const row = (key, value, extra = {}) => ({ key, group, groupLabel: pick(GROUPS[group], lang), label: pick(LABELS[key], lang), value: value || w('notGiven'), given: Boolean(value), ...extra });
  const harm = d.hazard ? w('danger') : (harmText(d.harm, lang) || (d.harm?.kind === 'none' ? w('noHarm') : ''));
  const zone = loc.zone === 'West' ? pick(L('West', 'ಪಶ್ಚಿಮ', 'पश्चिम', 'மேற்கு'), lang) : loc.zone;
  const wardNo = loc.wardNo || WARDS[loc.ward]?.wardNo;
  const ward = loc.ward ? `${pick(WARDS[loc.ward]?.name, lang) || loc.ward}${wardNo ? ` (${w('wardNo')} ${wardNo})` : ''}` : '';
  const landmark = loc.confirmed && !loc.free ? pick(loc.landmark, lang) : (loc.spoken || '');
  const yn = (v) => (v ? pick(YES_NO_LABEL[v], lang) : '');
  const rows = [
    row('problem', pick(ISSUES[d.issue].label, lang), { note: d.subcategory }),
    row('since', d.since ? sinceText(d.since, lang) : ''),
    row('harm', harm),
    ...(d.issue === 'pothole' ? [row('size', d.size ? SIZE_WORDS[d.size][lang] : '')] : []),
    row('earlier', !d.earlier ? '' : !d.earlier.before ? w('notBefore') : d.earlier.ref || w('beforeNoRef')),
    row('photo', w(d.photo ? 'photoYes' : 'photoNo'), { hasPhoto: Boolean(d.photo), given: true }),
    row('extra', (d.extra || []).join(' … ') || w('nothingMore'), { given: true }),
  ];
  group = 'place';
  rows.push(
    row('where', landmark, { unclear: !loc.confirmed }),
    row('street', loc.street ? pick(loc.street, lang) : '', { auto: true }),
    row('ward', ward || w('officer'), { auto: true, given: Boolean(ward) }),
    row('zone', zone || '', { auto: true }),
    row('pincode', loc.pincode || d.pincode || ''),
    row('area', [loc.city || region.city || (loc.ward ? 'Bengaluru' : ''), region.district, region.state].filter(Boolean).join(', '), { auto: true }),
  );
  group = 'you';
  rows.push(
    row('name', d.name),
    row('gender', d.gender ? pick(GENDER_LABEL[d.gender], lang) : ''),
    row('relative', d.relative),
    row('senior', yn(d.senior)),
    row('exServiceman', yn(d.exServiceman)),
    row('phone', d.phone ? maskPhone(d.phone) : ''),
    row('home', d.home === 'same' ? w('sameArea') : d.home || ''),
    row('language', LANG_NAME[d.lang] || LANG_NAME.en, { auto: true }),
  );
  return rows;
}

// Apply one edit (typed or spoken). Returns the list of fields that changed.
export function applyEdit(d, key, text) {
  const value = String(text || '').trim();
  if (!value) return [];
  switch (key) {
    case 'problem': {
      const ids = detectIssues(value);
      const id = ISSUES[value] ? value : ids[0];
      if (!id) return [];
      d.issue = id;
      d.category = ISSUES[id].category;
      d.subcategory = subcategoryFor(id, value);
      d.hazard = Boolean(ISSUES[id].hazard) || d.hazard;
      return ['problem'];
    }
    case 'where': {
      const { matches, ward } = matchPlace(value);
      d.location = matches.length === 1 ? locationFromLandmark(matches[0], value) : unclearLocation(value, ward || d.location?.ward);
      return ['where'];
    }
    case 'since': { const s = detectSince(value); if (!s) return []; d.since = s; return ['since']; }
    case 'harm': {
      const h = detectHarm(value);
      if (h) d.harm = h; else if (detectNoHarm(value)) d.harm = { kind: 'none' }; else return [];
      return ['harm'];
    }
    case 'size': { const s = detectSize(value); if (!s) return []; d.size = s; return ['size']; }
    case 'description': d.descriptionOverride = forCpgrams(value); return ['description'];
    // Typed or said on the review form, where the purpose is shown: that is the consent.
    case 'phone': { const digits = value.replace(/\D/g, ''); if (digits.length < 10) return []; d.phone = digits.slice(-10); d.consentAt = new Date().toISOString(); return ['phone']; }
    case 'name': case 'relative': { const n = parseName(value, { asked: true }); if (!n) return []; d[key] = n; return [key]; }
    case 'gender': { const g = GENDER_LABEL[value] ? value : detectGender(value); if (!GENDER_LABEL[g]) return []; d.gender = g; return ['gender']; }
    case 'senior': case 'exServiceman': { const v = isNo(value) ? 'no' : isYes(value) ? 'yes' : null; if (!v) return []; d[key] = v; return [key]; }
    case 'pincode': { const m = /(?:^|\D)([1-9]\d{5})(?:\D|$)/.exec(value.replace(/\s(?=\d)/g, '')); if (!m) return []; d.pincode = m[1]; if (d.location) d.location = { ...d.location, pincode: m[1] }; return ['pincode']; }
    case 'extra': d.extra = [value]; return ['extra'];
    case 'home': { const h = parseHome(value); if (!h) return []; d.home = h; return ['home']; }
    case 'earlier': { const e = parseEarlier(value, null, { isYes, isNo }); if (!e) return []; d.earlier = e; return ['earlier']; }
    default: return [];
  }
}

// A spoken change on the review screen, with no field named: work out which
// facts it changes ("three weeks, not two", "it's near the market").
export function applySpokenChange(d, text) {
  const changed = [];
  const s = detectSince(text);
  if (s && (s.value !== d.since?.value || s.unit !== d.since?.unit)) { d.since = s; changed.push('since'); }
  const { matches } = matchPlace(text);
  if (matches.length === 1 && matches[0].id !== d.location?.landmarkId) { d.location = locationFromLandmark(matches[0], text); changed.push('where'); }
  const h = detectHarm(text);
  if (h && h.kind !== d.harm?.kind) { d.harm = h; changed.push('harm'); }
  const size = d.issue === 'pothole' ? detectSize(text) : null;
  if (size && size !== d.size) { d.size = size; changed.push('size'); }
  const ids = detectIssues(text).filter((id) => id !== d.issue && !ISSUES[id].hazard);
  if (!changed.length && ids.length) { applyEdit(d, 'problem', ids[0]); changed.push('problem'); }
  return changed;
}

