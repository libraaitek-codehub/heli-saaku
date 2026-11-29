// Voice in and out.
// Voice in: the browser's own speech recognition (kn-IN, hi-IN, ta-IN, en-IN),
// or Sarvam / Wispr Flow through the server when their keys are set.
// Voice out: Sarvam's voice when its key is set, else the phone's own.
// Voice activity detection (vad.js) ends each turn when the person stops.
import { t } from '/i18n/ui.js';
import { MicVad, vadSupported } from '/vad.js';
import { recordTurn, recordingSupported, toWav16kBase64 } from '/audio.js';
import { app, LANGS, api, toast } from './core.js';
import { paintHandsFree } from './talk.js';

// The phone's own speech recognition (Chrome and Safari name it differently).
export const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

// Can this phone listen at all, by its own recogniser or by recording for the cloud?
export const canListen = () => Boolean(Recognition) || (app.engines.listen !== 'browser' && recordingSupported());
// Move the mic's glow with the voice level (0 to 1), via a CSS variable.
export const setLevel = (l) => document.documentElement.style.setProperty('--lvl', l.toFixed(2));

// One listening turn. The browser recognises the words; our VAD decides when
// the person has finished (1.2 s of quiet) or never started (8 s of silence).
// Cloud listening (Sarvam or Wispr Flow, chosen by the server's keys): record
// one turn, send it as WAV, get the words back. Falls back to the phone's own
// recogniser if the cloud call fails.
export function listenCloud({ onInterim, onFinal, onEnd, onNoSpeech }) {
  stopSpeaking();
  let ended = false;
  const end = () => { if (!ended) { ended = true; setLevel(0); onEnd?.(); } };
  return recordTurn({
    onLevel: setLevel,
    onSpeechStart: () => onInterim?.('…'),
    onDone: async (blob, micError) => {
      if (micError) {
        end();
        app.handsFree = false; paintHandsFree();
        toast(t('micOff'));
        return;
      }
      if (!blob) { end(); onNoSpeech?.(); return; }
      onInterim?.(t('understanding'));
      try {
        const audio = await toWav16kBase64(blob);
        const r = await api('/api/stt', { audio, lang: app.lang, sessionId: app.sessionId });
        end();
        if (r.text) onFinal(r.text); else onNoSpeech?.();
      } catch {
        end();
        toast(t('speechDown'));
        app.engines.listen = 'browser'; // use the phone's own recogniser from now on
      }
    },
  });
}

// Listen once, with whichever engine is on. `handlers`:
//   onInterim(words)  words so far (the phone's engine only)
//   onFinal(words)    the finished sentence
//   onNoSpeech()      nobody spoke
//   onEnd()           the mic is closed (always called last)
// Returns a function that stops listening, or null if listening is impossible.
export function listen(handlers) {
  if (app.engines.listen !== 'browser' && recordingSupported() && vadSupported()) return listenCloud(handlers);
  return listenBrowser(handlers);
}

// The phone's own recogniser, in the page language (kn-IN, hi-IN, ta-IN, en-IN).
export function listenBrowser({ onInterim, onFinal, onEnd, onNoSpeech }) {
  if (!Recognition) return null;
  stopSpeaking();
  const r = new Recognition();
  r.lang = LANGS[app.lang].speech;
  r.interimResults = true;
  r.continuous = false;
  r.maxAlternatives = 1;
  let finalText = '';
  let interimText = '';
  let ended = false;
  r.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
      else interim += e.results[i][0].transcript;
    }
    interimText = interim;
    onInterim?.(finalText + interim);
  };
  const vad = vadSupported() ? new MicVad() : null;
  vad?.start({
    onLevel: setLevel,
    onEvent: (e) => { if (e === 'speechend' || e === 'nospeech') r.stop(); },
  }).catch(() => { /* no mic level: the browser's own end-of-speech still works */ });
  r.onerror = (e) => { if (e.error === 'not-allowed') { app.handsFree = false; paintHandsFree(); toast(t('micOff')); } };
  r.onend = () => {
    if (ended) return;
    ended = true;
    vad?.stop();
    setLevel(0);
    onEnd?.();
    const text = (finalText || interimText).trim();
    if (text) onFinal(text); else onNoSpeech?.();
  };
  r.start();
  return () => r.stop();
}

// While the assistant speaks, keep a cautious ear open: if the person starts
// talking over it, stop speaking and listen. (High threshold, so the phone's
// own speaker doesn't trigger it.)
export function watchForInterruption() {
  if (!app.handsFree || app.simulating || app.muted || !vadSupported() || !canListen()) return () => {};
  const vad = new MicVad({ ratio: 6, minThreshold: 0.05, minSpeechMs: 350, noSpeechMs: 60000, calibrateMs: 250 });
  vad.start({ onEvent: (e) => { if (e === 'speechstart') { app.interrupted = true; stopSpeaking(); } } }).catch(() => {});
  return () => vad.stop();
}

// The best installed voice for a language: an Indian one when there is one.
export function pickVoice(lang) {
  const voices = speechSynthesis.getVoices();
  const code = LANGS[lang].speech;
  return voices.find((v) => v.lang === code) || voices.find((v) => v.lang.startsWith(lang)) || null;
}

// Sarvam's voice when the server has the key; otherwise the phone's own.
export async function speak(text, lang = app.lang) {
  if (app.engines.speak === 'sarvam' && !app.muted && text) {
    try {
      const res = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }) });
      if (!res.ok) throw new Error('voice');
      const url = URL.createObjectURL(await res.blob());
      const audio = new Audio(url);
      app.audio = audio;
      const unwatch = watchForInterruption();
      await new Promise((resolve) => {
        audio.onended = resolve; audio.onerror = resolve; audio.onpause = resolve;
        audio.play().catch(resolve);
      });
      unwatch();
      URL.revokeObjectURL(url);
      if (app.audio === audio) app.audio = null;
      return;
    } catch { /* fall back to the phone's own voice */ }
  }
  return speakBrowser(text, lang);
}

// Say `text` with the phone's own voice. Resolves when it has finished.
export function speakBrowser(text, lang) {
  return new Promise((resolve) => {
    if (app.muted || !('speechSynthesis' in window) || !text) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANGS[lang].speech;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = 0.95;
    const unwatch = watchForInterruption();
    const done = () => { clearTimeout(t); unwatch(); resolve(); };
    const t = setTimeout(done, Math.min(20000, 1500 + text.length * 90));
    u.onend = done;
    u.onerror = done;
    speechSynthesis.speak(u);
  });
}
// Stop talking at once (the person started speaking, or pressed mute).
export const stopSpeaking = () => { app.audio?.pause(); if ('speechSynthesis' in window) speechSynthesis.cancel(); };
