// The address around a place: street, area, zone and PIN code, so the
// citizen is not asked for what the map already knows.
//
//   map point (GPS, map pin, landmark)   -> reverse lookup: road, area, zone, postcode
//   only the citizen's words (no GPS)    -> search "<words>, <city>, <state>, India"
//                                           for an approximate point, then as above
//   only a PIN code                      -> search the postcode for a point, then as above
//
// In Bengaluru, OpenStreetMap gives the road ("13th Cross Road"), the area
// ("Malleswaram", usually the ward's name) and the city corporation
// ("Bengaluru West City Corporation" -> zone "West"). It does not know ward
// numbers, so a ward found this way is marked for the officer to check.
//
// Uses OpenStreetMap's free Nominatim service. Its usage policy asks for a
// clear app name, at most one request a second, and caching; a real
// deployment should run its own Nominatim or use a paid geocoder. Only the
// place is sent (coordinates or the place words), never anything about the
// citizen. GEOCODER=off turns it off; it is also off while tests run.
const BASE = 'https://nominatim.openstreetmap.org';
const HEADERS = { 'User-Agent': 'HeliSaaku/0.1 (civic complaints prototype)', 'Accept-Language': 'en' };
const PIN = /^[1-9]\d{5}$/;
const cache = new Map();
let last = 0;

const enabled = (env) => env.GEOCODER !== 'off' && !env.NODE_TEST_CONTEXT;

// One request, politely spaced (one a second), with a short timeout.
async function get(url, fetchImpl) {
  if (cache.has(url)) return cache.get(url);
  const wait = last + 1000 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const res = await fetchImpl(url, { headers: HEADERS, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  cache.set(url, data);
  return data;
}

// A 6-digit Indian PIN code from an address, or null.
const pinOf = (address) => {
  const p = String(address?.postcode || '').replace(/\s/g, '');
  return PIN.test(p) ? p : null;
};

// "Bengaluru West City Corporation" -> "West" (the zone names the forms use).
const zoneOf = (district) => /(?:^|\s)(Central|North|South|East|West)\s+City Corporation/i.exec(String(district || ''))?.[1] || null;

// The parts of an OpenStreetMap address the forms use; missing parts are null.
export function addressParts(address) {
  if (!address) return null;
  return {
    street: address.road || address.pedestrian || address.residential || null,
    area: address.suburb || address.neighbourhood || address.quarter || null,
    zone: zoneOf(address.city_district),
    // The taluk: OpenStreetMap's "county" ("Bangalore East" -> "Bengaluru East").
    taluk: address.county ? address.county.replace(/^Bangalore\b/, 'Bengaluru') : null,
    pincode: pinOf(address),
  };
}

// Street, area, zone and PIN code at a map point, or null.
export async function placeFromPoint(lat, lng, { env = process.env, fetchImpl = fetch } = {}) {
  if (!enabled(env) || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  try {
    const data = await get(`${BASE}/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`, fetchImpl);
    return addressParts(data.address);
  } catch (err) {
    console.warn(`[geocode] reverse lookup failed: ${err.message}`);
    return null;
  }
}

// The PIN code at a map point, or null.
export async function pinFromPoint(lat, lng, opts) {
  return (await placeFromPoint(lat, lng, opts))?.pincode || null;
}

// The centre of a PIN code area ({ lat, lng }), or null.
export async function pointFromPin(pin, { env = process.env, fetchImpl = fetch } = {}) {
  if (!enabled(env) || !PIN.test(String(pin))) return null;
  try {
    const hit = (await get(`${BASE}/search?format=jsonv2&limit=1&countrycodes=in&postalcode=${pin}`, fetchImpl))?.[0];
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  } catch (err) {
    console.warn(`[geocode] PIN search failed: ${err.message}`);
    return null;
  }
}

// An approximate point and PIN code for a place described in words, or null.
export async function findPlace(words, { city, state } = {}, { env = process.env, fetchImpl = fetch } = {}) {
  if (!enabled(env) || !String(words || '').trim()) return null;
  const q = [words, city, state, 'India'].filter(Boolean).join(', ').slice(0, 200);
  try {
    const list = await get(`${BASE}/search?format=jsonv2&addressdetails=1&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`, fetchImpl);
    const hit = list?.[0];
    if (!hit) return null;
    return { lat: Number(hit.lat), lng: Number(hit.lon), ...addressParts(hit.address) };
  } catch (err) {
    console.warn(`[geocode] search failed: ${err.message}`);
    return null;
  }
}

// Places matching what the citizen typed in the map's search box, nearest
// the city first: up to five { name, lat, lng }. Only the typed words and the
// city are sent.
export async function searchPlaces(words, { city, state, near } = {}, { env = process.env, fetchImpl = fetch } = {}) {
  const q = String(words || '').trim().slice(0, 120);
  if (!enabled(env) || q.length < 3) return [];
  const query = [q, city, state, 'India'].filter(Boolean).join(', ');
  // Prefer results inside about 25 km of the city centre (not a hard limit).
  const box = near ? `&viewbox=${near.lng - 0.25},${near.lat + 0.25},${near.lng + 0.25},${near.lat - 0.25}` : '';
  try {
    const list = await get(`${BASE}/search?format=jsonv2&limit=5&countrycodes=in${box}&q=${encodeURIComponent(query)}`, fetchImpl);
    return (list || []).map((h) => ({ name: String(h.display_name || '').split(', ').slice(0, 3).join(', '), lat: Number(h.lat), lng: Number(h.lon) }));
  } catch (err) {
    console.warn(`[geocode] place search failed: ${err.message}`);
    return [];
  }
}
