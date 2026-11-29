// "Pick on map": for when the citizen wants to show the exact spot, or the
// problem is somewhere else (they are at home, the pothole is on the main road).
//
// A full-screen map opens at the person's live location (a blue dot that
// follows them as they walk). The pin stays in the middle of the screen and
// the person moves the map under it, the way ride apps do; a tap also moves
// the map there. A search box finds a road, area or landmark. Under the map,
// the address at the pin ("100 Feet Road, Indiranagar") updates as it moves,
// so the person knows they have the right place. "Use this place" sends the
// point like a GPS fix; the server then finds the landmark, street, ward,
// zone and PIN code.
//
// Leaflet and OpenStreetMap tiles load only when the map is opened. Search
// and the address go through our server (/api/places, /api/place-at), which
// sends only the typed words or the map point to OpenStreetMap.
import { t, lang } from '/i18n/ui.js';
import { toast } from './core.js';

const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4';

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  return new Promise((resolve, reject) => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${LEAFLET}/leaflet.min.css` });
    const js = Object.assign(document.createElement('script'), { src: `${LEAFLET}/leaflet.min.js`, onload: () => resolve(window.L), onerror: reject });
    document.head.append(css, js);
  });
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

// Open the picker. `center` is where to start when the live location is not
// available ({ lat, lng, zoom }); `region` narrows the search to that city.
// Resolves with { lat, lng } when the citizen confirms, or null if they cancel.
export async function pickOnMap(center = { lat: 12.9716, lng: 77.5946, zoom: 13 }, { region = 'bengaluru' } = {}) {
  let L;
  try { L = await loadLeaflet(); } catch { toast(t('mapOffline')); return null; }
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'mappick';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', t('pickOnMap'));
    wrap.innerHTML = `<div class="mappick-head">
        <div class="mappick-search"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="${esc(t('searchPlace'))}" aria-label="${esc(t('searchPlace'))}"><ul class="mappick-results" role="listbox" hidden></ul></div>
        <span class="muted">${esc(t('dragPin'))}</span>
      </div>
      <div class="mappick-body"><div class="mappick-map"></div><div class="mappick-pin" aria-hidden="true"></div>
        <button class="mappick-me" type="button" data-me>${esc(t('myLocation'))}</button></div>
      <div class="mappick-addr" aria-live="polite"></div>
      <div class="mappick-bar"><button class="secondary" type="button" data-cancel>${esc(t('cancel'))}</button><button class="primary" type="button" data-use>${esc(t('useThisPlace'))}</button></div>`;
    document.body.append(wrap);
    const $ = (sel) => wrap.querySelector(sel);
    const map = L.map($('.mappick-map'), { zoomControl: true, zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 180 }).setView([center.lat, center.lng], center.zoom || 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);

    // ---- the live location: a blue dot that follows the person
    let me = null; // latest { lat, lng }
    let dot = null;
    let ring = null;
    let firstFix = true;
    const watch = 'geolocation' in navigator ? navigator.geolocation.watchPosition((p) => {
      me = { lat: p.coords.latitude, lng: p.coords.longitude };
      const acc = Math.min(p.coords.accuracy || 30, 500);
      if (!dot) {
        ring = L.circle([me.lat, me.lng], { radius: acc, color: '#3b82f6', weight: 1, fillOpacity: 0.12 }).addTo(map);
        dot = L.circleMarker([me.lat, me.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#3b82f6', fillOpacity: 1 }).addTo(map);
      } else { dot.setLatLng([me.lat, me.lng]); ring.setLatLng([me.lat, me.lng]).setRadius(acc); }
      // Start at the person's own place, close enough to see the street.
      if (firstFix) { firstFix = false; map.setView([me.lat, me.lng], 18); }
    }, () => { $('[data-me]').hidden = true; }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }) : null;
    $('[data-me]').onclick = () => { if (me) map.setView([me.lat, me.lng], 18); else toast(t('noLocation')); };

    // ---- the address at the pin, as the map moves
    let addrTimer = null;
    const showAddress = () => {
      clearTimeout(addrTimer);
      $('.mappick-addr').textContent = '…';
      addrTimer = setTimeout(async () => {
        const c = map.getCenter();
        const r = await getJson(`/api/place-at?lat=${c.lat.toFixed(5)}&lng=${c.lng.toFixed(5)}`);
        $('.mappick-addr').textContent = r?.name || `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`;
      }, 700);
    };
    map.on('moveend', showAddress);
    showAddress();
    // A tap moves the map so the tapped spot is under the pin.
    map.on('click', (e) => map.panTo(e.latlng));

    // ---- search: our landmarks first, then OpenStreetMap places in the city
    const input = $('input');
    const results = $('.mappick-results');
    let searchTimer = null;
    let lastQ = '';
    const search = async () => {
      const q = input.value.trim();
      if (q.length < 3 || q === lastQ) { if (q.length < 3) results.hidden = true; return; }
      lastQ = q;
      const r = await getJson(`/api/places?q=${encodeURIComponent(q)}&region=${encodeURIComponent(region)}&lang=${lang()}`);
      if (input.value.trim() !== q) return; // the person kept typing
      const items = r?.items || [];
      results.innerHTML = items.length
        ? items.map((p, i) => `<li role="option" tabindex="0" data-i="${i}">${esc(p.name)}</li>`).join('')
        : `<li class="muted">${esc(t('noPlaces'))}</li>`;
      results.hidden = false;
      results.querySelectorAll('[data-i]').forEach((li) => {
        const go = () => { const p = items[li.dataset.i]; map.setView([p.lat, p.lng], 18); results.hidden = true; input.blur(); };
        li.onclick = go;
        li.onkeydown = (e) => { if (e.key === 'Enter') go(); };
      });
    };
    input.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(search, 600); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(searchTimer); lastQ = ''; search(); } });

    const close = (value) => {
      if (watch !== null) navigator.geolocation.clearWatch(watch);
      clearTimeout(addrTimer);
      clearTimeout(searchTimer);
      map.remove();
      wrap.remove();
      resolve(value);
    };
    $('[data-cancel]').onclick = () => close(null);
    $('[data-use]').onclick = () => { const c = map.getCenter(); close({ lat: c.lat, lng: c.lng }); };
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(null); });
    input.focus({ preventScroll: true });
  });
}
