// The HTTP API end to end: a real server on a random port, real requests.
// Covers consent for phone numbers, the pages being served, and officer
// sign-in (no access without it, own ward only, lockout after wrong passwords).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.js';
import { hashPassword } from '../server/auth.js';

delete process.env.ANTHROPIC_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.SARVAM_API_KEY;
delete process.env.UNDERSTANDING;

const PW = 'test-password-123';
const OFFICERS = [
  { id: 'ward45', name: 'Test', designation: 'AE', ward: 'Malleshwaram', wardNo: '45', passwordHash: hashPassword(PW) },
  { id: 'boss', name: 'Test', designation: 'Supervisor', all: true, passwordHash: hashPassword(PW) },
];

async function withServer(fn) {
  const { server, sessions } = createApp({ dataDir: null, officers: OFFICERS });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, body) => (await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  try { await fn({ base, post, sessions }); } finally { server.close(); }
}

test('a mobile number is kept only with consent, and the time of consent is recorded', async () => {
  await withServer(async ({ post, sessions }) => {
    const without = await post('/api/session', { lang: 'en', phone: '9876504417' });
    assert.equal(sessions.get(without.sessionId).phone, null, 'no consent: the number is dropped');

    const withConsent = await post('/api/session', { lang: 'en', phone: '9876504417', consent: true });
    const s = sessions.get(withConsent.sessionId);
    assert.equal(s.phone, '9876504417');
    assert.ok(Date.parse(s.consentAt) > 0);
  });
});

test('the terms page and the main pages are served', async () => {
  await withServer(async ({ base }) => {
    for (const path of ['/', '/report', '/officer', '/terms', '/embed.js']) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200, path);
    }
    const terms = await (await fetch(`${base}/terms`)).text();
    assert.match(terms, /Digital Personal Data Protection Act, 2023/);
  });
});

test('officer pages need a sign-in, and an officer sees only their own ward', async () => {
  await withServer(async ({ base }) => {
    const get = (path, cookie) => fetch(base + path, { headers: cookie ? { cookie } : {} });
    assert.equal((await get('/api/officer/complaints')).status, 401, 'no sign-in, no list');
    assert.equal((await get('/api/events')).status, 401, 'no sign-in, no live feed of all complaints');

    const bad = await fetch(`${base}/api/officer/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'ward45', password: 'wrong' }) });
    assert.equal(bad.status, 401);

    const signIn = async (id) => {
      const res = await fetch(`${base}/api/officer/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, password: PW }) });
      assert.equal(res.status, 200);
      const cookie = res.headers.get('set-cookie');
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /SameSite=Strict/);
      assert.ok(!JSON.stringify(await res.json()).includes('passwordHash'), 'the hash never leaves the server');
      return cookie.split(';')[0];
    };

    const ward = await signIn('ward45');
    const mine = (await (await get('/api/officer/complaints', ward)).json()).items;
    assert.ok(mine.length > 0);
    assert.ok(mine.every((c) => c.location.ward === 'Malleshwaram'), 'only Malleshwaram');

    const all = (await (await get('/api/officer/complaints', await signIn('boss'))).json()).items;
    const other = all.find((c) => c.location?.ward === 'Rajaji Nagar');
    assert.ok(other && all.length > mine.length);
    assert.equal((await get(`/api/officer/complaints/${other.id}/forms`, ward)).status, 403, 'another ward\'s forms are refused');
    const blocked = await fetch(`${base}/api/officer/complaints/${other.id}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: ward }, body: JSON.stringify({ status: 'Resolved' }) });
    assert.equal(blocked.status, 403, 'and so is changing its status');

    const forms = await (await get(`/api/officer/complaints/${mine[0].id}/forms`, ward)).json();
    assert.match(forms.cpgrams.portal, /^https:\/\/pgportal\.gov\.in/);

    await fetch(`${base}/api/officer/logout`, { method: 'POST', headers: { cookie: ward } });
    assert.equal((await get('/api/officer/complaints', ward)).status, 401, 'signed out');
  });
});

test('sign-in stops after five wrong passwords', async () => {
  await withServer(async ({ base }) => {
    const tryOnce = (password) => fetch(`${base}/api/officer/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'ward45', password }) });
    for (let i = 0; i < 5; i++) assert.equal((await tryOnce('wrong')).status, 401);
    assert.equal((await tryOnce(PW)).status, 429, 'even the right password waits');
  });
});
