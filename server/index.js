// Heli Saaku server: plain Node, no framework. Starts with no keys.
//   index.js        start-up, the request handler and HTTPS for phones
//   routes/*.js     the API, one file per audience (citizen, officer, speech, config)
//   live.js         live updates;  http.js  shared HTTP helpers;  auth.js  officer sign-in
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Store } from './store.js';
import { createAuth } from './auth.js';
import { liveUpdates } from './live.js';
import { json, readBody, serveFile, serveStatic } from './http.js';
import { configRoutes } from './routes/config.js';
import { citizenRoutes } from './routes/citizen.js';
import { speechRoutes } from './routes/speech.js';
import { officerRoutes } from './routes/officer.js';
import { aiFirst, llmProvider } from './llm.js';
import { speechEngines } from './speech.js';
import { ensureCertificate } from './tls.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

// Read optional keys from .env when running with plain `node` (Docker passes
// them as environment variables instead). Values already set win. The other
// modules read process.env only when called, never at load time, so loading
// the file here (after the imports) is early enough.
const ENV_FILE = path.join(ROOT, '..', '.env');
if (fs.existsSync(ENV_FILE)) {
  try { process.loadEnvFile(ENV_FILE); } catch (err) { console.warn(`[env] could not read .env: ${err.message}`); }
}

const PUBLIC = path.join(ROOT, '..', 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, '..', 'runtime');
const PHOTO_DIR = path.join(DATA_DIR, 'photos');
const PORT = Number(process.env.PORT || 3000);
const SESSION_IDLE_MS = 2 * 3600 * 1000;

export function createApp({ dataDir = DATA_DIR, officers } = {}) {
  const store = new Store(dataDir);
  const auth = createAuth(officers ? { officers } : {});
  const sessions = new Map();

  // Forget idle conversations after 2 hours.
  const sweep = setInterval(() => {
    const cutoff = Date.now() - SESSION_IDLE_MS;
    for (const [id, s] of sessions) if (s.createdAt < cutoff) sessions.delete(id);
  }, 600000);
  sweep.unref();

  const ctx = { store, sessions, auth, photoDir: PHOTO_DIR };
  const routes = [...configRoutes(), ...citizenRoutes(ctx), ...speechRoutes(ctx), ...officerRoutes(ctx)];
  const sse = liveUpdates(auth);

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname === '/api/events') return sse(req, res, url);
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (url.pathname.startsWith('/photos/')) return serveFile(res, path.join(PHOTO_DIR, path.basename(url.pathname)));
      return serveStatic(res, PUBLIC, url.pathname);
    } catch (err) {
      const status = err.status || 500;
      if (status === 500) console.error(err);
      return json(res, status, { error: status === 500 ? 'Something went wrong' : err.message });
    }
  }

  // A route returns JSON, or { binary, type } for audio, or { setCookie, ... }.
  async function api(req, res, url) {
    const route = routes.find(([m, re]) => m === req.method && re.test(url.pathname));
    if (!route) return json(res, 404, { error: 'Not found' });
    const body = req.method === 'POST' ? await readBody(req) : {};
    const result = await route[2](body, url.pathname.match(route[1]), url, req);
    if (result && Buffer.isBuffer(result.binary)) {
      res.writeHead(200, { 'Content-Type': result.type, 'Cache-Control': 'no-store' });
      return res.end(result.binary);
    }
    if (result?.setCookie) {
      const { setCookie, ...rest } = result;
      // Secure on HTTPS (directly, or behind a proxy that says so).
      const secure = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
      res.setHeader('Set-Cookie', secure ? `${setCookie}; Secure` : setCookie);
      return json(res, 200, rest);
    }
    return json(res, 200, result);
  }

  return { server: http.createServer(handle), handle, store, sessions };
}

function start() {
  const { server, handle } = createApp();
  server.listen(PORT, () => {
    console.log(`Heli Saaku is running: home http://localhost:${PORT}  ·  report http://localhost:${PORT}/report  ·  officer dashboard http://localhost:${PORT}/officer`);
    const sp = speechEngines();
    console.log(`AI form-filling: ${llmProvider() || 'off (no AI key, or LLM_PROVIDER=rules; rules are used)'}`);
    console.log(`Understanding: ${aiFirst() ? 'AI first, rules fill gaps' : 'rules first, AI helps'}`);
    console.log(`Listening: ${sp.stt}${sp.sttFallback ? ` (then ${sp.sttFallback})` : ''} · Speaking: ${sp.tts}`);
  });

  // HTTPS for testing on a phone (the mic needs https): `npm run https`, or HTTPS=1.
  if (process.argv.includes('--https') || process.env.HTTPS === '1') {
    const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
    try {
      const { key, cert, ips } = ensureCertificate(path.join(DATA_DIR, 'certs'));
      https.createServer({ key, cert }, handle).listen(HTTPS_PORT, () => {
        console.log(`HTTPS for phones: ${ips.map((ip) => `https://${ip}:${HTTPS_PORT}/report`).join('  ') || `https://localhost:${HTTPS_PORT}`}`);
        console.log('  (same Wi-Fi as this computer; the phone warns the certificate is self-made: tap Advanced -> Proceed)');
      });
    } catch (err) {
      console.warn(`[https] could not start (is openssl installed?): ${err.message}`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) start();
