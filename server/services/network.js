// APSRTC network (stops, places, services, timetables, shapes) loaded from the
// imported community GTFS dataset. Read-only, held in memory.
import fs from 'node:fs';
import path from 'node:path';
import { haversineKm, hhmm, titleCase, log, nowIST } from '../lib/util.js';

export const CITY_TYPES = new Set(['CITY ORDINARY', 'METRO EXPRESS', 'METRO LUXURY A/C']);

const TYPE_LABEL = {
  'PALLEVELUGU': 'Pallevelugu', 'CITY ORDINARY': 'City Ordinary', 'EXPRESS': 'Express', 'OTHER': 'Category not specified',
  'ULTRA DELUXE': 'Ultra Deluxe', 'METRO EXPRESS': 'Metro Express', 'ULTRA PALLEVELUGU': 'Ultra Pallevelugu',
  'SAPTAGIRI EXPRESS': 'Sapthagiri Express', 'SUPER LUXURY': 'Super Luxury', 'GREEN SAPTAGIRI(2+2 AC GHAT EV)': 'Green Sapthagiri AC (Ghat, EV)',
  'METRO LUXURY A/C': 'Metro Luxury AC', 'AERO EXPRESS': 'Aero Express', 'GREEN SAPTAGIRI(2+2 AC EV)': 'Green Sapthagiri AC (EV)',
  'INDRA AC': 'Indra AC', 'PARKING': 'Parking', 'ULTRA DELUXE-TEN': 'Ultra Deluxe', 'AMARAVATHI MULTIAXLE AC': 'Amaravathi Multi-axle AC',
};
export const typeLabel = (t) => TYPE_LABEL[t] || titleCase(t || '');
export const isAC = (t) => /AC|A\/C|INDRA|AMARAVATHI|AERO|DOLPHIN|STAR LINER|NIGHT RIDER/.test(t || '');

export function loadNetwork(dir) {
  const t0 = Date.now();
  const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const stops = read('stops.json'); // [sid, name, lat, lon]
  const { types, services: rawSvc } = read('services.json');
  const routes = read('routes.json'); // [route_id, short, long, desc]
  const placesRaw = read('places.json'); // [display, [names], count]
  const shapes = read('shapes.json');
  const stats = read('stats.json');
  const report = read('import_report.json');

  const nameToStops = new Map();
  stops.forEach((s, i) => {
    if (!nameToStops.has(s[1])) nameToStops.set(s[1], []);
    nameToStops.get(s[1]).push(i);
  });

  const services = rawSvc.map((r, idx) => ({
    idx, id: r[0], num: r[1], type: types[r[2]], depot: r[3], route: r[4], shape: r[5], stops: r[6], times: r[7], delays: r[8],
  }));
  const byId = new Map(services.map((s) => [s.id, s]));
  const byNum = new Map();
  services.forEach((s) => { if (!byNum.has(s.num)) byNum.set(s.num, []); byNum.get(s.num).push(s); });

  const stopSvc = new Map(); // stopIdx -> [svcIdx, pos, svcIdx, pos...]
  services.forEach((s) => s.stops.forEach((st, pos) => {
    let a = stopSvc.get(st);
    if (!a) stopSvc.set(st, (a = []));
    a.push(s.idx, pos);
  }));

  const places = placesRaw.map(([display, names, count]) => ({
    name: display, key: display.toLowerCase(), names, count,
    stopIdx: names.flatMap((n) => nameToStops.get(n) || []),
  }));
  const placeByKey = new Map();
  places.forEach((p) => { if (!placeByKey.has(p.key)) placeByKey.set(p.key, p); });
  // let dataset spellings resolve to the alias place too (e.g. "TIRUPATHI" -> Tirupati)
  places.forEach((p) => p.names.forEach((n) => { if (!placeByKey.has(n.toLowerCase())) placeByKey.set(n.toLowerCase(), p); }));

  // cumulative km along each service (straight-line between stops x 1.2 road factor)
  const kmCache = new Map();
  const cumKm = (s) => {
    let c = kmCache.get(s.idx);
    if (c) return c;
    c = [0];
    for (let i = 1; i < s.stops.length; i++) {
      const a = stops[s.stops[i - 1]], b = stops[s.stops[i]];
      c.push(c[i - 1] + haversineKm([a[2], a[3]], [b[2], b[3]]) * 1.2);
    }
    kmCache.set(s.idx, c);
    return c;
  };

  function resolvePlace(q) {
    if (!q) return null;
    const k = String(q).trim().toLowerCase();
    return placeByKey.get(k) || places.find((p) => p.key.startsWith(k)) || null;
  }

  function suggest(q, limit = 8) {
    const k = String(q || '').trim().toLowerCase();
    if (!k) return places.slice(0, limit).map(pub);
    const starts = [], contains = [];
    for (const p of places) {
      if (p.key.startsWith(k) || p.names.some((n) => n.toLowerCase().startsWith(k))) starts.push(p);
      else if (p.key.includes(k)) contains.push(p);
      if (starts.length >= limit) break;
    }
    return [...starts, ...contains].slice(0, limit).map(pub);
  }
  const pub = (p) => ({ name: p.name, services: p.count, stops: p.stopIdx.length });

  // services passing `from` then `to`
  function between(fromPlace, toPlace) {
    const toSet = new Set(toPlace.stopIdx);
    const found = new Map();
    for (const st of fromPlace.stopIdx) {
      const a = stopSvc.get(st);
      if (!a) continue;
      for (let k = 0; k < a.length; k += 2) {
        const s = services[a[k]], i = a[k + 1];
        if (found.has(s.idx) && found.get(s.idx).i <= i) continue;
        for (let j = i + 1; j < s.stops.length; j++) {
          if (toSet.has(s.stops[j])) { found.set(s.idx, { s, i, j }); break; }
        }
      }
    }
    return [...found.values()];
  }

  const stopPub = (i) => ({ idx: i, id: stops[i][0], name: titleCase(stops[i][1]), lat: stops[i][2], lon: stops[i][3] });
  const routeOf = (s) => (s.route >= 0 ? { id: routes[s.route][0], code: routes[s.route][1], name: routes[s.route][2], desc: routes[s.route][3] } : null);

  function svcSummary(s) {
    return {
      id: s.id, number: s.num, type: s.type, typeLabel: typeLabel(s.type), depot: titleCase(s.depot || ''),
      origin: titleCase(stops[s.stops[0]][1]), destination: titleCase(stops[s.stops[s.stops.length - 1]][1]),
      start: hhmm(s.times[0]), end: hhmm(s.times[s.times.length - 1]),
      durationMin: s.times[s.times.length - 1] - s.times[0], stopCount: s.stops.length,
      city: CITY_TYPES.has(s.type), route: routeOf(s),
    };
  }

  function serviceDetail(id) {
    const s = byId.get(id);
    if (!s) return null;
    const km = cumKm(s);
    return {
      ...svcSummary(s),
      stops: s.stops.map((st, i) => ({ ...stopPub(st), seq: i, time: hhmm(s.times[i]), min: s.times[i], typicalDelayMin: s.delays?.[i] ?? null, km: Math.round(km[i]) })),
      shape: shapes[s.shape] || null,
      distanceKm: Math.round(km[km.length - 1]),
    };
  }

  function timetable({ kind = 'all', from, to, type, depot, after, before, q, number }) {
    let list;
    const fp = from ? resolvePlace(from) : null;
    const tp = to ? resolvePlace(to) : null;
    if (fp && tp) list = between(fp, tp).map(({ s, i, j }) => ({ s, i, j }));
    else if (fp) {
      const set = new Set();
      list = [];
      for (const st of fp.stopIdx) {
        const a = stopSvc.get(st) || [];
        for (let k = 0; k < a.length; k += 2) if (!set.has(a[k]) && a[k + 1] < services[a[k]].stops.length - 1) { set.add(a[k]); list.push({ s: services[a[k]], i: a[k + 1], j: services[a[k]].stops.length - 1 }); }
      }
    } else list = services.map((s) => ({ s, i: 0, j: s.stops.length - 1 }));
    if (kind === 'city') list = list.filter((x) => CITY_TYPES.has(x.s.type));
    if (kind === 'long') list = list.filter((x) => !CITY_TYPES.has(x.s.type));
    if (type) list = list.filter((x) => x.s.type === type);
    if (depot) list = list.filter((x) => (x.s.depot || '').toLowerCase() === depot.toLowerCase());
    if (number) list = list.filter((x) => x.s.num === number);
    if (q) { const k = q.toLowerCase(); list = list.filter((x) => x.s.num.includes(k) || (stops[x.s.stops[0]][1] + ' ' + stops[x.s.stops.at(-1)][1]).toLowerCase().includes(k)); }
    const dep = (x) => x.s.times[x.i] % 1440;
    if (after != null) list = list.filter((x) => dep(x) >= after);
    if (before != null) list = list.filter((x) => dep(x) <= before);
    list.sort((a, b) => dep(a) - dep(b));
    return list.map(({ s, i, j }) => ({
      ...svcSummary(s),
      board: titleCase(stops[s.stops[i]][1]), alight: titleCase(stops[s.stops[j]][1]),
      depart: hhmm(s.times[i]), arrive: hhmm(s.times[j]), travelMin: s.times[j] - s.times[i],
    }));
  }

  // ---------- simulated position along shape ----------
  function decode(str) {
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

  function simulate(id, atMinutes) {
    const s = byId.get(id);
    if (!s) return null;
    const now = atMinutes != null ? atMinutes : nowIST().minutes;
    const start = s.times[0], end = s.times.at(-1);
    // a service starting late evening may still be running after midnight
    let t = now;
    if (t < start && t + 1440 <= end) t += 1440;
    let status = 'scheduled';
    if (t >= start && t <= end) status = 'running';
    else if (t > end) status = 'completed';
    const coords = s.stops.map((st) => [stops[st][2], stops[st][3]]);
    let k = 0;
    if (status === 'running') { while (k < s.times.length - 2 && s.times[k + 1] <= t) k++; }
    else if (status === 'completed') k = s.times.length - 2;
    const span = s.times[k + 1] - s.times[k];
    const f = status === 'running' ? (span > 0 ? (t - s.times[k]) / span : 1) : status === 'completed' ? 1 : 0;
    let pos = coords[status === 'scheduled' ? 0 : k];
    // interpolate along the road geometry when available
    const shp = shapes[s.shape] ? decode(shapes[s.shape]) : null;
    if (status === 'running' && shp && shp.length > 1) {
      const near = (c, from) => { let best = from, bd = Infinity; for (let q = from; q < shp.length; q++) { const d = (shp[q][0] - c[0]) ** 2 + (shp[q][1] - c[1]) ** 2; if (d < bd) { bd = d; best = q; } } return best; };
      const a = near(coords[k], 0), b = Math.max(a, near(coords[k + 1], a));
      const seg = shp.slice(a, b + 1);
      if (seg.length > 1) {
        const lens = [0];
        for (let q = 1; q < seg.length; q++) lens.push(lens[q - 1] + haversineKm(seg[q - 1], seg[q]));
        const target = lens.at(-1) * f;
        let q = 1; while (q < seg.length - 1 && lens[q] < target) q++;
        const l0 = lens[q - 1], l1 = lens[q], ff = l1 > l0 ? (target - l0) / (l1 - l0) : 0;
        pos = [seg[q - 1][0] + (seg[q][0] - seg[q - 1][0]) * ff, seg[q - 1][1] + (seg[q][1] - seg[q - 1][1]) * ff];
      } else pos = [coords[k][0] + (coords[k + 1][0] - coords[k][0]) * f, coords[k][1] + (coords[k + 1][1] - coords[k][1]) * f];
    } else if (status === 'running') pos = [coords[k][0] + (coords[k + 1][0] - coords[k][0]) * f, coords[k][1] + (coords[k + 1][1] - coords[k][1]) * f];
    else if (status === 'completed') pos = coords.at(-1);
    return {
      simulated: true, status, simulationMinute: Math.round(t % 1440), lat: +pos[0].toFixed(5), lon: +pos[1].toFixed(5),
      lastStopSeq: status === 'scheduled' ? -1 : k, nextStopSeq: status === 'running' ? k + 1 : status === 'scheduled' ? 0 : null,
      progressPct: Math.round(((status === 'scheduled' ? 0 : s.times[k] + span * f) - start) / Math.max(1, end - start) * 100),
      minutesToDeparture: status === 'scheduled' ? Math.round(start - t) : null,
    };
  }

  // stops near a coordinate (for tourism "nearest dataset stops")
  function stopsNamed(names) {
    return names.flatMap((n) => (nameToStops.get(n) || []).map(stopPub));
  }

  const typeCounts = {};
  services.forEach((s) => { typeCounts[s.type] = (typeCounts[s.type] || 0) + 1; });
  const depots = [...new Set(services.map((s) => s.depot).filter(Boolean))].sort();

  log.info(`Network loaded: ${stops.length} stops, ${services.length} services, ${places.length} places in ${Date.now() - t0}ms`);

  return {
    stops, services, routes, places, stats, report, types, typeCounts, depots, byId, byNum, cumKm,
    resolvePlace, suggest, between, svcSummary, serviceDetail, timetable, simulate, stopPub, stopsNamed, routeOf, decode,
    summary: {
      stops: stops.length, services: services.length, routes: routes.length, places: places.length, depots: depots.length,
      cityServices: services.filter((s) => CITY_TYPES.has(s.type)).length, feedVersion: report.feed_version,
      source: 'Community GTFS dataset by reclaim.city (ODbL 1.0), derived from the public APSRTC Live Track app. Unofficial.',
    },
  };
}
