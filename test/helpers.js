// Shared test helper: answer the person questions (name, gender, father's or
// husband's name…) and "anything else?" so a test can focus on its own part.
// The person questions themselves are tested in person.test.js.
import { step } from '../server/engine.js';

const ANSWERS = { name: 'My name is Ravi Kumar, male', gender: 'male', relative: 'Ramesh', senior: 'no', exServiceman: 'no', phone: 'skip', home: 'same area', pincode: 'skip', earlier: 'no' };

// Keep answering while the assistant asks about the person or "anything else?".
export async function pastClosing(s, r) {
  for (let i = 0; i < 12 && (s.state === 'PERSON' || s.state === 'EXTRA'); i++) {
    r = await step(s, { text: s.state === 'EXTRA' ? 'no' : ANSWERS[s.asking] || 'skip' });
  }
  return r;
}
