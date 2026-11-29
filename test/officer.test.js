// The officer's tools: the assessment (seriousness, genuineness signals),
// revealing the number to call (logged), notes with call outcomes, and
// closing with a reason. Also checks the citizen never sees any of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.js';
import { hashPassword } from '../server/auth.js';
import { rulesAssessment, assess } from '../server/assess.js';

delete process.env.ANTHROPIC_API_KEY;
delete process.env.GEMINI_API_KEY;
delete process.env.SARVAM_API_KEY;
delete process.env.UNDERSTANDING;

test('rules: a live wire is critical, a fresh vague report is low and needs a call', () => {
  const wire = rulesAssessment({ issue: 'wire', urgent: true, count: 1, location: { confirmed: true }, reporters: [{ words: ['current wire bidde ide road mele'], phone: '9876504417' }] });
  assert.equal(wire.level, 'critical');
  assert.ok(wire.score >= 9);
  const big = rulesAssessment({ issue: 'pothole', count: 6, size: 'large', since: { value: 3, unit: 'week' }, harm: { kind: 'accident' }, location: { confirmed: true }, reporters: [{ words: ['dodda gundi ide bike biddu hogtive'], phone: '9876504417', name: 'Ravi' }] });
  assert.equal(big.level, 'critical', 'pothole 5 + harm 2 + 6 people 2 + 3 weeks 1 + large 1');
  assert.equal(big.genuine, 'likely');
  const vague = rulesAssessment({ issue: 'other', count: 1, location: { confirmed: false }, reporters: [{ words: ['problem'] }] });
  assert.equal(vague.level, 'low');
  assert.equal(vague.genuine, 'doubtful');
});

test('AI assessment: can explain, but never lowers a danger below the rules', async () => {
  const realFetch = globalThis.fetch;
  process.env.SARVAM_API_KEY = 'test';
  let sent = '';
  globalThis.fetch = async (url, opts) => {
    sent = opts.body;
    const out = { level: 'low', score: 2, reasons: ['Looks minor'], genuine: 'likely', genuine_reasons: ['Specific place'], summary: 'A wire is on the road.', photo_shows: '', photo_matches: 'no_photo', action: 'Check later.' };
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(out) } }] }) };
  };
  try {
    const a = await assess({ issue: 'wire', urgent: true, count: 1, location: { confirmed: true }, photo: '/photos/x.jpg', reporters: [{ words: ['current wire bidde ide'], name: 'Ravi', phone: '9876504417' }] });
    assert.equal(a.by, 'sarvam');
    assert.equal(a.level, 'critical', 'the AI said low; a live wire stays critical');
    const drain = await assess({ issue: 'drain', count: 2, location: { confirmed: true }, reporters: [{ words: ['drain overflowing near the school'] }] });
    assert.equal(drain.score, rulesAssessment({ issue: 'drain', count: 2, location: { confirmed: true }, reporters: [{ words: ['x'] }] }).score - 2, 'the AI said 2/10; it may move the rules score by at most 2 down');
    assert.equal(a.summary, 'A wire is on the road.');
    assert.equal(a.photo.seen, false, 'Sarvam cannot see photos, so no photo verdict is claimed');
    assert.ok(!sent.includes('Ravi') && !sent.includes('9876504417'), 'no name or phone sent to the AI');
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.SARVAM_API_KEY;
  }
});

const PW = 'test-password-123';
async function withOfficer(fn) {
  const { server, store } = createApp({ dataDir: null, officers: [{ id: 'boss', name: 'Test boss', designation: 'Supervisor', all: true, passwordHash: hashPassword(PW) }] });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = await fetch(`${base}/api/officer/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'boss', password: PW }) });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const call = async (method, path, body) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json() };
  };
  try { await fn({ base, call, store }); } finally { server.close(); }
}

test('assessment, call, notes and closing, all internal to officers', async () => {
  await withOfficer(async ({ base, call, store }) => {
    const c = store.items[0];
    c.reporters[0].phone = '9876504417';

    const list = await call('GET', '/api/officer/complaints');
    assert.ok(list.body.items[0].rules.level, 'the list carries the rules assessment');
    assert.ok(list.body.closeReasons.includes('Citizen not responding'));

    const a = await call('GET', `/api/officer/complaints/${c.id}/assessment`);
    assert.equal(a.body.by, 'rules', 'no AI key: the rules assess');
    assert.ok(a.body.reasons.length && a.body.action);

    const phone = await call('POST', `/api/officer/complaints/${c.id}/phone`);
    assert.equal(phone.body.numbers[0].phone, '9876504417', 'the full number, to call');
    assert.equal(store.get(c.id).audit.at(-1).officer, 'boss', 'and the reveal is logged');

    const empty = await call('POST', `/api/officer/complaints/${c.id}/note`, {});
    assert.equal(empty.status, 400);
    await call('POST', `/api/officer/complaints/${c.id}/note`, { text: 'Called twice, no answer', outcome: 'no-response' });
    assert.equal(store.get(c.id).verification, 'no-response');

    const noReason = await call('POST', `/api/officer/complaints/${c.id}/status`, { status: 'Closed' });
    assert.equal(noReason.status, 400, 'closing needs a reason');
    const closed = await call('POST', `/api/officer/complaints/${c.id}/status`, { status: 'Closed', reason: 'Citizen not responding' });
    assert.equal(closed.body.status, 'Closed');
    assert.match(closed.body.history.at(-1).note, /Citizen not responding/);

    const citizen = await (await fetch(`${base}/api/complaints/${c.id}`)).json();
    for (const k of ['notes', 'audit', 'assessment', 'verification', 'reporters', 'phone']) assert.equal(citizen[k], undefined, `the citizen does not see ${k}`);
  });
});

test('sign-in forgives spaces around the password; the demo list shows only while demo accounts are on', async () => {
  const { createAuth, DEMO_PASSWORD } = await import('../server/auth.js');
  const officers = [{ id: 'ward45', name: 'Demo officer', ward: 'Malleshwaram', demo: true, passwordHash: hashPassword(DEMO_PASSWORD) }];
  const auth = createAuth({ officers });
  assert.equal(auth.login(' Ward45 ', ` ${DEMO_PASSWORD} `, 'a').officer.id, 'ward45', 'phone keyboards add spaces and capitals to the ID');
  assert.throws(() => auth.login('ward45', DEMO_PASSWORD.toUpperCase(), 'b'), /wrong/, 'the password itself is still exact');
  assert.deepEqual(auth.demo(), { accounts: [{ id: 'ward45', name: 'Demo officer' }], password: DEMO_PASSWORD });
  assert.deepEqual(createAuth({ officers: [{ ...officers[0], demo: false }] }).demo(), { accounts: [] }, 'real accounts are never listed');
});

test('assigning: the ward officer owns it by default; reassigning is logged and hidden from the citizen', async () => {
  const officers = [
    { id: 'ward45', name: 'AE Malleshwaram', ward: 'Malleshwaram', passwordHash: hashPassword('pw-ward45') },
    { id: 'ward99', name: 'AE Rajaji Nagar', ward: 'Rajaji Nagar', passwordHash: hashPassword('pw-ward99') },
    { id: 'boss', name: 'Supervisor', all: true, passwordHash: hashPassword('pw-boss') },
  ];
  const { server } = createApp({ dataDir: null, officers });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, cookie = '') => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json() };
  };
  try {
    const login = await fetch(`${base}/api/officer/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'ward45', password: 'pw-ward45' }) });
    const ward = login.headers.get('set-cookie').split(';')[0];
    const list = await call('GET', '/api/officer/complaints', null, ward);
    const c = list.body.items[0];
    assert.equal(c.owner.id, 'ward45', 'the ward officer owns it by default');
    assert.equal(c.owner.auto, true);
    const team = await call('GET', `/api/officer/complaints/${c.id}/team`, null, ward);
    assert.deepEqual(team.body.officers.map((o) => o.id).sort(), ['boss', 'ward45'], 'only officers who cover the place');
    const bad = await call('POST', `/api/officer/complaints/${c.id}/assign`, { to: 'ward99' }, ward);
    assert.equal(bad.status, 400, 'not to an officer of another ward');
    const ok = await call('POST', `/api/officer/complaints/${c.id}/assign`, { to: 'boss' }, ward);
    assert.equal(ok.body.assignedTo.id, 'boss');
    assert.match(ok.body.history.at(-1).note, /Assigned to Supervisor by AE Malleshwaram/);
    const pub = await call('GET', `/api/complaints/${c.id}`);
    assert.equal(pub.body.assignedTo, undefined, 'the citizen never sees who it is assigned to');
    assert.ok(!pub.body.history.some((h) => /Assigned/.test(h.note || '')));
  } finally {
    server.close();
  }
});
