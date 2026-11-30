// Test voices: scripted citizens that "speak" through the same flow, so the
// demo never depends on a microphone or Wi-Fi.
import { t, setLang } from '/i18n/ui.js';
import { $, app, bubble, escapeHtml } from './core.js';
import { startConversation, send } from './talk.js';
import { PERSONAS } from './persona-lines.js';

// Play a test voice from the start: same language, same flow as a real person.
export async function runPersona(p) {
  $('phone').value = '';
  app.stopListening?.();
  app.simulating = true;
  setLang(p.lang); // a test voice speaks its own language: the page follows
  try { await runScript(p); } finally { app.simulating = false; }
}

// Say each sentence as if spoken: it appears letter by letter in a chat
// bubble, then goes through the same send() as a real voice, one reply at a time.
export async function runScript(p) {
  await startConversation(p.lang);
  for (const line of p.lines) {
    await wait(900);
    const live = bubble('', 'me', true);
    for (let i = 1; i <= line.length; i += 3) { live.textContent = line.slice(0, i); await wait(28); }
    live.remove();
    const r = await send({ text: line }, line);
    if (!r || r.state === 'FILED') break;
  }
}
// Pause for `ms` milliseconds.
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// The test-voice buttons on the welcome screen.
export function renderPersonas() {
  $('personas').innerHTML = '';
  for (const p of PERSONAS) {
    const b = document.createElement('button');
    b.className = 'persona';
    b.innerHTML = `<b>${escapeHtml(t(p.name))}</b><span class="faint">${escapeHtml(t(p.about))}</span>`;
    b.onclick = () => runPersona(p);
    $('personas').append(b);
  }
}
