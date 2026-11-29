// Live updates (server-sent events). A signed-in officer gets new, merged and
// changed complaints in their own area; a citizen's phone (?ids=) hears only
// its own complaints' status changes, in its language.
import { events } from './store.js';
import { canSee } from './auth.js';
import { LANGS, say, STATUS_WORDS } from './i18n.js';
import { json } from './http.js';

// Returns the handler for GET /api/events.
export function liveUpdates(auth) {
  return function sse(req, res, url) {
    const watch = url.searchParams.get('ids')?.split(',').filter(Boolean) || null;
    const lang = LANGS[url.searchParams.get('lang')] ? url.searchParams.get('lang') : 'en';
    const officer = watch ? null : auth.officer(req);
    if (!watch && !officer) return json(res, 401, { error: 'Please sign in' });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': connected\n\n');
    const onEvent = (e) => {
      if (watch ? !watch.includes(e.complaint.id) : !canSee(officer, e.complaint)) return;
      const payload = { type: e.type, id: e.complaint.id, status: e.complaint.status, count: e.complaint.count, urgent: e.complaint.urgent };
      if (watch && e.type === 'status') {
        payload.say = say('statusUpdate', lang, { id: e.complaint.id, status: STATUS_WORDS[e.complaint.status]?.[lang] || e.complaint.status });
      }
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };
    events.on('complaint', onEvent);
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); events.off('complaint', onEvent); });
  };
}
