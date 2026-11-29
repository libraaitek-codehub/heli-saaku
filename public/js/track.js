// After filing: the complaint number, live status updates spoken aloud,
// "My complaints", and messages to a host website when embedded.
import { t } from '/i18n/ui.js';
import { $, app, saved, api, show, toast, pillButton, escapeHtml } from './core.js';
import { speak, stopSpeaking } from './voice.js';

// When running inside another website (embed.js), tell the host page about
// events. Only non-personal data: the complaint number and flags.
export const embedded = document.documentElement.classList.contains('embedded');
// When embedded in another website, tell that page what happened (filed, or
// the close button). Only the complaint number and flags are sent, never personal data,
// because the embedding page's address is not known here (target "*").
export function tellHost(type, data = {}) {
  if (embedded && window.parent !== window) window.parent.postMessage({ source: 'heli-saaku', type, ...data }, '*');
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-embed-close]')) { app.stopListening?.(); stopSpeaking(); tellHost('close'); }
});
window.addEventListener('message', (e) => {
  // The host closed the panel: stop listening and speaking.
  if (e.source === window.parent && e.data?.source === 'heli-saaku-host' && e.data.type === 'closed') { app.stopListening?.(); stopSpeaking(); }
});

// The "filed" screen: the complaint number, merged count, and what happens next.
export function showFiled(r) {
  const f = r.filed;
  tellHost('filed', { id: f.id, merged: f.merged, urgent: f.urgent });
  show('filed');
  $('f-id').textContent = f.id;
  $('f-text').textContent = r.say;
  $('f-text').lang = app.lang;
  $('f-status').textContent = `${f.urgent ? `${t('urgent')} · ` : ''}${t(`st:${f.status || 'Registered'}`)}`;
  const mine = saved.get('filed', []);
  if (!mine.includes(f.id)) saved.set('filed', [f.id, ...mine].slice(0, 30));
  watchStatus();
  return speak(r.say);
}

// The live status stream for this phone's complaints (one at a time).
export let source = null;
// Listen for status changes to this phone's complaints and speak each one
// aloud ("HS-10441: work has started").
export function watchStatus() {
  const ids = saved.get('filed', []);
  if (!ids.length || !('EventSource' in window)) return;
  source?.close();
  source = new EventSource(`/api/events?ids=${encodeURIComponent(ids.join(','))}&lang=${app.lang}`);
  source.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.type !== 'status') return;
    if ($('f-id').textContent === m.id) $('f-status').textContent = t(`st:${m.status}`);
    if (m.say) speak(m.say);
    if (!$('s-track').classList.contains('hidden')) renderTrack();
  };
}

// ---------------------------------------------------------------- track
export async function renderTrack(extraId) {
  show('track');
  const list = $('track-list');
  const ids = [...new Set([extraId, ...saved.get('filed', [])].filter(Boolean))];
  const phone = saved.get('phone', '');
  const items = [];
  for (const id of ids) {
    try { items.push(await api(`/api/complaints/${id}`)); } catch { if (id === extraId) toast(t('noComplaint', { id })); }
  }
  if (phone) {
    try { for (const c of (await api(`/api/my-complaints?phone=${encodeURIComponent(phone)}`)).items) if (!items.some((x) => x.id === c.id)) items.push(c); } catch { /* offline */ }
  }
  list.innerHTML = items.length ? '' : `<p class="muted">${escapeHtml(t('noneYet'))}</p>`;
  for (const c of items) {
    const el = document.createElement('div');
    el.className = 'glass item';
    el.innerHTML = `<div style="display:flex;gap:8px;align-items:center"><strong style="flex:1">${c.id}</strong>${c.urgent ? `<span class="tag warn">${escapeHtml(t('urgent'))}</span>` : ''}<span class="status ${c.status.replace(' ', '-')}">${escapeHtml(t(`st:${c.status}`))}</span></div>
      <span lang="${c.lang === app.lang && c.descriptionLocal ? c.lang : 'en'}">${escapeHtml(c.lang === app.lang && c.descriptionLocal ? c.descriptionLocal : c.description)}</span>
      <span class="faint" style="font-size:13px">${c.count > 1 ? `${escapeHtml(t('peopleReported', { n: c.count }))} · ` : ''}${escapeHtml(c.location?.wardName?.[app.lang] || c.location?.ward || '')}</span>
      <div class="timeline">${c.history.map((h) => `<span>${new Date(h.at).toLocaleDateString(`${app.lang}-IN`)} · ${escapeHtml(t(`st:${h.status}`))}${h.note ? ` · ${escapeHtml(noteText(h.note))}` : ''}</span>`).join('')}</div>`;
    el.append(pillButton(t('hearStatus'), () => speak(`${c.id}: ${t(`st:${c.status}`)}`)));
    list.append(el);
  }
  watchStatus();
}

// System notes are translated; an officer's own note is shown as written.
function noteText(note) {
  const more = /^Another citizen reported this \((\d+) in total\)$/.exec(note);
  if (more) return t('note:another', { n: more[1] });
  const key = `note:${note}`;
  return t(key) === key ? note : t(key);
}
