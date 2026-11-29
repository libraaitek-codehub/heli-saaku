// Officer dashboard: sign in, then only your own area's complaints, on a map
// and in a list (urgent first, duplicates merged). Each complaint has the
// place with directions, the government forms ready to copy with a link to
// the portal, and one tap to update the citizen (who hears it).
import { initMap, drawMap, focusOnMap } from './js/officer-map.js';
import { renderDetail } from './js/officer-detail.js';
import { renderOverview } from './js/officer-overview.js';
import { renderTable } from './js/officer-table.js';
import { ISSUE, esc } from './js/officer-util.js';

// Shorthand for document.getElementById.
const $ = (id) => document.getElementById(id);
// The filter buttons above the list.
const FILTERS = [['all', 'All'], ['urgent', 'Urgent'], ['open', 'Open'], ['done', 'Resolved']];

// Dashboard state: the officer's complaints, the open one, the filter, the
// live-update stream, whether the map loaded, and ids that arrived just now
// (highlighted until opened).
let items = [];
let closeReasons = [];
let selected = null;
let filter = 'all';
let events = null;
let mapReady = false;
const fresh = new Set();
// The signed-in officer; which view is showing ('map' or 'table'); the
// complaint open in the side panel (from the table), if any.
let me = null;
let viewMode = 'map';
let drawerId = null;
try { if (localStorage.getItem('hs-officer-view') === 'table') viewMode = 'table'; } catch { /* private mode: map view */ }

// Fetch with the sign-in cookie. A 401 (signed out, or the 8-hour session
// ended) goes back to the sign-in form.
const api = async (url, opts) => {
  const res = await fetch(url, { credentials: 'same-origin', ...opts });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) { showSignIn(); throw new Error('signed out'); }
  if (!res.ok) throw new Error(body.error || 'Something went wrong');
  return body;
};
// POST JSON with the sign-in cookie.
const post = (url, data) => api(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data || {}) });

// ---------------------------------------------------------------- sign-in
function showSignIn() {
  events?.close();
  events = null;
  $('dash').classList.add('hidden');
  $('live').classList.add('hidden');
  $('signin').classList.remove('hidden');
  document.title = 'Officer sign-in · Heli Saaku';
  $('o-id').focus();
}

// "Show password", so a typing mistake can be seen.
$('o-show').onchange = (e) => { $('o-pw').type = e.target.checked ? 'text' : 'password'; };

// While the demo accounts are on, the sign-in page lists them: one tap fills
// the ID and the password.
fetch('/api/officer/demo').then((r) => r.json()).then(({ accounts = [], password }) => {
  if (!accounts.length) return;
  $('demo-pw').textContent = password;
  for (const a of accounts) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill';
    b.textContent = a.id;
    b.title = a.name;
    b.onclick = () => { $('o-id').value = a.id; $('o-pw').value = password; $('signin-btn').focus(); };
    $('demo-ids').append(b);
  }
  $('demo-hint').classList.remove('hidden');
}).catch(() => {});

$('signin-form').onsubmit = async (e) => {
  e.preventDefault();
  const err = $('signin-err');
  err.classList.add('hidden');
  $('signin-btn').disabled = true;
  try {
    const res = await fetch('/api/officer/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: $('o-id').value, password: $('o-pw').value }) });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    $('o-pw').value = '';
    await enter(body.officer);
  } catch (ex) {
    err.textContent = ex.message || 'Could not sign in';
    err.classList.remove('hidden');
  } finally {
    $('signin-btn').disabled = false;
  }
};

$('signout').onclick = async () => {
  await post('/api/officer/logout').catch(() => {});
  items = [];
  selected = null;
  showSignIn();
};

// Signed in: show who and which area, load the map and the complaints, and
// start live updates.
async function enter(o) {
  me = o;
  $('signin').classList.add('hidden');
  $('dash').classList.remove('hidden');
  $('who-area').textContent = o.ward ? `Ward ${o.wardNo || ''}`.trim() : o.zone ? 'Zone' : 'All areas';
  $('who-name').textContent = o.ward || (o.zone ? `${o.zone} zone` : 'Every ward and region');
  $('who-role').textContent = `${o.name} · ${o.designation}`;
  document.title = `${o.ward || o.zone || 'All areas'} · Officer dashboard · Heli Saaku`;
  if (!mapReady) mapReady = await initMap($('map'), $('map-note'));
  setView(viewMode);
  await load();
  listen();
}

// ---------------------------------------------------------------- data
async function load() {
  const data = await api('/api/officer/complaints');
  items = data.items;
  closeReasons = data.closeReasons || [];
  render();
  if (drawerId) showDrawer();
}

// ---------------------------------------------------------------- views
// "Map & list" (the map, the list and one complaint) or "Table" (every
// complaint in one table). The choice is remembered on this device.
function setView(mode) {
  viewMode = mode;
  try { localStorage.setItem('hs-officer-view', mode); } catch { /* not saved */ }
  document.querySelectorAll('[data-view-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.viewMode === mode)));
  $('tableview').classList.toggle('hidden', mode !== 'table');
  document.querySelector('.mapbox').classList.toggle('hidden', mode === 'table');
  document.querySelector('.cols').classList.toggle('hidden', mode === 'table');
  if (mode === 'map') invalidateMapSize();
  if (items.length) render();
}
document.querySelectorAll('[data-view-mode]').forEach((b) => { b.onclick = () => setView(b.dataset.viewMode); });
// Leaflet must re-measure a map that was hidden.
const invalidateMapSize = () => setTimeout(() => window.dispatchEvent(new Event('resize')), 50);

// The side panel: the complete complaint (place, assessment, verification,
// forms, history, status and assignment), opened from the table.
function openDrawer(id) {
  drawerId = id;
  $('drawer').classList.remove('hidden');
  document.body.classList.add('noscroll');
  showDrawer();
  if (viewMode === 'table') render();
  $('drawer').querySelector('.drawer-head .pill').focus();
}
function showDrawer() {
  const c = items.find((x) => x.id === drawerId);
  if (!c) { closeDrawer(); return; }
  renderDetail($('drawer-body'), c, { api, post, isCurrent: (id) => id === drawerId, onChanged: load, closeReasons, me });
}
function closeDrawer() {
  const was = drawerId;
  drawerId = null;
  $('drawer').classList.add('hidden');
  document.body.classList.remove('noscroll');
  if (viewMode === 'table') render();
  document.querySelector(`[data-view="${was}"]`)?.focus();
}
document.querySelectorAll('[data-close-drawer]').forEach((b) => { b.onclick = closeDrawer; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawerId) closeDrawer(); });

// Live updates: reload the list whenever a complaint in this area is new,
// merged or changed (by another officer or a citizen).
function listen() {
  events?.close();
  events = new EventSource('/api/events');
  events.onopen = () => { $('live').textContent = 'LIVE'; $('live').classList.remove('hidden'); };
  events.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === 'new' || m.type === 'merged') fresh.add(m.id); load().catch(() => {}); };
  events.onerror = () => { $('live').textContent = 'RECONNECTING'; };
}

// Still needs work?
const isOpen = (c) => c.status === 'Registered' || c.status === 'In Progress' || c.status === 'ReOpen';
// "3 h ago", "2 days ago".
const ago = (iso) => {
  const h = Math.round((Date.now() - new Date(iso)) / 3600000);
  return h < 1 ? 'just now' : h < 24 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};
// The place in a few words, for the list and the map.
// A GPS or map point has no words of its own: the street and area stand in.
const en = (v) => (typeof v === 'string' ? v : v?.en || '');
const where = (c) => {
  const l = c.location || {};
  if (l.landmark) return en(l.landmark);
  if (l.gps || l.spoken === 'Location from phone GPS') return [en(l.street), en(l.wardName)].filter(Boolean).join(', ') || 'Map point (GPS)';
  return l.spoken || c.region?.city || 'Place to check';
};
// Open a complaint (from the list or a map dot).
const pick = (id) => { selected = id; fresh.delete(id); render(); focusOnMap(id); };

// Redraw the counts, filters, list and map, then the open complaint.
function render() {
  $('st-urgent').textContent = items.filter((c) => c.urgent && isOpen(c)).length;
  $('st-open').textContent = items.filter(isOpen).length;
  $('st-merged').textContent = items.reduce((n, c) => n + (c.count - 1), 0);
  $('st-done').textContent = items.filter((c) => !isOpen(c)).length;

  $('filters').innerHTML = '';
  for (const [k, label] of FILTERS) {
    const b = document.createElement('button');
    b.className = 'pill';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(filter === k));
    b.onclick = () => { filter = k; render(); };
    $('filters').append(b);
  }

  const shown = items.filter((c) => filter === 'all' || (filter === 'urgent' && c.urgent) || (filter === 'open' && isOpen(c)) || (filter === 'done' && !isOpen(c)));
  $('list').innerHTML = shown.length ? '' : '<p class="muted">No complaints here.</p>';
  for (const c of shown) {
    const b = document.createElement('button');
    b.className = `row${c.urgent && isOpen(c) ? ' urgent' : ''}${fresh.has(c.id) ? ' new' : ''}`;
    b.setAttribute('aria-current', String(selected === c.id));
    b.innerHTML = `<span class="t">${c.urgent ? 'URGENT · ' : ''}${esc(ISSUE[c.issue] || c.issue)} · ${esc(c.location?.ward || c.region?.city || 'Place to check')} <i class="sevdot sev-${esc(c.rules?.level)}" title="Seriousness: ${esc(c.rules?.level)} ${esc(c.rules?.score)}/10"></i></span>
      <span class="status ${c.status.replace(' ', '-')}">${esc(c.status)}</span>
      <span class="muted" style="font-size:13px">${c.id} · ${ago(c.createdAt)} · ${esc(where(c))}</span>
      <span class="count">${c.count > 1 ? `${c.count} people` : ''}</span>`;
    b.onclick = () => pick(c.id);
    $('list').append(b);
  }
  if (!shown.some((c) => c.id === selected)) selected = shown[0]?.id || null;
  if (viewMode === 'table') {
    renderTable($('tableview'), items, { isOpen, where, me, onView: openDrawer, viewing: drawerId });
    return;
  }
  renderOverview($('overview'), items, { isOpen, where, onPick: pick, selected });
  drawMap(shown, { selected, isOpen, label: (c) => `${ISSUE[c.issue] || c.issue} · ${where(c)}`, onPick: pick, note: $('map-note') });
  showDetail();
}

// Draw the open complaint (js/officer-detail.js).
function showDetail() {
  renderDetail($('detail'), items.find((x) => x.id === selected), { api, post, isCurrent: (id) => id === selected, onChanged: load, closeReasons, me });
}

// Already signed in (cookie)? Go straight to the dashboard.
fetch('/api/officer/me', { credentials: 'same-origin' })
  .then((r) => (r.ok ? r.json() : null))
  .then((b) => (b ? enter(b.officer) : showSignIn()))
  .catch(showSignIn);
