// Where Heli Saaku is running decides three things: which place data it knows
// (landmarks and wards), which government forms it fills, and the state and
// district on those forms. The voice flow, the danger check and the editable
// form are the same everywhere.
//
// A new state or department = a new entry here + a "form pack" in server/forms/.

// Each region:
//   forms     which government forms are filled, in this order
//   places    which landmark data to use ('bengaluru'), or null to keep the
//             citizen's own words for the place
//   state, district, city   printed on the forms (null = ask, never guess)
export const REGIONS = {
  bengaluru: {
    id: 'bengaluru',
    name: 'Bengaluru (pilot wards)',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    places: 'bengaluru', // landmark + ward data in places.js
    forms: ['sahaaya', 'ipgrs', 'cpgrams'],
  },
  digit: {
    // eGov DIGIT PGR: the open-source complaint system that eGov provides to
    // city governments in several states. Complaint types are the reference
    // list from eGov's data (egov-mdms-data, data/pb/RAINMAKER-PGR).
    id: 'digit',
    name: 'Any city on eGov DIGIT',
    state: null, // set by the city when it deploys (data-state on the widget)
    district: null,
    places: null, // no landmark data: the citizen's words + GPS are kept
    forms: ['digit', 'cpgrams'],
  },
  india: {
    id: 'india',
    name: 'Anywhere in India (central portal)',
    state: null,
    district: null,
    places: null,
    forms: ['cpgrams'],
  },
};

// Where the app runs when nothing else is chosen.
export const DEFAULT_REGION = 'bengaluru';

// A deployment can name its own state and city for a generic region.
export function regionFor(id, overrides = {}) {
  const base = REGIONS[id] || REGIONS[DEFAULT_REGION];
  const clean = (v) => (typeof v === 'string' && /^[\p{L} .'-]{2,40}$/u.test(v.trim()) ? v.trim() : null);
  return {
    ...base,
    state: base.state || clean(overrides.state),
    city: clean(overrides.city) || null,
    district: base.district || clean(overrides.city),
  };
}

// eGov DIGIT PGR service codes (verified against the reference list, 28 Nov 2026).
export const DIGIT_CODES = {
  pothole: { serviceCode: 'DamagedRoad', menuPath: 'RoadsAndFootpaths' },
  garbage: { serviceCode: 'GarbageNeedsTobeCleared', menuPath: 'Garbage' },
  streetlight: { serviceCode: 'StreetLightNotWorking', menuPath: 'StreetLights' },
  drain: { serviceCode: 'OverflowingOrBlockedDrain', menuPath: 'Drains' },
  water: { serviceCode: 'NoWaterSupply', menuPath: 'WaterandSewage' },
  tree: { serviceCode: 'CuttingOrTrimmingOfTreeRequired', menuPath: 'Trees', check: true },
  dog: { serviceCode: 'StrayAnimals', menuPath: 'Animals' },
  manhole: { serviceCode: 'ManholeCoverMissingOrDamaged', menuPath: 'RoadsAndFootpaths' },
  wire: { serviceCode: 'Others', menuPath: '', check: true },
  other: { serviceCode: 'Others', menuPath: '', check: true },
};
