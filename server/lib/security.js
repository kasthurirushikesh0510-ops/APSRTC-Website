import crypto from 'node:crypto';
import { HttpError } from './app.js';

const SECURE = process.env.COOKIE_SECURE === 'true';

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(self), microphone=(self)');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' https://unpkg.com",
      "style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://unpkg.com https://upload.wikimedia.org",
      "connect-src 'self'",
      "media-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );
  next();
}

// Double-submit cookie CSRF protection for state-changing API calls
export function csrf(req, res, next) {
  let token = req.cookies.csrf_token;
  if (!token) {
    token = crypto.randomBytes(24).toString('base64url');
    res.setCookie('csrf_token', token, { httpOnly: false, sameSite: 'Strict', secure: SECURE });
    req.cookies.csrf_token = token;
  }
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.path.startsWith('/api')) {
    const sent = req.headers['x-csrf-token'];
    if (!sent || !req.cookies.csrf_token || sent.length !== token.length ||
        !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(token))) {
      return next(new HttpError(403, 'Security token missing or expired. Please refresh the page.'));
    }
  }
  next();
}

// Fixed-window in-memory rate limiter
const buckets = new Map();
export function rateLimit({ name, windowMs, max }) {
  return (req, res, next) => {
    const key = name + '|' + req.ip;
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || now > b.reset) { b = { count: 0, reset: now + windowMs }; buckets.set(key, b); }
    b.count++;
    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - b.count));
    if (b.count > max) {
      res.setHeader('Retry-After', Math.ceil((b.reset - now) / 1000));
      return next(new HttpError(429, 'Too many requests. Please wait a moment and try again.'));
    }
    next();
  };
}
setInterval(() => { const n = Date.now(); for (const [k, b] of buckets) if (n > b.reset) buckets.delete(k); }, 60000).unref();

export function requestLogger(log) {
  return (req, res, next) => {
    res.on('finish', () => {
      if (req.path.startsWith('/api')) log.info(req.method, req.path, res.statusCode, Date.now() - req.started + 'ms');
    });
    next();
  };
}
