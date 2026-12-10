import { HttpError } from '../lib/app.js';
import { check, rules as R } from '../lib/validate.js';
import { hashPassword, verifyPassword, passwordProblem, startSession, endSession, requirePassenger } from '../lib/auth.js';
import { rateLimit } from '../lib/security.js';
import { digits } from '../lib/util.js';
import { quote, fareDetails } from '../services/pricing.js';
import { publicBooking } from '../services/booking.js';
import { busPhotos } from '../lib/busphotos.js';
import { fileURLToPath } from 'node:url';

const MEDIA_DIR = process.env.MEDIA_DIR || fileURLToPath(new URL('../data/media', import.meta.url));

export function passengerRoutes(app, ctx) {
  const { db, engine, getSettings, audit } = ctx;
  const authLimit = rateLimit({ name: 'auth', windowMs: 15 * 60000, max: 20 });
  const me = (u) => ({ id: u.id, name: u.name, email: u.email, mobile: u.mobile, preferences: u.preferences || {}, createdAt: u.createdAt });

  // ---------- auth ----------
  app.post('/api/auth/register', authLimit, (req, res) => {
    const b = check(req.body, { name: R.name({ required: true }), email: R.email({ required: true }), mobile: R.mobile({ required: true }), password: R.str({ required: true, max: 100 }) });
    const p = passwordProblem(b.password);
    if (p) throw new HttpError(422, p, { password: p });
    const email = b.email.toLowerCase();
    if (db.findOne('users', (u) => u.email === email)) throw new HttpError(409, 'An account with this email already exists', { email: 'Already registered' });
    const u = db.insert('users', { name: b.name, email, mobile: b.mobile, passwordHash: hashPassword(b.password), active: true, preferences: { language: 'en', notifications: true } });
    engine.wallet(u.id);
    db.insert('notifications', { userId: u.id, title: 'Welcome to APSRTC', body: 'Your account is ready. Your e-Wallet starts at Rs 0 - top up your balance anytime for faster bookings.', read: false });
    startSession(res, 'passenger', u);
    audit('user:' + u.id, 'passenger.register', email);
    res.status(201).json(me(u));
  });
  app.post('/api/auth/login', authLimit, (req, res) => {
    const b = check(req.body, { email: R.str({ required: true, max: 120 }), password: R.str({ required: true, max: 100 }) });
    const id = b.email.toLowerCase();
    const u = db.findOne('users', (x) => x.email === id || x.mobile === id);
    if (!u || !verifyPassword(b.password, u.passwordHash) || u.active === false) {
      audit('public', 'passenger.login_failed', id);
      throw new HttpError(401, 'Incorrect email/mobile or password');
    }
    startSession(res, 'passenger', u);
    res.json(me(u));
  });
  app.post('/api/auth/logout', (req, res) => { endSession(res, 'passenger'); res.json({ ok: true }); });
  app.get('/api/auth/me', (req, res) => res.json(req.user ? me(req.user) : null));
  app.post('/api/auth/forgot', authLimit, (req, res) => {
    const b = check(req.body, { email: R.email({ required: true }) });
    const u = db.findOne('users', (x) => x.email === b.email.toLowerCase());
    const out = { message: 'If an account exists, a reset code has been generated.' };
    if (u) {
      const code = digits(6);
      db.update('users', u.id, { reset: { codeHash: hashPassword(code), exp: Date.now() + 15 * 60000 } });
      out.demoResetCode = code; // shown only because this is a demonstration without email delivery
    }
    res.json(out);
  });
  app.post('/api/auth/reset', authLimit, (req, res) => {
    const b = check(req.body, { email: R.email({ required: true }), code: R.str({ required: true, max: 6 }), password: R.str({ required: true, max: 100 }) });
    const u = db.findOne('users', (x) => x.email === b.email.toLowerCase());
    if (!u?.reset || u.reset.exp < Date.now() || !verifyPassword(b.code, u.reset.codeHash)) throw new HttpError(400, 'Reset code is invalid or expired');
    const p = passwordProblem(b.password);
    if (p) throw new HttpError(422, p, { password: p });
    db.update('users', u.id, { passwordHash: hashPassword(b.password), reset: null });
    res.json({ ok: true });
  });
  app.put('/api/account/profile', requirePassenger, (req, res) => {
    const b = check(req.body, { name: R.name({ required: true }), mobile: R.mobile({ required: true }), language: R.oneOf(['en', 'te', 'hi'], { default: 'en' }), notifications: R.bool({ default: true }) });
    const u = db.update('users', req.user.id, { name: b.name, mobile: b.mobile, preferences: { language: b.language, notifications: b.notifications } });
    res.json(me(u));
  });
  app.put('/api/account/password', requirePassenger, authLimit, (req, res) => {
    const b = check(req.body, { current: R.str({ required: true }), password: R.str({ required: true }) });
    if (!verifyPassword(b.current, req.user.passwordHash)) throw new HttpError(400, 'Current password is incorrect', { current: 'Incorrect' });
    const p = passwordProblem(b.password);
    if (p) throw new HttpError(422, p, { password: p });
    db.update('users', req.user.id, { passwordHash: hashPassword(b.password) });
    res.json({ ok: true });
  });
  app.get('/api/account/bookings', requirePassenger, (req, res) => {
    res.json(db.find('bookings', (b) => b.userId === req.user.id && b.status !== 'PENDING_PAYMENT').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((b) => publicBooking(b)));
  });
  app.get('/api/account/cancellations', requirePassenger, (req, res) => {
    const mine = new Set(db.find('bookings', (b) => b.userId === req.user.id).map((b) => b.id));
    res.json(db.find('cancellations', (c) => mine.has(c.bookingId)).map((c) => ({ ...c, refund: db.findOne('refunds', (r) => r.cancellationId === c.id) })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  });
  app.get('/api/account/notifications', requirePassenger, (req, res) => res.json(db.find('notifications', (n) => n.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))));
  app.post('/api/account/notifications/read', requirePassenger, (req, res) => {
    db.find('notifications', (n) => n.userId === req.user.id && !n.read).forEach((n) => db.update('notifications', n.id, { read: true }));
    res.json({ ok: true });
  });

  // ---------- wallet (simulation) ----------
  app.get('/api/wallet', requirePassenger, (req, res) => {
    const w = engine.wallet(req.user.id);
    res.json({ balance: w.balance, currency: 'INR', demo: true, settings: getSettings().wallet,
      transactions: db.find('walletTransactions', (t) => t.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
  });
  app.post('/api/wallet/topup', requirePassenger, rateLimit({ name: 'topup', windowMs: 60000, max: 10 }), (req, res) => {
    const s = getSettings().wallet;
    const b = check(req.body, { amount: R.int({ required: true, min: s.minTopup, max: s.maxTopup }), method: R.oneOf(['UPI', 'CARD', 'NETBANKING'], { required: true }) });
    const w = engine.wallet(req.user.id);
    if (w.balance + b.amount > s.maxBalance) throw new HttpError(422, `Wallet balance cannot exceed Rs ${s.maxBalance} (demo limit)`);
    const t = engine.walletTxn(req.user.id, 'CREDIT', b.amount, `Added money (demo ${b.method === 'NETBANKING' ? 'net banking' : b.method})`, 'TOPUP-' + digits(8));
    audit('user:' + req.user.id, 'wallet.topup', String(b.amount));
    res.json({ ok: true, transaction: t, balance: t.balanceAfter });
  });

  // ---------- booking flow ----------
  app.get('/api/seatmap', (req, res) => {
    const q = check(req.query, { serviceId: R.str({ required: true, max: 60 }), date: R.date({ required: true }), fromSeq: R.int({ required: true, min: 0 }), toSeq: R.int({ required: true, min: 1 }) });
    const m = engine.seatMap(q);
    const stops = ctx.net.serviceDetail(q.serviceId).stops;
    res.json({ ...m, busPhotos: busPhotos(ctx.mediaDir || MEDIA_DIR, m.leg.type), boardingPoints: stops.slice(0, q.toSeq).map((s) => ({ seq: s.seq, name: s.name, time: s.time })), droppingPoints: stops.slice(q.fromSeq + 1).map((s) => ({ seq: s.seq, name: s.name, time: s.time })) });
  });
  app.post('/api/bookings/quote', (req, res) => {
    const legs = (req.body.legs || []).slice(0, 2).map((L, k) => ({ ...engine.legInfo(L), seats: (L.seats || []).map(Number), role: k ? 'return' : 'onward' }));
    if (!legs.length) throw new HttpError(422, 'No journey selected');
    const settings = getSettings();
    const ages = Array.isArray(req.body.passengers) ? req.body.passengers.map((p) => p?.age) : (req.body.ages || []);
    const hasVer = Array.isArray(req.body.passengers) || Array.isArray(req.body.verified);
    const verList = Array.isArray(req.body.passengers) ? req.body.passengers.map((p) => Boolean(p?.idVerified)) : (req.body.verified || []);
    const details = ages.map((a, i) => fareDetails(settings, a, hasVer ? Boolean(verList[i]) : undefined));
    const factors = details.map((d) => d.factor);
    const fareTypes = details.map((d) => d.fareType);
    res.json({ legs: legs.map(({ layout, ...l }) => l), quote: quote(settings, legs.map((L) => ({ baseFare: L.baseFare, seats: L.seats, role: L.role, factors, fareTypes }))) });
  });
  app.post('/api/bookings', rateLimit({ name: 'book', windowMs: 60000, max: 20 }), (req, res) => {
    const c = check(req.body.contact || {}, { mobile: R.mobile({ required: true }), email: R.email() });
    const passengers = (req.body.passengers || []).map((p, i) => {
      try {
        return check(p, {
          name: R.name({ required: true }), age: R.int({ required: true, min: 1, max: 110 }), gender: R.oneOf(['F', 'M', 'O'], { required: true }),
          idType: R.oneOf(['Aadhaar', 'PAN', 'Voter ID', 'Senior Citizen ID Card', 'Passport', 'Ration Card']),
          idNumber: R.str({ max: 40 }),
          idVerified: R.bool(),
        });
      }
      catch (e) { throw new HttpError(422, `Passenger ${i + 1}: ${Object.values(e.details || {})[0] || e.message}`, { ['passenger' + i]: e.details }); }
    });
    const b = engine.createBooking({ legs: req.body.legs, passengers, contact: c, user: req.user, infants: Array.isArray(req.body.infants) ? req.body.infants.slice(0, 6) : [] });
    res.status(201).json({ ...publicBooking(b), accessKey: b.accessKey });
  });
  const loadAccessible = (req) => {
    const b = db.findOne('bookings', (x) => x.pnr === String(req.params.pnr).toUpperCase());
    if (!b) throw new HttpError(404, 'Booking not found');
    const ok = (req.user && b.userId === req.user.id) || (req.query.key && req.query.key === b.accessKey) || (req.body?.key && req.body.key === b.accessKey) || (req.query.mobile && req.query.mobile === b.contact.mobile);
    if (!ok) throw new HttpError(403, 'You do not have access to this booking');
    return b;
  };
  app.get('/api/bookings/:pnr', (req, res) => res.json(publicBooking(loadAccessible(req))));
  app.post('/api/bookings/:pnr/pay', rateLimit({ name: 'pay', windowMs: 60000, max: 15 }), (req, res) => {
    const b = loadAccessible(req);
    const p = check(req.body, { method: R.oneOf(['CARD', 'DEBIT_CARD', 'NETBANKING', 'UPI', 'WALLET'], { required: true }), walletAmount: R.num({ min: 0, default: 0 }), simulateFailure: R.bool({ default: false }), instrument: R.str({ max: 60, default: '' }) });
    if (/\b\d{3,4}\b/.test(p.instrument) && /cvv|pin/i.test(p.instrument)) throw new HttpError(422, 'Never enter CVV or PIN here');
    const r = engine.pay(b, { ...p, user: req.user });
    audit(req.user ? 'user:' + req.user.id : 'guest', r.ok ? 'booking.paid' : 'booking.payment_failed', b.pnr);
    res.json({ ok: r.ok, txnId: r.txnId, cashback: r.cashback || 0, booking: publicBooking(r.booking) });
  });

  // ---------- cancellation & refunds (by PNR + mobile) ----------
  const loadForCancel = (body) => {
    const q = check(body, { pnr: R.str({ required: true, upper: true, max: 20 }), mobile: R.mobile({ required: true }) });
    const b = db.findOne('bookings', (x) => x.pnr === q.pnr && x.contact.mobile === q.mobile);
    if (!b) throw new HttpError(404, 'No booking found for this ticket number and mobile number');
    return b;
  };
  const cancelLimit = rateLimit({ name: 'cancel', windowMs: 60000, max: 20 });
  app.post('/api/cancel/lookup', cancelLimit, (req, res) => {
    const b = loadForCancel(req.body);
    res.json({ booking: publicBooking(b), cancellations: db.find('cancellations', (c) => c.bookingId === b.id), refunds: db.find('refunds', (r) => r.bookingId === b.id), rules: getSettings().cancellation });
  });
  app.post('/api/cancel/preview', cancelLimit, (req, res) => {
    const b = loadForCancel(req.body);
    res.json(engine.cancellationPreview(b, req.body.passengerIds || []));
  });
  app.post('/api/cancel/confirm', cancelLimit, (req, res) => {
    const b = loadForCancel(req.body);
    const refundTo = req.body.refundTo === 'WALLET' ? 'WALLET' : 'SOURCE';
    const r = engine.cancel(b, req.body.passengerIds || [], { refundTo });
    audit(req.user ? 'user:' + req.user.id : 'guest', 'booking.cancel', b.pnr);
    res.json({ booking: publicBooking(r.booking), cancellation: r.cancellation, refund: r.refund });
  });
  app.get('/api/refunds/status', cancelLimit, (req, res) => {
    const b = loadForCancel(req.query);
    res.json(db.find('refunds', (r) => r.bookingId === b.id));
  });
}
