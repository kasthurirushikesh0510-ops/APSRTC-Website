// Minimal Express-style HTTP framework built on node:http (zero runtime dependencies,
// so the demo starts with `node server/index.js` and no package install).
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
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
const COMPRESSIBLE = new Set(['.js', '.css', '.html', '.json', '.svg', '.txt']);
const HASHED_ASSET_RE = /-[A-Z0-9]{8,}\.(?:js|css)$/i;

const makeEtag = (st) => `W/"${st.size.toString(16)}-${Math.trunc(st.mtimeMs).toString(16)}"`;
function isNotModified(req, etag, mtimeMs) {
  const inm = req.headers['if-none-match'];
  if (inm) return inm.trim() === '*' || inm.split(',').some((t) => t.trim() === etag);
  const ims = req.headers['if-modified-since'];
  if (!ims) return false;
  const t = Date.parse(ims);
  return !Number.isNaN(t) && Math.floor(mtimeMs / 1000) <= Math.floor(t / 1000);
}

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

  app.static = (dir, { prefix = '/', spaFallback = false, maxAge = 604800 } = {}) => {
    const root = path.resolve(dir);
    const hashedCache = new Map();

    async function statMaybe(p) {
      try { const st = await fsp.stat(p); return st.isFile() ? st : null; } catch { return null; }
    }

    async function inspectFile(target) {
      if (HASHED_ASSET_RE.test(target) && hashedCache.has(target)) return hashedCache.get(target);
      let file = target;
      let st = await fsp.stat(file);
      if (st.isDirectory()) { file = path.join(file, 'index.html'); st = await fsp.stat(file); }
      if (!st.isFile()) throw new Error('Not a file');
      const ext = path.extname(file).toLowerCase();
      const [br, gz] = COMPRESSIBLE.has(ext) ? await Promise.all([statMaybe(file + '.br'), statMaybe(file + '.gz')]) : [null, null];
      const info = { file, ext, st, br, gz, etag: makeEtag(st), lastModified: st.mtime.toUTCString(), hashed: HASHED_ASSET_RE.test(file) };
      if (info.hashed) {
        if (hashedCache.size >= 500) hashedCache.clear();
        hashedCache.set(target, info);
      }
      return info;
    }

    async function sendStatic(target, req, res) {
      const info = await inspectFile(target);
      const type = MIME[info.ext] || 'application/octet-stream';
      const cacheControl = type.startsWith('text/html')
        ? 'no-cache'
        : info.hashed
          ? 'public, max-age=31536000, immutable'
          : `public, max-age=${maxAge}`;

      const ae = req.headers['accept-encoding'] || '';
      let sendFile = info.file, sendSize = info.st.size, encoding = null;
      if (info.br && /\bbr\b/i.test(ae)) { sendFile = info.file + '.br'; sendSize = info.br.size; encoding = 'br'; }
      else if (info.gz && /\bgzip\b/i.test(ae)) { sendFile = info.file + '.gz'; sendSize = info.gz.size; encoding = 'gzip'; }

      const headers = {
        'Content-Type': type,
        'Cache-Control': cacheControl,
        'ETag': info.etag,
        'Last-Modified': info.lastModified,
        'Vary': 'Accept-Encoding',
      };
      if (isNotModified(req, info.etag, info.st.mtimeMs)) {
        res.writeHead(304, headers);
        return res.end();
      }
      headers['Content-Length'] = sendSize;
      if (encoding) headers['Content-Encoding'] = encoding;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(sendFile);
      stream.on('error', () => { if (!res.headersSent) res.status(500).end(); else res.destroy(); });
      stream.pipe(res);
    }

    app.use(async (req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (!req.path.startsWith(prefix)) return next();
      let rel;
      try { rel = decodeURIComponent(req.path.slice(prefix.length)) || 'index.html'; }
      catch { return next(); }
      if (rel.endsWith('.br') || rel.endsWith('.gz')) return next();
      const file = path.resolve(root, '.' + path.sep + rel);
      if (file !== root && !file.startsWith(root + path.sep)) return next();
      try {
        await sendStatic(file, req, res);
      } catch {
        if (spaFallback && !req.path.startsWith('/api') && !path.extname(rel)) {
          try { return await sendStatic(path.join(root, 'index.html'), req, res); } catch {}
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
    decorate(req, res);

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

function decorate(req, res) {
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (data, { cache = 'no-store' } = {}) => {
    const body = Buffer.from(JSON.stringify(data));
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', cache);
    if (body.length > 1024) {
      res.setHeader('Vary', 'Accept-Encoding');
      if (/\bgzip\b/i.test(req.headers['accept-encoding'] || '')) {
        const gz = zlib.gzipSync(body);
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', gz.length);
        return res.end(gz);
      }
    }
    res.setHeader('Content-Length', body.length);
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
