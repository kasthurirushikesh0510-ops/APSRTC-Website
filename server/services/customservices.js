// Services added by admins (Admin > Fleet & network > New services). They are merged into the
// in-memory network so search, seat selection, booking, tickets and tracking treat them like
// dataset services. Each one carries `custom` so the UI can tag it "Added by admin".
import { CUSTOM_TYPES } from './pricing.js';
import fs from 'node:fs';

const COLLECTION = 'customServices';
let added = []; // services currently merged into the network
let nextIdx = 1e6; // idx values never reused (the network caches distances by idx)
let stopUse = null; // stop index -> number of dataset services (to pick a place's main bus stand)

// "Vijayawada, 21:00" | "Vijayawada 21:00" | "Vijayawada - 9:05" | "Vijayawada : 21:00" | "Vijayawada 9.05 pm"
const LINE = /^(.*?)[\s,;:–-]+(\d{1,2})[:.](\d{2})\s*(am|pm|a\.m\.|p\.m\.)?\s*$/i;
// common English / short names -> dataset place names
const ALIASES = { rajahmundry: 'Rajamahendravaram', rajamundry: 'Rajamahendravaram', vizag: 'Visakhapatnam', vishakapatnam: 'Visakhapatnam',
  vishakhapatnam: 'Visakhapatnam', visakapatnam: 'Visakhapatnam', bezawada: 'Vijayawada', tirupathi: 'Tirupati', ananthapur: 'Anantapur', cuddapah: 'Kadapa' };

function findPlace(net, name) {
  const q = name.replace(/[\s,;:–-]+$/, '').trim();
  const direct = net.resolvePlace(q) || (ALIASES[q.toLowerCase()] && net.resolvePlace(ALIASES[q.toLowerCase()]));
  if (direct) return direct;
  // last try: a place whose dataset stop names mention it (e.g. "HT BUS STAND RAJAHMUNDRY")
  const k = q.toUpperCase();
  if (k.length < 4) return null;
  return net.places.filter((p) => p.names.some((n) => n.split(/[^A-Z0-9]+/).includes(k))).sort((a, b) => b.count - a.count)[0] || null;
}

function mainStop(net, place) {
  if (!stopUse) {
    stopUse = new Map();
    for (const s of net.services) if (!s.custom) for (const st of s.stops) stopUse.set(st, (stopUse.get(st) || 0) + 1);
  }
  return [...place.stopIdx].sort((a, b) => (stopUse.get(b) || 0) - (stopUse.get(a) || 0))[0];
}

// lines -> { stops, times, names } ; throws Error with a message an admin can act on
export function parseStops(net, lines) {
  const list = (Array.isArray(lines) ? lines : String(lines || '').split('\n')).map((l) => String(l).trim()).filter(Boolean);
  if (list.length < 2) throw new Error('Enter at least two stops, one per line, like "Vijayawada, 21:00".');
  if (list.length > 60) throw new Error('A service can have at most 60 stops.');
  const stops = [], times = [], names = [];
  list.forEach((line, k) => {
    const m = line.match(LINE);
    if (!m) throw new Error(`Line ${k + 1} ("${line}"): write it as Place, HH:MM - for example "Vijayawada, 21:00".`);
    const [, placeName, hh0, mm, ap] = m;
    let hh = +hh0;
    if (ap) { if (hh < 1 || hh > 12) throw new Error(`Line ${k + 1}: ${hh0}:${mm} ${ap} is not a valid time.`); hh = (hh % 12) + (/^p/i.test(ap) ? 12 : 0); }
    if (hh > 23 || +mm > 59) throw new Error(`Line ${k + 1}: ${hh0}:${mm} is not a valid time.`);
    const place = findPlace(net, placeName);
    if (!place) throw new Error(`Line ${k + 1}: "${placeName.replace(/[\s,;:–-]+$/, '').trim()}" was not found in the network dataset. Use a place name as it appears in passenger search.`);
    const st = mainStop(net, place);
    if (st == null) throw new Error(`Line ${k + 1}: "${place.name}" has no bus stop in the dataset.`);
    if (stops.includes(st)) throw new Error(`Line ${k + 1}: "${place.name}" is listed twice.`);
    let t = hh * 60 + +mm;
    // times roll over midnight: 23:30 then 02:15 means 02:15 the next morning
    while (times.length && t <= times[times.length - 1]) t += 1440;
    if (times.length && t - times[0] > 48 * 60) throw new Error('The journey is longer than 48 hours - check the times.');
    stops.push(st); times.push(t); names.push(place.name);
  });
  return { stops, times, names };
}

const hm = (t) => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;

// fill derived columns and check the record before it is saved (throws Error on bad input)
export function prepareRecord(net, rec) {
  const p = parseStops(net, rec.stops);
  if (rec.runsFrom && rec.runsUntil && rec.runsUntil < rec.runsFrom) throw new Error('"Runs until" is before "Runs from".');
  if (rec.farePerKm != null && !(rec.farePerKm > 0 && rec.farePerKm <= 20)) throw new Error('Fare per km must be between 0 and 20 rupees.');
  return {
    routeLabel: `${p.names[0]} → ${p.names[p.names.length - 1]}`,
    depart: hm(p.times[0]), arrive: hm(p.times[p.times.length - 1]) + (p.times.at(-1) >= 1440 ? ' (+1)' : ''),
    stopCount: p.stops.length,
  };
}

// (re)merge all active admin-added services into the network
export function syncCustomServices(net, db) {
  for (const s of added) {
    net.byId.delete(s.id);
    const same = (net.byNum.get(s.num) || []).filter((x) => x !== s);
    if (same.length) net.byNum.set(s.num, same); else net.byNum.delete(s.num);
  }
  added = [];
  CUSTOM_TYPES.clear();
  for (const r of db.all(COLLECTION)) {
    if (r.active === false) continue;
    let p;
    try { p = parseStops(net, r.stops); } catch { continue; }
    const s = {
      idx: nextIdx++, id: 'ADM-' + r.id, num: String(r.serviceNumber || r.id), type: String(r.type || 'OTHER'), depot: r.depot || '',
      route: -1, shape: -1, stops: p.stops, times: p.times, delays: null,
      custom: { recordId: r.id, runsFrom: r.runsFrom || null, runsUntil: r.runsUntil || null },
    };
    added.push(s);
    net.byId.set(s.id, s);
    if (!net.byNum.has(s.num)) net.byNum.set(s.num, []);
    net.byNum.get(s.num).push(s);
    // admin-added services are bookable; a fare rate is only applied to bus types that have no demo rate yet
    const prev = CUSTOM_TYPES.get(s.type);
    CUSTOM_TYPES.set(s.type, r.farePerKm > 0 ? r.farePerKm : prev ?? null);
  }
  return added.length;
}

// services passing `from` then `to` among the admin-added ones (same shape as net.between)
export function customBetween(fromPlace, toPlace) {
  const fromSet = new Set(fromPlace.stopIdx), toSet = new Set(toPlace.stopIdx), out = [];
  for (const s of added) {
    const i = s.stops.findIndex((st) => fromSet.has(st));
    if (i < 0) continue;
    const j = s.stops.findIndex((st, k) => k > i && toSet.has(st));
    if (j > i) out.push({ s, i, j });
  }
  return out;
}

// does this service run on that date? (dataset services: always)
export const runsOn = (s, date) => !s?.custom || ((!s.custom.runsFrom || date >= s.custom.runsFrom) && (!s.custom.runsUntil || date <= s.custom.runsUntil));

// call once at startup: makes net.between include admin-added services, then loads them
let installed = false;
// Demo services shipped with the code (server/data/demo-services.json), so every teammate's copy
// has them. Each is added once; if an admin deletes it, it is not added again.
function seedDemoServices(net, db) {
  let list = [];
  try { list = JSON.parse(fs.readFileSync(new URL('../data/demo-services.json', import.meta.url), 'utf8')); } catch { return 0; }
  let flags = db.get('appFlags', 'demo-services');
  if (!flags) flags = db.insert('appFlags', { id: 'demo-services', seeded: [] });
  let added = 0;
  for (const d of list) {
    if (!d?.id || flags.seeded.includes(d.id)) continue;
    const same = db.all(COLLECTION).some((r) => r.id === d.id || String(r.serviceNumber || '').trim().toLowerCase() === String(d.serviceNumber || '').trim().toLowerCase());
    if (!same) {
      try { db.insert(COLLECTION, { ...d, ...prepareRecord(net, d), createdBy: 'demo data' }); added++; } catch (e) { console.warn(`Demo service ${d.id} skipped: ${e.message}`); }
    }
    flags.seeded.push(d.id);
  }
  db.update('appFlags', 'demo-services', { seeded: flags.seeded });
  return added;
}

export function installCustomServices(net, db) {
  seedDemoServices(net, db);
  if (!installed) {
    const datasetBetween = net.between;
    net.between = (a, b) => [...datasetBetween(a, b), ...customBetween(a, b)];
    installed = true;
  }
  return syncCustomServices(net, db);
}
