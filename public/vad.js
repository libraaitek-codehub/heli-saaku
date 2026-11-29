// Voice activity detection (VAD): works out from the mic's sound level when a
// person starts talking, when they have finished, and when nobody spoke.
// Runs entirely on the phone; no audio leaves it for this.
//
// VadMachine is pure logic (feed it levels, get events) so it can be tested;
// MicVad connects it to a real microphone through the Web Audio API.

// The decision part, with no audio code, so it can be tested with numbers:
// feed it the sound level (RMS) over time and it says when speech started,
// when it ended, or that nobody spoke. It first measures the room's
// background noise, and counts as speech only sound 3x louder than that
// for 160 ms; 1.2 s of quiet ends the sentence; 8 s with no speech gives up.
export class VadMachine {
  constructor({
    minThreshold = 0.012, // quietest level that can count as speech (RMS, 0..1)
    ratio = 3, // speech must be this many times louder than the background
    minSpeechMs = 160, // this long above threshold = speech started (ignores clicks)
    silenceMs = 1200, // this long quiet after speech = they've finished
    noSpeechMs = 8000, // nobody spoke at all in this time
    calibrateMs = 300, // learn the background noise at the start
  } = {}) {
    Object.assign(this, { minThreshold, ratio, minSpeechMs, silenceMs, noSpeechMs, calibrateMs });
    this.reset(0);
  }

  // Start over: measure the background noise again.
  reset(now) {
    this.startedAt = now;
    this.floor = null;
    this.speaking = false;
    this.heard = false;
    this.loudSince = null;
    this.quietSince = null;
    this.done = false;
  }

  get threshold() { return Math.max(this.minThreshold, (this.floor ?? 0) * this.ratio); }

  // Feed one level reading. Returns a list of events:
  // 'speechstart', 'speechend', 'nospeech'.
  feed(rms, now) {
    if (this.done) return [];
    const events = [];
    if (now - this.startedAt < this.calibrateMs) {
      this.floor = this.floor == null ? rms : this.floor * 0.8 + rms * 0.2;
      return events;
    }
    const loud = rms > this.threshold;
    if (!this.speaking) {
      // Track slow changes in background noise (a fan, traffic).
      if (!loud) this.floor = this.floor == null ? rms : this.floor * 0.97 + rms * 0.03;
      if (loud) {
        this.loudSince ??= now;
        if (now - this.loudSince >= this.minSpeechMs) {
          this.speaking = true;
          this.heard = true;
          this.quietSince = null;
          events.push('speechstart');
        }
      } else {
        this.loudSince = null;
      }
      if (!this.heard && now - this.startedAt >= this.noSpeechMs) {
        this.done = true;
        events.push('nospeech');
      }
    } else if (loud) {
      this.quietSince = null;
    } else {
      this.quietSince ??= now;
      if (now - this.quietSince >= this.silenceMs) {
        this.speaking = false;
        this.done = true;
        events.push('speechend');
      }
    }
    return events;
  }
}

let shared = null; // one mic stream for the whole visit, asked for once

// The mic, asked for once per visit and then shared.
export async function micStream() {
  if (shared && shared.getAudioTracks().some((t) => t.readyState === 'live')) return shared;
  shared = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  return shared;
}

// VadMachine connected to the real mic, reading the level about 30 times a second.
export class MicVad {
  constructor(options = {}) {
    this.options = options;
    this.timer = null;
    this.ctx = null;
  }

  // handlers: { onEvent(name), onLevel(0..1) }
  async start(handlers) {
    this.stop();
    const stream = await micStream();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    const src = this.ctx.createMediaStreamSource(stream);
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const machine = new VadMachine(this.options);
    machine.reset(performance.now());
    this.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      handlers.onLevel?.(Math.min(1, rms / Math.max(machine.threshold * 4, 0.05)));
      for (const e of machine.feed(rms, performance.now())) handlers.onEvent?.(e);
      if (machine.done) this.stop();
    }, 30);
  }

  // Stop listening (the mic stream itself stays open for the next turn).
  stop() {
    clearInterval(this.timer);
    this.timer = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

// Can this browser analyse mic sound (Web Audio)?
export const vadSupported = () => Boolean(navigator.mediaDevices?.getUserMedia && (window.AudioContext || window.webkitAudioContext));
