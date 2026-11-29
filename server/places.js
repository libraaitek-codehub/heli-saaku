import { wordAt } from './nlu.js';

// Pilot area: two West-zone wards (spelled as in Sahaaya). Landmarks are what
// people actually say; the two Ganesha temples are deliberate, because "near
// the Ganesha temple" is ambiguous in real life too.

export const WARDS = {
  Malleshwaram: {
    // wardNo: the BBMP 198-ward list; check against the current Greater Bengaluru list.
    zone: 'West', wardNo: '45', pincode: '560003', lat: 13.0031, lng: 77.5703,
    name: { en: 'Malleshwaram', kn: 'ಮಲ್ಲೇಶ್ವರಂ', hi: 'मल्लेश्वरम', ta: 'மல்லேஸ்வரம்' },
    aliases: ['malleshwaram', 'malleswaram', 'malleshwara', 'ಮಲ್ಲೇಶ್ವರ', 'मल्लेश्वरम', 'மல்லேஸ்வரம்'],
  },
  'Rajaji Nagar': {
    zone: 'West', wardNo: '99', pincode: '560010', lat: 12.9918, lng: 77.5543,
    name: { en: 'Rajaji Nagar', kn: 'ರಾಜಾಜಿನಗರ', hi: 'राजाजीनगर', ta: 'ராஜாஜிநகர்' },
    aliases: ['rajajinagar', 'rajaji nagar', 'rajaji', 'ರಾಜಾಜಿ', 'राजाजी', 'ராஜாஜி'],
  },
};

export const LANDMARKS = [
  {
    id: 'ganesha-busstop', ward: 'Malleshwaram', lat: 13.00352, lng: 77.57102,
    group: 'ganesha',
    name: { en: 'the Ganesha temple by the bus stop', kn: 'ಬಸ್ ನಿಲ್ದಾಣದ ಬಳಿಯ ಗಣೇಶ ದೇವಸ್ಥಾನ', hi: 'बस स्टॉप वाले गणेश मंदिर', ta: 'பஸ் நிறுத்தம் அருகிலுள்ள விநாயகர் கோயில்' },
    street: { en: '5th Cross', kn: '5ನೇ ಕ್ರಾಸ್', hi: '5th क्रॉस', ta: '5வது கிராஸ்' },
    hint: { en: 'A, near the bus stop on 5th Cross', kn: 'ಎ, 5ನೇ ಕ್ರಾಸ್ ಬಸ್ ನಿಲ್ದಾಣದ ಬಳಿ', hi: 'ए, 5th क्रॉस बस स्टॉप के पास', ta: 'ஏ, 5வது கிராஸ் பஸ் நிறுத்தம் அருகில்' },
    keys: ['bus stop', 'bus', 'ಬಸ್', 'बस', 'பஸ்', '5th cross', '5 cross', 'fifth cross', 'ಐದನೇ', '5ನೇ'],
  },
  {
    id: 'ganesha-market', ward: 'Malleshwaram', lat: 13.00598, lng: 77.56905,
    group: 'ganesha',
    name: { en: 'the Ganesha temple by the market', kn: 'ಮಾರುಕಟ್ಟೆ ಬಳಿಯ ಗಣೇಶ ದೇವಸ್ಥಾನ', hi: 'बाज़ार वाले गणेश मंदिर', ta: 'சந்தை அருகிலுள்ள விநாயகர் கோயில்' },
    street: { en: '8th Main', kn: '8ನೇ ಮೇನ್', hi: '8th मेन', ta: '8வது மெயின்' },
    hint: { en: 'B, near the market on 8th Main', kn: 'ಬಿ, 8ನೇ ಮೇನ್ ಮಾರುಕಟ್ಟೆ ಬಳಿ', hi: 'बी, 8th मेन बाज़ार के पास', ta: 'பி, 8வது மெயின் சந்தை அருகில்' },
    keys: ['market', 'ಮಾರುಕಟ್ಟೆ', 'ಮಾರ್ಕೆಟ್', 'बाज़ार', 'बाजार', 'मार्केट', 'சந்தை', 'மார்க்கெட்', '8th main', '8 main', 'eighth main', '8ನೇ'],
  },
  {
    id: 'kadu-malleshwara', ward: 'Malleshwaram', lat: 13.00683, lng: 77.56831,
    group: 'kadu',
    name: { en: 'Kadu Malleshwara temple', kn: 'ಕಾಡು ಮಲ್ಲೇಶ್ವರ ದೇವಸ್ಥಾನ', hi: 'काडु मल्लेश्वर मंदिर', ta: 'காடு மல்லேஸ்வரர் கோயில்' },
    street: { en: '15th Cross', kn: '15ನೇ ಕ್ರಾಸ್', hi: '15th क्रॉस', ta: '15வது கிராஸ்' },
    keys: [],
  },
  {
    id: 'mantri-mall', ward: 'Malleshwaram', lat: 12.99145, lng: 77.57055,
    group: 'mantri',
    name: { en: 'Mantri Square mall', kn: 'ಮಂತ್ರಿ ಮಾಲ್', hi: 'मंत्री मॉल', ta: 'மந்திரி மால்' },
    street: { en: 'Sampige Road', kn: 'ಸಂಪಿಗೆ ರಸ್ತೆ', hi: 'संपिगे रोड', ta: 'சம்பிகே சாலை' },
    keys: [],
  },
  {
    id: 'iskcon', ward: 'Rajaji Nagar', lat: 13.00981, lng: 77.55110,
    group: 'iskcon',
    name: { en: 'ISKCON temple', kn: 'ಇಸ್ಕಾನ್ ದೇವಸ್ಥಾನ', hi: 'इस्कॉन मंदिर', ta: 'இஸ்கான் கோயில்' },
    street: { en: 'Chord Road', kn: 'ಕಾರ್ಡ್ ರಸ್ತೆ', hi: 'कॉर्ड रोड', ta: 'கார்டு சாலை' },
    keys: [],
  },
  {
    id: 'navrang', ward: 'Rajaji Nagar', lat: 12.99842, lng: 77.55362,
    group: 'navrang',
    name: { en: 'Navrang theatre', kn: 'ನವರಂಗ್ ಚಿತ್ರಮಂದಿರ', hi: 'नवरंग थिएटर', ta: 'நவரங் திரையரங்கம்' },
    street: { en: 'Dr Rajkumar Road', kn: 'ಡಾ. ರಾಜ್‌ಕುಮಾರ್ ರಸ್ತೆ', hi: 'डॉ. राजकुमार रोड', ta: 'டாக்டர் ராஜ்குமார் சாலை' },
    keys: [],
  },
  {
    id: 'rajajinagar-2nd-block', ward: 'Rajaji Nagar', lat: 12.99010, lng: 77.55470,
    group: 'block2',
    name: { en: 'Rajajinagar 2nd Block water tank', kn: 'ರಾಜಾಜಿನಗರ 2ನೇ ಬ್ಲಾಕ್ ನೀರಿನ ಟ್ಯಾಂಕ್', hi: 'राजाजीनगर 2nd ब्लॉक पानी की टंकी', ta: 'ராஜாஜிநகர் 2வது பிளாக் தண்ணீர் தொட்டி' },
    street: { en: '2nd Block', kn: '2ನೇ ಬ್ಲಾಕ್', hi: '2nd ब्लॉक', ta: '2வது பிளாக்' },
    keys: [],
  },
];

// What people call each group of landmarks, in any language.
const GROUP_WORDS = {
  ganesha: ['ganesha', 'ganesh', 'ganapathi', 'ganapati', 'vinayaka', 'ಗಣೇಶ', 'ಗಣಪತಿ', 'गणेश', 'गणपति', 'விநாயகர்', 'பிள்ளையார்', 'pillaiyar'],
  kadu: ['kadu malleshwara', 'kadu malleswara', 'ಕಾಡು ಮಲ್ಲೇಶ್ವರ', 'काडु', 'காடு மல்லேஸ்வரர்'],
  mantri: ['mantri', 'ಮಂತ್ರಿ', 'मंत्री', 'மந்திரி'],
  iskcon: ['iskcon', 'ಇಸ್ಕಾನ್', 'इस्कॉन', 'இஸ்கான்'],
  navrang: ['navrang', 'navarang', 'ನವರಂಗ್', 'नवरंग', 'நவரங்'],
  block2: ['2nd block', 'second block', '2 block', 'ಎರಡನೇ ಬ್ಲಾಕ್', '2ನೇ ಬ್ಲಾಕ್', 'water tank'],
};

// The plural name used when asking "which of the two ___?".
const GROUP_LABEL = {
  ganesha: { en: 'Ganesha temples', kn: 'ಗಣೇಶ ದೇವಸ್ಥಾನಗಳು', hi: 'गणेश मंदिर', ta: 'விநாயகர் கோயில்கள்' },
};

// The group's name in the citizen's language (falls back to the id).
export function groupLabel(group, lang) {
  const g = GROUP_LABEL[group];
  return g ? (g[lang] || g.en) : group;
}

// Does any of `words` appear in `text` as a word (not inside another word)?
const has = (text, words) => words.some((w) => wordAt(text, w) >= 0);

// Find the landmark(s) a sentence names. A landmark word ("Ganesha temple")
// gives its whole group; a street or side word ("bus stop", "8th main")
// narrows it to one; a ward name narrows to that ward. Several matches means
// the caller must ask which, never pick one.
// Returns { matches: [landmark...], ward?: wardName }.
export function matchPlace(text) {
  const t = ` ${text.toLowerCase()} `;
  const wardHit = Object.entries(WARDS).find(([, w]) => has(t, w.aliases))?.[0];
  let groups = Object.entries(GROUP_WORDS).filter(([, words]) => has(t, words)).map(([g]) => g);
  let matches = LANDMARKS.filter((l) => groups.includes(l.group));
  // A street or side word (bus stop, 8th main) narrows a group to one.
  const narrowed = matches.filter((l) => has(t, l.keys));
  if (narrowed.length) matches = narrowed;
  // No landmark word, but a street word on its own ("5th cross") still counts.
  if (!matches.length) matches = LANDMARKS.filter((l) => l.keys.length && has(t, l.keys.filter((k) => /\d|ನೇ/.test(k))));
  if (wardHit) {
    const inWard = matches.filter((l) => l.ward === wardHit);
    if (inWard.length) matches = inWard;
  }
  return { matches, ward: wardHit };
}

// Which option did the citizen pick from a disambiguation question?
export function pickOption(text, options) {
  const t = ` ${text.toLowerCase().trim()} `;
  const byKey = options.filter((o) => has(t, o.keys));
  if (byKey.length === 1) return byKey[0];
  const first = /(^|\s)(a|1|first|one|ondu|modala|modalane|pehla|pehli|mudhal|ಎ|ಮೊದಲ|पहला|पहले|முதல்|ஏ)(\s|$|[.,])/;
  const second = /(^|\s)(b|2|second|two|eradu|eradane|doosra|doosri|irandavathu|ಬಿ|ಎರಡನೇ|दूसरा|दूसरे|இரண்டாவது|பி)(\s|$|[.,])/;
  if (first.test(t)) return options[0];
  if (second.test(t) && options[1]) return options[1];
  return null;
}

// Distance in metres between two { lat, lng } points (great-circle formula).
export function haversine(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// GPS -> nearest landmark (within 600 m) and ward.
export function fromGps(pos) {
  let best = null;
  for (const l of LANDMARKS) {
    const d = haversine(pos, l);
    if (!best || d < best.d) best = { l, d };
  }
  if (best && best.d <= 600) return { landmark: best.l, ward: best.l.ward, distance: Math.round(best.d) };
  const ward = Object.entries(WARDS).map(([n, w]) => ({ n, d: haversine(pos, w) })).sort((a, b) => a.d - b.d)[0];
  return { landmark: null, ward: ward.d < 4000 ? ward.n : null, distance: Math.round(ward.d) };
}

// A complete, confirmed location from a known landmark: street, ward, zone,
// PIN code and map point all come from the map data. `extra` keeps the
// citizen's own words for the place.
export function locationFromLandmark(l, extra = '') {
  const w = WARDS[l.ward];
  return {
    confirmed: true,
    landmarkId: l.id,
    landmark: l.name,
    street: l.street,
    ward: l.ward,
    wardName: w.name,
    zone: w.zone,
    wardNo: w.wardNo,
    pincode: w.pincode,
    lat: l.lat,
    lng: l.lng,
    spoken: extra,
  };
}

// A place we could not match: the citizen's words are kept for the officer,
// with the ward (and its centre point) if they named one. Marked not
// confirmed, so the forms ask the officer to check it.
export function unclearLocation(spoken, ward) {
  const w = ward ? WARDS[ward] : null;
  return {
    confirmed: false,
    landmark: null,
    street: null,
    ward: ward || null,
    wardName: w ? w.name : null,
    zone: w ? w.zone : null,
    wardNo: w ? w.wardNo : null,
    pincode: w ? w.pincode : null,
    lat: w ? w.lat : null,
    lng: w ? w.lng : null,
    spoken,
  };
}
