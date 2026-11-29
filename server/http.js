// Small HTTP helpers shared by the routes: errors, input checks, JSON,
// request bodies and static files. No framework.
import fs from 'node:fs';
import path from 'node:path';

// Throw an HTTP error (caught in index.js and sent as { error }).
export function need(value, status, message) {
  if (!value) { const e = new Error(message); e.status = status; throw e; }
  return value;
}

// A string cut to `n` characters (anything else becomes '').
export const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
// The last 10 digits of an Indian mobile number, or null.
export function cleanPhone(p) { const d = String(p || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : null; }
// { lat, lng } only if both are real coordinates, else null.
export function validGps(g) {
  if (!g || typeof g.lat !== 'number' || typeof g.lng !== 'number') return null;
  return Math.abs(g.lat) <= 90 && Math.abs(g.lng) <= 180 ? { lat: g.lat, lng: g.lng } : null;
}

// Read a JSON request body (at most 4 MB: a photo fits, an attack does not).
export function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 4 * 1024 * 1024) { reject(Object.assign(new Error('Request too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

// Send a JSON reply. Never cached: it may hold personal data.
export function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

// Content types for the files we serve.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
// Short addresses for the pages.
const PAGES = { '/': '/index.html', '/report': '/app.html', '/officer': '/officer.html', '/embed-demo': '/embed-demo.html', '/terms': '/terms.html' };

// Serve a file from public/. A path that tries to leave the folder
// ("../../etc") is refused.
export function serveStatic(res, publicDir, pathname) {
  const clean = PAGES[pathname] || pathname;
  const file = path.normalize(path.join(publicDir, clean));
  if (!file.startsWith(publicDir)) return json(res, 403, { error: 'Forbidden' });
  return serveFile(res, file, frameHeaders(clean));
}

// Which websites may embed the chat (embed.js). Default: any website, so a
// ward office or residents' group can add it without asking. Set
// EMBED_ALLOWED_ORIGINS="https://a.example https://b.example" to restrict.
// The officer dashboard can never be embedded.
function frameHeaders(page) {
  if (page === '/officer.html') return { 'Content-Security-Policy': "frame-ancestors 'self'", 'X-Frame-Options': 'SAMEORIGIN' };
  const allowed = (process.env.EMBED_ALLOWED_ORIGINS || '').trim();
  if (page === '/app.html' && allowed) return { 'Content-Security-Policy': `frame-ancestors 'self' ${allowed}` };
  if (page === '/embed.js') return { 'Cache-Control': 'public, max-age=300' };
  return {};
}

// Send one file (404 if missing).
export function serveFile(res, file, headers = {}) {
  fs.readFile(file, (err, data) => {
    if (err) return json(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', ...headers });
    res.end(data);
  });
}
