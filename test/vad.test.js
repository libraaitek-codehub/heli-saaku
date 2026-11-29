// Voice activity detection: VadMachine fed made-up sound levels over time,
// so we can check when a turn ends without a real microphone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VadMachine } from '../public/vad.js';

// Feed a level every 30 ms for `ms` milliseconds; collect events with times.
function run(machine, segments) {
  const events = [];
  let t = 0;
  machine.reset(0);
  for (const [level, ms] of segments) {
    for (const end = t + ms; t < end; t += 30) {
      for (const e of machine.feed(level, t)) events.push([e, t]);
    }
  }
  return events;
}

test('speech then 1.2 s of quiet ends the turn', () => {
  const ev = run(new VadMachine(), [[0.004, 600], [0.08, 1500], [0.004, 1500]]);
  assert.deepEqual(ev.map((e) => e[0]), ['speechstart', 'speechend']);
  const end = ev[1][1];
  assert.ok(end >= 2100 + 1200 - 60 && end <= 2100 + 1200 + 90, `ended at ${end}`);
});

test('a short pause inside a sentence does not end the turn', () => {
  const ev = run(new VadMachine(), [[0.004, 500], [0.08, 900], [0.004, 700], [0.08, 900], [0.004, 1400]]);
  assert.deepEqual(ev.map((e) => e[0]), ['speechstart', 'speechend']);
});

test('nobody speaks for 8 s: no-speech', () => {
  const ev = run(new VadMachine(), [[0.004, 9000]]);
  assert.deepEqual(ev.map((e) => e[0]), ['nospeech']);
});

test('a click or tap noise (under 160 ms) is not speech', () => {
  const ev = run(new VadMachine(), [[0.004, 500], [0.2, 90], [0.004, 9000]]);
  assert.deepEqual(ev.map((e) => e[0]), ['nospeech']);
});

test('steady background noise (a fan, traffic) is learned, not taken as speech', () => {
  const noisy = run(new VadMachine(), [[0.03, 9000]]);
  assert.deepEqual(noisy.map((e) => e[0]), ['nospeech']);
  const voiceOverNoise = run(new VadMachine(), [[0.03, 600], [0.15, 1000], [0.03, 1500]]);
  assert.deepEqual(voiceOverNoise.map((e) => e[0]), ['speechstart', 'speechend']);
});
