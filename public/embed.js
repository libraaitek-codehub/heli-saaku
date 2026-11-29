/*! Heli Saaku embed. Add a voice complaint button to any website:
 *
 *   <script src="https://YOUR-HELI-SAAKU-HOST/embed.js"
 *           data-lang="kn" data-theme="light" data-position="right"
 *           data-label="Report a problem" async></script>
 *
 * The deploying department's own identity (shown on the button and as a
 * "Provided by" bar inside the chat). Supply your own logo; this widget never
 * ships any government emblem.
 *   data-logo="/img/our-logo.png"  data-org="Ludhiana Municipal Corporation"
 *
 * Where it runs (decides the government forms it fills):
 *   data-region="bengaluru"  Sahaaya + Karnataka Praja Seva + CPGRAMS (default)
 *   data-region="digit" data-state="Punjab" data-city="Ludhiana"
 *                            a city on eGov DIGIT PGR + CPGRAMS
 *   data-region="india" data-state="..."   CPGRAMS (central) only
 *
 * Everything (voice, hands-free, hazard check, the editable form, filing to
 * the ward officer) runs inside an isolated frame served by Heli Saaku, so the
 * host page's styles can't break it and it can't read the host page.
 *
 * JavaScript API for the host page:
 *   HeliSaaku.open()   HeliSaaku.close()
 *   HeliSaaku.on('filed', ({ id, merged, urgent }) => { ... })
 *   HeliSaaku.on('open' | 'close', () => { ... })
 */
(() => {
  if (window.HeliSaaku) return;
  // Only http(s) image addresses, resolved against the host page.
  function safeImageUrl(v) {
    if (!v) return '';
    try {
      const u = new URL(v, location.href);
      return (u.protocol === 'https:' || u.protocol === 'http:') && u.href.length <= 400 ? u.href : '';
    } catch { return ''; }
  }
  const script = document.currentScript;
  if (!script) return;
  const origin = new URL(script.src, location.href).origin;
  const d = script.dataset;
  const cfg = {
    lang: ['kn', 'hi', 'ta', 'en'].includes(d.lang) ? d.lang : '',
    theme: d.theme === 'light' || d.theme === 'dark' ? d.theme : '',
    side: d.position === 'left' ? 'left' : 'right',
    label: (d.label || 'Report a problem').slice(0, 40),
    button: d.button !== 'false',
    region: ['bengaluru', 'digit', 'india'].includes(d.region) ? d.region : '',
    state: (d.state || '').slice(0, 40),
    city: (d.city || '').slice(0, 40),
    org: (d.org || '').replace(/[<>]/g, '').slice(0, 60),
    logo: safeImageUrl(d.logo),
  };

  const host = document.createElement('div');
  host.id = 'heli-saaku-embed';
  const root = host.attachShadow({ mode: 'open' });
  const side = cfg.side;
  root.innerHTML = `
<style>
  :host { all: initial; }
  * { box-sizing: border-box; }
  .launch { position: fixed; ${side}: 20px; bottom: 20px; z-index: 2147483000; display: inline-flex; align-items: center; gap: 10px;
    border: none; border-radius: 999px; padding: 8px 18px 8px 8px; cursor: pointer; font: 700 15px/1.2 system-ui, -apple-system, 'Segoe UI', sans-serif;
    color: #fff; background: #0d2226; box-shadow: 0 10px 30px rgba(0, 0, 0, .28); }
  .launch:focus-visible { outline: 3px solid #3bf0cf; outline-offset: 3px; }
  .logo { width: 34px; height: 34px; border-radius: 9px; background: #fff; object-fit: contain; padding: 3px; flex-shrink: 0; }
  .orb { width: 40px; height: 40px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
    background: radial-gradient(circle at 34% 28%, #ffe1c2 0%, #ffa45c 26%, #f26a21 60%, #a9370b 100%); box-shadow: inset 0 -5px 10px rgba(110, 25, 0, .5); }
  .panel { position: fixed; ${side}: 20px; bottom: 84px; z-index: 2147483001; width: 400px; height: min(680px, calc(100vh - 110px));
    border-radius: 22px; overflow: hidden; background: #051519; box-shadow: 0 24px 70px rgba(0, 0, 0, .4); display: none; }
  .panel.open { display: block; }
  iframe { width: 100%; height: 100%; border: 0; display: block; }
  @media (max-width: 560px) {
    .panel { inset: 0; width: 100%; height: 100%; border-radius: 0; }
    .panel.open + .launch, .launch.hidden { display: none; }
  }
  .launch.hidden { display: none; }
</style>
<div class="panel" role="dialog" aria-modal="false" aria-label="Heli Saaku: report a civic problem"></div>
<button class="launch${cfg.button ? '' : ' hidden'}" type="button" aria-expanded="false">
  <img class="logo" alt="" hidden>
  <span class="orb" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg></span>
  <span class="text"></span>
</button>`;
  const panel = root.querySelector('.panel');
  const launch = root.querySelector('.launch');
  root.querySelector('.text').textContent = cfg.label;
  if (cfg.logo) {
    const img = root.querySelector('.logo');
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => { img.hidden = true; };
    img.src = cfg.logo;
    img.hidden = false;
  }
  if (cfg.org) launch.setAttribute('aria-label', `${cfg.label}, ${cfg.org}`);

  const listeners = {};
  const emit = (type, data) => (listeners[type] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });

  let frame = null;
  function open() {
    if (!frame) {
      // Load only when first opened, so the host page stays fast.
      const q = new URLSearchParams({ embed: '1' });
      if (cfg.lang) q.set('lang', cfg.lang);
      if (cfg.theme) q.set('theme', cfg.theme);
      if (cfg.region) q.set('region', cfg.region);
      if (cfg.state) q.set('state', cfg.state);
      if (cfg.city) q.set('city', cfg.city);
      if (cfg.org) q.set('org', cfg.org);
      if (cfg.logo) q.set('logo', cfg.logo);
      frame = document.createElement('iframe');
      frame.title = cfg.org ? `${cfg.org}: report a civic problem by voice` : 'Heli Saaku: report a civic problem by voice';
      frame.allow = 'microphone; geolocation; autoplay';
      frame.src = `${origin}/report?${q}`;
      panel.append(frame);
    }
    panel.classList.add('open');
    launch.setAttribute('aria-expanded', 'true');
    frame.focus();
    emit('open');
  }
  function close() {
    if (!panel.classList.contains('open')) return;
    panel.classList.remove('open');
    launch.setAttribute('aria-expanded', 'false');
    frame?.contentWindow?.postMessage({ source: 'heli-saaku-host', type: 'closed' }, origin);
    launch.focus();
    emit('close');
  }

  launch.addEventListener('click', () => (panel.classList.contains('open') ? close() : open()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // Messages from the Heli Saaku frame. Only trust our own origin.
  window.addEventListener('message', (e) => {
    if (e.origin !== origin || !e.data || e.data.source !== 'heli-saaku') return;
    if (e.data.type === 'close') close();
    if (e.data.type === 'filed') emit('filed', { id: e.data.id, merged: Boolean(e.data.merged), urgent: Boolean(e.data.urgent) });
  });

  window.HeliSaaku = {
    open,
    close,
    on(type, fn) { (listeners[type] ||= []).push(fn); return () => { listeners[type] = listeners[type].filter((f) => f !== fn); }; },
  };
  (document.body ? Promise.resolve() : new Promise((r) => document.addEventListener('DOMContentLoaded', r))).then(() => document.body.append(host));
})();
