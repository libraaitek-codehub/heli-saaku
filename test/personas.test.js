// The three test voices in the app (public/js/persona-lines.js) must play to
// the end: each line answers the question actually asked, and the last one
// files the complaint. A new question in the flow breaks this test, not the demo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startSession, step } from '../server/engine.js';
import { Store } from '../server/store.js';
import { PERSONAS } from '../public/js/persona-lines.js';

delete process.env.ANTHROPIC_API_KEY;
delete process.env.UNDERSTANDING;

for (const p of PERSONAS) {
  test(`test voice ${p.name} (${p.lang}) files on its last line`, async () => {
    const { session: s } = startSession({ lang: p.lang });
    s.store = new Store(null);
    let r;
    for (const [i, line] of p.lines.entries()) {
      assert.notEqual(s.state, 'FILED', `filed before line ${i + 1}: "${line}"`);
      r = await step(s, { text: line });
    }
    assert.equal(r.state, 'FILED', `still at ${s.state} (${s.asking || ''}) after the last line`);
  });
}
