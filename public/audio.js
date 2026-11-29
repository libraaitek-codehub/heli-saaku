// Recording for the cloud speech engines (Sarvam, Wispr Flow): record until
// the voice activity detector says the person has finished, then convert to
// 16 kHz mono WAV, the format both engines accept.
import { MicVad, micStream } from '/vad.js';

// Can this browser record from the mic (needed for the cloud speech engines)?
export const recordingSupported = () => Boolean(window.MediaRecorder && navigator.mediaDevices?.getUserMedia && window.OfflineAudioContext);

// handlers: onLevel(0..1), onSpeechStart(), onDone(Blob|null, micError?). Returns stop().
export function recordTurn({ onLevel, onSpeechStart, onDone, maxMs = 30000 }) {
  let rec = null;
  let vad = null;
  let heard = false;
  let stopped = false;
  const chunks = [];
  const stop = () => {
    if (stopped) return;
    stopped = true;
    vad?.stop();
    if (rec && rec.state !== 'inactive') rec.stop(); else onDone(null);
  };
  micStream().then((stream) => {
    if (stopped) return onDone(null);
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => { clearTimeout(limit); onDone(heard && chunks.length ? new Blob(chunks, { type: rec.mimeType }) : null); };
    rec.start(250);
    vad = new MicVad();
    vad.start({
      onLevel,
      onEvent: (e) => {
        if (e === 'speechstart') { heard = true; onSpeechStart?.(); }
        if (e === 'speechend' || e === 'nospeech') stop();
      },
    }).catch(() => {});
  }).catch((err) => { stopped = true; clearTimeout(limit); onDone(null, err); });
  const limit = setTimeout(stop, maxMs);
  return stop;
}

// Any recorded audio -> 16 kHz mono 16-bit WAV, as base64.
export async function toWav16kBase64(blob) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  let decoded;
  try { decoded = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { ctx.close().catch(() => {}); }
  const frames = Math.max(1, Math.ceil(decoded.duration * 16000));
  const off = new OfflineAudioContext(1, frames, 16000);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const pcm = (await off.startRendering()).getChannelData(0);

  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const x = Math.max(-1, Math.min(1, pcm[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
