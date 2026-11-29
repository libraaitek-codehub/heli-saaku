// Test voices: scripted citizens that "speak" through the same flow, so the
// demo never depends on a microphone or Wi-Fi.
import { t, setLang } from '/i18n/ui.js';
import { $, app, bubble, escapeHtml } from './core.js';
import { startConversation, send } from './talk.js';

// Each test voice: a name, a language and the sentences they say, in order.
// Ravi and Sunita answer the details first (name and gender, father's or
// husband's name, 60+?, armed forces?, mobile number: skipped), then the
// problem. Lakshmi starts with a live wire, so her details come after.
export const PERSONAS = [
  { name: 'p1name', lang: 'kn', about: 'p1about', lines: ['Nanna hesaru Ravi, gandu', 'Ramesh', 'illa', 'illa', 'beda', 'Road alli dodda pothole ide, two weeks aaytu, bike accident aagtide', 'Ganesha temple hatra', 'bus stop', 'beda', 'illa', 'Three weeks, not two', 'haan, file it'] },
  { name: 'p2name', lang: 'ta', about: 'p2about', lines: ['மின் கம்பி சாலையில் விழுந்திருக்கு, கரண்ட் வருது', 'ISKCON கோயில் பக்கத்துல', 'என் பெயர் லட்சுமி, பெண்', 'முருகன்', 'ஆம்', 'இல்லை', 'வேண்டாம்', 'இல்லை', 'ஆம்'] },
  { name: 'p3name', lang: 'hi', about: 'p3about', lines: ['Mera naam Sunita hai, mahila', 'Rajesh', 'nahi', 'nahi', 'chhodo', 'Navrang ke paas kachra gaadi ek hafte se nahi aayi', 'chhodo', 'bas', 'haan'] },
];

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
