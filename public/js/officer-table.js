// The table view: every complaint in the officer's area in one table, solved
// or not, with who it is assigned to. Search, filter (status, problem, mine),
// sort by any column, and download what is shown as a CSV file for a report.
// "View" opens the complete complaint in a side panel (officer.js).
import { ISSUE, esc } from './officer-util.js';

// The table's own settings; they stay while the officer works.
const state = { q: '', status: 'all', issue: 'all', owner: 'all', sort: 'reported', dir: -1 };

const SEV_ORDER = { critical: 4, high: 3, medium: 2, low: 1 };
const lastUpdate = (c) => (c.history?.length ? c.history.at(-1).at : c.createdAt);
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const daysOld = (iso) => Math.floor((Date.now() - Date.parse(iso)) / 86400000);
const ownerName = (c) => (c.owner ? c.owner.name : 'Nobody');

// The columns: header, how to sort, and the cell (HTML). `where` is the
// dashboard's short place text.
function columns(where) {
  return [
    { key: 'id', head: 'No.', sort: (c) => c.id, cell: (c) => `<b>${esc(c.id)}</b>` },
    { key: 'issue', head: 'Problem', sort: (c) => ISSUE[c.issue] || c.issue, cell: (c) => `${c.urgent ? '<span class="tag warn sm">Danger</span> ' : ''}${esc(ISSUE[c.issue] || c.issue)}` },
    { key: 'place', head: 'Place', sort: where, cell: (c) => `<span class="t-place">${esc(where(c))}</span>` },
    { key: 'ward', head: 'Ward', sort: (c) => c.location?.ward || '', cell: (c) => esc(c.location?.ward || c.region?.city || '—') },
    { key: 'reported', head: 'Reported', sort: (c) => Date.parse(c.createdAt), cell: (c) => `${fmtDate(c.createdAt)}<span class="faint t-sub">${daysOld(c.createdAt)} d ago</span>` },
    { key: 'people', head: 'People', sort: (c) => c.count || 1, cell: (c) => String(c.count || 1) },
    { key: 'sev', head: 'Seriousness', sort: (c) => (SEV_ORDER[c.rules?.level] || 0) * 100 + (c.rules?.score || 0), cell: (c) => (c.rules ? `<i class="sevdot sev-${esc(c.rules.level)}"></i>${esc(c.rules.level)} <span class="faint">${esc(c.rules.score)}/10</span>` : '—') },
    { key: 'status', head: 'Status', sort: (c) => c.status, cell: (c) => `<span class="status ${esc(c.status.replace(' ', '-'))}">${esc(c.status)}</span>` },
    { key: 'owner', head: 'Assigned to', sort: ownerName, cell: (c) => `${esc(ownerName(c))}${c.owner?.auto ? '<span class="faint t-sub">by default</span>' : ''}` },
    { key: 'updated', head: 'Last update', sort: (c) => Date.parse(lastUpdate(c)), cell: (c) => `${fmtDate(lastUpdate(c))}<span class="faint t-sub">${esc((c.history?.at(-1)?.note || c.history?.at(-1)?.status || '').slice(0, 40))}</span>` },
  ];
}

// The complaints that match the search and filters, sorted.
function shownItems(items, { isOpen, where, me }) {
  const q = state.q.trim().toLowerCase();
  const col = columns(where).find((k) => k.key === state.sort);
  return items
    .filter((c) => state.status === 'all'
      || (state.status === 'open' && isOpen(c))
      || (state.status === 'urgent' && c.urgent && isOpen(c))
      || c.status === state.status)
    .filter((c) => state.issue === 'all' || c.issue === state.issue)
    .filter((c) => state.owner === 'all' || (state.owner === 'me' && c.owner?.id === me?.id) || (state.owner === 'assigned' && c.owner && !c.owner.auto))
    .filter((c) => !q || [c.id, ISSUE[c.issue], where(c), c.location?.ward, c.status, ownerName(c), c.description].join(' ').toLowerCase().includes(q))
    .sort((a, b) => {
      const x = col.sort(a);
      const y = col.sort(b);
      return (x > y ? 1 : x < y ? -1 : 0) * state.dir;
    });
}

// A CSV file of what is shown, for a weekly report or a meeting.
function downloadCsv(rows, where) {
  const head = ['Complaint', 'Problem', 'Danger', 'Place', 'Ward', 'Reported', 'People', 'Seriousness', 'Status', 'Assigned to', 'Last update'];
  const line = (c) => [c.id, ISSUE[c.issue] || c.issue, c.urgent ? 'Yes' : 'No', where(c), c.location?.ward || '', c.createdAt.slice(0, 10), c.count || 1, c.rules ? `${c.rules.level} ${c.rules.score}/10` : '', c.status, ownerName(c), lastUpdate(c).slice(0, 10)];
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [head, ...rows.map(line)].map((r) => r.map(cell).join(',')).join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv' })), download: `complaints-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// Draw the table into `box`. `onView(id)` opens the complete complaint.
export function renderTable(box, items, ctx) {
  const { where, onView, viewing } = ctx;
  const cols = columns(where);
  const rows = shownItems(items, ctx);
  const issues = [...new Set(items.map((c) => c.issue))];
  const opt = (v, label, cur) => `<option value="${esc(v)}"${cur === v ? ' selected' : ''}>${esc(label)}</option>`;
  // Keep the cursor in the search box while the table redraws under it.
  const typing = document.activeElement?.id === 't-q';
  box.innerHTML = `
    <div class="t-tools">
      <input type="search" id="t-q" placeholder="Search number, place, problem, officer…" value="${esc(state.q)}" aria-label="Search complaints">
      <select id="t-status" aria-label="Status">${[['all', 'Every status'], ['open', 'Open (not solved)'], ['urgent', 'Urgent and open'], ['Registered', 'Registered'], ['In Progress', 'In progress'], ['Resolved', 'Resolved'], ['Closed', 'Closed']].map(([v, l]) => opt(v, l, state.status)).join('')}</select>
      <select id="t-issue" aria-label="Problem">${opt('all', 'Every problem', state.issue)}${issues.map((i) => opt(i, ISSUE[i] || i, state.issue)).join('')}</select>
      <select id="t-owner" aria-label="Assigned to">${[['all', 'Anyone'], ['me', 'Assigned to me'], ['assigned', 'Assigned by hand']].map(([v, l]) => opt(v, l, state.owner)).join('')}</select>
      <button class="pill" type="button" id="t-csv">Download CSV</button>
    </div>
    <p class="faint small t-count">${rows.length} of ${items.length} complaints${rows.length ? ` · ${rows.filter(ctx.isOpen).length} open` : ''}</p>
    <div class="t-scroll">
      <table class="ctable">
        <thead><tr>${cols.map((k) => `<th scope="col" aria-sort="${state.sort === k.key ? (state.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-sort="${k.key}">${esc(k.head)}${state.sort === k.key ? (state.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}<th scope="col"><span class="sr">Open</span></th></tr></thead>
        <tbody>${rows.length ? rows.map((c) => `<tr class="${c.urgent && ctx.isOpen(c) ? 'urgent' : ''}${viewing === c.id ? ' viewing' : ''}" data-row="${esc(c.id)}">${cols.map((k) => `<td data-k="${k.key}">${k.cell(c)}</td>`).join('')}<td><button class="pill t-view" type="button" data-view="${esc(c.id)}">View</button></td></tr>`).join('') : `<tr><td colspan="${cols.length + 1}" class="muted">No complaints match.</td></tr>`}</tbody>
      </table>
    </div>`;
  const redraw = () => renderTable(box, items, ctx);
  const q = box.querySelector('#t-q');
  q.oninput = () => { state.q = q.value; redraw(); };
  if (typing) { const n = q.value.length; q.focus(); q.setSelectionRange(n, n); }
  box.querySelector('#t-status').onchange = (e) => { state.status = e.target.value; redraw(); };
  box.querySelector('#t-issue').onchange = (e) => { state.issue = e.target.value; redraw(); };
  box.querySelector('#t-owner').onchange = (e) => { state.owner = e.target.value; redraw(); };
  box.querySelector('#t-csv').onclick = () => downloadCsv(rows, where);
  box.querySelectorAll('[data-sort]').forEach((b) => {
    b.onclick = () => {
      if (state.sort === b.dataset.sort) state.dir *= -1;
      else { state.sort = b.dataset.sort; state.dir = ['id', 'issue', 'place', 'ward', 'status', 'owner'].includes(b.dataset.sort) ? 1 : -1; }
      redraw();
    };
  });
  // The View button, or a click anywhere on the row.
  box.querySelectorAll('tr[data-row]').forEach((tr) => { tr.onclick = () => onView(tr.dataset.row); });
}
