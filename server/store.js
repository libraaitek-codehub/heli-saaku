// Complaints, kept in memory and saved to a JSON file. Duplicate reports of
// the same open problem within 50 m are merged, so the officer sees
// "6 people reported this" instead of six tickets.
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { ISSUES } from './catalog.js';
import { LANDMARKS, haversine, locationFromLandmark } from './places.js';
import { describe } from './form.js';

// Every new, merged or changed complaint is announced here; live.js passes it
// to officer screens and to the citizen's phone.
export const events = new EventEmitter();
events.setMaxListeners(200);

// Statuses that still need work; only these can take a merged report.
const OPEN = new Set(['Registered', 'In Progress', 'ReOpen']);
const MERGE_RADIUS_M = 50;

export class Store {
  // `dir` is where complaints.json lives (a Docker volume in production).
  // With no file yet (first start) or no dir (tests), ten sample complaints are
  // seeded so the officer screen is not empty. Numbers start at HS-10431.
  constructor(dir) {
    this.dir = dir;
    this.dbPath = dir ? path.join(dir, 'complaints.json') : null;
    this.items = [];
    this.next = 10431;
    if (this.dbPath && fs.existsSync(this.dbPath)) {
      const saved = JSON.parse(fs.readFileSync(this.dbPath, 'utf8'));
      this.items = saved.items || [];
      this.next = saved.next || this.next;
    } else {
      seed(this);
    }
  }

  // Write to a temporary file, then rename: a crash mid-write never leaves a
  // half-written complaints.json.
  save() {
    if (!this.dbPath) return;
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ next: this.next, items: this.items }, null, 1));
    fs.renameSync(tmp, this.dbPath);
  }

  // One complaint by its number (HS-…), or null.
  get(id) { return this.items.find((c) => c.id === id) || null; }

  // An open complaint about the same problem within 50 m, if any. Needs a map
  // point; places we could not match are never merged by guesswork.
  findDuplicate(d) {
    if (!d.location?.lat) return null;
    return this.items.find((c) => OPEN.has(c.status) && c.issue === d.issue && c.location?.lat
      && haversine(c.location, d.location) <= MERGE_RADIUS_M) || null;
  }

  // File a reviewed draft. Returns { complaint, merged }.
  file(d, at = new Date().toISOString()) {
    // Each reporter keeps their own details: several people can report one problem.
    const reporter = {
      at, words: d.words, lang: d.lang, phone: d.phone || null, consentAt: d.phone ? d.consentAt || null : null,
      name: d.name || null, gender: d.gender || null, relative: d.relative || null, senior: d.senior || null, exServiceman: d.exServiceman || null, home: d.home || null, earlier: d.earlier || null, extra: d.extra || [],
    };
    const dup = this.findDuplicate(d);
    if (dup) {
      dup.reporters.push(reporter);
      dup.count = dup.reporters.length;
      if (d.hazard) dup.urgent = true;
      if (d.photo && !dup.photo) dup.photo = d.photo;
      dup.history.push({ at, status: dup.status, note: `Another citizen reported this (${dup.count} in total)` });
      this.save();
      events.emit('complaint', { type: 'merged', complaint: dup });
      return { complaint: dup, merged: true };
    }
    const c = {
      id: `HS-${this.next++}`,
      createdAt: at,
      status: 'Registered',
      urgent: Boolean(d.hazard),
      issue: d.issue,
      category: d.category,
      subcategory: d.subcategory,
      description: describe(d, 'en'),
      descriptionLocal: d.lang !== 'en' ? describe(d, d.lang) : null,
      lang: d.lang,
      size: d.size || null,
      since: d.since || null,
      harm: d.harm || null,
      location: d.location,
      photo: d.photo || null,
      phone: d.phone || null,
      evidence: d.evidence || {},
      understoodBy: d.understoodBy || 'rules',
      region: d.region ? { id: d.region.id, name: d.region.name, state: d.region.state, district: d.region.district, city: d.region.city, forms: d.region.forms } : { id: 'bengaluru', name: 'Bengaluru (pilot wards)', state: 'Karnataka', district: 'Bengaluru Urban', forms: ['sahaaya', 'ipgrs', 'cpgrams'] },
      reporters: [reporter],
      count: 1,
      history: [{ at, status: 'Registered', note: 'Filed by voice' }],
    };
    this.items.push(c);
    this.save();
    events.emit('complaint', { type: 'new', complaint: c });
    return { complaint: c, merged: false };
  }

  setStatus(id, status, note = '') {
    const c = this.get(id);
    if (!c) return null;
    c.status = status;
    c.history.push({ at: new Date().toISOString(), status, note });
    this.save();
    events.emit('complaint', { type: 'status', complaint: c });
    return c;
  }

  // Give a complaint to an officer (`to` is { id, name, designation }), with
  // who did it; the history says so. Internal: never shown to the citizen.
  assign(id, to, by) {
    const c = this.get(id);
    if (!c) return null;
    const at = new Date().toISOString();
    c.assignedTo = { id: to.id, name: to.name, designation: to.designation || '', at, by: by.id };
    c.history.push({ at, status: c.status, note: `Assigned to ${to.name}${by.id !== to.id ? ` by ${by.name}` : ''}`, internal: true });
    this.save();
    events.emit('complaint', { type: 'assign', complaint: c });
    return c;
  }

  // An officer's note after checking a complaint (for example after calling
  // the citizen). Internal: never shown to the citizen. `outcome` (optional)
  // sets the verification: verified, not-genuine, no-response or called.
  addNote(id, note) {
    const c = this.get(id);
    if (!c) return null;
    c.notes = [...(c.notes || []), note];
    if (note.outcome && note.outcome !== 'called') c.verification = note.outcome;
    this.save();
    events.emit('complaint', { type: 'note', complaint: c });
    return c;
  }

  // Who looked at a citizen's phone number, and when (an internal audit trail).
  logAccess(id, entry) {
    const c = this.get(id);
    if (!c) return null;
    c.audit = [...(c.audit || []), entry];
    this.save();
    return c;
  }

  // Keep the latest assessment, so the AI is not asked again for every view.
  setAssessment(id, a) {
    const c = this.get(id);
    if (c) { c.assessment = a; this.save(); }
  }

  // Officer's order: urgent first, then most reporters, then oldest.
  officerList() {
    const rank = { Registered: 0, ReOpen: 0, 'In Progress': 1, Resolved: 2, Closed: 3 };
    return [...this.items].sort((a, b) => (b.urgent - a.urgent)
      || ((rank[a.status] ?? 4) - (rank[b.status] ?? 4))
      || (b.count - a.count)
      || a.createdAt.localeCompare(b.createdAt));
  }

  // A citizen's complaints, by the last 10 digits of their number ("My complaints").
  byPhone(phone) {
    const p = String(phone).replace(/\D/g, '').slice(-10);
    return this.items.filter((c) => c.reporters.some((r) => r.phone && r.phone.endsWith(p)));
  }
}

// ---------------------------------------------------------------- demo data
// Ten realistic sample complaints across the two pilot wards, some already
// merged (several reporters) and some in progress or resolved.
function seed(store) {
  const lm = (id) => LANDMARKS.find((l) => l.id === id);
  const days = (n) => new Date(Date.now() - n * 86400000).toISOString();
  const rows = [
    { issue: 'pothole', place: 'ganesha-busstop', count: 5, since: { value: 2, unit: 'week' }, size: 'large', harm: { kind: 'accident', vehicle: 'bike' }, ago: 9,
      words: ['Bus stop hatra dodda gundi ide, bike biddu hogtive'] },
    { issue: 'streetlight', place: 'mantri-mall', count: 2, since: { value: 4, unit: 'day' }, ago: 3, words: ['Sampige road nalli street light baralla'] },
    { issue: 'garbage', place: 'navrang', count: 3, since: { value: 1, unit: 'week' }, ago: 5, sub: 'Garbage vehicle not arrived', words: ['Kachra gaadi ek hafte se nahi aaya'] },
    { issue: 'drain', place: 'iskcon', count: 1, since: { value: 3, unit: 'day' }, ago: 2, words: ['The drain near ISKCON is overflowing onto the road'] },
    { issue: 'dog', place: 'rajajinagar-2nd-block', count: 2, since: { value: 2, unit: 'week' }, ago: 6, words: ['Stray dogs chasing children near the water tank'] },
    { issue: 'pothole', place: 'ganesha-market', count: 1, since: { value: 1, unit: 'month' }, size: 'small', ago: 20, status: 'In Progress', words: ['Market hatra chikka gundi'] },
    { issue: 'tree', place: 'kadu-malleshwara', count: 1, ago: 12, status: 'Resolved', words: ['Temple hatra mara bidde ide'] },
    { issue: 'water', place: 'rajajinagar-2nd-block', count: 4, since: { value: 3, unit: 'day' }, ago: 1, words: ['Paani teen din se nahi aa raha'] },
    { issue: 'streetlight', place: 'kadu-malleshwara', count: 1, since: { value: 10, unit: 'day' }, ago: 8, status: 'In Progress', words: ['15th cross light ಉರಿಯುತ್ತಿಲ್ಲ'] },
    { issue: 'garbage', place: 'ganesha-market', count: 2, since: { value: 5, unit: 'day' }, ago: 4, words: ['Market hinde kasa rashi bidde ide'] },
  ];
  for (const r of rows) {
    const issue = ISSUES[r.issue];
    const d = {
      issue: r.issue, category: issue.category, subcategory: r.sub || issue.subcategory,
      size: r.size || null, since: r.since || null, harm: r.harm || null,
      location: locationFromLandmark(lm(r.place)), words: r.words, lang: 'en', phone: null, photo: null,
    };
    const { complaint } = store.file(d, days(r.ago));
    for (let i = 1; i < r.count; i++) complaint.reporters.push({ at: days(r.ago - i * 0.5), words: r.words, lang: 'kn', phone: null });
    complaint.count = complaint.reporters.length;
    if (r.status) complaint.status = r.status, complaint.history.push({ at: days(Math.max(0, r.ago - 3)), status: r.status, note: 'Ward engineer update' });
  }
  store.save();
}

// The English name of a problem type (for logs and tests).
export const issueLabel = (id) => ISSUES[id]?.label.en || id;
