/* A Leaflet map with a text list beside it, so nothing is only on the map. */
import { escape } from '../core/html.js?v=20261225134852-00a8442b34';
let current = null;
/** One point with half a position would stop the whole map, so it is left off. */
const placed = p => Number.isFinite(p?.lat) && Number.isFinite(p?.lng);
export function drawMap(node, all, { home = null, label = 'Map' } = {}) {
  current?.remove(); current = null; const points = all.filter(placed); if (!placed(home)) home = null;
  if (!node || !window.L || !(points.length || home)) return;
  const L = window.L, map = L.map(node, { scrollWheelZoom: false, attributionControl: true });
  current = map;
  node.setAttribute('role', 'region'); node.setAttribute('aria-label', label);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenStreetMap contributors' }).addTo(map);
  const css = getComputedStyle(document.documentElement), accent = css.getPropertyValue('--accent').trim(), ink = css.getPropertyValue('--ink').trim(), panel = css.getPropertyValue('--panel').trim();
  const at = [];
  for (const p of points) {
    at.push([p.lat, p.lng]);
    L.circleMarker([p.lat, p.lng], { radius: Math.min(16, 7 + (p.size || 0)), color: panel, weight: 2, fillColor: accent, fillOpacity: 0.95 }).addTo(map)
      .bindPopup(`<b>${escape(p.name)}</b>${p.note ? `<br>${escape(p.note)}` : ''}${p.href ? `<br><a href="${escape(p.href)}">Open</a>` : ''}`);
  }
  if (home) { at.push([home.lat, home.lng]); L.circleMarker([home.lat, home.lng], { radius: 8, color: ink, weight: 3, fillColor: panel, fillOpacity: 1 }).addTo(map).bindPopup(`<b>Home</b><br>${escape(home.label)}`); }
  map.fitBounds(L.latLngBounds(at).pad(0.18), { maxZoom: 12, animate: false });
}
