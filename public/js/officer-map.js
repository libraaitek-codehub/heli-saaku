// The officer's map: one dot per complaint in their area (red urgent, amber
// open, green resolved; bigger when more people reported it). Tapping a dot
// opens the complaint. Uses Leaflet with OpenStreetMap tiles; without the
// internet the list still works and the map says so.
const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4';
// Dot colours, the same as the legend under the map.
const COLORS = { urgent: '#e5383b', open: '#f59e0b', done: '#22a06b' };

// Leaflet, the map, the layer holding the dots, the dot for each complaint,
// and whether the map was zoomed to fit the dots yet (only once, so it does
// not jump on every live update).
let L = null;
let map = null;
let layer = null;
const dots = new Map(); // complaint id -> marker
let fitted = false;

// Load Leaflet (map library) only when an officer signs in.
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  return new Promise((resolve, reject) => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${LEAFLET}/leaflet.min.css` });
    const js = Object.assign(document.createElement('script'), { src: `${LEAFLET}/leaflet.min.js`, onload: () => resolve(window.L), onerror: reject });
    document.head.append(css, js);
  });
}

// Create the map in `el`, centred on the pilot wards. Returns false when
// the map library could not load (no internet).
export async function initMap(el, note) {
  try {
    L = await loadLeaflet();
  } catch {
    el.innerHTML = '<p class="muted" style="padding:16px">The map needs an internet connection. The list below has every complaint.</p>';
    return false;
  }
  // Mouse wheel and trackpad zoom the map; pinch on phones.
  map = L.map(el, { scrollWheelZoom: true, zoomSnap: 0.5, zoomDelta: 0.5, wheelPxPerZoomLevel: 180, zoomControl: true }).setView([13.0, 77.565], 14);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  layer = L.layerGroup().addTo(map);
  note.textContent = 'Tap a dot to open it.';
  return true;
}

// urgent / open / done, for the colour.
const kind = (c, isOpen) => (!isOpen(c) ? 'done' : c.urgent ? 'urgent' : 'open');
// Make text safe to put inside HTML (tooltips show citizen words).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Redraw the dots for the complaints shown; `onPick(id)` when one is tapped.
export function drawMap(items, { selected, isOpen, label, onPick, note }) {
  if (!map) return;
  layer.clearLayers();
  dots.clear();
  const placed = items.filter((c) => Number.isFinite(c.location?.lat) && Number.isFinite(c.location?.lng));
  for (const c of placed) {
    const k = kind(c, isOpen);
    const m = L.circleMarker([c.location.lat, c.location.lng], {
      radius: Math.min(7 + c.count * 1.5, 18),
      color: c.id === selected ? '#0b6cff' : '#ffffff',
      weight: c.id === selected ? 4 : 2,
      fillColor: COLORS[k],
      fillOpacity: 0.9,
    });
    m.bindTooltip(`${esc(c.id)} · ${esc(label(c))}${c.count > 1 ? ` · ${c.count} people` : ''}`);
    m.on('click', () => onPick(c.id));
    m.addTo(layer);
    dots.set(c.id, m);
  }
  const missing = items.length - placed.length;
  note.textContent = missing ? `${missing} without a map point (the citizen's words are in the list).` : 'Tap a dot to open it.';
  if (!fitted && placed.length) {
    map.fitBounds(L.latLngBounds(placed.map((c) => [c.location.lat, c.location.lng])).pad(0.25), { maxZoom: 16 });
    fitted = true;
  }
}

// Bring a complaint's dot to the front and pan to it.
export function focusOnMap(id) {
  const m = dots.get(id);
  if (map && m) { m.bringToFront(); map.panTo(m.getLatLng(), { animate: true }); }
}
