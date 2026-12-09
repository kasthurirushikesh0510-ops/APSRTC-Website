import { HttpError } from '../lib/app.js';
import { check, rules as R } from '../lib/validate.js';
import { verifyPassword, hashPassword, passwordProblem, startSession, endSession, requireBusiness } from '../lib/auth.js';
import { rateLimit } from '../lib/security.js';
import { digits, haversineKm, toCSV, paginate, addDays, nowIST } from '../lib/util.js';
import { cargoQuote } from '../services/pricing.js';
import { newAWB, statusLabel, CARGO_STATUSES } from '../services/cargo.js';

export function logisticsRoutes(app, ctx) {
  const { db, net, getSettings, audit } = ctx;
  const authLimit = rateLimit({ name: 'bizauth', windowMs: 15 * 60000, max: 20 });
  const bizView = (b) => ({ id: b.id, loginId: b.loginId, name: b.name, contactName: b.contactName, city: b.city, email: b.email, mobile: b.mobile });

  const distance = (o, d) => {
    const a = net.resolvePlace(o), b = net.resolvePlace(d);
    if (!a) throw new HttpError(404, `Origin "${o}" not found`);
    if (!b) throw new HttpError(404, `Destination "${d}" not found`);
    if (a === b) throw new HttpError(422, 'Origin and destination must differ');
    // prefer road distance along a direct service; otherwise straight line x 1.25
    const rows = net.between(a, b);
    if (rows.length) { const { s, i, j } = rows[0]; const km = net.cumKm(s); return { km: km[j] - km[i], origin: a.name, destination: b.name, direct: rows.length }; }
    const sa = net.stops[a.stopIdx[0]], sb = net.stops[b.stopIdx[0]];
    return { km: haversineKm([sa[2], sa[3]], [sb[2], sb[3]]) * 1.25, origin: a.name, destination: b.name, direct: 0 };
  };

  app.post('/api/logistics/auth/login', authLimit, (req, res) => {
    const b = check(req.body, { loginId: R.str({ required: true, upper: true, max: 40 }), password: R.str({ required: true, max: 100 }) });
    const biz = db.findOne('cargoBusinesses', (x) => x.loginId === b.loginId);
    if (!biz || biz.active === false || !verifyPassword(b.password, biz.passwordHash)) { audit('public', 'business.login_failed', b.loginId); throw new HttpError(401, 'Incorrect business ID or password'); }
    startSession(res, 'business', biz);
    res.json(bizView(biz));
  });
  app.post('/api/logistics/auth/logout', (req, res) => { endSession(res, 'business'); res.json({ ok: true }); });
  app.get('/api/logistics/auth/me', (req, res) => res.json(req.business ? bizView(req.business) : null));
  app.post('/api/logistics/auth/forgot', authLimit, (req, res) => {
    const b = check(req.body, { loginId: R.str({ required: true, upper: true }) });
    const biz = db.findOne('cargoBusinesses', (x) => x.loginId === b.loginId);
    const out = { message: 'If this business ID exists, a reset code is sent to the registered email. (Prototype: no email is sent.)' };
    if (biz) { const code = digits(6); db.update('cargoBusinesses', biz.id, { reset: { codeHash: hashPassword(code), exp: Date.now() + 900000 } }); out.demoResetCode = code; }
    res.json(out);
  });
  app.post('/api/logistics/auth/reset', authLimit, (req, res) => {
    const b = check(req.body, { loginId: R.str({ required: true, upper: true }), code: R.str({ required: true }), password: R.str({ required: true }) });
    const biz = db.findOne('cargoBusinesses', (x) => x.loginId === b.loginId);
    if (!biz?.reset || biz.reset.exp < Date.now() || !verifyPassword(b.code, biz.reset.codeHash)) throw new HttpError(400, 'Reset code is invalid or expired');
    const p = passwordProblem(b.password); if (p) throw new HttpError(422, p);
    db.update('cargoBusinesses', biz.id, { passwordHash: hashPassword(b.password), reset: null });
    res.json({ ok: true });
  });

  const pkgSchema = { category: R.oneOf(Object.keys(getSettings().cargo.categories), { required: true }), quantity: R.int({ required: true, min: 1, max: 50 }), weightKg: R.num({ required: true, min: 0.1, max: 500 }), length: R.num({ min: 1, max: 300 }), width: R.num({ min: 1, max: 300 }), height: R.num({ min: 1, max: 300 }), description: R.str({ max: 120 }) };
  const readPackages = (list) => {
    if (!Array.isArray(list) || !list.length || list.length > 10) throw new HttpError(422, 'Add between 1 and 10 package lines');
    return list.map((p, i) => { try { return check(p, pkgSchema); } catch (e) { throw new HttpError(422, `Package ${i + 1}: ${Object.entries(e.details || {}).map(([k, v]) => k + ' ' + v.toLowerCase()).join(', ')}`); } });
  };

  app.post('/api/logistics/quote', (req, res) => {
    const b = check(req.body, { origin: R.str({ required: true }), destination: R.str({ required: true }) });
    const d = distance(b.origin, b.destination);
    res.json({ ...cargoQuote(getSettings(), { km: d.km, packages: readPackages(req.body.packages) }), origin: d.origin, destination: d.destination, directServices: d.direct });
  });

  const party = { name: R.name({ required: true }), mobile: R.mobile({ required: true }), address: R.str({ required: true, min: 5, max: 200 }), pincode: R.str({ pattern: /^\d{6}$/, msg: 'Enter a 6-digit PIN code' }) };
  app.post('/api/logistics/bookings', requireBusiness, rateLimit({ name: 'cargo', windowMs: 60000, max: 20 }), (req, res) => {
    const b = check(req.body, { origin: R.str({ required: true }), destination: R.str({ required: true }), declaredValue: R.int({ min: 0, max: 1000000, default: 0 }), contactEmail: R.email() });
    const sender = check(req.body.sender || {}, party), receiver = check(req.body.receiver || {}, party);
    const packages = readPackages(req.body.packages);
    const d = distance(b.origin, b.destination);
    const quote = cargoQuote(getSettings(), { km: d.km, packages });
    const s = db.insert('shipments', {
      awb: newAWB(db), businessId: req.business.id, businessName: req.business.name, origin: d.origin, destination: d.destination,
      sender, receiver, packages, quote, declaredValue: b.declaredValue, contactEmail: b.contactEmail, status: 'BOOKED',
      events: [{ status: 'BOOKED', location: d.origin + ' (online business booking)', at: new Date().toISOString(), note: 'Consignment booked - hand over at origin cargo counter (demo)' }],
      expectedBy: addDays(nowIST().date, d.km > 400 ? 3 : 2), demo: true,
    });
    audit('business:' + req.business.id, 'cargo.book', s.awb);
    res.status(201).json(s);
  });
  app.get('/api/logistics/shipments', requireBusiness, (req, res) => {
    let list = db.find('shipments', (s) => s.businessId === req.business.id);
    const { status, q, from, to } = req.query;
    if (status) list = list.filter((s) => s.status === status);
    if (q) { const k = q.toLowerCase(); list = list.filter((s) => s.awb.includes(k) || s.receiver.name.toLowerCase().includes(k) || s.destination.toLowerCase().includes(k)); }
    if (from) list = list.filter((s) => s.createdAt.slice(0, 10) >= from);
    if (to) list = list.filter((s) => s.createdAt.slice(0, 10) <= to);
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (req.query.format === 'csv') {
      res.setHeader('Content-Disposition', 'attachment; filename="shipments-demo-report.csv"');
      return res.send(toCSV(list.map((s) => ({ awb: s.awb, booked: s.createdAt, origin: s.origin, destination: s.destination, receiver: s.receiver.name, packages: s.quote.packages, chargeableKg: s.quote.chargeableKg, amount: s.quote.total, status: statusLabel(s.status) }))), 'text/csv');
    }
    const all = db.find('shipments', (s) => s.businessId === req.business.id);
    const summary = { total: all.length, inTransit: all.filter((s) => ['DISPATCHED', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'OUT_FOR_DELIVERY'].includes(s.status)).length, delivered: all.filter((s) => s.status === 'DELIVERED').length, booked: all.filter((s) => ['BOOKED', 'RECEIVED_AT_ORIGIN'].includes(s.status)).length, spend: all.reduce((a, s) => a + (s.quote?.total || 0), 0), byStatus: CARGO_STATUSES.map((c) => ({ label: c.label, value: all.filter((s) => s.status === c.code).length })).filter((x) => x.value) };
    res.json({ ...paginate(list.map((s) => ({ ...s, statusLabel: statusLabel(s.status) })), req.query), summary, statuses: CARGO_STATUSES });
  });
  app.get('/api/logistics/shipments/:awb', requireBusiness, (req, res) => {
    const s = db.findOne('shipments', (x) => x.awb === req.params.awb && x.businessId === req.business.id);
    if (!s) throw new HttpError(404, 'Shipment not found');
    res.json({ ...s, statusLabel: statusLabel(s.status), events: s.events.map((e) => ({ ...e, label: statusLabel(e.status) })) });
  });
  app.post('/api/logistics/enquiries', rateLimit({ name: 'enq', windowMs: 600000, max: 10 }), (req, res) => {
    const b = check(req.body, { name: R.name({ required: true }), mobile: R.mobile({ required: true }), trackingNumber: R.str({ max: 20 }), subject: R.str({ required: true, max: 100 }), message: R.str({ required: true, min: 10, max: 1000 }) });
    const e = db.insert('enquiries', { ...b, ref: 'ENQ' + digits(7), status: 'Open', prototype: true });
    res.status(201).json({ ref: e.ref, message: 'Prototype enquiry recorded. It is not sent to APSRTC Logistics.' });
  });
}
