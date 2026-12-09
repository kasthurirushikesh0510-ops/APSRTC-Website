import crypto from 'node:crypto';

const ts = () => new Date().toISOString();
export const log = {
  info: (...a) => console.log(ts(), 'INFO ', ...a),
  warn: (...a) => console.warn(ts(), 'WARN ', ...a),
  error: (...a) => console.error(ts(), 'ERROR', ...a),
};

export const rid = (prefix = '', n = 10) =>
  prefix + crypto.randomBytes(16).toString('base64url').replace(/[-_]/g, '').slice(0, n);

export const digits = (n) => {
  let s = String(crypto.randomInt(1, 10));
  while (s.length < n) s += crypto.randomInt(0, 10);
  return s;
};

export const IST_OFFSET_MIN = 330;
// Current wall-clock in India: { date: 'YYYY-MM-DD', minutes: since midnight }
export function nowIST(d = new Date()) {
  const t = new Date(d.getTime() + IST_OFFSET_MIN * 60000);
  return { date: t.toISOString().slice(0, 10), minutes: t.getUTCHours() * 60 + t.getUTCMinutes() + t.getUTCSeconds() / 60, iso: t.toISOString() };
}
export function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
// Absolute JS time for an IST date + minutes-since-midnight (minutes may exceed 1440)
export function istToDate(date, minutes) {
  return new Date(Date.parse(date + 'T00:00:00Z') + (minutes - IST_OFFSET_MIN) * 60000);
}
export const hhmm = (m) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
};

export function maskMobile(m = '') {
  const s = String(m);
  return s.length >= 6 ? s.slice(0, 2) + 'X'.repeat(s.length - 4) + s.slice(-2) : s;
}
export function maskEmail(e = '') {
  const [u, d] = String(e).split('@');
  return d ? (u[0] || '') + '***@' + d : e;
}

export function toCSV(rows, columns) {
  const cols = columns || (rows[0] ? Object.keys(rows[0]).map((k) => ({ key: k, label: k })) : []);
  const esc = (v) => {
    if (v == null) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [cols.map((c) => esc(c.label)).join(','), ...rows.map((r) => cols.map((c) => esc(r[c.key])).join(','))].join('\n');
}

// deterministic PRNG (for repeatable simulated seat occupancy etc.)
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function haversineKm(a, b) {
  const R = 6371, toR = Math.PI / 180;
  const dLat = (b[0] - a[0]) * toR, dLon = (b[1] - a[1]) * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * toR) * Math.cos(b[0] * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function paginate(list, { page = 1, pageSize = 20 } = {}) {
  page = Math.max(1, parseInt(page) || 1);
  pageSize = Math.min(200, Math.max(1, parseInt(pageSize) || 20));
  return { items: list.slice((page - 1) * pageSize, page * pageSize), total: list.length, page, pageSize, pages: Math.max(1, Math.ceil(list.length / pageSize)) };
}

const ACRONYMS = new Set(['PNBS', 'MGBS', 'RTC', 'BS', 'NH', 'RGIA', 'BNG', 'ITI', 'IIT', 'IISER', 'VSP', 'ASR', 'KR', 'APSRTC', 'TTD', 'OBS', 'NTR', 'SVU', 'RTO', 'GGH', 'II', 'III', 'AC', 'EV', 'ZSTC', 'MRO', 'ATKN', 'KDP', 'NLG', 'ALG', 'EG']);
export const titleCase = (s = '') => s.toLowerCase().replace(/(^|[\s(/.-])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/[A-Za-z]+/g, (w) => (ACRONYMS.has(w.toUpperCase()) ? w.toUpperCase() : w));
