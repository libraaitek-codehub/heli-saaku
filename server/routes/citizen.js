// Citizen routes: the conversation, photos, and tracking complaints.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { startSession, step, editField, reviewPayload } from '../engine.js';
import { LANGS } from '../i18n.js';
import { REGIONS } from '../regions.js';
import { need, clip, cleanPhone, validGps } from '../http.js';
import { WARDS, matchPlace } from '../places.js';
import { pick } from '../i18n.js';
import { searchPlaces, placeFromPoint } from '../geocode.js';

// Statuses that still need work (for the home page counts).
const OPEN = new Set(['Registered', 'In Progress', 'ReOpen']);

// What a citizen may see: no reporters' details, and none of the officer's
// internal notes, assessment, verification, assignment or access log (and no
// internal history lines, such as "Assigned to …").
export function publicView(c) {
  const { reporters, phone, notes, audit, assessment, verification, assignedTo, ...rest } = c;
  return { ...rest, history: (c.history || []).filter((h) => !h.internal), count: c.count };
}

// The routes, as [method, path pattern, handler]. Each handler gets
// (body, path match, url, req) and returns the reply.
export function citizenRoutes({ store, sessions, photoDir }) {
  const conversation = (id) => need(sessions.get(id), 404, 'Conversation not found. Please start again.');

  function savePhoto(dataUrl) {
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
    need(m, 400, 'Photo must be a JPEG, PNG or WebP image');
    const buf = Buffer.from(m[2], 'base64');
    need(buf.length <= 2.5 * 1024 * 1024, 413, 'Photo is too large');
    fs.mkdirSync(photoDir, { recursive: true });
    const name = `${randomUUID()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fs.writeFileSync(path.join(photoDir, name), buf);
    return `/photos/${name}`;
  }

  return [
    ['POST', /^\/api\/session$/, (body) => {
      // A number is kept only with explicit consent (see /terms).
      const phone = body.consent === true ? cleanPhone(body.phone) : null;
      const { session, reply } = startSession({
        lang: LANGS[body.lang] ? body.lang : 'en',
        phone,
        consentAt: phone ? new Date().toISOString() : null,
        region: REGIONS[body.region] ? body.region : 'bengaluru',
        state: body.state,
        city: body.city,
      });
      session.store = store;
      sessions.set(session.id, session);
      return { sessionId: session.id, ...reply };
    }],

    ['POST', /^\/api\/session\/([\w-]+)\/say$/, async (body, [, id]) => {
      const s = conversation(id);
      const input = { text: clip(body.text, 600), choice: body.choice, gps: validGps(body.gps), file: body.file === true };
      if (body.photo) input.photo = savePhoto(body.photo);
      return step(s, input);
    }],

    ['POST', /^\/api\/session\/([\w-]+)\/field$/, (body, [, id]) => {
      const s = conversation(id);
      if (body.key === 'photo' && body.photo) {
        s.draft.photo = savePhoto(body.photo);
        return { state: s.state, review: reviewPayload(s), changed: ['photo'], say: '' };
      }
      return editField(s, String(body.key || ''), clip(body.value, 600));
    }],

    ['GET', /^\/api\/stats$/, () => ({
      complaints: store.items.length,
      voices: store.items.reduce((n, c) => n + c.count, 0),
      open: store.items.filter((c) => OPEN.has(c.status)).length,
      resolved: store.items.filter((c) => !OPEN.has(c.status)).length,
    })],

    ['GET', /^\/api\/complaints\/(HS-\d+)$/, (_, [, id]) => publicView(need(store.get(id), 404, 'No complaint with that number'))],

    // The map picker's search box: our own landmarks first (instant, offline),
    // then OpenStreetMap places in the city.
    ['GET', /^\/api\/places$/, async (_, __, url) => {
      const q = clip(url.searchParams.get('q') || '', 120);
      const lang = url.searchParams.get('lang') in LANGS ? url.searchParams.get('lang') : 'en';
      const region = REGIONS[url.searchParams.get('region')] || REGIONS.bengaluru;
      const ours = region.places ? matchPlace(q).matches.map((l) => ({ name: `${pick(l.name, lang)}, ${pick(l.street, lang)}, ${pick(WARDS[l.ward].name, lang)}`, lat: l.lat, lng: l.lng })) : [];
      const near = region.places ? { lat: 12.9716, lng: 77.5946 } : null;
      const more = await searchPlaces(q, { city: region.city, state: region.state, near });
      return { items: [...ours, ...more].slice(0, 6) };
    }],

    // The address at the pin, shown under the map as it moves ("100 Feet Road, Indiranagar").
    ['GET', /^\/api\/place-at$/, async (_, __, url) => {
      const p = { lat: Number(url.searchParams.get('lat')), lng: Number(url.searchParams.get('lng')) };
      need(validGps(p), 400, 'A map point is needed');
      const parts = await placeFromPoint(p.lat, p.lng);
      return { name: parts ? [parts.street, parts.area].filter(Boolean).join(', ') : '' };
    }],

    ['GET', /^\/api\/my-complaints$/, (_, __, url) => {
      const phone = cleanPhone(url.searchParams.get('phone'));
      return { items: phone ? store.byPhone(phone).map(publicView) : [] };
    }],
  ];
}
