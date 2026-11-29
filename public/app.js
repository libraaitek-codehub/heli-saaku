// Heli Saaku citizen app: start-up and button wiring. Plain JS modules, no
// build step. The parts: js/core.js (shared helpers), js/voice.js (listening
// and speaking), js/talk.js (the conversation), js/review.js (the editable
// form), js/track.js (filed, status, tracking), js/personas.js (test voices).
import { $, app, saved, LANGS, show, toast, params } from './js/core.js';
import { Recognition, canListen, speak, stopSpeaking } from './js/voice.js';
import { paintHandsFree, autoListen, startConversation, send, micTap } from './js/talk.js';
import { t, lang } from './i18n/ui.js';
import { editDescription, speakChange } from './js/review.js';
import { renderTrack } from './js/track.js';
import { renderPersonas } from './js/personas.js';

app.lang = lang(); // the page language is the conversation language
$('phone').value = saved.get('phone', '');
// Consent given earlier for this same number is remembered with it.
$('consent').checked = Boolean($('phone').value) && saved.get('phoneConsent', '') === $('phone').value;
// The consent box appears as soon as a number is typed.
const showConsent = () => $('consent-row').classList.toggle('hidden', !/\d/.test($('phone').value));
$('phone').addEventListener('input', () => {
  showConsent();
  $('consent-needed').classList.add('hidden');
  // A different number needs its own consent.
  const agreed = saved.get('phoneConsent', '');
  if (agreed && $('phone').value.trim() !== agreed) { $('consent').checked = false; saved.set('phoneConsent', ''); }
});
$('consent').addEventListener('change', () => $('consent-needed').classList.add('hidden'));
showConsent();
renderPersonas();
fetch('/api/config').then((r) => r.json()).then((c) => {
  app.engines = { listen: c.engines?.listen || 'browser', speak: c.engines?.speak || 'browser' };
  if (canListen()) $('no-voice').classList.add('hidden');
}).catch(() => {});
if (!Recognition) $('no-voice').classList.remove('hidden');
if ('speechSynthesis' in window) speechSynthesis.getVoices();

$('start').onclick = () => startConversation().catch((e) => toast(e.message));
$('mic').onclick = () => micTap(false);
// Off by default: many people dictate with their own tool (e.g. Wispr Flow)
// into the type box. The "Hands-free" switch turns the auto mic on.
app.handsFree = saved.get('autoMic', false);
paintHandsFree();
$('handsfree').onclick = () => {
  app.handsFree = !app.handsFree;
  saved.set('autoMic', app.handsFree);
  paintHandsFree();
  if (!app.handsFree) app.stopListening?.(); else autoListen();
};
$('replay').onclick = () => speak(app.lastSay);
$('mute').onclick = () => { app.muted = !app.muted; $('mute').setAttribute('aria-pressed', String(app.muted)); if (app.muted) stopSpeaking(); };
$('talk-back').onclick = () => { app.stopListening?.(); stopSpeaking(); show('welcome'); };
$('typeform').onsubmit = (e) => { e.preventDefault(); const t = $('typed').value.trim(); if (!t) return; $('typed').value = ''; send({ text: t }, t); };
$('hear').onclick = () => speak(app.review?.descriptionLocal || app.review?.descriptionEn, app.review?.descriptionLocal ? app.lang : 'en');
$('edit-desc').onclick = editDescription;
$('speak-change').onclick = speakChange;
$('file-mic').onclick = speakChange;
$('file').onclick = () => send({ file: true });
$('review-back').onclick = () => show('talk');
$('f-again').onclick = () => show('welcome');
$('f-track').onclick = () => renderTrack();
$('go-track').onclick = () => renderTrack();
$('track-back').onclick = () => show('welcome');
if (params.get('region') && params.get('region') !== 'bengaluru') {
  const where = [params.get('city'), params.get('state')].filter(Boolean).join(', ');
  $('region-tag').textContent = where || t(params.get('region') === 'india' ? 'regionIndia' : 'regionCity');
  $('region-tag').classList.remove('hidden');
}
if (params.get('track')) renderTrack(params.get('track').toUpperCase());
$('lookup').onsubmit = (e) => { e.preventDefault(); const id = $('lookup-id').value.trim().toUpperCase(); if (id) renderTrack(id); };
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !$('s-talk').classList.contains('hidden') && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); micTap(); }
});

// The page language changed (the selector at the top). The conversation
// follows: on the welcome or tracking screens at once; in the middle of a
// conversation, after asking, by starting again in the new language.
window.addEventListener('hs:lang', (e) => {
  app.lang = e.detail;
  renderPersonas();
  paintHandsFree();
  const inConversation = !$('s-talk').classList.contains('hidden') || !$('s-review').classList.contains('hidden');
  if (inConversation && !app.simulating && confirm(t('restartConfirm'))) {
    app.stopListening?.();
    stopSpeaking();
    startConversation(e.detail).catch((err) => toast(err.message));
  }
  if (!$('s-track').classList.contains('hidden')) renderTrack();
});
