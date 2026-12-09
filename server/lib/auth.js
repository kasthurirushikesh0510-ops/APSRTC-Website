import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { HttpError } from './app.js';

// ---- password hashing (scrypt, per-user salt) ----
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${salt.toString('base64')}$${hash.toString('base64')}`;
}
export function verifyPassword(pw, stored = '') {
  const [alg, N, salt, hash] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const h = crypto.scryptSync(pw, Buffer.from(salt, 'base64'), 64, { N: +N, r: 8, p: 1 });
  const ref = Buffer.from(hash, 'base64');
  return ref.length === h.length && crypto.timingSafeEqual(ref, h);
}
export function passwordProblem(pw = '') {
  if (pw.length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Password must contain letters and numbers';
  return null;
}

// ---- signed session tokens (HMAC-SHA256) ----
let SECRET = process.env.SESSION_SECRET;
export function initSecret(dataDir) {
  if (SECRET) return;
  const f = path.join(dataDir, '.session-secret');
  if (fs.existsSync(f)) SECRET = fs.readFileSync(f, 'utf8').trim();
  else {
    SECRET = crypto.randomBytes(48).toString('base64url');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(f, SECRET, { mode: 0o600 });
  }
}
const sign = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
export function issueToken(payload, ttlSec = 8 * 3600) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec })).toString('base64url');
  return body + '.' + sign(body);
}
export function readToken(tok) {
  if (!tok || !tok.includes('.')) return null;
  const [body, sig] = tok.split('.');
  const exp = sign(body);
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
}

// One cookie per portal so a demonstrator can be signed in to all three at once
export const COOKIES = { passenger: 'ps_sess', business: 'biz_sess', staff: 'adm_sess' };
const SECURE = process.env.COOKIE_SECURE === 'true';

export function startSession(res, kind, user, ttlSec) {
  const tok = issueToken({ sub: user.id, kind, role: user.role }, ttlSec);
  res.setCookie(COOKIES[kind], tok, { httpOnly: true, sameSite: 'Lax', secure: SECURE, maxAge: ttlSec || 8 * 3600 });
}
export function endSession(res, kind) { res.clearCookie(COOKIES[kind]); }

// attach req.user / req.business / req.staff when valid cookies are present
export function sessionLoader(db) {
  return (req, res, next) => {
    for (const [kind, cookie] of Object.entries(COOKIES)) {
      const p = readToken(req.cookies[cookie]);
      if (!p || p.kind !== kind) continue;
      const colName = kind === 'passenger' ? 'users' : kind === 'business' ? 'cargoBusinesses' : 'staff';
      const u = db.get(colName, p.sub);
      if (u && u.active !== false) req[kind === 'passenger' ? 'user' : kind] = u;
    }
    next();
  };
}

export const requirePassenger = (req, res, next) => (req.user ? next() : next(new HttpError(401, 'Please sign in to continue')));
export const requireBusiness = (req, res, next) => (req.business ? next() : next(new HttpError(401, 'Business sign-in required')));
export const requireStaff = (req, res, next) => (req.staff ? next() : next(new HttpError(401, 'Administrator sign-in required')));
