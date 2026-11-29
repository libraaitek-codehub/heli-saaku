// Officer sign-in. Each officer account covers one area:
//   { ward: 'Malleshwaram' }  -> only that ward's complaints
//   { zone: 'West' }          -> every ward in the zone, plus places to check
//   { all: true }             -> everything (city or state supervisor)
// Accounts live in a JSON file (OFFICERS_FILE, default data/officers.json)
// with scrypt password hashes; add one with `npm run officer:add`.
// Sessions are random tokens in an HttpOnly, SameSite=Strict cookie.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Settings: where accounts live, the cookie name, how long a sign-in lasts,
// and how many wrong passwords pause sign-in.
const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_OFFICERS_FILE = path.join(ROOT, '..', 'data', 'officers.json');
const COOKIE = 'hs_officer';
const SESSION_MS = 8 * 3600 * 1000; // one working day
const MAX_FAILS = 5; // per officer ID and per address, in 15 minutes
const FAIL_WINDOW_MS = 15 * 60 * 1000;

// A scrypt hash with a random salt, stored as "scrypt$salt$hash". Slow on
// purpose, so a stolen file cannot be guessed quickly.
export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `scrypt$${salt}$${scryptSync(String(password), salt, 32).toString('hex')}`;
}

// Compare in constant time (timingSafeEqual), so timing reveals nothing.
function checkPassword(password, stored) {
  const [kind, salt, hex] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !salt || !hex) return false;
  const want = Buffer.from(hex, 'hex');
  const got = scryptSync(String(password), salt, want.length);
  return timingSafeEqual(want, got);
}

// Read the accounts file. A missing file means no officers (nobody can sign in).
export function loadOfficers(file = process.env.OFFICERS_FILE || DEFAULT_OFFICERS_FILE) {
  try {
    const list = JSON.parse(fs.readFileSync(file, 'utf8')).officers || [];
    // Demo accounts can be switched off for a real deployment.
    return process.env.OFFICER_DEMO === 'off' ? list.filter((o) => !o.demo) : list;
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[auth] could not read officers: ${err.message}`);
    return [];
  }
}

// What the officer may see: a public description, never the hash.
export const officerView = (o) => ({ id: o.id, name: o.name, designation: o.designation, ward: o.ward || null, wardNo: o.wardNo || null, zone: o.zone || null, all: Boolean(o.all) });

// May officer `o` see complaint `c`? Ward officers: their ward only. Zone
// officers: their zone, plus Bengaluru places not yet matched to a ward
// (someone has to check those). Supervisors: everything.
export function canSee(o, c) {
  if (!o || !c) return false;
  if (o.all) return true;
  const inCity = !c.region || c.region.id === 'bengaluru';
  if (o.ward) return inCity && c.location?.ward === o.ward;
  if (o.zone) return inCity && (c.location?.zone === o.zone || !c.location?.ward);
  return false;
}

// The sign-in service: login, logout, and "who is this request from?".
// Sessions are kept in memory, so a server restart signs everyone out.
export function createAuth({ officers = loadOfficers() } = {}) {
  const sessions = new Map(); // token -> { id, until }
  const fails = new Map(); // key -> [times]

  const recent = (key) => (fails.get(key) || []).filter((t) => Date.now() - t < FAIL_WINDOW_MS);
  const blocked = (keys) => keys.some((k) => recent(k).length >= MAX_FAILS);
  const fail = (keys) => { for (const k of keys) fails.set(k, [...recent(k), Date.now()]); };

  function cookie(token, maxAge) {
    return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
  }

  function tokenOf(req) {
    const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`).exec(req.headers.cookie || '');
    return m ? m[1] : null;
  }

  return {
    // Returns { officer, setCookie } or throws a status error.
    login(id, password, address = '') {
      const key = String(id || '').trim().toLowerCase();
      const keys = [`id:${key}`, `ip:${address}`];
      if (blocked(keys)) throw Object.assign(new Error('Too many tries. Wait 15 minutes and try again.'), { status: 429 });
      const o = officers.find((x) => x.id.toLowerCase() === key);
      // Check a hash even for unknown IDs, so timing does not reveal which IDs exist.
      const ok = checkPassword(password, o?.passwordHash || hashPassword('x', '00'));
      if (!o || !ok) { fail(keys); throw Object.assign(new Error('Officer ID or password is wrong'), { status: 401 }); }
      const token = randomBytes(32).toString('hex');
      sessions.set(token, { id: o.id, until: Date.now() + SESSION_MS });
      return { officer: officerView(o), setCookie: cookie(token, SESSION_MS / 1000) };
    },
    logout(req) {
      const t = tokenOf(req);
      if (t) sessions.delete(t);
      return cookie('', 0);
    },
    // The signed-in officer for this request, or null.
    officer(req) {
      const t = tokenOf(req);
      const s = t && sessions.get(t);
      if (!s) return null;
      if (s.until < Date.now()) { sessions.delete(t); return null; }
      return officers.find((o) => o.id === s.id) || null;
    },
  };
}
