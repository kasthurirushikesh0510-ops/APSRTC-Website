// APSRTC digital services server.
// Start: node server/index.js   (no npm install needed for the server)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// minimal .env loader (KEY=VALUE lines); real environment variables take precedence
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const { createApp, bodyParser } = await import('./lib/app.js');
const { createDB } = await import('./lib/db.js');
const { log } = await import('./lib/util.js');
const { securityHeaders, csrf, requestLogger, rateLimit } = await import('./lib/security.js');
const { initSecret, sessionLoader } = await import('./lib/auth.js');
const { loadNetwork } = await import('./services/network.js');
const { mergeSettings } = await import('./services/pricing.js');
const { makeBookingEngine } = await import('./services/booking.js');
const { makeMitra } = await import('./services/mitra.js');
const { seed } = await import('./seed.js');
const { publicRoutes } = await import('./routes/public.js');
const { passengerRoutes } = await import('./routes/passenger.js');
const { logisticsRoutes } = await import('./routes/logistics.js');
const { adminRoutes } = await import('./routes/admin.js');

const DATA = path.join(ROOT, 'server', 'data');
const RUNTIME = process.env.DATA_DIR || path.join(DATA, 'runtime');
fs.mkdirSync(RUNTIME, { recursive: true });
initSecret(RUNTIME);

const db = createDB(path.join(RUNTIME, 'db.json'));
const net = loadNetwork(path.join(DATA, 'network'));
const getSettings = () => mergeSettings(db.getDoc('settings'));
const audit = (actor, action, target = '', detail = '', ip = '') => {
  db.insert('auditLogs', { actor, action, target, detail, ip });
  const logs = db.all('auditLogs');
  if (logs.length > 5000) logs.splice(0, logs.length - 5000);
};
const notify = (userId, title, body, link) => db.insert('notifications', { userId, title, body, link, read: false });
const engine = makeBookingEngine({ db, net, settings: getSettings, audit, notify });
const mitra = makeMitra({ db, net });

if (process.argv.includes('--reseed') || db.isEmpty() || !db.all('staff').length) {
  log.info('Seeding demonstration data...');
  seed({ db, net, engine, getSettings, force: true });
  log.info('Seed complete.');
}
if (process.argv.includes('--seed-only')) { db.flush(); process.exit(0); }

const app = createApp();
app.use(requestLogger(log));
app.use(securityHeaders);
app.use(bodyParser({ limit: 4_000_000 }));
app.use(csrf);
app.use(sessionLoader(db));
app.use('/api', rateLimit({ name: 'api', windowMs: 60000, max: 600 }));

const { installCustomServices } = await import('./services/customservices.js');
console.log(`Admin-added services: ${installCustomServices(net, db)}`);
const ctx = { db, net, getSettings, engine, mitra, audit, notify, uploadsDir: path.join(RUNTIME, 'uploads') };
publicRoutes(app, ctx);
passengerRoutes(app, ctx);
logisticsRoutes(app, ctx);
adminRoutes(app, ctx);

app.static(path.join(RUNTIME, 'uploads'), { prefix: '/uploads/' });
app.static(path.join(DATA, 'media'), { prefix: '/media/' });
app.static(path.join(ROOT, 'frontend', 'dist'), { prefix: '/', spaFallback: true });

const PORT = +process.env.PORT || 4000;

export const server = app.listen(PORT, '0.0.0.0', () => {
  log.info(`APSRTC server running on port ${PORT}`);
  log.info(`Mitra provider: ${mitra.providerName()}`);
});
