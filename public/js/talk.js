// The conversation screen: hands-free turn-taking, sending what was said,
// showing the reply, choices, and photos.
import { t } from '/i18n/ui.js';
import { pickOnMap } from './mappick.js';
import { $, app, saved, api, STEP_OF, LANGS, show, toast, bubble, pillButton, params } from './core.js';
import { listen, speak, stopSpeaking, canListen } from './voice.js';
import { renderReview, flash, speakChange } from './review.js';
import { showFiled } from './track.js';

// Show the hands-free switch as on or off.
export function paintHandsFree() {
  const b = $('handsfree');
  if (!b) return;
  b.setAttribute('aria-pressed', String(app.handsFree));
  b.title = t(app.handsFree ? 'hfOn' : 'hfOff');
}

// After every reply: open the mic by itself (unless switched off, filed, or a
// test voice is running). Two silences in a row pause it until a tap.
export function autoListen() {
  if (!app.handsFree) { focusTypeBox(); return; }
  if (app.simulating || !canListen() || app.busy || app.stopListening) return;
  if (app.state === 'FILED') return;
  if (!$('s-talk').classList.contains('hidden')) micTap(true);
  else if (!$('s-review').classList.contains('hidden')) speakChange(true);
}

// Nobody spoke: the first time, ask again; the second time, stop listening
// and wait for a tap (never keep a mic open in someone's pocket).
export function onSilence() {
  app.silences += 1;
  if (app.silences === 1) {
    speak(app.lastSay).then(() => setTimeout(autoListen, 250)); // ask once more
  } else {
    app.silences = 0;
    $('mic-label').textContent = t('paused');
  }
}

// ---------------------------------------------------------------- welcome
export async function startConversation(lang = app.lang) {
  app.lang = lang;
  app.phone = $('phone').value.trim();
  // A mobile number is used only with the citizen's consent (Terms page).
  const consent = Boolean(app.phone) && $('consent').checked;
  if (app.phone && !consent) {
    $('consent-needed').classList.remove('hidden');
    $('consent').focus();
    return;
  }
  $('consent-needed').classList.add('hidden');
  // Remember the number only together with its consent.
  if (app.phone) { saved.set('phone', app.phone); saved.set('phoneConsent', app.phone); }
  $('chat').innerHTML = '';
  $('choices').innerHTML = '';
  $('extra').innerHTML = '';
  $('hazard').classList.add('hidden');
  show('talk');
  const r = await api('/api/session', { lang: app.lang, phone: app.phone, consent, region: params.get('region') || undefined, state: params.get('state') || undefined, city: params.get('city') || undefined });
  app.sessionId = r.sessionId;
  app.silences = 0;
  await handleReply(r);
  autoListen();
}

// ---------------------------------------------------------------- talk
export async function send(input, shownText) {
  if (app.busy) return null;
  app.busy = true;
  stopSpeaking();
  if (shownText) bubble(shownText, 'me');
  try {
    const r = await api(`/api/session/${app.sessionId}/say`, input);
    // Busy only while the server works: while the reply is being spoken the
    // citizen may already type or tap (send() stops the speech first).
    app.busy = false;
    await handleReply(r);
    autoListen();
    return r;
  } catch (err) {
    toast(err.message);
    return null;
  } finally {
    app.busy = false;
  }
}

// Show and speak one reply from the server: light the progress dots, show
// the danger banner, move to the review or filed screen when the step says
// so, otherwise add the question to the chat with any choice buttons.
export async function handleReply(r) {
  app.state = r.state;
  app.lastSay = r.say;
  if (r.hazard) { $('hazard').classList.remove('hidden'); $('r-hazard').classList.remove('hidden'); }
  [...$('steps').children].forEach((el, i) => { el.className = i < STEP_OF[r.state] ? 'done' : i === STEP_OF[r.state] ? 'on' : ''; });

  if (r.filed && r.state !== 'NEXT') return showFiled(r);
  if (r.review && r.state === 'REVIEW') {
    renderReview(r.review);
    if ($('s-review').classList.contains('hidden')) show('review');
    flash(r.changed);
    return speak(r.say);
  }
  // Back from the review screen (e.g. "you also mentioned garbage, report that too?").
  if ($('s-talk').classList.contains('hidden')) show('talk');
  $('prompt').textContent = r.say;
  $('prompt').lang = app.lang;
  bubble(r.say, 'bot');
  renderChoices(r);
  return speak(r.say);
}

// Buttons under the question: problem types, "which temple?" options,
// "use my location", and the photo buttons.
export function renderChoices(r) {
  const box = $('choices');
  const extra = $('extra');
  box.innerHTML = '';
  extra.innerHTML = '';
  const items = r.options || r.chips || [];
  for (const o of items) {
    const b = document.createElement('button');
    b.className = 'choice';
    b.textContent = o.label;
    b.lang = app.lang;
    b.onclick = () => send({ choice: o.id, text: o.label }, o.label);
    box.append(b);
  }
  // Where is it: pick the spot on a map (works without GPS, or for a place
  // somewhere else), then the server matches it to a landmark and ward.
  if (r.state === 'LOCATION') {
    extra.append(pillButton(t('pickOnMap'), async () => {
      const region = params.get('region');
      const centre = !region || region === 'bengaluru' ? { lat: 13.0, lng: 77.565, zoom: 14 } : { lat: 22.5, lng: 79, zoom: 5 };
      const p = await pickOnMap(centre, { region: region || 'bengaluru' });
      if (p) send({ gps: p }, t('placeOnMap'));
    }));
  }
  if (r.state === 'LOCATION' && 'geolocation' in navigator) {
    extra.append(pillButton(t('useLocation'), () => {
      navigator.geolocation.getCurrentPosition(
        (p) => send({ gps: { lat: p.coords.latitude, lng: p.coords.longitude } }, t('myLocation')),
        () => toast(t('locOff')),
        { enableHighAccuracy: true, timeout: 10000 },
      );
    }));
  }
  if (r.askPhoto) {
    extra.append(pillButton(t('addPhoto'), () => $('photo-input').click()));
    extra.append(pillButton(t('skipPhoto'), () => send({ text: 'skip' }, t('skip'))));
  }
  if (r.state === 'EXTRA') extra.append(pillButton(t('nothingMore'), () => send({ text: 'no' }, t('nothingMore'))));
  if (r.state === 'NEXT') {
    extra.append(pillButton(t('yesReport'), () => send({ text: 'yes', choice: 'yes' }, t('yes'))));
    extra.append(pillButton(t('noDone'), () => send({ text: 'no' }, t('no'))));
  }
}

// Start (or stop) listening. `auto` is true when hands-free opened the mic
// itself; a tap by the person resets the silence count.
export function micTap(auto = false) {
  if (app.stopListening) { app.stopListening(); return; }
  if (!auto) app.silences = 0;
  const live = bubble('…', 'me', true);
  const stop = listen({
    onInterim: (t) => { live.textContent = t || '…'; },
    onFinal: (t) => { app.silences = 0; live.remove(); send({ text: t }, t); },
    onNoSpeech: () => { if (auto || app.handsFree) onSilence(); },
    onEnd: () => { app.stopListening = null; $('mic').classList.remove('listening'); $('mic-label').textContent = t(app.handsFree ? 'speakAnyTime' : 'tapSpeak'); if (live.textContent === '…') live.remove(); },
  });
  if (!stop) { live.remove(); $('typed').focus(); return; }
  app.stopListening = stop;
  $('mic').classList.add('listening');
  $('mic-label').textContent = t('listeningNow');
}

// ---------------------------------------------------------------- photo
export function compress(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => reject(new Error('Could not read that photo'));
    img.src = URL.createObjectURL(file);
  });
}

$('photo-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const photo = await compress(file);
    if (app.state === 'REVIEW') {
      const r = await api(`/api/session/${app.sessionId}/field`, { key: 'photo', photo });
      renderReview(r.review);
      flash(['photo']);
    } else {
      await send({ photo }, t('photoAdded'));
    }
  } catch (err) { toast(err.message); }
});

// Hands-free off: after each question the type box is ready, so dictation
// tools such as Wispr Flow type straight into it (Enter sends). Laptops only:
// on phones focusing would pop up the keyboard over the conversation.
function focusTypeBox() {
  if (app.simulating || !matchMedia('(pointer: fine)').matches) return;
  if (!$('s-talk').classList.contains('hidden')) $('typed').focus({ preventScroll: true });
}
