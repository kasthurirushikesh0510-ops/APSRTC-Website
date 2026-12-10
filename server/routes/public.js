import { HttpError } from '../lib/app.js';
import { check, rules as R } from '../lib/validate.js';
import { nowIST, addDays, hhmm, paginate, digits, maskMobile } from '../lib/util.js';
import { rateLimit } from '../lib/security.js';
import { simulatedBooked, seatLayout, farePerSeat, isReservable } from '../services/pricing.js';
import { isAC, CITY_TYPES } from '../services/network.js';
import { publicShipment } from '../services/cargo.js';
import { GRIEVANCE_TYPES } from '../seed.js';
import { mitraTTS } from '../services/mitra-tts.js';
import { placeCoords, forecastFor, weatherEnabled } from '../services/weather.js';
import { runsOn } from '../services/customservices.js';

export function publicRoutes(app, ctx) {
  const { db, net, getSettings, engine, mitra, audit } = ctx;

  app.get('/api/health', (req, res) => res.json({ ok: true, mode: 'prototype', network: net.summary, mitra: mitra.providerName(), time: new Date().toISOString() }));
  // demonstration helpers (sample PNRs / AWBs for the live demo). Disable with DEMO_MODE=false
  app.get('/api/demo/showcase', (req, res) => {
    if (process.env.DEMO_MODE === 'false') throw new HttpError(404, 'Not found');
    const s = db.getDoc('showcase') || {};
    const awbs = ['IN_TRANSIT', 'DELIVERED', 'BOOKED', 'OUT_FOR_DELIVERY'].map((st) => db.findOne('shipments', (x) => x.status === st)?.awb).filter(Boolean);
    res.json({ ...s, awbs }, { cache: 'public, max-age=60' });
  });
  app.get('/api/places', (req, res) => res.json(net.suggest(req.query.q, Math.min(15, +req.query.limit || 8)), { cache: 'public, max-age=60' }));

  // ---------- passenger search ----------
  // ---------- weather for a place on a travel date (Open-Meteo forecast; hidden in the UI when unavailable) ----------
  app.get('/api/weather', rateLimit({ name: 'weather', windowMs: 60000, max: 60 }), async (req, res) => {
    const q = check(req.query, { place: R.str({ required: true, max: 80 }), date: R.date({ required: true }) });
    const p = net.resolvePlace(q.place);
    if (!p) throw new HttpError(404, `"${q.place}" was not found in the network dataset`);
    const none = (reason) => res.json({ place: p.name, date: q.date, available: false, reason });
    if (!weatherEnabled()) return none('Weather is turned off');
    const coords = placeCoords(net, p);
    if (!coords) return none('No coordinates for this place');
    try {
      const f = await forecastFor(coords, q.date, nowIST().date);
      if (!f) return none('Forecast is available only for the next 15 days');
      res.json({ place: p.name, available: true, source: 'Open-Meteo', ...f });
    } catch (e) {
      console.warn(`WARN weather unavailable: ${e.message}`);
      none('Weather service is not reachable right now');
    }
  });
  app.get('/api/search', (req, res) => {
    const q = check(req.query, { from: R.str({ required: true, max: 80 }), to: R.str({ required: true, max: 80 }), date: R.date({ required: true }) });
    const fp = net.resolvePlace(q.from), tp = net.resolvePlace(q.to);
    if (!fp) throw new HttpError(404, `"${q.from}" was not found in the network dataset`);
    if (!tp) throw new HttpError(404, `"${q.to}" was not found in the network dataset`);
    if (fp === tp) throw new HttpError(422, 'From and To must be different');
    const settings = getSettings();
    const today = nowIST();
    const results = net.between(fp, tp).filter((x) => x.s.type !== 'PARKING' && runsOn(x.s, q.date)).map(({ s, i, j }) => {
      const km = net.cumKm(s);
      const dist = km[j] - km[i];
      const reservable = isReservable(settings, s.type);
      const layout = seatLayout(s.type);
      let available = null;
      if (reservable) { const { taken } = engine.takenSeats(s.id, q.date); available = layout.total - taken.size; }
      const dep = s.times[i] % 1440;
      const sum = net.svcSummary(s);
      return {
        serviceId: s.id, number: s.num, type: s.type, typeLabel: sum.typeLabel, ac: isAC(s.type), city: CITY_TYPES.has(s.type), depot: sum.depot,
        origin: sum.origin, destination: sum.destination, routeName: sum.route?.name,
        depart: hhmm(s.times[i]), arrive: hhmm(s.times[j]), departMin: dep, durationMin: s.times[j] - s.times[i],
        arrivalDayOffset: Math.floor((dep + s.times[j] - s.times[i]) / 1440),
        board: { seq: i, name: net.stopPub(s.stops[i]).name }, alight: { seq: j, name: net.stopPub(s.stops[j]).name },
        stopsBetween: j - i - 1, distanceKm: Math.round(dist),
        fare: reservable ? farePerSeat(settings, s.type, dist) : null, reservable, seatsAvailable: available, totalSeats: reservable ? layout.total : null, layout: layout.label,
        typicalDelayMin: s.delays?.[i] ?? null,
        adminAdded: !!s.custom,
        departed: q.date === today.date && dep < today.minutes + 15,
      };
    }).sort((a, b) => a.departMin - b.departMin);
    res.json({
      from: fp.name, to: tp.name, date: q.date, results: results.slice(0, 400), total: results.length,
      notice: 'Timetables: community GTFS dataset (unofficial). Fares and seat availability: demonstration only.',
      fareLabel: settings.fares.label, returnDiscount: settings.returnDiscount, advanceDays: settings.advanceReservationDays,
    });
  });

  // ---------- timetable ----------
  app.get('/api/timetable', (req, res) => {
    const q = req.query;
    const toMin = (t) => (t && /^\d{2}:\d{2}$/.test(t) ? +t.slice(0, 2) * 60 + +t.slice(3) : null);
    const list = net.timetable({ kind: q.kind || 'all', from: q.from, to: q.to, type: q.type, depot: q.depot, after: toMin(q.after), before: toMin(q.before), q: q.q, number: q.number });
    res.json({ ...paginate(list, q), types: net.types.filter((t) => t !== 'PARKING'), notice: net.summary.source });
  });
  app.get('/api/network/summary', (req, res) => res.json({ ...net.summary, typeCounts: net.typeCounts }, { cache: 'public, max-age=60' }));

  // ---------- tracking (simulated) ----------
  app.get('/api/track/find', (req, res) => {
    const number = String(req.query.number || '').trim();
    if (!number) throw new HttpError(422, 'Enter a service number');
    const list = (net.byNum.get(number) || []).map((s) => net.svcSummary(s));
    res.json(list);
  });
  app.get('/api/track/service/:id', (req, res) => {
    const d = net.serviceDetail(req.params.id);
    if (!d) throw new HttpError(404, 'Service not found');
    const at = req.query.at != null && req.query.at !== '' ? +req.query.at : null;
    res.json({ ...d, sim: net.simulate(req.params.id, at), label: 'DEMO TRACKING - SIMULATED LOCATION', note: 'Position is computed from the published timetable, not GPS. Typical delays: median of one week of community GPS observations.' });
  });

  // ---------- ticket / transaction / service status ----------
  const statusView = (b) => ({
    pnr: b.pnr, status: b.status, tripType: b.tripType, ticketNumber: b.ticket?.number || null, bookedAt: b.createdAt, waitlistPosition: b.waitlistPosition,
    passengers: b.passengers.map((p) => ({ name: p.name, age: p.age, gender: p.gender, status: p.status, senior: p.senior ?? p.age >= (getSettings().seniorCitizen?.minAge || 60), fareType: p.fareType || 'ADULT' })),
    infants: b.infants || [],
    legs: b.legs.map((L) => ({ role: L.role, serviceNumber: L.serviceNumber, typeLabel: L.typeLabel, date: L.date, board: L.board, alight: L.alight, seats: L.seats, ladiesSeats: L.ladiesSeats || [], origin: L.origin, destination: L.destination })),
    payment: b.payment ? { txnId: b.payment.txnId, method: b.payment.method, status: b.payment.status } : null, fareTotal: b.fare?.total, demo: true,
  });
  app.get('/api/status/ticket', rateLimit({ name: 'status', windowMs: 60000, max: 30 }), (req, res) => {
    const q = check(req.query, { pnr: R.str({ required: true, upper: true, max: 20 }), mobile: R.mobile({ required: true }) });
    const b = db.findOne('bookings', (x) => (x.pnr === q.pnr || x.ticket?.number === q.pnr) && x.contact?.mobile === q.mobile);
    if (!b) throw new HttpError(404, 'No ticket found for this ticket number and mobile number (invalid enquiry)');
    res.json(statusView(b));
  });
  app.get('/api/status/transaction', rateLimit({ name: 'status', windowMs: 60000, max: 30 }), (req, res) => {
    const q = check(req.query, { txn: R.str({ required: true, upper: true, max: 20 }), mobile: R.mobile({ required: true }) });
    const p = db.get('payments', q.txn);
    const b = p && db.get('bookings', p.bookingId);
    if (!p || b?.contact?.mobile !== q.mobile) throw new HttpError(404, 'No transaction found for these details');
    res.json({ txnId: p.id, status: p.status, amount: p.amount, method: p.method, pnr: p.pnr, at: p.createdAt, failureReason: p.failureReason, bookingStatus: b.status, demo: true });
  });
  app.get('/api/status/service', (req, res) => {
    const q = check(req.query, { number: R.str({ required: true, max: 12 }), date: R.date({ default: nowIST().date }) });
    const list = net.byNum.get(q.number) || [];
    if (!list.length) throw new HttpError(404, 'No service with this number in the dataset');
    res.json(list.map((s) => {
      const cancelled = db.findOne('serviceAlerts', (a) => a.serviceId === s.id && a.date === q.date);
      return { ...net.svcSummary(s), date: q.date, status: cancelled ? cancelled.status : 'Scheduled (per dataset timetable)', alert: cancelled?.message || null, sim: q.date === nowIST().date ? net.simulate(s.id) : null };
    }));
  });

  // ---------- grievances ----------
  app.get('/api/grievances/types', (req, res) => res.json(GRIEVANCE_TYPES));
  app.post('/api/grievances', rateLimit({ name: 'grv', windowMs: 600000, max: 10 }), (req, res) => {
    const g = check(req.body, {
      journeyDate: R.date({ required: true }), name: R.name({ required: true }), mobile: R.mobile({ required: true }), email: R.email(),
      vehicleNumber: R.str({ max: 20, upper: true }), from: R.str({ required: true, max: 80 }), to: R.str({ required: true, max: 80 }),
      serviceNumber: R.str({ max: 12 }), type: R.oneOf(GRIEVANCE_TYPES, { required: true }), description: R.str({ required: true, min: 15, max: 1500 }),
    });
    if (g.journeyDate > nowIST().date) throw new HttpError(422, 'Journey date cannot be in the future', { journeyDate: 'Cannot be in the future' });
    const rec = db.insert('grievances', { ...g, ref: 'GRV' + digits(7), status: 'Open', notes: [], userId: req.user?.id || null, prototype: true });
    audit('public', 'grievance.create', rec.ref);
    res.status(201).json({ ref: rec.ref, status: rec.status, createdAt: rec.createdAt, message: 'Your grievance has been registered. Use your reference number to track resolution.' });
  });
  app.get('/api/grievances/status', rateLimit({ name: 'status', windowMs: 60000, max: 30 }), (req, res) => {
    const q = check(req.query, { ref: R.str({ required: true, upper: true }), mobile: R.mobile({ required: true }) });
    const g = db.findOne('grievances', (x) => x.ref === q.ref && x.mobile === q.mobile);
    if (!g) throw new HttpError(404, 'No grievance found for this reference and mobile number');
    res.json({ ref: g.ref, status: g.status, type: g.type, createdAt: g.createdAt, updatedAt: g.updatedAt, journeyDate: g.journeyDate, from: g.from, to: g.to,
      timeline: [{ status: 'Submitted', at: g.createdAt }, ...(g.history || []).map((h) => ({ status: h.status, at: h.at, note: h.publicNote }))], response: g.publicResponse || null });
  });

  // ---------- content ----------
  const popular = (() => {
    let cache = null;
    return () => cache || (cache = [['Vijayawada', 'Visakhapatnam'], ['Vijayawada', 'Tirupati'], ['Visakhapatnam', 'Srikakulam'], ['Guntur', 'Vijayawada'],
      ['Tirupati', 'Chennai'], ['Kurnool', 'Anantapur'], ['Vijayawada', 'Hyderabad'], ['Tirupati', 'Bengaluru'], ['Kakinada', 'Rajamahendravaram'], ['Nellore', 'Tirupati']]
      .map(([f, t]) => { const fp = net.resolvePlace(f), tp = net.resolvePlace(t); const rows = fp && tp ? net.between(fp, tp) : [];
        const intercity = rows.filter((r) => !CITY_TYPES.has(r.s.type));
        const first = intercity.map((r) => r.s.times[r.i] % 1440).sort((a, b) => a - b)[0];
        return { from: fp?.name || f, to: tp?.name || t, servicesPerDay: intercity.length, firstDeparture: first != null ? hhmm(first) : null, types: [...new Set(intercity.map((r) => net.svcSummary(r.s).typeLabel))].slice(0, 4) }; })
      .filter((r) => r.servicesPerDay > 0));
  })();
  app.get('/api/content/home', (req, res) => {
    const s = getSettings();
    res.json({
      announcements: db.all('announcements').filter((a) => a.active).sort((a, b) => a.order - b.order),
      promotions: s.promotions.filter((p) => p.active), popularRoutes: popular(), network: net.summary,
      tourism: db.all('tourism').filter((t) => t.active).map(({ id, name, district, scene, tags, description }) => ({ id, name, district, scene, tags, description })),
      categories: db.all('categories'), returnDiscount: s.returnDiscount, advanceDays: s.advanceReservationDays,
    });
  });
  const LISTS = { faqs: 'faqs', gallery: 'gallery', categories: 'categories', announcements: 'announcements' };
  app.get('/api/content/list/:name', (req, res) => {
    const c = LISTS[req.params.name];
    if (!c) throw new HttpError(404, 'Unknown content');
    res.json(db.all(c).filter((x) => x.active !== false).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
  });
  app.get('/api/content/page/:id', (req, res) => {
    const p = db.get('pages', req.params.id);
    if (!p) throw new HttpError(404, 'Page not found');
    res.json(p);
  });
  app.get('/api/settings/public', (req, res) => {
    const s = getSettings();
    res.json({ childFare: s.childFare, ladiesSeats: s.ladiesSeats, seniorCitizen: s.seniorCitizen, fares: s.fares, returnDiscount: s.returnDiscount, cancellation: s.cancellation, wallet: s.wallet, advanceReservationDays: s.advanceReservationDays, holdMinutes: s.holdMinutes, maxSeatsPerBooking: s.maxSeatsPerBooking, cargoLabel: s.cargo.label, cargoCategories: Object.keys(s.cargo.categories) });
  });

  // ---------- tourism ----------
  app.get('/api/tourism', (req, res) => res.json(db.all('tourism').filter((t) => t.active)));
  app.get('/api/tourism/:id', (req, res) => {
    const t = db.get('tourism', req.params.id);
    if (!t) throw new HttpError(404, 'Destination not found');
    const stops = net.stopsNamed(t.stopNames || []);
    const target = { name: t.name, stopIdx: stops.map((s) => s.idx) };
    const connections = (t.hubs || []).map((h) => {
      const hp = net.resolvePlace(h);
      if (!hp || !stops.length) return { hub: h, services: 0 };
      const rows = net.between(hp, target);
      const deps = rows.map((r) => ({ number: r.s.num, type: net.svcSummary(r.s).typeLabel, depart: hhmm(r.s.times[r.i]), arrive: hhmm(r.s.times[r.j]), alight: net.stopPub(r.s.stops[r.j]).name, serviceId: r.s.id }))
        .sort((a, b) => a.depart.localeCompare(b.depart));
      return { hub: hp.name, services: rows.length, sample: deps.slice(0, 5) };
    });
    res.json({ ...t, nearbyStops: stops.slice(0, 6), connections, dataNote: 'Connections are services found in the community timetable dataset (unofficial). Confirm with APSRTC before travel.' });
  });

  // ---------- public AWB tracking (no personal data) ----------
  app.get('/api/logistics/track/:awb', rateLimit({ name: 'awb', windowMs: 60000, max: 40 }), (req, res) => {
    const s = db.findOne('shipments', (x) => x.awb === String(req.params.awb).trim());
    if (!s) throw new HttpError(404, 'No consignment found with this AWB number');
    res.json(publicShipment(s));
  });

  // ---------- Mitra ----------
  app.post(
  '/api/mitra/tts',
  rateLimit({
    name: 'mitra-tts',
    windowMs: 60000,
    max: 10
  }),
  mitraTTS
);
  app.post('/api/mitra/chat', rateLimit({ name: 'mitra', windowMs: 60000, max: 30 }), async (req, res) => {
    const b = check(req.body, { message: R.str({ required: true, max: 500 }), lang: R.oneOf(['en', 'te', 'hi'], { default: 'en' }), history: R.arr({ default: [] }) });
    res.json(await mitra.chat(b));
  });
  app.get('/api/mitra/suggestions', (req, res) => {
    const lang = ['en', 'te', 'hi'].includes(req.query.lang) ? req.query.lang : 'en';
    res.json({
      en: ['Buses from Vijayawada to Tirupati', 'How do I cancel a ticket?', 'Digital bus pass information', "Women's travel information", 'Track my parcel', 'What is the e-Wallet?'],
      te: ['విజయవాడ నుండి తిరుపతి బస్సులు', 'టికెట్ ఎలా రద్దు చేయాలి?', 'డిజిటల్ బస్ పాస్ సమాచారం', 'మహిళల ఉచిత ప్రయాణం', 'కార్గో పార్సిల్ ఎలా పంపాలి?', 'అరకు పర్యాటకం'],
      hi: ['विजयवाड़ा से तिरुपति बसें', 'टिकट कैसे रद्द करें?', 'डिजिटल बस पास जानकारी', 'महिला यात्रा जानकारी', 'पार्सल कैसे भेजें?', 'ई-वॉलेट क्या है?'],
    }[lang]);
  });
}
