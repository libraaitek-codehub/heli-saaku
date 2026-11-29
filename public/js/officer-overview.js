// The officer's overview of their own area, beside the complaint they are
// reading: what needs attention now, open complaints by problem, the places
// most people report, and this week's numbers. Everything is worked out here
// from the complaints the officer can already see; nothing new is fetched.
// Each complaint named in it opens with one click.
import { ISSUE, esc } from './officer-util.js';

const DAY = 24 * 3600 * 1000;
const daysSince = (iso) => Math.floor((Date.now() - Date.parse(iso)) / DAY);
// When the complaint last changed (its newest history entry, or when it came in).
const lastUpdate = (c) => (c.history?.length ? c.history.at(-1).at : c.createdAt);
// "Resolved" or "Closed: …" in the history, within the last week.
const resolvedThisWeek = (c) => (c.history || []).some((h) => /^(Resolved|Closed)/.test(h.status) && Date.now() - Date.parse(h.at) < 7 * DAY);

// Why this open complaint needs the officer now, or null. The order of the
// checks is the order of importance.
function attention(c) {
  if (c.urgent) return { rank: 0, why: 'Danger reported' };
  if ((c.rules?.level === 'critical' || c.rules?.level === 'high') && c.status === 'Registered') return { rank: 1, why: `${c.rules.level === 'critical' ? 'Critical' : 'High'}, not started` };
  const idle = daysSince(lastUpdate(c));
  if (idle >= 7) return { rank: 2, why: `No update for ${idle} days` };
  if (c.count >= 3 && c.status === 'Registered') return { rank: 3, why: `${c.count} people, not started` };
  return null;
}

// Draw the overview into `box`. `isOpen` and `where` come from the dashboard,
// `onPick(id)` opens a complaint.
export function renderOverview(box, items, { isOpen, where, onPick, selected }) {
  if (!box) return;
  const open = items.filter(isOpen);

  // 1. Needs attention now: at most five, most important first.
  const todo = open.map((c) => ({ c, a: attention(c) })).filter((x) => x.a)
    .sort((x, y) => x.a.rank - y.a.rank || (y.c.rules?.score || 0) - (x.c.rules?.score || 0) || Date.parse(x.c.createdAt) - Date.parse(y.c.createdAt))
    .slice(0, 5);

  // 2. Open complaints by problem, with how many people reported them.
  const byIssue = {};
  for (const c of open) {
    const k = c.issue || 'other';
    byIssue[k] = byIssue[k] || { n: 0, people: 0 };
    byIssue[k].n += 1;
    byIssue[k].people += c.count || 1;
  }
  const issues = Object.entries(byIssue).sort((a, b) => b[1].n - a[1].n || b[1].people - a[1].people);
  const most = Math.max(1, ...issues.map(([, v]) => v.n));

  // 3. Hotspots: the places with the most people reporting (open complaints).
  const places = {};
  for (const c of open) {
    const k = where(c) || 'Place to check';
    places[k] = places[k] || { people: 0, list: [] };
    places[k].people += c.count || 1;
    places[k].list.push(c);
  }
  const hot = Object.entries(places).sort((a, b) => b[1].people - a[1].people).slice(0, 3);

  // 4. This week.
  const newWeek = items.filter((c) => Date.now() - Date.parse(c.createdAt) < 7 * DAY).length;
  const doneWeek = items.filter(resolvedThisWeek).length;
  const avgAge = open.length ? Math.round(open.reduce((n, c) => n + daysSince(c.createdAt), 0) / open.length) : 0;

  const item = (c, why, cls = '') => `<button type="button" class="ov-item ${cls}" data-pick="${esc(c.id)}" aria-current="${selected === c.id}">
      <span class="ov-why">${esc(why)}</span>
      <span class="ov-what">${esc(ISSUE[c.issue] || c.issue)} · ${esc(where(c))}</span>
      <span class="faint ov-id">${esc(c.id)} · ${daysSince(c.createdAt)} d old</span>
    </button>`;

  box.innerHTML = `
    <h2 class="ov-h">Your area at a glance</h2>
    <div class="ov-block">
      <span class="lbl">Needs attention now</span>
      ${todo.length ? todo.map(({ c, a }) => item(c, a.why, a.rank === 0 ? 'danger' : '')).join('') : '<p class="muted ov-empty">Nothing waiting. Well done.</p>'}
    </div>
    <div class="ov-block">
      <span class="lbl">Open, by problem</span>
      ${issues.length ? `<div class="ov-bars">${issues.map(([k, v]) => `<div class="ov-bar"><span>${esc(ISSUE[k] || k)}</span><span class="ov-track"><i style="width:${Math.round((v.n / most) * 100)}%"></i></span><b>${v.n}</b></div>`).join('')}</div>` : '<p class="muted ov-empty">No open complaints.</p>'}
    </div>
    <div class="ov-block">
      <span class="lbl">Hotspots</span>
      ${hot.length ? hot.map(([place, v]) => `<button type="button" class="ov-item" data-pick="${esc(v.list[0].id)}"><span class="ov-what">${esc(place)}</span><span class="faint ov-id">${v.people} ${v.people === 1 ? 'person' : 'people'} · ${v.list.length} complaint${v.list.length === 1 ? '' : 's'}</span></button>`).join('') : '<p class="muted ov-empty">None yet.</p>'}
    </div>
    <div class="ov-block">
      <span class="lbl">This week</span>
      <div class="ov-stats">
        <div><b>${newWeek}</b><span>new</span></div>
        <div><b>${doneWeek}</b><span>resolved</span></div>
        <div><b>${avgAge}</b><span>avg. days open</span></div>
      </div>
    </div>`;
  box.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => onPick(b.dataset.pick); });
}
