// Officer routes. Every one needs a sign-in, and a complaint outside the
// officer's own area is refused (403). Phone numbers are masked, except when
// an officer asks to call the citizen (that request is logged).
//
// Besides the list and the forms, the officer can:
//   - see an assessment: how serious, how credible, what the photo shows (assess.js)
//   - reveal the number to call the citizen and verify the report
//   - write a note after the call, with an outcome (verified, not genuine, no response)
//   - close a complaint with a reason (fixed, citizen not responding, not genuine…)
//   - assign it to an officer who covers that place (by default: the ward's officer)
import { canSee, officerView, defaultOwner } from '../auth.js';
import { formsFor, maskPhone } from '../form.js';
import { regionFor } from '../regions.js';
import { need, clip } from '../http.js';
import { assess, rulesAssessment } from '../assess.js';

// Where the officer files each form: the portal's own page opens in a new
// tab, and the officer pastes the copied fields. Nothing is sent automatically.
const PORTALS = {
  sahaaya: 'https://bbmp.sahaaya.in/',
  ipgrs: 'https://ipgrs.karnataka.gov.in/',
  cpgrams: 'https://pgportal.gov.in/',
};
// The statuses an officer may set, and why a complaint may be closed.
const STATUSES = ['Registered', 'In Progress', 'Resolved', 'Closed'];
export const CLOSE_REASONS = ['Fixed', 'Citizen not responding', 'Not genuine', 'Duplicate of another complaint', 'Not our department'];
// What a call to the citizen found.
const OUTCOMES = ['called', 'verified', 'not-genuine', 'no-response'];

// The assessment is worked out again only when something it depends on changes
// (the first number is the assessment version: raise it when assess.js changes).
const assessKey = (c) => JSON.stringify([2, c.count, c.photo, c.status, c.reporters.map((r) => (r.extra || []).length)]);

// A complaint with every phone number masked (•••• •• 4417).
const masked = (c) => ({
  ...c,
  phone: c.phone ? maskPhone(c.phone) : null,
  reporters: c.reporters.map((r) => ({ ...r, phone: r.phone ? maskPhone(r.phone) : null })),
});

// The routes. `officerOf` is the signed-in officer (or 401); `inMyArea`
// loads a complaint and refuses (403) one outside the officer's area.
export function officerRoutes({ store, auth, photoDir }) {
  const officerOf = (req) => need(auth.officer(req), 401, 'Please sign in');
  const inMyArea = (req, id) => {
    const o = officerOf(req);
    const c = need(store.get(id), 404, 'No complaint with that number');
    need(canSee(o, c), 403, 'This complaint is not in your area');
    return c;
  };

  return [
    ['POST', /^\/api\/officer\/login$/, (body, _, __, req) => auth.login(clip(body.id, 60), clip(body.password, 200), req.socket.remoteAddress)],
    ['GET', /^\/api\/officer\/demo$/, () => auth.demo()],
    ['POST', /^\/api\/officer\/logout$/, (_, __, ___, req) => ({ ok: true, setCookie: auth.logout(req) })],
    ['GET', /^\/api\/officer\/me$/, (_, __, ___, req) => ({ officer: officerView(officerOf(req)) })],

    ['GET', /^\/api\/officer\/complaints$/, (_, __, ___, req) => {
      const o = officerOf(req);
      // Each with the instant rules assessment, so the list can show how serious it is.
      const team = auth.team();
      return { items: store.officerList().filter((c) => canSee(o, c)).map((c) => ({ ...masked(c), rules: rulesAssessment(c), owner: c.assignedTo || defaultOwner(c, team) })), closeReasons: CLOSE_REASONS };
    }],

    ['GET', /^\/api\/officer\/complaints\/(HS-\d+)\/forms$/, (_, [, id], __, req) => {
      const c = inMyArea(req, id);
      // The forms are filled for the first reporter who gave their details
      // (on a merged complaint, earlier reporters may not have).
      const r = c.reporters.find((x) => x.name) || c.reporters[0] || {};
      const d = { ...c, words: r.words || [], lang: c.lang, name: r.name, gender: r.gender, relative: r.relative, senior: r.senior, exServiceman: r.exServiceman, home: r.home, earlier: r.earlier, extra: r.extra || [], phone: r.phone || c.phone };
      const region = c.region ? { ...regionFor(c.region.id), ...c.region } : regionFor('bengaluru');
      return Object.fromEntries(formsFor(d, region).map((f) => [f.id, { name: f.name, fields: f.fields, portal: PORTALS[f.id] || null }]));
    }],

    // A status change. Closing needs a reason, which the citizen also hears.
    ['POST', /^\/api\/officer\/complaints\/(HS-\d+)\/status$/, (body, [, id], __, req) => {
      inMyArea(req, id);
      need(STATUSES.includes(body.status), 400, 'Unknown status');
      if (body.status === 'Closed') {
        need(CLOSE_REASONS.includes(body.reason), 400, 'Choose why it is closed');
        return store.setStatus(id, 'Closed', `Closed: ${body.reason}`);
      }
      return store.setStatus(id, body.status, clip(body.note, 300));
    }],

    // How serious and how credible, with the photo looked at when an AI can.
    // Cached on the complaint; ?refresh=1 asks again.
    ['GET', /^\/api\/officer\/complaints\/(HS-\d+)\/assessment$/, async (_, [, id], url, req) => {
      const c = inMyArea(req, id);
      if (c.assessment?.key === assessKey(c) && url.searchParams.get('refresh') !== '1') return c.assessment;
      const a = { ...(await assess(c, { photoDir })), key: assessKey(c), at: new Date().toISOString() };
      store.setAssessment(id, a);
      return a;
    }],

    // The full number(s), to call the citizen and verify. Logged: who and when.
    ['POST', /^\/api\/officer\/complaints\/(HS-\d+)\/phone$/, (_, [, id], __, req) => {
      const o = officerOf(req);
      const c = inMyArea(req, id);
      const numbers = c.reporters.filter((r) => r.phone).map((r) => ({ name: r.name || 'Name not given', phone: r.phone }));
      store.logAccess(id, { at: new Date().toISOString(), officer: o.id, action: 'viewed phone numbers' });
      return { numbers };
    }],

    // The officers this complaint can be given to: everyone who covers its place.
    ['GET', /^\/api\/officer\/complaints\/(HS-\d+)\/team$/, (_, [, id], __, req) => {
      const c = inMyArea(req, id);
      return { officers: auth.team().filter((t) => canSee(t._o, c)).map(({ _o, ...v }) => v) };
    }],

    // Assign it. Only to an officer who may see it; recorded in the history.
    ['POST', /^\/api\/officer\/complaints\/(HS-\d+)\/assign$/, (body, [, id], __, req) => {
      const o = officerOf(req);
      const c = inMyArea(req, id);
      const to = need(auth.team().find((t) => t.id === body.to), 400, 'Unknown officer');
      need(canSee(to._o, c), 400, 'That officer does not cover this place');
      const { _o, ...view } = to;
      return masked(store.assign(id, view, o));
    }],

    // A note after checking: what the officer found, and the call's outcome.
    ['POST', /^\/api\/officer\/complaints\/(HS-\d+)\/note$/, (body, [, id], __, req) => {
      const o = officerOf(req);
      inMyArea(req, id);
      const text = clip(body.text, 1000).trim();
      const outcome = OUTCOMES.includes(body.outcome) ? body.outcome : null;
      need(text || outcome, 400, 'Write a note or choose what the call found');
      return masked(store.addNote(id, { at: new Date().toISOString(), officer: o.id, officerName: o.name, text, outcome }));
    }],
  ];
}
