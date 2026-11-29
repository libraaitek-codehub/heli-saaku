// Two panels on a complaint, for the officer:
//
//   Assessment  how serious it is (level and score), why, whether it looks
//               genuine (signals, not proof), what the photo shows, and the
//               suggested next step. The rules' version shows at once; the AI's
//               version replaces it when it arrives (only if an AI key is set).
//   Verify      show the number and call the citizen (each reveal is logged),
//               record what the call found (verified, not genuine, no
//               response), write notes, and close with a reason.
// Notes and the assessment are internal: the citizen never sees them.
import { esc } from './officer-util.js';

const LEVEL = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };
const GENUINE = { likely: 'Looks genuine', unclear: 'Needs a call to confirm', doubtful: 'Doubtful: verify before sending a team' };
const OUTCOME = { called: 'Called', verified: 'Verified: genuine', 'not-genuine': 'Not genuine', 'no-response': 'Citizen not responding' };
const BY = { rules: 'rules (no AI key)', claude: 'Claude', gemini: 'Gemini', sarvam: 'Sarvam AI' };

// The assessment panel. `a` is from the server (rules or AI).
export function assessmentHtml(a, { loading = false } = {}) {
  if (!a) return '';
  const photo = a.photo
    ? `<p class="small"><b>Photo:</b> ${a.photo.seen ? `${esc(a.photo.shows)} <span class="tag ${a.photo.matches === 'yes' ? '' : 'warn'}">${a.photo.matches === 'yes' ? 'Matches the complaint' : a.photo.matches === 'no' ? 'Does not match' : 'Unclear'}</span>` : esc(a.photo.note)}</p>`
    : '';
  const plus = a.signals?.plus?.map((s) => `<li class="ok">${esc(s)}</li>`).join('') || '';
  const minus = a.signals?.minus?.map((s) => `<li class="no">${esc(s)}</li>`).join('') || '';
  const ai = a.aiSignals?.length ? a.aiSignals.map((s) => `<li>${esc(s)}</li>`).join('') : '';
  return `
    <div class="assess sev-${esc(a.level)}">
      <div class="assess-top">
        <span class="sev">${esc(LEVEL[a.level] || a.level)} · ${esc(a.score)}/10</span>
        <span class="tag ${a.genuine === 'likely' ? '' : 'warn'}">${esc(GENUINE[a.genuine] || a.genuine)}</span>
        <span class="spacer"></span>
        <span class="faint small">${loading ? 'AI is reading it…' : `by ${esc(BY[a.by] || a.by)}`}</span>
      </div>
      ${a.summary ? `<p>${esc(a.summary)}</p>` : ''}
      <p class="small"><b>Why:</b> ${a.reasons.map(esc).join(' · ')}</p>
      ${photo}
      <ul class="signals">${plus}${minus}${ai}</ul>
      <p class="small"><b>Next step:</b> ${esc(a.action)}</p>
      <p class="faint small">Signals, not proof. Call the citizen to verify before closing a report as not genuine.</p>
    </div>`;
}

// The verify panel: call, outcome, notes, close.
export function verifyHtml(c, closeReasons) {
  const notes = (c.notes || []).slice().reverse().map((n) => `<li><span class="faint small">${esc(new Date(n.at).toLocaleString())} · ${esc(n.officerName || n.officer)}</span>${n.outcome ? ` <span class="tag">${esc(OUTCOME[n.outcome])}</span>` : ''}${n.text ? `<br>${esc(n.text)}` : ''}</li>`).join('');
  const closed = c.status === 'Closed' || c.status === 'Resolved';
  return `
    <div class="verify">
      <div class="call">
        <span id="v-numbers" class="small">${c.reporters.some((r) => r.phone) ? 'Number hidden for privacy.' : 'The citizen gave no number.'}</span>
        ${c.reporters.some((r) => r.phone) ? '<button class="pill" id="v-reveal" type="button">Show number to call</button>' : ''}
        ${c.verification ? `<span class="tag ${c.verification === 'verified' ? '' : 'warn'}">${esc(OUTCOME[c.verification])}</span>` : ''}
      </div>
      <label class="small" for="v-text"><b>Notes and insights</b> (only officers see these)</label>
      <textarea id="v-text" rows="3" maxlength="1000" placeholder="What did you find? For example: spoke to the citizen, the pothole is about 1 m wide, near the school gate."></textarea>
      <div class="actions">
        <button class="secondary" type="button" data-outcome="verified">Verified: genuine</button>
        <button class="secondary" type="button" data-outcome="no-response">Not responding</button>
        <button class="secondary" type="button" data-outcome="not-genuine">Not genuine</button>
        <button class="secondary" type="button" data-outcome="">Save note</button>
      </div>
      ${notes ? `<ul class="notes">${notes}</ul>` : ''}
      ${closed ? '' : `<div class="actions closebar">
        <select id="v-reason" aria-label="Why close it">${closeReasons.map((r) => `<option>${esc(r)}</option>`).join('')}</select>
        <button class="secondary" type="button" id="v-close">Close complaint</button>
      </div>`}
    </div>`;
}

// Wire the verify panel's buttons. `post` is the signed-in POST helper;
// `onChanged` reloads the dashboard.
export function wireVerify(box, c, { post, onChanged }) {
  box.querySelector('#v-reveal')?.addEventListener('click', async () => {
    const { numbers } = await post(`/api/officer/complaints/${c.id}/phone`);
    box.querySelector('#v-numbers').innerHTML = numbers.map((n) => `${esc(n.name)}: <a href="tel:${esc(n.phone)}">${esc(n.phone)}</a>`).join(' · ');
    box.querySelector('#v-reveal').remove();
  });
  box.querySelectorAll('[data-outcome]').forEach((b) => b.addEventListener('click', async () => {
    const text = box.querySelector('#v-text').value;
    if (!text.trim() && !b.dataset.outcome) return;
    await post(`/api/officer/complaints/${c.id}/note`, { text, outcome: b.dataset.outcome || undefined });
    onChanged();
  }));
  box.querySelector('#v-close')?.addEventListener('click', async () => {
    const reason = box.querySelector('#v-reason').value;
    const text = box.querySelector('#v-text').value.trim();
    if (text) await post(`/api/officer/complaints/${c.id}/note`, { text });
    await post(`/api/officer/complaints/${c.id}/status`, { status: 'Closed', reason });
    onChanged();
  });
}
