// Map: OpenStreetMap tiles via Leaflet (loaded from unpkg when online); falls back to an
// offline schematic SVG drawn from the dataset coordinates.
import React, { useEffect, useMemo, useRef, useState } from 'react';

export function decodePolyline(str) {
  if (!str) return [];
  const pts = []; let i = 0, lat = 0, lon = 0;
  while (i < str.length) {
    for (const which of [0, 1]) {
      let b, shift = 0, result = 0;
      do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += d; else lon += d;
    }
    pts.push([lat / 1e5, lon / 1e5]);
  }
  return pts;
}

let leafletPromise = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    const t = setTimeout(() => reject(new Error('timeout')), 5000);
    s.onload = () => { clearTimeout(t); window.L ? resolve(window.L) : reject(new Error('no L')); };
    s.onerror = () => { clearTimeout(t); reject(new Error('blocked')); };
    document.head.appendChild(s);
  });
  leafletPromise.catch(() => { leafletPromise = null; });
  return leafletPromise;
}

export function MapView({ shape, stops = [], bus, nextSeq, lastSeq, height = 460, banner = 'DEMO TRACKING – SIMULATED LOCATION', markersOnly = false }) {
  const line = useMemo(() => { const p = decodePolyline(shape); return p.length > 1 ? p : stops.map((s) => [s.lat, s.lon]); }, [shape, stops]);
  const [mode, setMode] = useState('loading');
  const el = useRef(null), map = useRef(null), layers = useRef(null);

  useEffect(() => {
    let dead = false;
    loadLeaflet().then(() => !dead && setMode('leaflet')).catch(() => !dead && setMode('svg'));
    return () => { dead = true; };
  }, []);

  useEffect(() => {
    if (mode !== 'leaflet' || !el.current) return;
    const L = window.L;
    if (!map.current) {
      map.current = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map.current);
      layers.current = L.layerGroup().addTo(map.current);
    }
    const g = layers.current; g.clearLayers();
    if (line.length) {
      if (!markersOnly) L.polyline(line, { color: '#183153', weight: 5, opacity: 0.85 }).addTo(g);
      stops.forEach((s, i) => L.circleMarker([s.lat, s.lon], { radius: i === 0 || i === stops.length - 1 ? 7 : 4, color: i === nextSeq ? '#B71C2C' : '#183153', weight: 2, fillColor: lastSeq != null && i <= lastSeq ? '#183153' : '#fff', fillOpacity: 1 }).bindTooltip(`${s.name} · ${s.time || ''}`).addTo(g));
      if (bus) L.marker([bus.lat, bus.lon], { icon: L.divIcon({ className: '', html: '<div class="bus-marker"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg></div>', iconSize: [36, 36], iconAnchor: [18, 18] }) }).addTo(g);
      map.current.fitBounds(L.latLngBounds(line), { padding: [30, 30] });
    }
    setTimeout(() => map.current?.invalidateSize(), 50);
  }, [mode, line, stops, bus, nextSeq, lastSeq]);

  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  return (
    <div className="map-box" style={{ height }}>
      {banner && <div className="map-banner">{banner}</div>}
      {mode === 'leaflet' && <div ref={el} style={{ width: '100%', height: '100%' }} />}
      {mode === 'svg' && <SvgMap markersOnly={markersOnly} line={line} stops={stops} bus={bus} nextSeq={nextSeq} lastSeq={lastSeq} />}
      {mode === 'loading' && <div style={{ display: 'grid', placeItems: 'center', height: '100%' }}><div className="spinner" /></div>}
    </div>
  );
}

function SvgMap({ line, stops, bus, nextSeq, lastSeq, markersOnly }) {
  if (!line.length) return null;
  const lats = line.map((p) => p[0]), lons = line.map((p) => p[1]);
  const [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  const k = Math.cos(((a + b) / 2) * Math.PI / 180);
  const w = Math.max((d - c) * k, 0.01), h = Math.max(b - a, 0.01);
  const W = 800, H = 460, pad = 40;
  const s = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h);
  const X = (lon) => pad + ((lon - c) * k) * s + ((W - 2 * pad) - w * s) / 2;
  const Y = (lat) => H - pad - (lat - a) * s - ((H - 2 * pad) - h * s) / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ background: '#EEF3F8' }} role="img" aria-label="Schematic route map">
      <defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#DCE4EF" /></pattern></defs>
      <rect width={W} height={H} fill="url(#grid)" />
      {!markersOnly && <polyline points={line.map((p) => `${X(p[1])},${Y(p[0])}`).join(' ')} fill="none" stroke="#183153" strokeWidth="4" strokeLinejoin="round" opacity=".85" />}
      {stops.map((st, i) => (
        <g key={i}>
          <circle cx={X(st.lon)} cy={Y(st.lat)} r={i === 0 || i === stops.length - 1 ? 7 : 4} fill={lastSeq != null && i <= lastSeq ? '#183153' : '#fff'} stroke={i === nextSeq ? '#B71C2C' : '#183153'} strokeWidth="2"><title>{st.name} {st.time}</title></circle>
          {(markersOnly || i === 0 || i === stops.length - 1) && <text x={X(st.lon) + 10} y={Y(st.lat) - 8} fontSize="13" fontWeight="700" fill="#183153">{st.name}</text>}
        </g>
      ))}
      {bus && <g transform={`translate(${X(bus.lon)} ${Y(bus.lat)})`}><circle r="18" fill="#B71C2C" opacity=".2" /><circle r="11" fill="#B71C2C" stroke="#fff" strokeWidth="3" /></g>}
      <text x={W - 12} y={H - 12} fontSize="11" fill="#64748B" textAnchor="end">Offline schematic map · coordinates from dataset</text>
    </svg>
  );
}
