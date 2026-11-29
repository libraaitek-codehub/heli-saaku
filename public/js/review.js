// "Check your complaint": the editable form, the written-out description and
// the full government forms. Every field can be changed by voice or typing.
import { t } from '/i18n/ui.js';
import { $, app, api, toast, pillButton, iconButton, escapeHtml } from './core.js';
import { listen, speak, canListen } from './voice.js';
import { send, autoListen } from './talk.js';

// Small inline icons for the review rows (no icon font to download).
export const ICON = {
  pencil: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  mic: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
  stop: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>',
};

// Draw the whole review screen from the server's review payload: danger
// banner, the description in both languages, the citizen's own words, the
// short editable form, the duplicate note and the full government forms.
export function renderReview(rv) {
  app.review = rv;
  $('r-local').textContent = rv.descriptionLocal || '';
  $('r-local').lang = app.lang;
  $('r-local').classList.toggle('hidden', !rv.descriptionLocal);
  $('r-en').textContent = rv.descriptionEn;
  $('r-words').textContent = `${t('yourWords')} "${rv.words.join(' … ')}"`;
  $('r-en-label').classList.toggle('hidden', app.lang === 'en');
  $('r-rule').textContent = t(['claude', 'gemini', 'sarvam'].includes(rv.understoodBy) ? 'ruleAi' : 'ruleRules');
  $('r-dup').classList.toggle('hidden', !rv.duplicateCount);
  $('r-dup').textContent = rv.duplicateCount ? t('dup', { n: rv.duplicateCount }) : '';
  $('r-hazard').classList.toggle('hidden', !rv.hazard);

  renderForms();
}

// The complaint form on the review screen: every detail, grouped, in the
// citizen's language. "Edit" swaps it for only the fields a person can change,
// each with a type button and a speak button; "Done" goes back. Fields found
// automatically (ward, zone, language) are never edited by hand. The
// government portals' own forms go to the officer, not to the citizen.
let editing = false;

function renderEditToggle(rv) {
  const btn = $('edit-form');
  btn.textContent = t(editing ? 'doneEdit' : 'editForm');
  btn.setAttribute('aria-pressed', String(editing));
  btn.onclick = () => { editing = !editing; renderForms(); };
  $('r-view').classList.toggle('hidden', editing);
  $('r-fields').classList.toggle('hidden', !editing);
}

// The editable fields (edit mode only).
function renderFields(fields) {
  const box = $('r-fields');
  box.innerHTML = '';
  let group = null;
  for (const f of fields) {
    if (f.auto) continue;
    if (f.group !== group) {
      group = f.group;
      box.insertAdjacentHTML('beforeend', `<div class="fgroup">${escapeHtml(f.groupLabel)}</div>`);
    }
    const row = document.createElement('div');
    row.className = 'f';
    row.dataset.key = f.key;
    const local = f.note ? `<small lang="en">${escapeHtml(f.note)}</small>` : '';
    row.innerHTML = `<div class="kv"><span class="k">${escapeHtml(f.label)}</span><span class="v${f.given ? '' : ' empty'}">${escapeHtml(f.value)}${local}</span></div>`;
    if (f.unclear) row.insertAdjacentHTML('beforeend', `<span class="tag warn">${escapeHtml(t('officerWillCheck'))}</span>`);
    if (f.key === 'photo') {
      row.append(pillButton(t(f.hasPhoto ? 'change' : 'add'), () => $('photo-input').click()));
    } else {
      const edit = iconButton(ICON.pencil, t('typeNew', { f: f.label }), () => typeField(row, f));
      const mic = iconButton(ICON.mic, t('sayNew', { f: f.label }), () => speakField(row, f), true);
      row.append(edit, mic);
    }
    box.append(row);
  }
}

// "All details": every fact, grouped, in the citizen's language (read only).
function allDetailsHtml(fields) {
  let html = '';
  let group = null;
  for (const f of fields) {
    if (f.group !== group) { group = f.group; html += `<div class="fstep">${escapeHtml(f.groupLabel)}</div>`; }
    const note = f.note ? ` <small lang="en">(${escapeHtml(f.note)})</small>` : '';
    html += `<div class="frow"><span class="fl">${escapeHtml(f.label)}</span><span class="fv${f.given ? '' : ' pending'}">${escapeHtml(f.value)}${note}</span></div>`;
  }
  return html;
}

export function renderForms() {
  const rv = app.review;
  if (!rv) return;
  const all = rv.fields;
  $('r-full-count').textContent = t('filledOf', { n: all.filter((f) => f.given).length, m: all.length });
  renderEditToggle(rv);
  if (editing) { renderFields(all); return; }
  $('r-form').lang = app.lang;
  $('r-form').innerHTML = allDetailsHtml(all);
}

// Send one changed field to the server, redraw, highlight what changed and
// say the new description (or "nothing changed").
export async function saveField(key, value) {
  try {
    const r = await api(`/api/session/${app.sessionId}/field`, { key, value });
    renderReview(r.review);
    flash(r.changed);
    if (r.changed?.length) speak(r.say); else toast(t('noChange'));
  } catch (err) { toast(err.message); }
}

// Edit a field by typing: the row becomes a text box (Enter saves, Esc cancels).
export function typeField(row, f) {
  row.classList.add('editing');
  const input = document.createElement('input');
  input.className = 'input';
  input.value = f.given ? f.value : '';
  input.setAttribute('aria-label', f.label);
  const ok = iconButton('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>', t('save'), () => saveField(f.key, input.value));
  row.innerHTML = '';
  row.append(input, ok);
  input.focus();
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveField(f.key, input.value); if (e.key === 'Escape') renderReview(app.review); });
}

// Edit a field by voice: the row listens, shows the words as they come, and
// saves when the person stops. Without a mic, falls back to typing.
export function speakField(row, f) {
  if (!canListen()) return typeField(row, f);
  row.classList.add('editing');
  row.querySelector('.k').textContent = t('listeningField', { f: f.label });
  const v = row.querySelector('.v');
  v.innerHTML = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span> <span class="said"></span>';
  const stopBtn = row.querySelector('.iconbtn.mic');
  stopBtn.innerHTML = ICON.stop;
  const stop = listen({
    onInterim: (t) => { v.querySelector('.said').textContent = t ? `"${t}"` : ''; },
    onFinal: (t) => saveField(f.key, t),
    onEnd: () => { if (!v.querySelector('.said')?.textContent) renderReview(app.review); },
  });
  stopBtn.onclick = () => stop && stop();
}

// "Say a change" anywhere: the engine works out which field it changes, or files on "haan".
export function speakChange(auto = false) {
  if (app.stopListening) { app.stopListening(); return; }
  if (!canListen()) { if (!auto) { const typed = prompt(t('typeChangePrompt')); if (typed) send({ text: typed }); } return; }
  $('file-mic').classList.add('listening');
  app.stopListening = listen({
    onFinal: (t) => { app.silences = 0; send({ text: t }); },
    onNoSpeech: () => { if (auto) { app.silences += 1; if (app.silences < 2) setTimeout(autoListen, 250); else app.silences = 0; } },
    onEnd: () => { app.stopListening = null; $('file-mic').classList.remove('listening'); },
  });
}

// Briefly highlight the rows that just changed.
export function flash(keys = []) {
  for (const k of keys || []) {
    const row = $('r-fields').querySelector(`[data-key="${k}"]`);
    if (row) { row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash'); }
  }
}

// Rewrite the English description by hand. The server keeps only the
// characters CPGRAMS accepts.
export function editDescription() {
  const p = $('r-en');
  const ta = document.createElement('textarea');
  ta.className = 'input';
  ta.rows = 5;
  ta.value = app.review.descriptionEn;
  ta.setAttribute('aria-label', t('descAria'));
  p.replaceWith(ta);
  ta.focus();
  const done = document.createElement('button');
  done.className = 'secondary';
  done.textContent = t('saveDesc');
  ta.after(done);
  done.onclick = async () => { done.remove(); ta.replaceWith(p); await saveField('description', ta.value); };
}
