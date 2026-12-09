// Minimal Express-style HTTP framework built on node:http (zero runtime dependencies,
// so the demo starts with `node server/index.js` and no package install).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { log } from './util.js';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function compile(pattern) {
  const keys = [];
  const re = pattern
    .replace(/\/+$/, '')
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; })
    .replace(/\*/g, '(.*)');
  return { re: new RegExp('^' + (re || '') + '/?$'), keys };
}

function parseCookies(header = '') {
  const out = {};
  header.split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.map': 'application/json', '.txt': 'text/plain',
};

export function createApp() {
  const stack = []; // {method, prefix|route, handlers}
  const app = {};

  app.use = (prefixOrFn, ...fns) => {
    if (typeof prefixOrFn === 'function') stack.push({ prefix: '', handlers: [prefixOrFn, ...fns] });
    else stack.push({ prefix: prefixOrFn, handlers: fns });
  };
  for (const m of ['get', 'post', 'put', 'patch', 'delete']) {
    app[m] = (pattern, ...handlers) => stack.push({ method: m.toUpperCase(), ...compile(pattern), handlers });
  }

  app.static = (dir, { prefix = '/', spaFallback = false, maxAge = 0 } = {}) => {
    const root = path.resolve(dir);
    app.use(async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (!req.path.startsWith(prefix)) return next();
      let rel = decodeURIComponent(req.path.slice(prefix.length)) || 'index.html';
      let file = path.resolve(root, '.' + path.sep + rel);
      if (!file.startsWith(root)) return next();
      try {
        let st = fs.statSync(file);
        if (st.isDirectory()) { file = path.join(file, 'index.html'); st = fs.statSync(file); }
        const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
        res.writeHead(200, {
          'Content-Type': type,
          'Content-Length': st.size,
          'Cache-Control': type.startsWith('text/html') ? 'no-cache' : `public, max-age=${maxAge}`,
        });
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(file).pipe(res);
      } catch {
        if (spaFallback && !req.path.startsWith('/api') && !path.extname(rel)) {
          const idx = path.join(root, 'index.html');
          if (fs.existsSync(idx)) {
            res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
            return fs.createReadStream(idx).pipe(res);
          }
        }
        next();
      }
    });
  };

  async function handle(req, res) {
    const url = new URL(req.url, 'http://local');
    req.path = url.pathname;
    req.query = Object.fromEntries(url.searchParams);
    req.cookies = parseCookies(req.headers.cookie);
    req.ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
    req.params = {};
    req.started = Date.now();
    decorate(res);

    let i = 0;
    const layers = stack;
    const run = async (err) => {
      if (res.writableEnded) return;
      if (err) return onError(err, req, res);
      while (i < layers.length) {
        const L = layers[i++];
        if (L.method) {
          if (L.method !== req.method) continue;
          const m = L.re.exec(req.path);
          if (!m) continue;
          req.params = {};
          L.keys.forEach((k, j) => { req.params[k] = decodeURIComponent(m[j + 1]); });
        } else if (L.prefix && !(req.path === L.prefix || req.path.startsWith(L.prefix + '/'))) continue;
        return runHandlers(L.handlers, req, res, run);
      }
      if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
      res.status(404).end('Not found');
    };
    try { await run(); } catch (e) { onError(e, req, res); }
  }

  async function runHandlers(handlers, req, res, done) {
    let j = 0;
    const next = async (err) => {
      if (err) return done(err);
      const h = handlers[j++];
      if (!h) return done();
      try { await h(req, res, next); } catch (e) { done(e); }
    };
    await next();
  }

  function onError(err, req, res) {
    const status = err.status || 500;
    if (status >= 500) log.error(req.method, req.path, err.stack || err);
    if (res.headersSent) return res.end();
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message, details: err.details });
  }

  app.listen = (port, cb) => http.createServer(handle).listen(port, cb);
  app.handle = handle;
  return app;
}

function decorate(res) {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (data) => {
    const body = JSON.stringify(data);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(body);
  };
  res.send = (body, type = 'text/plain; charset=utf-8') => { res.setHeader('Content-Type', type); res.end(body); };
  res.cookies = [];
  res.setCookie = (name, value, opts = {}) => {
    const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${opts.path || '/'}`, `SameSite=${opts.sameSite || 'Lax'}`];
    if (opts.httpOnly !== false) parts.push('HttpOnly');
    if (opts.maxAge != null) parts.push(`Max-Age=${opts.maxAge}`);
    if (opts.secure) parts.push('Secure');
    res.cookies.push(parts.join('; '));
    res.setHeader('Set-Cookie', res.cookies);
  };
  res.clearCookie = (name, opts = {}) => res.setCookie(name, '', { ...opts, maxAge: 0 });
}

// Read a JSON body (with a size limit) for POST/PUT/PATCH
export function bodyParser({ limit = 1_000_000 } = {}) {
  return (req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { req.destroy(); }
      else chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) { req.body = {}; return next(); }
      if ((req.headers['content-type'] || '').includes('application/json')) {
        try { req.body = JSON.parse(raw); } catch { return next(new HttpError(400, 'Invalid JSON body')); }
      } else req.body = {};
      next();
    });
    req.on('error', (e) => next(e));
  };
}
