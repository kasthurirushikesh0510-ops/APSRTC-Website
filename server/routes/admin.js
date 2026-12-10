import fs from 'node:fs';
import path from 'node:path';
import { HttpError } from '../lib/app.js';
import { check, rules as R } from '../lib/validate.js';
import { verifyPassword, hashPassword, passwordProblem, startSession, endSession, requireStaff } from '../lib/auth.js';
import { rateLimit } from '../lib/security.js';
import { paginate, toCSV, maskMobile, maskEmail, nowIST, addDays, rid, titleCase, hhmm } from '../lib/util.js';
import { CARGO_STATUSES, statusLabel, newAWB } from '../services/cargo.js';
import { cargoQuote, mergeSettings, DEFAULT_SETTINGS } from '../services/pricing.js';
import { GRIEVANCE_TYPES } from '../seed.js';
import { CITY_TYPES } from '../services/network.js';
import { prepareRecord, syncCustomServices } from '../services/customservices.js';

const ALL = ['super_admin', 'operations', 'support', 'logistics', 'content'];
export const ROLES = {
  super_admin: 'Super administrator - full access',
  operations: 'Operations - fleet, network, schedules, bookings, reports',
  support: 'Passenger support - bookings, cancellations, refunds, grievances',
  logistics: 'Logistics - cargo, business accounts, AWB tracking',
  content: 'Content - gallery, tourism, information pages, Mitra knowledge base',
};
const FULL_PII = new Set(['super_admin', 'support']);

const F = (key, label, type = 'text', extra = {}) => ({ key, label, type, ...extra });
const BUS_TYPES = Object.keys(DEFAULT_SETTINGS.fares.perKm).concat(['PALLEVELUGU', 'ULTRA PALLEVELUGU', 'CITY ORDINARY', 'METRO EXPRESS']);

// Module registry: drives RBAC, generic CRUD APIs and the admin UI
const M = [
  { key: 'dashboard', label: 'Dashboard', group: 'Overview', icon: 'layout', access: { '*': 'r' }, special: true },
  { key: 'insights', label: 'Network insights', group: 'Overview', icon: 'activity', access: { super_admin: 'r', operations: 'r' }, special: true },
  { key: 'reports', label: 'Reports & analytics', group: 'Overview', icon: 'chart', access: { super_admin: 'r', operations: 'r', support: 'r', logistics: 'r' }, special: true },

  { key: 'passengers', label: 'Passengers', group: 'Passengers', icon: 'users', collection: 'users', pii: true, access: { super_admin: 'rw', support: 'r', operations: 'r' },
    columns: ['name', 'email', 'mobile', 'createdAt', 'active'], search: ['name', 'email', 'mobile'], filters: [{ key: 'active', options: ['true', 'false'] }],
    fields: [F('name', 'Name'), F('active', 'Account active', 'bool')] },
  { key: 'bookings', label: 'Bookings', group: 'Passengers', icon: 'ticket', collection: 'bookings', pii: true, access: { super_admin: 'r', operations: 'r', support: 'r' },
    columns: ['pnr', 'status', 'tripType', 'route', 'journeyDate', 'passengersCount', 'seniors', 'fareTotal', 'mobile', 'createdAt'], search: ['pnr', 'contact.mobile'], filters: [{ key: 'hasSenior', options: ['Yes', 'No'] }, { key: 'status', options: ['CONFIRMED', 'PARTIALLY_CANCELLED', 'CANCELLED', 'WAITLIST', 'PAYMENT_FAILED', 'PENDING_PAYMENT', 'EXPIRED'] }, { key: 'tripType', options: ['ONE_WAY', 'ROUND_TRIP'] }] },
  { key: 'ticket-status', label: 'Ticket status', group: 'Passengers', icon: 'search', access: { super_admin: 'r', operations: 'r', support: 'r' }, special: true },
  { key: 'cancellations', label: 'Cancellations', group: 'Passengers', icon: 'x', collection: 'cancellations', access: { super_admin: 'r', support: 'r', operations: 'r' },
    columns: ['pnr', 'passengers', 'refundAmount', 'deduction', 'partial', 'by', 'createdAt'], search: ['pnr'] },
  { key: 'refunds', label: 'Refunds (demo)', group: 'Passengers', icon: 'refund', collection: 'refunds', access: { super_admin: 'rw', support: 'rw', operations: 'r' },
    columns: ['id', 'pnr', 'amount', 'method', 'status', 'createdAt'], search: ['pnr', 'id'], filters: [{ key: 'status', options: ['INITIATED', 'PROCESSED', 'CREDITED', 'FAILED'] }], actions: ['processRefund'] },
  { key: 'wallet', label: 'Wallet (demo)', group: 'Passengers', icon: 'wallet', collection: 'walletTransactions', access: { super_admin: 'r', support: 'r' },
    columns: ['userName', 'type', 'amount', 'balanceAfter', 'description', 'createdAt'], search: ['description', 'ref'], filters: [{ key: 'type', options: ['CREDIT', 'DEBIT'] }] },
  { key: 'grievances', label: 'Grievances', group: 'Passengers', icon: 'message', collection: 'grievances', pii: true, access: { super_admin: 'rw', support: 'rw', operations: 'r' },
    columns: ['ref', 'type', 'status', 'name', 'mobile', 'from', 'to', 'journeyDate', 'createdAt'], search: ['ref', 'name', 'mobile', 'serviceNumber', 'vehicleNumber'],
    filters: [{ key: 'status', options: ['Open', 'In progress', 'Resolved', 'Closed'] }, { key: 'type', options: GRIEVANCE_TYPES }], actions: ['grievanceStatus'] },

  { key: 'buses', label: 'Buses (sample fleet)', group: 'Fleet & network', icon: 'bus', collection: 'buses', access: { super_admin: 'rw', operations: 'rw' }, crud: true,
    columns: ['regNo', 'type', 'depot', 'seats', 'year', 'fuel', 'status'], search: ['regNo', 'depot', 'type'], filters: [{ key: 'status', options: ['In service', 'Maintenance', 'Standby'] }, { key: 'fuel', options: ['Diesel', 'Electric', 'CNG'] }],
    fields: [F('regNo', 'Registration no.', 'text', { required: true }), F('type', 'Category', 'select', { options: BUS_TYPES, required: true }), F('depot', 'Depot', 'text', { required: true }), F('seats', 'Seats', 'number'), F('year', 'Year', 'number'), F('fuel', 'Fuel', 'select', { options: ['Diesel', 'Electric', 'CNG'] }), F('status', 'Status', 'select', { options: ['In service', 'Maintenance', 'Standby'] })] },
  { key: 'categories', label: 'Bus categories', group: 'Fleet & network', icon: 'layers', collection: 'categories', access: { super_admin: 'rw', operations: 'rw', content: 'rw' }, crud: true,
    columns: ['name', 'tier', 'ac', 'layout', 'datasetServices'], search: ['name'],
    fields: [F('name', 'Name', 'text', { required: true }), F('tier', 'Tier'), F('ac', 'Air-conditioned', 'bool'), F('layout', 'Layout'), F('description', 'Description', 'textarea')] },
  { key: 'routes', label: 'Routes (dataset)', group: 'Fleet & network', icon: 'route', virtual: 'routes', access: { super_admin: 'r', operations: 'r' }, columns: ['code', 'name', 'desc'] },
  { key: 'stops', label: 'Bus stops (dataset)', group: 'Fleet & network', icon: 'pin', virtual: 'stops', access: { super_admin: 'r', operations: 'r' }, columns: ['id', 'name', 'lat', 'lon', 'services'] },
  { key: 'trips', label: 'Trips / services (dataset)', group: 'Fleet & network', icon: 'clock', virtual: 'trips', access: { super_admin: 'r', operations: 'r' }, columns: ['number', 'typeLabel', 'origin', 'destination', 'start', 'end', 'stopCount', 'depot'] },
  { key: 'timetable', label: 'Timetable', group: 'Fleet & network', icon: 'calendar', virtual: 'timetable', access: { super_admin: 'r', operations: 'r', support: 'r' }, columns: ['number', 'typeLabel', 'origin', 'destination', 'start', 'end', 'city'] },
  { key: 'schedules', label: 'Schedules (bus assignment)', group: 'Fleet & network', icon: 'calendar', collection: 'schedules', access: { super_admin: 'rw', operations: 'rw' }, crud: true,
    columns: ['serviceNumber', 'route', 'departure', 'busRegNo', 'effectiveFrom', 'status'], search: ['serviceNumber', 'busRegNo', 'route'],
    fields: [F('serviceNumber', 'Service number', 'text', { required: true }), F('route', 'Route'), F('departure', 'Departure (HH:MM)'), F('busRegNo', 'Bus registration', 'text', { required: true }), F('effectiveFrom', 'Effective from', 'date'), F('status', 'Status', 'select', { options: ['Planned (sample)', 'Active', 'Suspended'] })] },
  { key: 'custom-services', label: 'Services (admin-added)', group: 'Fleet & network', icon: 'route', collection: 'customServices', access: { super_admin: 'rw', operations: 'rw' }, crud: true,
    columns: ['serviceNumber', 'type', 'routeLabel', 'depart', 'arrive', 'runsFrom', 'runsUntil', 'active'], search: ['serviceNumber', 'routeLabel', 'type'],
    fields: [F('serviceNumber', 'Service number', 'text', { required: true }), F('type', 'Bus type', 'select', { options: [], required: true }), F('depot', 'Depot'),
      F('stops', 'Stops in order with departure time - one per line, e.g. "Vijayawada, 21:00"', 'list', { required: true, hint: 'Use place names as they appear in passenger search. Times after midnight roll over to the next day.', placeholder: 'Vijayawada, 21:00\nRajamahendravaram, 00:45\nVisakhapatnam, 05:30' }),
      F('runsFrom', 'Runs from', 'date'), F('runsUntil', 'Runs until', 'date'), F('farePerKm', 'Fare per km (Rs, demo) - only for bus types without a demo rate', 'number'), F('active', 'Active (shown in passenger search)', 'bool')] },
  { key: 'service-alerts', label: 'Service status alerts', group: 'Fleet & network', icon: 'alert', collection: 'serviceAlerts', access: { super_admin: 'rw', operations: 'rw' }, crud: true,
    columns: ['serviceNumber', 'date', 'status', 'message', 'createdAt'], search: ['serviceNumber'],
    fields: [F('serviceNumber', 'Service number', 'text', { required: true }), F('date', 'Date', 'date', { required: true }), F('status', 'Status', 'select', { options: ['Delayed', 'Cancelled', 'Diverted'], required: true }), F('message', 'Message for passengers', 'textarea')] },

  { key: 'shipments', label: 'Shipments & AWB', group: 'Cargo & logistics', icon: 'package', collection: 'shipments', pii: true, access: { super_admin: 'rw', logistics: 'rw', operations: 'r' },
    columns: ['awb', 'businessName', 'origin', 'destination', 'status', 'chargeableKg', 'amount', 'createdAt'], search: ['awb', 'businessName', 'origin', 'destination'],
    filters: [{ key: 'status', options: CARGO_STATUSES.map((s) => s.code) }], actions: ['cargoEvent', 'createShipment'] },
  { key: 'businesses', label: 'Business accounts', group: 'Cargo & logistics', icon: 'briefcase', collection: 'cargoBusinesses', pii: true, access: { super_admin: 'rw', logistics: 'rw' }, crud: true,
    columns: ['loginId', 'name', 'contactName', 'city', 'mobile', 'active'], search: ['loginId', 'name', 'city'],
    fields: [F('loginId', 'Business ID', 'text', { required: true }), F('name', 'Business name', 'text', { required: true }), F('contactName', 'Contact person'), F('mobile', 'Mobile'), F('email', 'Email'), F('city', 'City'), F('active', 'Active', 'bool')], actions: ['resetPassword'] },
  { key: 'enquiries', label: 'Customer enquiries', group: 'Cargo & logistics', icon: 'inbox', collection: 'enquiries', pii: true, access: { super_admin: 'rw', logistics: 'rw', support: 'rw' }, crud: true,
    columns: ['ref', 'subject', 'name', 'mobile', 'trackingNumber', 'status', 'createdAt'], search: ['ref', 'subject', 'trackingNumber'], filters: [{ key: 'status', options: ['Open', 'Answered', 'Closed'] }],
    fields: [F('status', 'Status', 'select', { options: ['Open', 'Answered', 'Closed'] }), F('reply', 'Reply', 'textarea')] },

  { key: 'gallery', label: 'Gallery', group: 'Content', icon: 'image', collection: 'gallery', access: { super_admin: 'rw', content: 'rw' }, crud: true, upload: true,
    columns: ['title', 'category', 'kind', 'credit', 'active'], search: ['title', 'category'],
    fields: [F('title', 'Caption', 'text', { required: true }), F('category', 'Category', 'select', { options: ['APSRTC buses', 'Bus stations', 'New bus services', 'Events', 'Awards and achievements', 'Passenger facilities', 'Tourism and special services', 'Network & data'], required: true }), F('src', 'Image URL / uploaded path'), F('credit', 'Credit / licence'), F('active', 'Visible', 'bool')] },
  { key: 'tourism', label: 'Tourism destinations', group: 'Content', icon: 'map', collection: 'tourism', access: { super_admin: 'rw', content: 'rw' }, crud: true,
    columns: ['name', 'district', 'bestTime', 'active'], search: ['name', 'district'],
    fields: [F('name', 'Name', 'text', { required: true }), F('district', 'District'), F('description', 'Description', 'textarea'), F('attractions', 'Attractions (one per line)', 'list'), F('bestTime', 'Best time to visit'), F('scene', 'Illustration', 'select', { options: ['hills', 'cave', 'canyon', 'backwater', 'temple', 'coast', 'mist', 'dam'] }), F('stopNames', 'Dataset stop names (one per line)', 'list'), F('hubs', 'Hub towns (one per line)', 'list'), F('lat', 'Latitude', 'number'), F('lon', 'Longitude', 'number'), F('active', 'Visible', 'bool')] },
  { key: 'buspass', label: 'Digital Bus Pass info', group: 'Content', icon: 'card', page: 'buspass', access: { super_admin: 'rw', content: 'rw' }, special: true },
  { key: 'women', label: "Women's Travel info", group: 'Content', icon: 'heart', page: 'women', access: { super_admin: 'rw', content: 'rw' }, special: true },
  { key: 'knowledge', label: 'Mitra knowledge base', group: 'Content', icon: 'bot', collection: 'knowledge', access: { super_admin: 'rw', content: 'rw', support: 'r' }, crud: true,
    columns: ['topic', 'link', 'active'], search: ['topic', 'en'],
    fields: [F('topic', 'Topic', 'text', { required: true }), F('keywords', 'Keywords (one per line, any language)', 'list'), F('en', 'Answer - English', 'textarea', { required: true }), F('te', 'Answer - Telugu', 'textarea'), F('hi', 'Answer - Hindi', 'textarea'), F('link', 'Related page link'), F('active', 'Active', 'bool')] },
  { key: 'faqs', label: 'FAQs', group: 'Content', icon: 'help', collection: 'faqs', access: { super_admin: 'rw', content: 'rw', support: 'rw' }, crud: true,
    columns: ['cat', 'q', 'active'], search: ['q', 'a'], fields: [F('cat', 'Category'), F('q', 'Question', 'text', { required: true }), F('a', 'Answer', 'textarea', { required: true }), F('active', 'Visible', 'bool')] },
  { key: 'notifications', label: 'Announcements & notifications', group: 'Content', icon: 'bell', collection: 'announcements', access: { super_admin: 'rw', content: 'rw', operations: 'rw' }, crud: true,
    columns: ['title', 'tag', 'source', 'active'], search: ['title', 'body'],
    fields: [F('title', 'Title', 'text', { required: true }), F('body', 'Text', 'textarea', { required: true }), F('tag', 'Tag'), F('source', 'Source'), F('link', 'Link'), F('active', 'Show on homepage', 'bool')], actions: ['broadcast'] },

  { key: 'roles', label: 'Users & roles', group: 'System', icon: 'shield', collection: 'staff', access: { super_admin: 'rw' }, crud: true,
    columns: ['name', 'email', 'role', 'active', 'lastLoginAt'], search: ['name', 'email'], filters: [{ key: 'role', options: Object.keys(ROLES) }],
    fields: [F('name', 'Name', 'text', { required: true }), F('email', 'Email', 'text', { required: true }), F('role', 'Role', 'select', { options: Object.keys(ROLES), required: true }), F('password', 'Password (set / reset)', 'password'), F('active', 'Active', 'bool')] },
  { key: 'audit', label: 'Audit logs', group: 'System', icon: 'file', collection: 'auditLogs', access: { super_admin: 'r' }, columns: ['createdAt', 'actor', 'action', 'target', 'ip'], search: ['actor', 'action', 'target'] },
  { key: 'settings', label: 'System settings', group: 'System', icon: 'settings', access: { super_admin: 'rw' }, special: true },
];
const MOD = new Map(M.map((m) => [m.key, m]));

const can = (staff, key, need = 'r') => {
  const m = MOD.get(key);
  if (!m) return false;
  const a = m.access['*'] || m.access[staff.role];
  return need === 'r' ? !!a : a === 'rw';
};
const guard = (key, need = 'r') => (req, res, next) => (can(req.staff, key, need) ? next() : next(new HttpError(403, 'Your role does not permit this action')));
const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const SECRET_FIELDS = ['passwordHash', 'reset', 'accessKey'];

export function adminRoutes(app, ctx) {
  const { db, net, getSettings, audit, uploadsDir } = ctx;
  const A = '/api/admin';
  const act = (req, action, target, detail) => audit('staff:' + req.staff.email, action, target, detail, req.ip);

  // Services (admin-added): bus type choices, checks before saving, live refresh of the network
  const svcTypeOptions = () => {
    const out = [...BUS_TYPES];
    for (const c of db.all('categories')) {
      if ((c.datasetTypes || []).some((t) => BUS_TYPES.includes(t))) continue;
      const n = String(c.name || '').trim().toUpperCase();
      if (n && !out.includes(n)) out.push(n);
    }
    return out;
  };
  const svcTypeField = M.find((m) => m.key === 'custom-services').fields.find((f) => f.key === 'type');
  Object.defineProperty(svcTypeField, 'options', { get: svcTypeOptions, enumerable: true, configurable: true });
  const prepCustom = (data, existing) => {
    if (data.active === undefined && !existing) data.active = true;
    try { Object.assign(data, prepareRecord(net, { ...existing, ...data })); } catch (e) { throw new HttpError(422, e.message, { stops: e.message }); }
  };
  const afterCustom = (m) => { if (m.key === 'custom-services') syncCustomServices(net, db); };


  // Bus "Category" choices = dataset bus types + any category on the Bus categories page that is not one of them
  // (e.g. Vennela AC Sleeper, Dolphin Cruise, or categories added by admins). Read live, so new categories show up at once.
  const busTypeOptions = () => {
    const out = [...BUS_TYPES];
    for (const c of db.all('categories')) {
      if ((c.datasetTypes || []).some((t) => BUS_TYPES.includes(t))) continue;
      const n = String(c.name || '').trim().toUpperCase();
      if (n && !out.includes(n)) out.push(n);
    }
    return out;
  };
  const busTypeField = M.find((m) => m.key === 'buses')?.fields?.find((f) => f.key === 'type');
  if (busTypeField) Object.defineProperty(busTypeField, 'options', { get: busTypeOptions, enumerable: true, configurable: true });

  // ---------- auth ----------
  app.post(A + '/auth/login', rateLimit({ name: 'admauth', windowMs: 15 * 60000, max: 15 }), (req, res) => {
    const b = check(req.body, { email: R.str({ required: true, max: 120 }), password: R.str({ required: true, max: 100 }) });
    const s = db.findOne('staff', (x) => x.email === b.email.toLowerCase());
    if (!s || s.active === false || !verifyPassword(b.password, s.passwordHash)) { audit('public', 'staff.login_failed', b.email, '', req.ip); throw new HttpError(401, 'Incorrect email or password'); }
    db.update('staff', s.id, { lastLoginAt: new Date().toISOString() });
    startSession(res, 'staff', s, 4 * 3600);
    audit('staff:' + s.email, 'staff.login', s.email, '', req.ip);
    res.json({ id: s.id, name: s.name, email: s.email, role: s.role });
  });
  app.post(A + '/auth/logout', (req, res) => { endSession(res, 'staff'); res.json({ ok: true }); });
  app.get(A + '/auth/me', (req, res) => res.json(req.staff ? { id: req.staff.id, name: req.staff.name, email: req.staff.email, role: req.staff.role, roleLabel: ROLES[req.staff.role] } : null));

  app.use(A, (req, res, next) => (req.path.startsWith(A + '/auth/') ? next() : requireStaff(req, res, next)));

  app.get(A + '/meta', (req, res) => {
    res.json({
      role: req.staff.role, roles: ROLES,
      modules: M.filter((m) => can(req.staff, m.key)).map((m) => ({ key: m.key, label: m.label, group: m.group, icon: m.icon, special: !!m.special, write: can(req.staff, m.key, 'rw'),
        columns: m.columns, fields: m.fields, filters: m.filters, crud: !!m.crud, actions: m.actions || [], virtual: !!m.virtual, upload: !!m.upload, page: m.page })),
      cargoStatuses: CARGO_STATUSES, grievanceTypes: GRIEVANCE_TYPES,
    });
  });

  // ---------- row shaping (masking, derived columns) ----------
  const shape = (m, r, staff, detail = false) => {
    const o = { ...r };
    SECRET_FIELDS.forEach((k) => delete o[k]);
    if (m.key === 'bookings') Object.assign(o, { route: `${r.legs[0].board.name} → ${r.legs[0].alight.name}`, journeyDate: r.legs[0].date, passengersCount: r.passengers.length, fareTotal: r.fare?.total, mobile: r.contact?.mobile });
    if (m.key === 'wallet') o.userName = db.get('users', r.userId)?.name || '-';
    if (m.key === 'shipments') Object.assign(o, { chargeableKg: r.quote?.chargeableKg, amount: r.quote?.total, statusLabel: statusLabel(r.status) });
    if (m.pii && !FULL_PII.has(staff.role)) {
      if (o.mobile) o.mobile = maskMobile(o.mobile);
      if (o.email) o.email = maskEmail(o.email);
      if (o.contact) o.contact = { mobile: maskMobile(o.contact.mobile), email: maskEmail(o.contact.email) };
      if (o.sender) o.sender = { ...o.sender, mobile: maskMobile(o.sender.mobile) };
      if (o.receiver) o.receiver = { ...o.receiver, mobile: maskMobile(o.receiver.mobile) };
    }
    return o;
  };

  const virtualList = (m, q) => {
    const k = (q.q || '').toLowerCase();
    if (m.virtual === 'routes') return net.routes.filter((r) => !k || (r[1] + ' ' + r[2]).toLowerCase().includes(k)).map((r) => ({ id: r[0], code: r[1], name: r[2], desc: r[3] }));
    if (m.virtual === 'stops') {
      const counts = new Map();
      if (!net._stopCounts) { net.services.forEach((s) => s.stops.forEach((x) => counts.set(x, (counts.get(x) || 0) + 1))); net._stopCounts = counts; }
      return net.stops.map((s, i) => ({ id: s[0], name: titleCase(s[1]), lat: s[2], lon: s[3], services: net._stopCounts.get(i) || 0 })).filter((s) => !k || s.name.toLowerCase().includes(k) || s.id.includes(k));
    }
    const list = net.timetable({ kind: q.f_kind || 'all', q: q.q, type: q.f_type });
    return list.map((x) => ({ ...x, id: x.id }));
  };

  const listRows = (m, q, staff) => {
    if (m.virtual) return virtualList(m, q);
    const minAge = getSettings().seniorCitizen?.minAge || 60;
    let rows = db.all(m.collection);
    if (m.key === 'bookings') rows = rows.map((r) => { const n = r.passengers.filter((p) => p.age >= minAge).length; return { ...r, seniors: n, hasSenior: n ? 'Yes' : 'No' }; });
    if (q.q) {
      const k = q.q.toLowerCase();
      rows = rows.filter((r) => (m.search || []).some((f) => String(get(r, f) ?? '').toLowerCase().includes(k)));
    }
    for (const f of m.filters || []) {
      const v = q['f_' + f.key];
      if (v) rows = rows.filter((r) => String(r[f.key]) === v);
    }
    if (q.from) rows = rows.filter((r) => (r.createdAt || '').slice(0, 10) >= q.from);
    if (q.to) rows = rows.filter((r) => (r.createdAt || '').slice(0, 10) <= q.to);
    const sort = q.sort || 'createdAt', dir = q.dir === 'asc' ? 1 : -1;
    rows = [...rows].sort((a, b) => (String(get(a, sort) ?? '') > String(get(b, sort) ?? '') ? dir : -dir));
    return rows.map((r) => shape(m, r, staff));
  };

  app.get(A + '/r/:key', (req, res) => {
    const m = MOD.get(req.params.key);
    if (!m || (!m.collection && !m.virtual)) throw new HttpError(404, 'Unknown module');
    if (!can(req.staff, m.key)) throw new HttpError(403, 'Your role does not permit this module');
    const rows = listRows(m, req.query, req.staff);
    if (req.query.format === 'csv') {
      act(req, 'export', m.key, `${rows.length} rows`);
      res.setHeader('Content-Disposition', `attachment; filename="${m.key}-demo-export.csv"`);
      return res.send(toCSV(rows, (m.columns || Object.keys(rows[0] || {})).map((c) => ({ key: c, label: c }))), 'text/csv');
    }
    res.json(paginate(rows, req.query));
  });
  app.get(A + '/r/:key/:id', (req, res) => {
    const m = MOD.get(req.params.key);
    if (!m || !can(req.staff, m.key)) throw new HttpError(403, 'Not permitted');
    if (m.virtual) {
      if (m.virtual === 'trips' || m.virtual === 'timetable') return res.json(net.serviceDetail(req.params.id));
      throw new HttpError(404, 'No detail view');
    }
    const r = db.get(m.collection, req.params.id);
    if (!r) throw new HttpError(404, 'Record not found');
    if (m.pii) act(req, 'view', m.key, r.id);
    const out = shape(m, r, req.staff, true);
    if (m.key === 'bookings') { out.cancellations = db.find('cancellations', (c) => c.bookingId === r.id); out.refunds = db.find('refunds', (x) => x.bookingId === r.id); out.payments = db.find('payments', (p) => p.bookingId === r.id); }
    res.json(out);
  });

  const clean = (m, body, creating) => {
    const out = {};
    for (const f of m.fields || []) {
      let v = body[f.key];
      if (v === undefined) continue;
      if (f.type === 'number') v = v === '' ? null : Number(v);
      if (f.type === 'bool') v = v === true || v === 'true';
      if (f.type === 'list') v = Array.isArray(v) ? v : String(v).split('\n').map((s) => s.trim()).filter(Boolean);
      if (typeof v === 'string') v = v.replace(/<[^>]*>/g, '').trim();
      if (f.type === 'select' && v && !f.options.includes(v)) throw new HttpError(422, `${f.label}: invalid choice`);
      out[f.key] = v;
    }
    for (const f of m.fields || []) if (f.required && creating && (out[f.key] == null || out[f.key] === '')) throw new HttpError(422, `${f.label} is required`, { [f.key]: 'Required' });
    if (m.key === 'roles') {
      if (out.email) out.email = out.email.toLowerCase();
      if (out.password) { const p = passwordProblem(out.password); if (p) throw new HttpError(422, p); out.passwordHash = hashPassword(out.password); }
      else if (creating) throw new HttpError(422, 'Password is required for new staff');
      delete out.password;
    }
    if (m.key === 'businesses' && out.loginId) out.loginId = out.loginId.toUpperCase();
    return out;
  };
  app.post(A + '/r/:key', (req, res) => {
    const m = MOD.get(req.params.key);
    if (!m?.crud || !can(req.staff, m.key, 'rw')) throw new HttpError(403, 'Not permitted');
    const data = clean(m, req.body, true);
    if (m.key === 'custom-services') prepCustom(data, null);
    if (m.key === 'roles' && db.findOne('staff', (s) => s.email === data.email)) throw new HttpError(409, 'Email already exists');
    if (m.key === 'businesses') { if (db.findOne('cargoBusinesses', (s) => s.loginId === data.loginId)) throw new HttpError(409, 'Business ID already exists'); data.passwordHash = hashPassword(rid('', 12) + '1a'); }
    const rec = db.insert(m.collection, { ...data, createdBy: req.staff.email });
    afterCustom(m);
    act(req, 'create', m.key, rec.id);
    res.status(201).json(shape(m, rec, req.staff));
  });
  app.put(A + '/r/:key/:id', (req, res) => {
    const m = MOD.get(req.params.key);
    if (!m?.collection || !m.fields || !can(req.staff, m.key, 'rw')) throw new HttpError(403, 'Not permitted');
    if (!db.get(m.collection, req.params.id)) throw new HttpError(404, 'Record not found');
    const data = clean(m, req.body, false);
    if (m.key === 'custom-services') prepCustom(data, db.get(m.collection, req.params.id));
    if (m.key === 'roles' && req.params.id === req.staff.id && data.role && data.role !== 'super_admin') throw new HttpError(422, 'You cannot remove your own super administrator role');
    const rec = db.update(m.collection, req.params.id, { ...data, updatedBy: req.staff.email });
    afterCustom(m);
    act(req, 'update', m.key, rec.id, Object.keys(data).filter((k) => k !== 'passwordHash').join(','));
    res.json(shape(m, rec, req.staff));
  });
  app.delete(A + '/r/:key/:id', (req, res) => {
    const m = MOD.get(req.params.key);
    if (!m?.crud || !can(req.staff, m.key, 'rw')) throw new HttpError(403, 'Not permitted');
    if (m.key === 'roles' && req.params.id === req.staff.id) throw new HttpError(422, 'You cannot delete your own account');
    if (!db.remove(m.collection, req.params.id)) throw new HttpError(404, 'Record not found');
    afterCustom(m);
    act(req, 'delete', m.key, req.params.id);
    res.json({ ok: true });
  });

  // ---------- special actions ----------
  app.post(A + '/grievances/:id/status', guard('grievances', 'rw'), (req, res) => {
    const b = check(req.body, { status: R.oneOf(['Open', 'In progress', 'Resolved', 'Closed'], { required: true }), note: R.str({ max: 1000 }), publicNote: R.str({ max: 500 }) });
    const g = db.get('grievances', req.params.id);
    if (!g) throw new HttpError(404, 'Grievance not found');
    const at = new Date().toISOString();
    const notes = [...(g.notes || [])]; if (b.note) notes.push({ by: req.staff.name, text: b.note, at });
    const history = [...(g.history || []), { status: b.status, at, by: req.staff.name, publicNote: b.publicNote || '' }];
    const r = db.update('grievances', g.id, { status: b.status, notes, history, publicResponse: b.publicNote || g.publicResponse });
    act(req, 'grievance.status', g.ref, b.status);
    res.json(shape(MOD.get('grievances'), r, req.staff));
  });
  app.post(A + '/shipments/:id/event', guard('shipments', 'rw'), (req, res) => {
    const b = check(req.body, { status: R.oneOf(CARGO_STATUSES.map((s) => s.code), { required: true }), location: R.str({ required: true, max: 120 }), note: R.str({ max: 200 }), serviceNumber: R.str({ max: 12 }) });
    const s = db.get('shipments', req.params.id);
    if (!s) throw new HttpError(404, 'Shipment not found');
    const ev = { status: b.status, location: b.location, note: b.note || '', at: new Date().toISOString(), by: req.staff.name };
    const patch = { status: b.status, events: [...s.events, ev] };
    if (b.status === 'DISPATCHED') patch.dispatch = { serviceNumber: b.serviceNumber || '-', at: ev.at };
    const r = db.update('shipments', s.id, patch);
    act(req, 'cargo.status', s.awb, b.status);
    res.json(shape(MOD.get('shipments'), r, req.staff));
  });
  app.post(A + '/shipments', guard('shipments', 'rw'), (req, res) => {
    const b = check(req.body, { businessId: R.str({ required: true }), origin: R.str({ required: true }), destination: R.str({ required: true }), category: R.str({ required: true }), quantity: R.int({ min: 1, max: 50, default: 1 }), weightKg: R.num({ required: true, min: 0.1, max: 500 }), receiverName: R.name({ required: true }), receiverMobile: R.mobile({ required: true }) });
    const biz = db.get('cargoBusinesses', b.businessId);
    if (!biz) throw new HttpError(404, 'Business not found');
    const o = net.resolvePlace(b.origin), d = net.resolvePlace(b.destination);
    if (!o || !d) throw new HttpError(404, 'Origin or destination not found in network');
    const rows = net.between(o, d);
    const km = rows.length ? (() => { const { s, i, j } = rows[0]; const c = net.cumKm(s); return c[j] - c[i]; })() : 300;
    const packages = [{ category: b.category, quantity: b.quantity, weightKg: b.weightKg }];
    const s = db.insert('shipments', { awb: newAWB(db), businessId: biz.id, businessName: biz.name, origin: o.name, destination: d.name, sender: { name: biz.contactName, mobile: biz.mobile, address: o.name }, receiver: { name: b.receiverName, mobile: b.receiverMobile, address: d.name }, packages, quote: cargoQuote(getSettings(), { km, packages }), status: 'BOOKED', events: [{ status: 'BOOKED', location: o.name + ' cargo counter', at: new Date().toISOString(), note: 'Counter booking by ' + req.staff.name }], demo: true });
    act(req, 'cargo.awb_generate', s.awb);
    res.status(201).json(s);
  });
  app.post(A + '/refunds/:id/process', guard('refunds', 'rw'), (req, res) => {
    const b = check(req.body, { status: R.oneOf(['PROCESSED', 'FAILED'], { required: true }) });
    const r = db.get('refunds', req.params.id);
    if (!r) throw new HttpError(404, 'Refund not found');
    if (r.status !== 'INITIATED') throw new HttpError(409, 'Only initiated refunds can be updated');
    const u = db.update('refunds', r.id, { status: b.status, processedBy: req.staff.email, processedAt: new Date().toISOString() });
    act(req, 'refund.' + b.status.toLowerCase(), r.id);
    res.json(u);
  });
  app.post(A + '/businesses/:id/reset-password', guard('businesses', 'rw'), (req, res) => {
    const biz = db.get('cargoBusinesses', req.params.id);
    if (!biz) throw new HttpError(404, 'Business not found');
    const temp = 'Tmp' + rid('', 6) + '9';
    db.update('cargoBusinesses', biz.id, { passwordHash: hashPassword(temp) });
    act(req, 'business.password_reset', biz.loginId);
    res.json({ temporaryPassword: temp, note: 'Demo only: share securely; production would email a reset link.' });
  });
  app.post(A + '/notifications/broadcast', guard('notifications', 'rw'), (req, res) => {
    const b = check(req.body, { title: R.str({ required: true, max: 100 }), body: R.str({ required: true, max: 400 }) });
    const users = db.all('users').filter((u) => u.active !== false);
    users.forEach((u) => db.insert('notifications', { userId: u.id, title: b.title, body: b.body, read: false, broadcast: true }));
    act(req, 'notification.broadcast', b.title, `${users.length} users`);
    res.json({ sent: users.length });
  });
  app.get(A + '/pages/:id', (req, res) => {
    const m = M.find((x) => x.page === req.params.id);
    if (!m || !can(req.staff, m.key)) throw new HttpError(403, 'Not permitted');
    res.json(db.get('pages', req.params.id));
  });
  app.put(A + '/pages/:id', (req, res) => {
    const m = M.find((x) => x.page === req.params.id);
    if (!m || !can(req.staff, m.key, 'rw')) throw new HttpError(403, 'Not permitted');
    const p = db.get('pages', req.params.id);
    const allowed = ['title', 'subtitle', 'summary', 'advisory', 'schemeNote', 'sections', 'faqs', 'qrConcept', 'source'];
    const patch = {};
    allowed.forEach((k) => { if (req.body[k] !== undefined) patch[k] = req.body[k]; });
    if (m.page === 'women' && req.body.categories) throw new HttpError(422, "The five women's travel categories are fixed by the project brief");
    const r = db.update('pages', p.id, patch);
    act(req, 'page.update', p.id);
    res.json(r);
  });

  // image upload (base64 JSON) - validated by magic bytes and size
  app.post(A + '/gallery/upload', guard('gallery', 'rw'), (req, res) => {
    const b = check(req.body, { dataUrl: R.str({ required: true, max: 3_000_000 }), title: R.str({ required: true, max: 120 }), category: R.str({ required: true, max: 60 }), credit: R.str({ max: 160 }) });
    const m = /^data:(image\/(png|jpeg|webp));base64,(.+)$/.exec(b.dataUrl);
    if (!m) throw new HttpError(422, 'Only PNG, JPEG or WebP images are allowed');
    const buf = Buffer.from(m[3], 'base64');
    if (buf.length > 2_000_000) throw new HttpError(422, 'Image must be 2 MB or smaller');
    const sig = buf.subarray(0, 12).toString('hex');
    const ok = (m[2] === 'png' && sig.startsWith('89504e47')) || (m[2] === 'jpeg' && sig.startsWith('ffd8ff')) || (m[2] === 'webp' && sig.startsWith('52494646') && buf.subarray(8, 12).toString() === 'WEBP');
    if (!ok) throw new HttpError(422, 'File content does not match an image type');
    const name = rid('img_', 16) + '.' + (m[2] === 'jpeg' ? 'jpg' : m[2]);
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, name), buf);
    const rec = db.insert('gallery', { title: b.title, category: b.category, credit: b.credit || 'Uploaded by ' + req.staff.name, src: '/uploads/' + name, kind: 'photo', active: true, order: db.all('gallery').length });
    act(req, 'gallery.upload', rec.id);
    res.status(201).json(rec);
  });

  app.get(A + '/settings', guard('settings'), (req, res) => res.json(getSettings()));
  app.put(A + '/settings', guard('settings', 'rw'), (req, res) => {
    const cur = getSettings();
    const next = mergeSettings({ ...cur, ...req.body });
    const rd = next.returnDiscount;
    if (!(rd.pct >= 0 && rd.pct <= 50)) throw new HttpError(422, 'Return discount must be between 0 and 50%');
    if (!(next.advanceReservationDays >= 1 && next.advanceReservationDays <= 120)) throw new HttpError(422, 'Advance reservation must be 1-120 days');
    if (!(next.wallet.cashbackPct >= 0 && next.wallet.cashbackPct <= 20)) throw new HttpError(422, 'Cashback must be 0-20%');
    const seatList = (v, max) => { const a = (Array.isArray(v) ? v : String(v || '').split(/[\s,]+/)).filter((x) => x !== '').map(Number); if (a.some((n) => !Number.isInteger(n) || n < 1 || n > max)) throw new HttpError(422, `Ladies seat numbers must be whole numbers between 1 and ${max}`); return [...new Set(a)].sort((x, y) => x - y); };
    next.ladiesSeats = { ...next.ladiesSeats, enabled: !!next.ladiesSeats.enabled, seats2x2: seatList(next.ladiesSeats.seats2x2, 40), seats2x3: seatList(next.ladiesSeats.seats2x3, 50) };
    const c = next.childFare;
    c.freeBelowAge = Number(c.freeBelowAge); c.halfUpToAge = Number(c.halfUpToAge); c.pct = Number(c.pct); c.enabled = !!c.enabled;
    if (!(Number.isInteger(c.freeBelowAge) && c.freeBelowAge >= 0 && c.freeBelowAge <= 12)) throw new HttpError(422, 'Free-travel age must be between 0 and 12');
    if (!(Number.isInteger(c.halfUpToAge) && c.halfUpToAge >= c.freeBelowAge && c.halfUpToAge <= 17)) throw new HttpError(422, 'Child fare upper age must be between the free-travel age and 17');
    if (!(c.pct >= 0 && c.pct <= 100)) throw new HttpError(422, 'Child fare % must be 0-100');
    const age = Number(next.seniorCitizen?.minAge);
    if (!(Number.isInteger(age) && age >= 55 && age <= 80)) throw new HttpError(422, 'Senior citizen age must be between 55 and 80');
    next.seniorCitizen = { ...next.seniorCitizen, minAge: age };
    db.setDoc('settings', next);
    act(req, 'settings.update', 'settings', Object.keys(req.body).join(','));
    res.json(next);
  });
  app.post(A + '/settings/reset', guard('settings', 'rw'), (req, res) => { db.setDoc('settings', null); act(req, 'settings.reset', 'settings'); res.json(getSettings()); });

  // ---------- dashboard ----------
  app.get(A + '/dashboard', (req, res) => {
    const today = nowIST().date;
    const bookings = db.all('bookings').filter((b) => b.status !== 'PENDING_PAYMENT' && b.status !== 'EXPIRED');
    const paid = bookings.filter((b) => b.payment?.status === 'SUCCESS');
    const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
    const byDay = days.map((d) => { const l = paid.filter((b) => b.createdAt.slice(0, 10) === d); return { date: d, bookings: l.length, revenue: l.reduce((a, b) => a + b.fare.total, 0) }; });
    const count = (list, f) => Object.entries(list.reduce((a, x) => { const k = f(x); a[k] = (a[k] || 0) + 1; return a; }, {})).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
    const grv = db.all('grievances'), ships = db.all('shipments');
    const show = (k) => can(req.staff, k);
    const seniorAge = getSettings().seniorCitizen?.minAge || 60;
    const allPax = paid.flatMap((b) => b.passengers.filter((p) => p.status !== 'CANCELLED'));
    const ageGroups = [['Children (under 12)', 0, 11], ['12 - 25', 12, 25], ['26 - 40', 26, 40], ['41 - 59', 41, seniorAge - 1], [`Senior citizens (${seniorAge}+)`, seniorAge, 200]]
      .map(([label, lo, hi]) => ({ label, value: allPax.filter((p) => p.age >= lo && p.age <= hi).length }));
    const genders = [['Female', 'F'], ['Male', 'M'], ['Other', 'O']].map(([label, g]) => ({ label, value: allPax.filter((p) => p.gender === g).length })).filter((x) => x.value);
    res.json({
      role: req.staff.role,
      kpis: [
        show('bookings') && { key: 'bookings30', label: 'Bookings (30 days)', value: paid.filter((b) => b.createdAt.slice(0, 10) >= days[0]).length },
        show('bookings') && { key: 'revenue30', label: 'Demo revenue (30 days)', value: byDay.reduce((a, d) => a + d.revenue, 0), money: true },
        show('passengers') && { key: 'passengers', label: 'Registered passengers', value: db.all('users').length },
        show('bookings') && { key: 'seniors30', label: 'Senior citizen passengers (30 days)', value: paid.filter((b) => b.createdAt.slice(0, 10) >= days[0]).reduce((a, b) => a + b.passengers.filter((p) => p.age >= seniorAge && p.status !== 'CANCELLED').length, 0) },
        show('grievances') && { key: 'openGrv', label: 'Open grievances', value: grv.filter((g) => g.status === 'Open' || g.status === 'In progress').length },
        show('shipments') && { key: 'transit', label: 'Consignments in transit', value: ships.filter((s) => ['DISPATCHED', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'OUT_FOR_DELIVERY'].includes(s.status)).length },
        show('refunds') && { key: 'refundsPending', label: 'Refunds awaiting processing', value: db.all('refunds').filter((r) => r.status === 'INITIATED').length },
        { key: 'services', label: 'Daily services in dataset', value: net.summary.services },
        { key: 'stops', label: 'Stops in dataset', value: net.summary.stops },
      ].filter(Boolean),
      bookingsByDay: show('bookings') ? byDay : [],
      byCategory: show('bookings') ? count(paid, (b) => b.legs[0].typeLabel).slice(0, 8) : [],
      byPayment: show('bookings') ? count(paid, (b) => b.payment.method) : [],
      ageGroups: show('bookings') ? ageGroups : [], genders: show('bookings') ? genders : [],
      grievancesByType: show('grievances') ? count(grv, (g) => g.type).slice(0, 8) : [],
      grievancesByStatus: show('grievances') ? count(grv, (g) => g.status) : [],
      cargoByStatus: show('shipments') ? count(ships, (s) => statusLabel(s.status)) : [],
      recentBookings: show('bookings') ? [...paid].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6).map((b) => shape(MOD.get('bookings'), b, req.staff)) : [],
      openGrievances: show('grievances') ? grv.filter((g) => g.status === 'Open').slice(0, 5).map((g) => shape(MOD.get('grievances'), g, req.staff)) : [],
      network: { ...net.summary, typeCounts: net.typeCounts },
    });
  });

  app.get(A + '/insights', guard('insights'), (req, res) => {
    const st = net.stats;
    const lastDate = st.punctuality_by_type.map((r) => r.date).sort().at(-1);
    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, services: 0 }));
    net.services.forEach((s) => { hours[Math.floor((s.times[0] % 1440) / 60)].services++; });
    const fleet = {};
    st.fleet_by_depot.forEach((r) => { fleet[r.depot] ||= { depot: r.depot, buses: 0, services: 0 }; fleet[r.depot].buses += +r.buses; fleet[r.depot].services += +r.services; });
    const depots = st.punctuality_by_depot.filter((r) => r.date === lastDate && +r.services >= 20).map((r) => ({ depot: titleCase(r.depot), services: +r.services, median: +r.median_end_delay_min, onTime: +r.on_time_pct }));
    res.json({
      source: net.summary.source, observedDate: lastDate,
      punctualityByType: st.punctuality_by_type.filter((r) => r.date === lastDate && r.service_type).map((r) => ({ type: titleCase(r.service_type), services: +r.services, median: +r.median_end_delay_min, p80: +r.p80_end_delay_min, onTime: +r.on_time_pct })).sort((a, b) => b.services - a.services),
      depotsBest: [...depots].sort((a, b) => b.onTime - a.onTime).slice(0, 8), depotsWorst: [...depots].sort((a, b) => a.onTime - b.onTime).slice(0, 8),
      fleetTop: Object.values(fleet).sort((a, b) => b.buses - a.buses).slice(0, 12).map((f) => ({ ...f, depot: titleCase(f.depot) })),
      coverage: st.coverage.map((r) => ({ date: r.date, services: +r.services, gps: +r.services_with_gps, depots: +r.depots })),
      departuresByHour: hours, typeCounts: Object.entries(net.typeCounts).map(([t, n]) => ({ label: titleCase(t), value: n })).sort((a, b) => b.value - a.value),
      summary: st.summary,
    });
  });

  // ---------- reports ----------
  app.get(A + '/reports/:type', guard('reports'), (req, res) => {
    const { from = addDays(nowIST().date, -30), to = nowIST().date, format } = req.query;
    const inRange = (r) => r.createdAt.slice(0, 10) >= from && r.createdAt.slice(0, 10) <= to;
    let rows, cols;
    const need = { seniors: 'bookings', bookings: 'bookings', revenue: 'bookings', cancellations: 'cancellations', grievances: 'grievances', cargo: 'shipments', wallet: 'wallet' }[req.params.type];
    if (!need) throw new HttpError(404, 'Unknown report');
    if (!can(req.staff, need)) throw new HttpError(403, 'Your role cannot access this report');
    switch (req.params.type) {
      case 'bookings':
        rows = db.all('bookings').filter((b) => inRange(b) && b.status !== 'PENDING_PAYMENT').map((b) => ({ pnr: b.pnr, bookedOn: b.createdAt.slice(0, 10), status: b.status, trip: b.tripType, route: `${b.legs[0].board.name} - ${b.legs[0].alight.name}`, journey: b.legs[0].date, category: b.legs[0].typeLabel, passengers: b.passengers.length, amount: b.fare.total, method: b.payment?.method || '-' }));
        break;
      case 'revenue': {
        const m = {};
        db.all('bookings').filter((b) => inRange(b) && b.payment?.status === 'SUCCESS').forEach((b) => { const k = b.createdAt.slice(0, 10); m[k] ||= { date: k, bookings: 0, gross: 0, discount: 0, wallet: 0 }; m[k].bookings++; m[k].gross += b.fare.total; m[k].discount += b.fare.legs.reduce((a, l) => a + l.discount, 0); m[k].wallet += b.payment.walletPart || 0; });
        rows = Object.values(m).sort((a, b) => a.date.localeCompare(b.date));
        break;
      }
      case 'seniors': {
        const minAge = getSettings().seniorCitizen?.minAge || 60;
        rows = db.all('bookings').filter((b) => inRange(b) && ['CONFIRMED', 'PARTIALLY_CANCELLED', 'WAITLIST'].includes(b.status))
          .flatMap((b) => b.passengers.filter((p) => p.age >= minAge && p.status !== 'CANCELLED').map((p) => ({ pnr: b.pnr, bookedOn: b.createdAt.slice(0, 10), journey: b.legs[0].date, route: `${b.legs[0].board.name} - ${b.legs[0].alight.name}`, category: b.legs[0].typeLabel, passenger: p.name, age: p.age, gender: p.gender, seat: b.legs.map((L) => L.seats[b.passengers.indexOf(p)]).filter(Boolean).join(' / ') || '-', status: b.status })));
        break;
      }
      case 'cancellations': rows = db.all('cancellations').filter(inRange).map((c) => ({ pnr: c.pnr, date: c.createdAt.slice(0, 10), passengers: c.passengers.length, partial: c.partial, refund: c.refundAmount, deduction: c.deduction })); break;
      case 'grievances': rows = db.all('grievances').filter(inRange).map((g) => ({ ref: g.ref, date: g.createdAt.slice(0, 10), type: g.type, status: g.status, route: `${g.from} - ${g.to}`, service: g.serviceNumber || '' })); break;
      case 'cargo': rows = db.all('shipments').filter(inRange).map((s) => ({ awb: s.awb, date: s.createdAt.slice(0, 10), business: s.businessName, origin: s.origin, destination: s.destination, kg: s.quote.chargeableKg, amount: s.quote.total, status: statusLabel(s.status) })); break;
      case 'wallet': rows = db.all('walletTransactions').filter(inRange).map((t) => ({ date: t.createdAt.slice(0, 10), type: t.type, amount: t.amount, description: t.description })); break;
    }
    act(req, 'report.' + req.params.type, `${from}..${to}`, format || 'json');
    if (format === 'csv') {
      res.setHeader('Content-Disposition', `attachment; filename="${req.params.type}-report-${from}-to-${to}-DEMO.csv"`);
      return res.send(toCSV(rows), 'text/csv');
    }
    res.json({ type: req.params.type, from, to, rows, count: rows.length, note: 'Demonstration data only' });
  });
}
