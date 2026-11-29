// One complaint, in full, on the officer dashboard:
//   - the problem, urgency, status and how many people reported it
//   - the place, with Directions (Google Maps: the exact point, or a search)
//   - the description in English and in the citizen's language, their own words, the photo
//   - buttons to update the citizen (in progress / resolved)
//   - each government form, field by field, with Copy buttons and a link to
//     the portal (the officer pastes and files there; nothing is sent automatically)
//   - the status history
// Everything from the citizen is escaped before it goes into the page.
import { ISSUE, esc } from './officer-util.js';
import { assessmentHtml, verifyHtml, wireVerify } from './officer-verify.js';

export { ISSUE, esc };

// The reporter whose details fill the forms, in one line: name, gender, phone
// (masked), senior or ex-serviceman when said. Others are counted above.
const GENDER = { male: 'Male', female: 'Female', other: 'Other', unsaid: 'Prefer not to say' };
function reporter(c) {
  const r = c.reporters?.find((x) => x.name) || c.reporters?.[0] || {};
  const bits = [r.name || 'Name not given', GENDER[r.gender], r.phone || 'no phone given'];
  if (r.senior === 'yes') bits.push('Senior citizen');
  if (r.exServiceman === 'yes') bits.push('Ex-serviceman');
  return bits.filter(Boolean).join(' · ');
}

// Which form tab is open, and which of its sections are open; both stay the
// same when the officer moves between complaints.
let tab = 'common';
const openSections = new Set();
const touched = new Set(); // forms whose sections the officer opened or closed
const NOT_FILLED = /^(Not given|None|Not needed|$)/;

// The form as small sections (the portal's own pages, or Problem / Place /
// Citizen), each folding open on its own with "3 of 5 filled" and a Copy
// button, so a long form never fills the screen.
function sectionsHtml(form) {
  const groups = [];
  for (const f of form.fields) {
    const name = f.step || 'Details';
    if (groups.at(-1)?.name !== name) groups.push({ name, fields: [] });
    groups.at(-1).fields.push(f);
  }
  // Until the officer chooses, each form opens on its first section.
  if (!touched.has(form.name) && groups[0]) openSections.add(`${form.name}|${groups[0].name}`);
  return groups.map((g, i) => {
    const key = `${form.name}|${g.name}`;
    const filled = g.fields.filter((f) => !NOT_FILLED.test(String(f.value))).length;
    const check = g.fields.filter((f) => f.source === 'officer').length;
    const rows = g.fields.map((f) => `<div class="frow"><span class="flabel"><i class="dot src-${f.source}"></i>${esc(f.label)}</span><span class="fval">${esc(f.value) || '<span class="faint">—</span>'}${f.evidence ? `<span class="ev">Heard: "${esc(f.evidence)}"</span>` : ''}</span>${f.value ? `<button class="copy" data-copy="${esc(f.value)}" aria-label="Copy ${esc(f.label)}">Copy</button>` : '<span></span>'}</div>`).join('');
    return `<details class="fsec" data-sec="${esc(key)}"${openSections.has(key) ? ' open' : ''}>
      <summary><span class="fsec-n">${i + 1}</span><b>${esc(g.name)}</b><span class="fsec-meta">${filled} of ${g.fields.length} filled${check ? ` · ${check} to check` : ''}</span></summary>
      <div class="fsec-body">${rows}<button class="copy fsec-copy" data-copysec="${i}">Copy this section</button></div>
    </details>`;
  }).join('');
}

// Directions: to the exact point when there is one, else a search for the words.
function directions(c) {
  const l = c.location || {};
  if (Number.isFinite(l.lat) && Number.isFinite(l.lng)) return `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`;
  const q = [l.spoken, l.ward, c.region?.city || 'Bengaluru'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

// The place in one line. A place we could not match is flagged for checking.
function placeText(c) {
  const l = c.location || {};
  if (l.landmark) return `Near ${esc(l.landmark.en.replace(/^the /, ''))}, ${esc(l.street?.en || '')}, ${esc(l.ward)}${l.pincode ? ` ${esc(l.pincode)}` : ''}`;
  return `${esc(l.spoken || 'Not given')}${l.ward ? `, ${esc(l.ward)}` : ''} <span class="tag warn">Check the place</span>`;
}

// Draw one complaint into `box`. `api` and `post` are the dashboard's signed-in
// fetch helpers; `isCurrent()` says whether this complaint is still the one
// chosen (the forms arrive a moment later, and the officer may have moved on);
// `onChanged()` reloads the list after a status change.
// Who has this complaint, with a choice of every officer who covers its
// place, and "Assign to me".
function assignHtml(c, me) {
  const o = c.owner;
  const who = o ? `${esc(o.name)}${o.designation ? ` <span class="muted small">${esc(o.designation)}</span>` : ''}` : 'Nobody yet';
  const when = o?.auto ? '<span class="faint small">by default: the officer for this place</span>' : o?.at ? `<span class="faint small">since ${new Date(o.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>` : '';
  return `<div class="assign">
      <span class="lbl">Assigned to</span>
      <div class="assign-now"><b>${who}</b>${when}</div>
      <div class="assign-row">
        <select id="d-assign" aria-label="Assign to another officer"><option value="">Assign to…</option></select>
        <button class="pill" type="button" id="d-assign-btn" disabled>Assign</button>
        ${me && o?.id !== me.id ? '<button class="pill" type="button" id="d-assign-me">Assign to me</button>' : ''}
      </div>
    </div>`;
}

// Fill the officer choice and handle the buttons.
function wireAssign(box, c, { api, post, onChanged, me }) {
  const sel = box.querySelector('#d-assign');
  const btn = box.querySelector('#d-assign-btn');
  if (!sel) return;
  api(`/api/officer/complaints/${c.id}/team`).then(({ officers }) => {
    for (const o of officers) {
      if (o.id === c.owner?.id && !c.owner?.auto) continue;
      sel.append(Object.assign(document.createElement('option'), { value: o.id, textContent: `${o.name}${o.designation ? ` · ${o.designation}` : ''}` }));
    }
  }).catch(() => {});
  const give = (to) => post(`/api/officer/complaints/${c.id}/assign`, { to }).then(onChanged).catch((e) => alert(e.message));
  sel.onchange = () => { btn.disabled = !sel.value; };
  btn.onclick = () => sel.value && give(sel.value);
  const mine = box.querySelector('#d-assign-me');
  if (mine) mine.onclick = () => give(me.id);
}

export async function renderDetail(box, c, { api, post, isCurrent, onChanged, closeReasons = [], me = null }) {
  if (!c) { box.innerHTML = '<p class="muted">Choose a complaint.</p>'; return; }
  const forms = await api(`/api/officer/complaints/${c.id}/forms`).catch(() => null);
  if (!forms || !isCurrent(c.id)) return;
  const again = () => renderDetail(box, c, { api, post, isCurrent, onChanged, closeReasons, me });
  if (!forms[tab]) tab = Object.keys(forms)[0];
  const form = forms[tab];
  const groupsHtml = sectionsHtml(form);
  box.innerHTML = `
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <strong style="font-size:19px;flex:1">${c.id} · ${esc(ISSUE[c.issue] || c.issue)}</strong>
      ${c.urgent ? '<span class="tag warn">URGENT: danger reported</span>' : ''}
      ${c.region && c.region.id !== 'bengaluru' ? `<span class="tag">${esc(c.region.name)}${c.region.city ? ` · ${esc(c.region.city)}` : ''}</span>` : ''}
      <span class="status ${c.status.replace(' ', '-')}">${esc(c.status)}</span>
    </div>
    ${c.count > 1 ? `<div class="dup">${c.count} people reported this problem. Merged into one complaint.</div>` : ''}
    ${assignHtml(c, me)}
    <div><span class="lbl">Assessment</span><div id="d-assess">${assessmentHtml(c.rules, { loading: true })}</div></div>
    <div class="place">
      <div style="flex:1;min-width:200px"><span class="lbl">Place</span><p>${placeText(c)}</p></div>
      <div class="go"><a class="pill" href="${esc(directions(c))}" target="_blank" rel="noopener">Directions ↗</a></div>
    </div>
    <div><span class="lbl">Description (English, for the record)</span><p style="margin:6px 0 0;line-height:1.55">${esc(c.description)}</p></div>
    ${c.descriptionLocal ? `<div><span class="lbl">In the citizen's language</span><p style="margin:6px 0 0;line-height:1.55" lang="${esc(c.lang)}">${esc(c.descriptionLocal)}</p></div>` : ''}
    <div><span class="lbl">Reported by</span><p style="margin:6px 0 0">${esc(reporter(c))}</p></div>
    <div><span class="lbl">Verify with the citizen</span><div id="d-verify">${verifyHtml(c, closeReasons)}</div></div>
    <div><span class="lbl">Citizen's own words</span><p class="muted" style="margin:6px 0 0">"${esc((c.reporters?.[0]?.words || []).join(' … '))}"</p></div>
    ${c.photo ? `<img class="photo" src="${esc(c.photo)}" alt="Photo sent by the citizen">` : ''}
    <div class="actions">
      <span class="lbl" style="align-self:center">Update the citizen</span>
      <button class="secondary" data-status="In Progress">Mark in progress</button>
      <button class="primary" data-status="Resolved" style="min-height:50px">Mark resolved</button>
    </div>
    <div>
      <span class="lbl">Send to government system</span>
      <div class="tabs" style="margin-top:8px">
        ${Object.entries(forms).map(([id, f]) => `<button class="pill" role="tab" aria-selected="${tab === id}" data-tab="${id}">${esc(f.name)} · ${f.fields.length}</button>`).join('')}
      </div>
      <div class="fsecs">${groupsHtml}</div>
      <div class="actions" style="margin-top:10px">
        <button class="secondary" id="copy-all">Copy all fields</button>
        ${form.portal ? `<a class="secondary pill" style="min-height:48px" href="${esc(form.portal)}" target="_blank" rel="noopener">Open ${esc(form.name.replace(/ \(.*\)$/, ''))} ↗</a>` : ''}
      </div>
      <p class="faint" style="font-size:12px">${form.portal ? 'Copy the fields, then paste them on the portal and file there. Nothing is sent automatically. ' : ''}Dots: <i class="dot src-auto"></i>found automatically <i class="dot src-understood"></i>understood from speech <i class="dot src-told"></i>citizen told us <i class="dot src-route"></i>asked only if sent there <i class="dot src-officer"></i>officer to check</p>
    </div>
    <div><span class="lbl">History</span><div class="timeline" style="margin-top:6px">${c.history.map((h) => `<span>${new Date(h.at).toLocaleString()} · ${esc(h.status)}${h.note ? ` · ${esc(h.note)}` : ''}</span>`).join('')}</div></div>`;
  box.querySelectorAll('[data-status]').forEach((b) => { b.onclick = () => setStatus(post, c.id, b.dataset.status).then(onChanged); });
  box.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; again(); }; });
  box.querySelectorAll('[data-copy]').forEach((b) => { b.onclick = () => copy(b.dataset.copy, b); });
  box.querySelectorAll('details.fsec').forEach((d) => { d.ontoggle = () => { touched.add(d.dataset.sec.split('|')[0]); if (d.open) openSections.add(d.dataset.sec); else openSections.delete(d.dataset.sec); }; });
  box.querySelectorAll('[data-copysec]').forEach((b) => {
    const sec = b.closest('details').dataset.sec.split('|').slice(1).join('|');
    b.onclick = () => copy(form.fields.filter((f) => (f.step || 'Details') === sec).map((f) => `${f.label}: ${f.value}`).join('\n'), b);
  });
  box.querySelector('#copy-all').onclick = (e) => copy(form.fields.map((f) => `${f.label}: ${f.value}`).join('\n'), e.target);
  wireVerify(box.querySelector('#d-verify'), c, { post, onChanged });
  wireAssign(box, c, { api, post, onChanged, me });
  // The rules' assessment shows at once; the full one (AI, when set up) replaces it.
  api(`/api/officer/complaints/${c.id}/assessment`)
    .then((a) => { if (isCurrent(c.id)) box.querySelector('#d-assess').innerHTML = assessmentHtml(a); })
    .catch(() => { if (isCurrent(c.id)) box.querySelector('#d-assess').innerHTML = assessmentHtml(c.rules); });
}

// Change the status; the citizen's phone hears it through live updates.
function setStatus(post, id, status) {
  return post(`/api/officer/complaints/${id}/status`, { status, note: status === 'Resolved' ? 'Fixed by the ward team' : 'Work order issued' });
}

// Copy to the clipboard, and say "Copied" on the button for a moment.
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = t; }, 1200); } catch { /* clipboard blocked */ }
}
