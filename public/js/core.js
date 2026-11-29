// Shared helpers and state for the citizen app.
import { t, lang } from '/i18n/ui.js';
// Shorthand for document.getElementById.
export const $ = (id) => document.getElementById(id);
// Speech codes for the phone's recogniser and voice, per language.
export const LANGS = { kn: { name: 'ಕನ್ನಡ', speech: 'kn-IN' }, hi: { name: 'हिन्दी', speech: 'hi-IN' }, ta: { name: 'தமிழ்', speech: 'ta-IN' }, en: { name: 'English', speech: 'en-IN' } };
// Which of the progress dots (top of the screen) each step lights up.
export const STEP_OF = { ISSUE: 0, LOCATION: 1, DETAILS: 2, PHOTO: 3, PERSON: 3, EXTRA: 3, REVIEW: 4, NEXT: 4, FILED: 4 };

// The app's state, shared by all modules:
//   lang, phone        the page language and the (consented) mobile number
//   sessionId, state   the server conversation and its current step
//   lastSay            what the assistant said last (repeated after a silence)
//   muted, busy        voice off; a request is on its way (ignore extra taps)
//   review             the latest review form from the server
//   stopListening      stops the open mic, when one is open
//   handsFree          open the mic by itself after each reply (off by default)
//   simulating         a test voice is speaking (the real mic stays shut)
//   silences           silences in a row (two pause hands-free)
//   engines            which speech engines the server has on (from /api/config)
//   audio              the Sarvam voice currently playing
export const app = { lang: lang(), phone: '', sessionId: null, state: null, lastSay: '', muted: false, busy: false, review: null, stopListening: null, handsFree: false, simulating: false, silences: 0, interrupted: false, engines: { listen: 'browser', speak: 'browser' }, audio: null };

// ---------------------------------------------------------------- storage (per device, optional)
export const saved = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`hs.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`hs.${k}`, JSON.stringify(v)); } catch { /* private mode: fine */ } },
};

// ---------------------------------------------------------------- API
// POST `body` as JSON (or GET when there is none). Errors become one plain
// message in the page language.
export async function api(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || t('netError'));
  return data;
}

// ---------------------------------------------------------------- screens
// Show one screen of the app: welcome, talk, review, filed or track.
export function show(name) {
  for (const s of ['welcome', 'talk', 'review', 'filed', 'track']) $(`s-${s}`).classList.toggle('hidden', s !== name);
  window.scrollTo({ top: 0 });
}

// A short message at the bottom of the screen that goes away by itself.
export function toast(msg) {
  const b = document.createElement('div');
  b.className = 'b bot';
  b.textContent = msg;
  $('chat').append(b);
  b.scrollIntoView({ block: 'end' });
}

// A chat bubble from the assistant ('bot') or the citizen ('me'). `live` is
// the bubble that fills in while they are still speaking.
export function bubble(text, who, live = false) {
  const b = document.createElement('div');
  b.className = `b ${who}${live ? ' live' : ''}`;
  b.textContent = text;
  b.lang = who === 'bot' ? app.lang : '';
  $('chat').append(b);
  $('chat').scrollTop = $('chat').scrollHeight;
  return b;
}

// A rounded text button (choices, "use my location").
export function pillButton(label, fn) {
  const b = document.createElement('button');
  b.className = 'pill';
  b.textContent = label;
  b.onclick = fn;
  return b;
}

// A round icon-only button; `label` is read out by screen readers.
export function iconButton(svg, label, fn, mic = false) {
  const b = document.createElement('button');
  b.className = `iconbtn sm${mic ? ' mic' : ''}`;
  b.setAttribute('aria-label', label);
  b.innerHTML = svg;
  b.onclick = fn;
  return b;
}

// Make text safe to put inside HTML (citizen and server text is never trusted).
export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// The page address's ?settings (lang, embed, theme, region…).
export const params = new URLSearchParams(location.search);
