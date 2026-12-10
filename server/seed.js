// Seeds the database with accounts, content and sample records.
import { hashPassword } from './lib/auth.js';
import { seeded, nowIST, addDays, digits } from './lib/util.js';
import { CATEGORIES, WOMEN_INFO, BUS_PASS, TOURISM, GALLERY, ANNOUNCEMENTS, CONTACTS, FAQS, KNOWLEDGE } from './data/content.js';
import { newAWB } from './services/cargo.js';
import { cargoQuote, ladiesSeatsFor } from './services/pricing.js';

export const DEMO_ACCOUNTS = {
  staff: [
    { email: 'admin@apsrtc2.demo', name: 'Super Administrator', role: 'super_admin', password: 'Admin@2026' },
    { email: 'ops@apsrtc2.demo', name: 'Operations Manager', role: 'operations', password: 'Ops@2026' },
    { email: 'support@apsrtc2.demo', name: 'Passenger Support Desk', role: 'support', password: 'Support@2026' },
    { email: 'logistics@apsrtc2.demo', name: 'Logistics Officer', role: 'logistics', password: 'Cargo@2026' },
    { email: 'content@apsrtc2.demo', name: 'Content Editor', role: 'content', password: 'Content@2026' },
  ],
  passenger: { email: 'ravi@apsrtc2.demo', name: 'Ravi Kumar (demo)', mobile: '9876543210', password: 'Demo@1234' },
  business: { loginId: 'BIZDEMO01', name: 'Sri Lakshmi Traders (sample business)', password: 'Biz@2026' },
};

export const GRIEVANCE_TYPES = ['Staff behaviour', 'Bus condition / cleanliness', 'Late running / service cancelled', 'Ticket / overcharging',
  'Online booking / refund', 'Bus station facilities', 'Lost luggage', 'Safety concern', 'Suggestion', 'Other'];

const NAMES = ['Lakshmi Devi', 'Srinivas Rao', 'Anitha Reddy', 'Venkatesh N', 'Padma Priya', 'Suresh Babu', 'Kavya S', 'Ramesh Chowdary', 'Bhavani K',
  'Naresh Varma', 'Swathi M', 'Prasad G', 'Sailaja P', 'Mahesh Yadav', 'Divya T', 'Kiran Kumar', 'Haritha B', 'Raju Naidu', 'Sowmya R', 'Ajay Teja'];

export function seed({ db, net, engine, getSettings, force = false }) {
  if (!force && db.all('staff').length) return false;
  db.reset();
  const rng = seeded('apsrtc2-seed');
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const today = nowIST().date;

  DEMO_ACCOUNTS.staff.forEach((s) => db.insert('staff', { email: s.email, name: s.name, role: s.role, passwordHash: hashPassword(s.password), active: true }));
  const P = DEMO_ACCOUNTS.passenger;
  const ravi = db.insert('users', { email: P.email, name: P.name, mobile: P.mobile, passwordHash: hashPassword(P.password), active: true, demo: true, preferences: { language: 'en', notifications: true } });
  const others = NAMES.slice(0, 10).map((n, i) => db.insert('users', { email: `passenger${i + 1}@apsrtc2.demo`, name: n + ' (sample)', mobile: '9' + digits(9), passwordHash: hashPassword('Sample@123'), active: true, demo: true }));

  engine.walletTxn(ravi.id, 'CREDIT', 2000, 'Added money (demo UPI)', 'TOPUP');
  engine.walletTxn(ravi.id, 'CREDIT', 500, 'Added money (demo card)', 'TOPUP');

  const B = DEMO_ACCOUNTS.business;
  const biz = db.insert('cargoBusinesses', { loginId: B.loginId, name: B.name, contactName: 'K. Lakshmi (sample)', mobile: '9' + digits(9), email: 'lakshmi.traders@example.com', city: 'Vijayawada', gstin: 'SAMPLE-GSTIN', passwordHash: hashPassword(B.password), active: true, demo: true });
  const biz2 = db.insert('cargoBusinesses', { loginId: 'BIZDEMO02', name: 'Godavari Handlooms (sample business)', contactName: 'R. Satya (sample)', mobile: '9' + digits(9), email: 'godavari.handlooms@example.com', city: 'Rajamahendravaram', passwordHash: hashPassword('Biz@2026'), active: true, demo: true });

  // ---------- content ----------
  CATEGORIES.forEach((c) => db.insert('categories', { ...c, datasetServices: c.datasetTypes.reduce((a, t) => a + (net.typeCounts[t] || 0), 0) }));
  TOURISM.forEach((t) => db.insert('tourism', { ...t, active: true }));
  GALLERY.forEach((g, i) => db.insert('gallery', { ...g, order: i, active: true }));
  ANNOUNCEMENTS.forEach((a, i) => db.insert('announcements', { ...a, order: i }));
  FAQS.forEach((f, i) => db.insert('faqs', { ...f, order: i, active: true }));
  KNOWLEDGE.forEach((k) => db.insert('knowledge', { ...k, active: true }));
  db.insert('pages', { id: 'women', ...WOMEN_INFO });
  db.insert('pages', { id: 'buspass', ...BUS_PASS });
  db.insert('pages', { id: 'contacts', groups: CONTACTS });

  // ---------- sample fleet (not real registrations) ----------
  const fleetTypes = ['SUPER LUXURY', 'ULTRA DELUXE', 'EXPRESS', 'INDRA AC', 'GREEN SAPTAGIRI(2+2 AC EV)', 'PALLEVELUGU', 'CITY ORDINARY', 'METRO EXPRESS', 'AMARAVATHI MULTIAXLE AC'];
  const depots = ['VIJAYAWADA', 'TIRUPATHI', 'VISAKHAPATNAM', 'GUNTUR', 'KURNOOL', 'NELLORE', 'KAKINADA', 'KADAPA'];
  for (let i = 1; i <= 36; i++) {
    const type = pick(fleetTypes);
    db.insert('buses', { regNo: `AP-DEMO-${String(i).padStart(4, '0')}`, type, depot: pick(depots), seats: /AC|LUXURY|DELUXE/.test(type) ? 40 : 50,
      year: 2016 + Math.floor(rng() * 10), fuel: /EV/.test(type) ? 'Electric' : 'Diesel', status: rng() < 0.85 ? 'In service' : pick(['Maintenance', 'Standby']), sample: true });
  }

  // ---------- bookings ----------
  const pairs = [['Vijayawada', 'Tirupati'], ['Visakhapatnam', 'Vijayawada'], ['Vijayawada', 'Hyderabad'], ['Guntur', 'Tirupati'], ['Kurnool', 'Vijayawada'],
    ['Nellore', 'Tirupati'], ['Kakinada', 'Visakhapatnam'], ['Anantapur', 'Tirupati'], ['Vijayawada', 'Visakhapatnam'], ['Tirupati', 'Bengaluru'], ['Ongole', 'Vijayawada'], ['Kadapa', 'Tirupati']];
  const pairServices = new Map();
  const servicesFor = (f, t) => {
    const k = f + '>' + t;
    if (!pairServices.has(k)) {
      const fp = net.resolvePlace(f), tp = net.resolvePlace(t);
      pairServices.set(k, fp && tp ? net.between(fp, tp).filter((x) => getSettings().reservableTypes.includes(x.s.type)) : []);
    }
    return pairServices.get(k);
  };
  const mk = ({ pair, date, user, nPass = 1 + Math.floor(rng() * 3), roundTrip = false, returnDate }) => {
    const opts = servicesFor(...pair);
    if (!opts.length) return null;
    const legOf = (o, d) => {
      const { taken, layout } = engine.takenSeats(o.s.id, d);
      const ladies = ladiesSeatsFor(getSettings(), layout);
      const free = []; for (let s = 1; s <= layout.total && free.length < nPass; s++) if (!taken.has(s) && !ladies.includes(s)) free.push(s);
      return { serviceId: o.s.id, date: d, fromSeq: o.i, toSeq: o.j, seats: free };
    };
    const named = opts.filter((o) => o.s.type !== 'OTHER');
    const pool = named.length && rng() < 0.8 ? named : opts;
    const legs = [legOf(pick(pool), date)];
    if (roundTrip) { const back = servicesFor(pair[1], pair[0]); if (back.length) legs.push(legOf(pick(back), returnDate)); }
    const passengers = Array.from({ length: nPass }, (_, i) => ({ name: (i === 0 && user ? user.name.replace(/ \(.*\)/, '') : pick(NAMES)), age: i > 0 && rng() < 0.15 ? 5 + Math.floor(rng() * 8) : 18 + Math.floor(rng() * 58), gender: rng() < 0.5 ? 'F' : 'M' }));
    try {
      const b = engine.createBooking({ legs, passengers, contact: { mobile: user?.mobile || '9' + digits(9), email: user?.email || '' }, user, allowPast: true });
      return b;
    } catch { return null; }
  };
  const payAs = (b, user, method = pick(['UPI', 'CARD', 'NETBANKING', 'UPI'])) => {
    if (!b) return null;
    const r = engine.pay(b, { method, user, instrument: method === 'UPI' ? 'demo@upi' : method === 'CARD' ? 'Card ending 1111 (sandbox)' : 'Demo Bank' });
    return r.booking;
  };
  // historical bookings for dashboards (past 30 days)
  for (let d = 30; d >= 1; d--) {
    const n = 2 + Math.floor(rng() * 5);
    for (let k = 0; k < n; k++) {
      const u = rng() < 0.3 ? pick(others) : null;
      const b = payAs(mk({ pair: pick(pairs), date: addDays(today, -d), user: u }), u);
      if (b) {
        const ts = new Date(Date.parse(addDays(today, -d - 1) + 'T06:00:00Z') + rng() * 12 * 3600000).toISOString();
        db.update('bookings', b.id, { createdAt: ts });
        const pay = db.findOne('payments', (p) => p.bookingId === b.id); if (pay) pay.createdAt = ts;
      }
    }
  }
  // Ravi's showcase bookings
  const r1 = payAs(mk({ pair: ['Vijayawada', 'Tirupati'], date: addDays(today, 3), user: ravi, nPass: 2 }), ravi, 'WALLET');
  const r2 = payAs(mk({ pair: ['Visakhapatnam', 'Vijayawada'], date: addDays(today, 7), user: ravi, nPass: 1, roundTrip: true, returnDate: addDays(today, 10) }), ravi, 'UPI');
  const r3 = payAs(mk({ pair: ['Guntur', 'Tirupati'], date: addDays(today, 5), user: ravi, nPass: 3 }), ravi, 'CARD');
  if (r3) engine.cancel(r3, [r3.passengers[2].id], { refundTo: 'WALLET' });
  const r4 = payAs(mk({ pair: ['Kurnool', 'Vijayawada'], date: addDays(today, 4), user: ravi, nPass: 1 }), ravi, 'NETBANKING');
  if (r4) engine.cancel(r4, r4.passengers.map((p) => p.id), { refundTo: 'SOURCE' });
  const failed = mk({ pair: ['Nellore', 'Tirupati'], date: addDays(today, 6), user: ravi, nPass: 1 });
  if (failed) engine.pay(failed, { method: 'CARD', simulateFailure: true, user: ravi });
  const wl = mk({ pair: ['Vijayawada', 'Hyderabad'], date: addDays(today, 2), user: ravi, nPass: 1 });
  if (wl) db.update('bookings', wl.id, { status: 'WAITLIST', waitlistPosition: 4, legs: wl.legs.map((L) => ({ ...L, seats: L.seats.map(() => null) })), passengers: wl.passengers.map((x) => ({ ...x, status: 'WAITLIST' })), payment: { txnId: 'TXN' + digits(10), method: 'UPI', status: 'SUCCESS' }, note: 'Sample waiting-list ticket for demonstration' });
  // a few future bookings by others
  for (let k = 0; k < 14; k++) { const u = pick(others); payAs(mk({ pair: pick(pairs), date: addDays(today, 1 + Math.floor(rng() * 20)), user: u }), u); }
  db.setDoc('showcase', { confirmed: r1?.pnr, roundTrip: r2?.pnr, partial: r3?.pnr, cancelled: r4?.pnr, failed: failed?.pnr, waitlist: wl?.pnr, mobile: ravi.mobile });

  // ---------- grievances ----------
  const gStatuses = ['Open', 'Open', 'In progress', 'In progress', 'Resolved', 'Closed'];
  for (let i = 0; i < 28; i++) {
    const pair = pick(pairs);
    const status = pick(gStatuses);
    const created = new Date(Date.now() - rng() * 25 * 86400000).toISOString();
    const g = db.insert('grievances', {
      ref: 'GRV' + digits(7), journeyDate: addDays(today, -Math.floor(rng() * 25)), name: pick(NAMES), mobile: '9' + digits(9), vehicleNumber: `AP-DEMO-${String(1 + Math.floor(rng() * 36)).padStart(4, '0')}`,
      from: pair[0], to: pair[1], serviceNumber: String(1000 + Math.floor(rng() * 9000)), type: pick(GRIEVANCE_TYPES), status,
      description: pick(['Bus departed later than the scheduled time.', 'Seat recliner was not working.', 'Conductor was very helpful - appreciation.', 'Refund not received yet for cancelled ticket.', 'Bus station washrooms need cleaning.', 'Requested more services on this route in the evening.', 'Charging point not working.']),
      notes: status === 'Open' ? [] : [{ by: 'Passenger Support Desk', text: 'Forwarded to depot manager (demo note).', at: created }], sample: true,
    });
    g.createdAt = created;
  }
  // ---------- shipments ----------
  const cityPairs = [['Vijayawada', 'Visakhapatnam'], ['Vijayawada', 'Tirupati'], ['Guntur', 'Nellore'], ['Rajamahendravaram', 'Vijayawada'], ['Kurnool', 'Anantapur'], ['Kakinada', 'Vijayawada'], ['Tirupati', 'Chittoor']];
  const flow = ['BOOKED', 'RECEIVED_AT_ORIGIN', 'DISPATCHED', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'OUT_FOR_DELIVERY', 'DELIVERED'];
  const cats = Object.keys(getSettings().cargo.categories);
  for (let i = 0; i < 24; i++) {
    const [o, dst] = pick(cityPairs);
    const owner = rng() < 0.7 ? biz : biz2;
    const stage = Math.floor(rng() * flow.length);
    const fp = net.resolvePlace(o), tp = net.resolvePlace(dst);
    const km = fp && tp ? Math.round(Math.hypot(net.stops[fp.stopIdx[0]][2] - net.stops[tp.stopIdx[0]][2], net.stops[fp.stopIdx[0]][3] - net.stops[tp.stopIdx[0]][3]) * 111 * 1.2) : 250;
    const packages = [{ category: pick(cats), quantity: 1 + Math.floor(rng() * 4), weightKg: +(1 + rng() * 25).toFixed(1), length: 40, width: 30, height: 25 }];
    const quote = cargoQuote(getSettings(), { km, packages });
    const start = Date.now() - (stage + 1) * 6 * 3600000 - rng() * 86400000;
    const events = flow.slice(0, stage + 1).map((st, k) => ({ status: st, location: k < 3 ? o + ' bus station cargo counter' : k < 4 ? 'En route' : dst + ' bus station cargo counter', at: new Date(start + k * 6 * 3600000).toISOString(), note: st === 'DISPATCHED' ? 'Loaded on scheduled service (demo)' : '' }));
    const s = db.insert('shipments', {
      awb: newAWB(db), businessId: owner.id, businessName: owner.name, origin: o, destination: dst,
      sender: { name: owner.contactName, mobile: owner.mobile, address: o }, receiver: { name: pick(NAMES), mobile: '9' + digits(9), address: dst + ' (sample address)' },
      packages, quote, declaredValue: 500 + Math.floor(rng() * 20000), status: flow[stage], events, dispatch: stage >= 2 ? { serviceNumber: String(1000 + Math.floor(rng() * 9000)), at: events[2].at } : null, sample: true,
    });
    s.createdAt = new Date(start).toISOString();
  }
  db.insert('enquiries', { trackingNumber: '', mobile: '9' + digits(9), name: 'Sample enquirer', subject: 'Bulk parcel rates', message: 'Need rates for weekly textile consignments from Rajamahendravaram to Vijayawada.', status: 'Open', sample: true });
  db.insert('enquiries', { trackingNumber: db.all('shipments')[0].awb, mobile: '9' + digits(9), name: 'Sample enquirer', subject: 'Delivery status', message: 'When will my parcel reach?', status: 'Answered', reply: 'Arriving by evening service (demo reply).', sample: true });

  // schedules: sample bus assignments to dataset services
  const svcSample = net.services.filter((s) => getSettings().reservableTypes.includes(s.type)).slice(0, 4000);
  db.all('buses').slice(0, 20).forEach((bus) => {
    const s = svcSample[Math.floor(rng() * svcSample.length)];
    db.insert('schedules', { serviceId: s.id, serviceNumber: s.num, busRegNo: bus.regNo, route: net.svcSummary(s).origin + ' - ' + net.svcSummary(s).destination, departure: net.svcSummary(s).start, effectiveFrom: today, status: 'Planned (sample)', sample: true });
  });
  db.insert('notifications', { userId: ravi.id, title: 'Welcome to APSRTC', body: 'Explore online bus booking, e-Wallet payments and live service tracking.', read: false });
  db.insert('auditLogs', { actor: 'system', action: 'seed', target: 'database', detail: 'Initial demonstration data created' });
  db.flush();
  return true;
}
