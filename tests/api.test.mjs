// End-to-end API tests: node --test tests/
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

import { resolveServiceCategory, speakTime, cleanSpeechText } from '../server/services/mitra.js';
import { mitraTTS, buildSarvamPayload, isSensitiveSpeechText, TTS_CONFIG } from '../server/services/mitra-tts.js';


const PORT = 4100 + Math.floor(Math.random() * 500);
const BASE = `http://localhost:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'apsrtc2-test-'));
let srv;
const jar = () => { const c = {}; return {
  async req(p, { method = 'GET', body } = {}) {
    const headers = { cookie: Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; ') };
    if (body) headers['content-type'] = 'application/json';
    if (method !== 'GET') headers['x-csrf-token'] = decodeURIComponent(c.csrf_token || '');
    const r = await fetch(BASE + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
    for (const sc of r.headers.getSetCookie()) { const [kv] = sc.split(';'); const i = kv.indexOf('='); c[kv.slice(0, i)] = kv.slice(i + 1); }
    const ct = r.headers.get('content-type') || '';
    return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text() };
  } }; };
const day = (n) => new Date(Date.now() + 330 * 60000 + n * 86400000).toISOString().slice(0, 10);

before(async () => {
  srv = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT, DATA_DIR: DATA, MITRA_PROVIDER: 'none', SARVAM_API_KEY: '' }, stdio: 'pipe' });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(BASE + '/api/health')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 200)); }
  throw new Error('server did not start');
});
after(() => { srv?.kill(); fs.rmSync(DATA, { recursive: true, force: true }); });

test('health and network dataset loaded', async () => {
  const r = await jar().req('/api/health');
  assert.equal(r.status, 200);
  assert.ok(r.body.network.services > 50000);
});

test('CSRF protection rejects writes without token', async () => {
  const r = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 403);
});

test('search returns dataset services with demo fares', async () => {
  const r = await jar().req(`/api/search?from=Vijayawada&to=Tirupati&date=${day(5)}`);
  assert.equal(r.status, 200);
  assert.ok(r.body.total > 10);
  const res = r.body.results.find((x) => x.reservable);
  assert.ok(res.fare > 0 && res.seatsAvailable > 0);
});

test('guest one-way booking: hold, pay, ticket, status, partial cancel', async () => {
  const j = jar(); await j.req('/api/health');
  const s = await j.req(`/api/search?from=Vijayawada&to=Tirupati&date=${day(6)}`);
  const svc = s.body.results.find((x) => x.reservable && x.seatsAvailable > 5);
  const m = await j.req(`/api/seatmap?serviceId=${encodeURIComponent(svc.serviceId)}&date=${day(6)}&fromSeq=${svc.board.seq}&toSeq=${svc.alight.seq}`);
  const booked = new Set([...m.body.seats.booked, ...m.body.seats.ladies]); const free = []; for (let n = 1; free.length < 2; n++) if (!booked.has(n)) free.push(n);
  const legs = [{ serviceId: svc.serviceId, date: day(6), fromSeq: svc.board.seq, toSeq: svc.alight.seq, seats: free }];
  const bad = await j.req('/api/bookings', { method: 'POST', body: { legs, passengers: [{ name: 'A', age: 20, gender: 'F' }], contact: { mobile: '9123456780' } } });
  assert.equal(bad.status, 422);
  const b = await j.req('/api/bookings', { method: 'POST', body: { legs, passengers: [{ name: 'Test One', age: 30, gender: 'F' }, { name: 'Test Two', age: 31, gender: 'M' }], contact: { mobile: '9123456780' } } });
  assert.equal(b.status, 201); assert.equal(b.body.status, 'PENDING_PAYMENT');
  const dup = await j.req('/api/bookings', { method: 'POST', body: { legs, passengers: [{ name: 'X Y', age: 30, gender: 'F' }, { name: 'Z W', age: 31, gender: 'M' }], contact: { mobile: '9123456781' } } });
  assert.equal(dup.status, 409, 'held seats cannot be double booked');
  const p = await j.req(`/api/bookings/${b.body.pnr}/pay`, { method: 'POST', body: { key: b.body.accessKey, method: 'UPI', instrument: 'demo@upi' } });
  assert.equal(p.body.ok, true); assert.equal(p.body.booking.status, 'CONFIRMED');
  const st = await j.req(`/api/status/ticket?pnr=${b.body.pnr}&mobile=9123456780`);
  assert.equal(st.body.status, 'CONFIRMED');
  const wrong = await j.req(`/api/status/ticket?pnr=${b.body.pnr}&mobile=9000000000`);
  assert.equal(wrong.status, 404);
  const pv = await j.req('/api/cancel/preview', { method: 'POST', body: { pnr: b.body.pnr, mobile: '9123456780', passengerIds: ['P2'] } });
  assert.equal(pv.status, 200); assert.ok(pv.body.partial);
  const c = await j.req('/api/cancel/confirm', { method: 'POST', body: { pnr: b.body.pnr, mobile: '9123456780', passengerIds: ['P2'] } });
  assert.equal(c.body.booking.status, 'PARTIALLY_CANCELLED');
  assert.equal(c.body.refund.status, 'INITIATED');
});

test('round trip applies return discount; wallet payment with cashback', async () => {
  const j = jar(); await j.req('/api/health');
  const login = await j.req('/api/auth/login', { method: 'POST', body: { email: 'ravi@apsrtc2.demo', password: 'Demo@1234' } });
  assert.equal(login.status, 200);
  const pick = async (f, t, d) => { const s = await j.req(`/api/search?from=${f}&to=${t}&date=${d}`); const x = s.body.results.find((r) => r.reservable && r.seatsAvailable > 3); const m = await j.req(`/api/seatmap?serviceId=${encodeURIComponent(x.serviceId)}&date=${d}&fromSeq=${x.board.seq}&toSeq=${x.alight.seq}`); const bk = new Set([...m.body.seats.booked, ...m.body.seats.ladies]); let n = 1; while (bk.has(n)) n++; return { serviceId: x.serviceId, date: d, fromSeq: x.board.seq, toSeq: x.alight.seq, seats: [n] }; };
  const legs = [await pick('Visakhapatnam', 'Vijayawada', day(8)), await pick('Vijayawada', 'Visakhapatnam', day(11))];
  const q = await j.req('/api/bookings/quote', { method: 'POST', body: { legs } });
  assert.ok(q.body.quote.discountApplied);
  const w0 = (await j.req('/api/wallet')).body.balance;
  const b = await j.req('/api/bookings', { method: 'POST', body: { legs, passengers: [{ name: 'Ravi Kumar', age: 34, gender: 'M' }], contact: { mobile: '9876543210' } } });
  const p = await j.req(`/api/bookings/${b.body.pnr}/pay`, { method: 'POST', body: { method: 'WALLET' } });
  assert.equal(p.body.ok, true);
  assert.ok(p.body.cashback > 0);
  const w1 = (await j.req('/api/wallet')).body.balance;
  assert.equal(w1, +(w0 - b.body.fare.total + p.body.cashback).toFixed(2));
});

test('simulated failed payment is reported by transaction status', async () => {
  const s = await (await fetch(BASE + '/api/demo/showcase')).json();
  const r = await jar().req(`/api/status/ticket?pnr=${s.failed}&mobile=${s.mobile}`);
  assert.equal(r.body.status, 'PAYMENT_FAILED');
});

test('grievance submit and status', async () => {
  const j = jar(); await j.req('/api/health');
  const g = await j.req('/api/grievances', { method: 'POST', body: { journeyDate: day(-1), name: 'Test User', mobile: '9123456789', from: 'Guntur', to: 'Vijayawada', type: 'Staff behaviour', description: 'Conductor was helpful and polite throughout.' } });
  assert.equal(g.status, 201);
  const st = await j.req(`/api/grievances/status?ref=${g.body.ref}&mobile=9123456789`);
  assert.equal(st.body.status, 'Open');
});

test('ladies seats are reserved for women; senior citizens are flagged', async () => {
  const j = jar(); await j.req('/api/health');
  const s = await j.req(`/api/search?from=Vijayawada&to=Tirupati&date=${day(9)}`);
  let svc, m, lady;
  for (const x of s.body.results.filter((r) => r.reservable)) {
    m = await j.req(`/api/seatmap?serviceId=${encodeURIComponent(x.serviceId)}&date=${day(9)}&fromSeq=${x.board.seq}&toSeq=${x.alight.seq}`);
    lady = m.body.seats.ladies.find((n) => !m.body.seats.booked.includes(n));
    if (lady) { svc = x; break; }
  }
  assert.ok(lady, 'a free ladies seat exists');
  const legs = [{ serviceId: svc.serviceId, date: day(9), fromSeq: svc.board.seq, toSeq: svc.alight.seq, seats: [lady] }];
  const male = await j.req('/api/bookings', { method: 'POST', body: { legs, passengers: [{ name: 'Rama Rao', age: 40, gender: 'M' }], contact: { mobile: '9123456700' } } });
  assert.equal(male.status, 422);
  assert.match(male.body.error, /reserved for women/);
  const woman = await j.req('/api/bookings', { method: 'POST', body: { legs, passengers: [{ name: 'Sita Devi', age: 67, gender: 'F' }], contact: { mobile: '9123456700' } } });
  assert.equal(woman.status, 201);
  assert.equal(woman.body.passengers[0].senior, true);
  assert.equal(woman.body.seniorCount, 1);
  assert.deepEqual(woman.body.legs[0].ladiesSeats, [lady]);
  const a = jar(); await a.req('/api/health');
  await a.req('/api/admin/auth/login', { method: 'POST', body: { email: 'admin@apsrtc2.demo', password: 'Admin@2026' } });
  const rep = await a.req('/api/admin/reports/seniors?from=2020-01-01&to=2099-01-01');
  assert.ok(rep.body.rows.every((r) => r.age >= 60));
  const f = await a.req('/api/admin/r/bookings?f_hasSenior=Yes&pageSize=200');
  assert.ok(f.body.items.length > 0 && f.body.items.every((b) => b.seniors > 0));
  const bad = await a.req('/api/admin/settings', { method: 'PUT', body: { ladiesSeats: { enabled: true, seats2x2: '1, 99', seats2x3: '1' } } });
  assert.equal(bad.status, 422);
});

test('child fares: under 5 free (no seat), 5 to 12 half fare', async () => {
  const j = jar(); await j.req('/api/health');
  const s = await j.req(`/api/search?from=Vijayawada&to=Tirupati&date=${day(12)}`);
  const svc = s.body.results.find((r) => r.reservable && r.seatsAvailable > 5);
  const m = await j.req(`/api/seatmap?serviceId=${encodeURIComponent(svc.serviceId)}&date=${day(12)}&fromSeq=${svc.board.seq}&toSeq=${svc.alight.seq}`);
  const bk = new Set([...m.body.seats.booked, ...m.body.seats.ladies]); const free = []; for (let n = 1; free.length < 2; n++) if (!bk.has(n)) free.push(n);
  const legs = [{ serviceId: svc.serviceId, date: day(12), fromSeq: svc.board.seq, toSeq: svc.alight.seq, seats: free }];
  const q = await j.req('/api/bookings/quote', { method: 'POST', body: { legs, ages: [40, 8] } });
  const fare = svc.fare;
  assert.equal(q.body.quote.legs[0].base, fare + Math.round(fare / 2), 'child pays half the base fare');
  const tiny = await j.req('/api/bookings', { method: 'POST', body: { legs, passengers: [{ name: 'Adult One', age: 40, gender: 'M' }, { name: 'Baby One', age: 3, gender: 'F' }], contact: { mobile: '9123456711' } } });
  assert.equal(tiny.status, 422, 'under-5 passengers do not take a seat');
  const b = await j.req('/api/bookings', { method: 'POST', body: { legs, passengers: [{ name: 'Adult One', age: 40, gender: 'M' }, { name: 'Child One', age: 8, gender: 'M' }], contact: { mobile: '9123456711' }, infants: [{ name: 'Baby One', age: 2 }] } });
  assert.equal(b.status, 201);
  assert.equal(b.body.passengers[1].fareType, 'CHILD');
  assert.equal(b.body.infants.length, 1);
  assert.equal(b.body.fare.legs[0].base, fare + Math.round(fare / 2));
  const tooMany = await j.req('/api/bookings', { method: 'POST', body: { legs: [{ ...legs[0], seats: [free[0]] }], passengers: [{ name: 'Adult Two', age: 30, gender: 'M' }], contact: { mobile: '9123456712' }, infants: [{ name: 'Baby A', age: 1 }, { name: 'Baby B', age: 2 }] } });
  assert.equal(tooMany.status, 422, 'at most one lap child per ticketed passenger');
});

test('logistics: business login, book, public AWB tracking hides personal data', async () => {
  const j = jar(); await j.req('/api/health');
  assert.equal((await j.req('/api/logistics/bookings', { method: 'POST', body: {} })).status, 401);
  await j.req('/api/logistics/auth/login', { method: 'POST', body: { loginId: 'BIZDEMO01', password: 'Biz@2026' } });
  const party = { name: 'Sender Name', mobile: '9123456789', address: 'Bus station road' };
  const b = await j.req('/api/logistics/bookings', { method: 'POST', body: { origin: 'Vijayawada', destination: 'Visakhapatnam', sender: party, receiver: { ...party, name: 'Receiver Name' }, packages: [{ category: 'Textiles & garments', quantity: 2, weightKg: 4, length: 40, width: 30, height: 20 }] } });
  assert.equal(b.status, 201); assert.match(b.body.awb, /^9\d{11}$/);
  const t = await jar().req('/api/logistics/track/' + b.body.awb);
  assert.equal(t.body.status, 'BOOKED');
  assert.ok(!JSON.stringify(t.body).includes('9123456789'));
});

test('Mitra answers route questions in Telugu and FAQ in Hindi', async () => {
  const j = jar(); await j.req('/api/health');
  const te = await j.req('/api/mitra/chat', { method: 'POST', body: { message: 'విజయవాడ నుండి తిరుపతి బస్సులు', lang: 'te' } });
  assert.equal(te.body.source, 'data'); assert.match(te.body.reply, /సర్వీసులు/);
  const hi = await j.req('/api/mitra/chat', { method: 'POST', body: { message: 'बस पास कैसे मिलेगा', lang: 'hi' } });
  assert.equal(hi.body.topic, 'buspass');
});

test('Mitra route search in EN/TE/HI produces clean speechText and hides missing category noise', async () => {
  const j = jar(); await j.req('/api/health');

  const en = await j.req('/api/mitra/chat', { method: 'POST', body: { message: 'Buses from Vijayawada to Tirupati', lang: 'en' } });
  assert.equal(en.status, 200);
  assert.equal(en.body.intent, 'route');
  assert.ok(en.body.cards.length > 0);
  assert.ok(en.body.speechText && en.body.speechText.length < 320);
  assert.doesNotMatch(en.body.reply, /Category not specified/i);
  assert.doesNotMatch(en.body.speechText, /Category not specified|Not available|undefined|null|dataset|#/i);
  assert.match(en.body.speechText, /Vijayawada/);
  assert.match(en.body.speechText, /Tirupati/);
  assert.ok(en.body.cards.every((c) => !/Category not specified/i.test(c.type || '') && c.depart && c.arrive && c.alight));

  const te = await j.req('/api/mitra/chat', { method: 'POST', body: { message: 'విజయవాడ నుండి తిరుపతి బస్సులు', lang: 'te' } });
  assert.equal(te.body.lang, 'te');
  assert.ok(te.body.speechText);
  assert.doesNotMatch(te.body.speechText, /Category not specified|డేటాసెట్|#/i);
  assert.match(te.body.speechText, /విజయవాడ/);
  assert.match(te.body.speechText, /తిరుపతి/);
  assert.match(te.body.speechText, /ఉదయం|మధ్యాహ్నం|సాయంత్రం|రాత్రి/);

  const hi = await j.req('/api/mitra/chat', { method: 'POST', body: { message: 'विजयवाड़ा से तिरुपति बसें', lang: 'hi' } });
  assert.equal(hi.body.lang, 'hi');
  assert.ok(hi.body.speechText);
  assert.doesNotMatch(hi.body.speechText, /Category not specified|डेटासेट|#/i);
  assert.match(hi.body.speechText, /विजयवाड़ा/);
  assert.match(hi.body.speechText, /तिरुपति/);
  assert.match(hi.body.speechText, /सुबह|दोपहर|शाम|रात/);
});

test('Mitra FAQ, cancellation, and ticket queries produce clean speechText and preserve privacy rules', async () => {
  const j = jar(); await j.req('/api/health');

  const cancel = await j.req('/api/mitra/chat', { method: 'POST', body: { message: 'How do I cancel a ticket?', lang: 'en' } });
  assert.equal(cancel.body.topic, 'cancel');
  assert.match(cancel.body.speechText, /48 hours/);
  assert.match(cancel.body.speechText, /10 percent/);

  const buspass = await j.req('/api/mitra/chat', { method: 'POST', body: { message: 'Digital bus pass information', lang: 'en' } });
  assert.equal(buspass.body.topic, 'buspass');
  assert.equal(isSensitiveSpeechText(buspass.body.speechText), false);

  const statusFaq = await j.req('/api/mitra/chat', { method: 'POST', body: { message: 'How do I check my ticket status?', lang: 'en' } });
  assert.equal(statusFaq.body.topic, 'status');
  assert.equal(isSensitiveSpeechText(statusFaq.body.speechText), false);

  const showcase = await (await fetch(BASE + '/api/demo/showcase')).json();
  const pnrRes = await j.req('/api/mitra/chat', { method: 'POST', body: { message: `${showcase.confirmed} ${showcase.mobile}`, lang: 'en' } });
  assert.equal(pnrRes.body.intent, 'pnr');
  assert.equal(pnrRes.body.link, '/ticket-status');
});

test('Mitra category resolution, natural time formatting, and speech text cleaning', () => {
  const fakeNet = {
    svcSummary: (s) => ({ typeLabel: s.type }),
    routeOf: (s) => s._route || null,
  };

  assert.equal(resolveServiceCategory({ type: 'EXPRESS' }, fakeNet).en, 'Express');
  assert.equal(resolveServiceCategory({ type: 'SUPER LUXURY' }, fakeNet).te, 'సూపర్ లగ్జరీ');
  assert.equal(resolveServiceCategory({ type: 'INDRA AC' }, fakeNet).hi, 'इंद्र एसी');
  assert.equal(resolveServiceCategory({ type: 'OTHER', _route: { desc: 'Intercity · Express · 8 trips/day' } }, fakeNet).en, 'Express');
  assert.equal(resolveServiceCategory({ type: 'OTHER', _route: { desc: 'Intercity · Other · 4 trips/day' } }, fakeNet).en, 'Intercity');
  assert.equal(resolveServiceCategory({ type: 'OTHER', _route: null }, fakeNet), null);
  assert.equal(speakTime('08:30', 'en'), '8:30 in the morning');
  assert.equal(speakTime('08:30', 'te', { withAt: true }), 'ఉదయం ఎనిమిది గంటల ముప్పై నిమిషాలకు');
  assert.equal(speakTime('08:30', 'hi', { withAt: true }), 'सुबह साढ़े आठ बजे');

  const cleaned = cleanSpeechText(
    'Service #1234. Category not specified. Not available. undefined null. Check https://apsrtconline.in at 08:30. 10% off, Rs 100. From timetable dataset.',
    'en'
  );
  assert.doesNotMatch(cleaned, /Category not specified|Not available|undefined|null|https?:\/\/|#|timetable dataset/i);
  assert.match(cleaned, /8:30 in the morning/);
  assert.match(cleaned, /10 percent/);
  assert.match(cleaned, /100 rupees/);
});

test('Mitra TTS uses female bulbul:v3 speakers, rejects sensitive text, and handles missing key or upstream failure', async () => {
  assert.equal(TTS_CONFIG.model, 'bulbul:v3');
  assert.equal(buildSarvamPayload('నమస్కారం', 'te').speaker, 'priya');
  assert.equal(buildSarvamPayload('Hello', 'en').speaker, 'neha');
  assert.equal(buildSarvamPayload('नमस्ते', 'hi').speaker, 'neha');

  const j = jar(); await j.req('/api/health');
  const sensitive = await j.req('/api/mitra/tts', { method: 'POST', body: { text: 'Ticket DM12345678 mobile 9876543210', lang: 'en' } });
  assert.equal(sensitive.status, 400);

  const missingKey = await j.req('/api/mitra/tts', { method: 'POST', body: { text: 'There is an Express bus at 8:30 in the morning.', lang: 'en' } });
  assert.equal(missingKey.status, 503);

  // Simulate valid Sarvam response and upstream failure with a temporary key.
  const prevKey = process.env.SARVAM_API_KEY;
  const prevFetch = globalThis.fetch;
  const mockRes = () => {
    const out = { statusCode: 200, body: null };
    return {
      out,
      res: {
        status(c) { out.statusCode = c; return this; },
        json(b) { out.body = b; return this; },
      },
    };
  };

  try {
    process.env.SARVAM_API_KEY = 'test-key';
    let sentPayload = null;
    globalThis.fetch = async (_url, opts) => {
      sentPayload = JSON.parse(opts.body);
      return { ok: true, json: async () => ({ audios: ['UklGRg=='] }) };
    };
    const okCase = mockRes();
    await mitraTTS({ body: { text: 'విజయవాడ నుండి తిరుపతికి బస్సు ఉంది.', lang: 'te' } }, okCase.res);
    assert.equal(okCase.out.statusCode, 200);
    assert.equal(okCase.out.body.audio, 'UklGRg==');
    assert.equal(sentPayload.model, 'bulbul:v3');
    assert.equal(sentPayload.language_code, 'te-IN');
    assert.equal(sentPayload.speaker, 'priya');

    globalThis.fetch = async () => ({ ok: false, status: 500 });
    const failCase = mockRes();
    await mitraTTS({ body: { text: 'విజయవాడ నుండి తిరుపతికి బస్సు ఉంది.', lang: 'te' } }, failCase.res);
    assert.equal(failCase.out.statusCode, 502);
    assert.equal(failCase.out.body.error, 'Speech generation failed');
  } finally {
    globalThis.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = prevKey;
  }
});

test('admin RBAC: logistics officer cannot read bookings; support sees masked data rules', async () => {
  const j = jar(); await j.req('/api/health');
  assert.equal((await j.req('/api/admin/dashboard')).status, 401);
  await j.req('/api/admin/auth/login', { method: 'POST', body: { email: 'logistics@apsrtc2.demo', password: 'Cargo@2026' } });
  assert.equal((await j.req('/api/admin/r/bookings')).status, 403);
  assert.equal((await j.req('/api/admin/r/shipments')).status, 200);
  const o = jar(); await o.req('/api/health');
  await o.req('/api/admin/auth/login', { method: 'POST', body: { email: 'ops@apsrtc2.demo', password: 'Ops@2026' } });
  const bk = await o.req('/api/admin/r/bookings?pageSize=1');
  assert.match(bk.body.items[0].mobile, /X/, 'operations role sees masked mobile numbers');
  assert.equal((await o.req('/api/admin/settings')).status, 403);
  const a = jar(); await a.req('/api/health');
  await a.req('/api/admin/auth/login', { method: 'POST', body: { email: 'admin@apsrtc2.demo', password: 'Admin@2026' } });
  const r = await a.req('/api/admin/reports/bookings?format=csv');
  assert.match(r.body, /^pnr,/);
  const audit = await a.req('/api/admin/r/audit?pageSize=50');
  assert.ok(audit.body.items.some((x) => x.action === 'report.bookings'));
});

function rawGet(p, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(BASE + p, { headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
  });
}

test('static caching: ETag 304, Cache-Control rules, and HEAD', async () => {
  const html = await rawGet('/', { 'accept-encoding': 'identity' });
  assert.equal(html.status, 200);
  assert.equal(html.headers['cache-control'], 'no-cache');
  assert.ok(html.headers.etag && html.headers['last-modified']);

  const reval = await rawGet('/', { 'if-none-match': html.headers.etag });
  assert.equal(reval.status, 304);
  assert.equal(reval.body.length, 0);

  const jsMatch = html.body.toString('utf8').match(/\/assets\/app-[A-Za-z0-9_-]+\.js/);
  assert.ok(jsMatch, 'index.html references hashed app entry JS');
  const jsUrl = jsMatch[0];

  const asset = await rawGet(jsUrl, { 'accept-encoding': 'identity' });
  assert.equal(asset.status, 200);
  assert.match(asset.headers['cache-control'], /max-age=31536000/);
  assert.match(asset.headers['cache-control'], /immutable/);
  assert.ok(asset.headers.etag);

  const asset304 = await rawGet(jsUrl, { 'if-none-match': asset.headers.etag });
  assert.equal(asset304.status, 304);
  assert.equal(asset304.body.length, 0);

  const head = await new Promise((resolve, reject) => {
    const req = http.request(BASE + jsUrl, { method: 'HEAD', headers: { 'accept-encoding': 'br' } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
  assert.equal(head.status, 200);
  assert.equal(head.headers['content-encoding'], 'br');
  assert.equal(head.body.length, 0);

  const logo = await rawGet('/logo.png');
  assert.equal(logo.status, 200);
  assert.equal(logo.headers['cache-control'], 'public, max-age=604800');
});

test('static brotli compression and direct .br/.gz & traversal blocks', async () => {
  const distHtml = fs.readFileSync(path.join(process.cwd(), 'frontend/dist/index.html'), 'utf8');
  const jsPath = distHtml.match(/\/assets\/app-[A-Za-z0-9_-]+\.js/)[0];
  const origBytes = fs.readFileSync(path.join(process.cwd(), 'frontend/dist', jsPath));

  const brRes = await rawGet(jsPath, { 'accept-encoding': 'gzip, br' });
  assert.equal(brRes.status, 200);
  assert.equal(brRes.headers['content-encoding'], 'br');
  assert.equal(brRes.headers['content-type'], 'text/javascript; charset=utf-8');
  assert.equal(brRes.headers.vary, 'Accept-Encoding');
  assert.equal(Number(brRes.headers['content-length']), brRes.body.length);
  assert.ok(brRes.body.length < origBytes.length);
  assert.deepEqual(zlib.brotliDecompressSync(brRes.body), origBytes);

  assert.equal((await rawGet(jsPath + '.br')).status, 404);
  assert.equal((await rawGet(jsPath + '.gz')).status, 404);
  assert.equal((await rawGet('/..%2f..%2fpackage.json')).status, 404);
});

test('public API cache-control and optional gzip compression', async () => {
  const health = await rawGet('/api/health');
  assert.equal(health.headers['cache-control'], 'no-store');

  for (const ep of ['/api/network/summary', '/api/places?q=Vijayawada', '/api/demo/showcase']) {
    const r = await rawGet(ep);
    assert.equal(r.status, 200);
    assert.equal(r.headers['cache-control'], 'public, max-age=60');
  }

  const small = await rawGet('/api/network/summary', { 'accept-encoding': 'gzip' });
  assert.equal(small.headers['content-encoding'], undefined, 'responses <= 1 KB are not gzipped');

  const gz = await rawGet('/api/timetable', { 'accept-encoding': 'gzip' });
  assert.equal(gz.status, 200);
  assert.equal(gz.headers['cache-control'], 'no-store');
  assert.equal(gz.headers['content-encoding'], 'gzip');
  assert.equal(gz.headers.vary, 'Accept-Encoding');
  const parsed = JSON.parse(zlib.gunzipSync(gz.body).toString('utf8'));
  assert.ok(Array.isArray(parsed.items) && parsed.items.length > 0);
});

test('security headers tighten CSP, set COOP/CORP, and send HSTS only over HTTPS', async () => {
  const plain = await rawGet('/api/health');
  assert.equal(plain.status, 200);
  const csp = plain.headers['content-security-policy'] || '';
  assert.ok(!csp.includes('unpkg.com'));
  assert.ok(!csp.includes('fonts.googleapis.com'));
  assert.ok(!csp.includes('fonts.gstatic.com'));
  assert.ok(csp.includes("object-src 'none'"));
  assert.ok(csp.includes("base-uri 'none'"));
  assert.equal(plain.headers['cross-origin-opener-policy'], 'same-origin');
  assert.equal(plain.headers['cross-origin-resource-policy'], 'same-origin');
  assert.equal(plain.headers['strict-transport-security'], undefined);

  const https = await rawGet('/api/health', { 'x-forwarded-proto': 'https' });
  assert.equal(https.status, 200);
  assert.equal(https.headers['strict-transport-security'], 'max-age=31536000; includeSubDomains');
});

test('age verification gates senior 25% discount and child 50% discount', async () => {
  const j = jar(); await j.req('/api/health');
  const s = await j.req(`/api/search?from=Vijayawada&to=Tirupati&date=${day(14)}`);
  const svc = s.body.results.find((r) => r.reservable && r.seatsAvailable > 5);
  const m = await j.req(`/api/seatmap?serviceId=${encodeURIComponent(svc.serviceId)}&date=${day(14)}&fromSeq=${svc.board.seq}&toSeq=${svc.alight.seq}`);
  const bk = new Set([...m.body.seats.booked, ...m.body.seats.ladies]);
  const free = []; for (let n = 1; free.length < 2; n++) if (!bk.has(n)) free.push(n);
  const legs = [{ serviceId: svc.serviceId, date: day(14), fromSeq: svc.board.seq, toSeq: svc.alight.seq, seats: free }];
  const fare = svc.fare;

  // Unverified senior (70) + unverified child (7) => full fare for both
  const qUnverified = await j.req('/api/bookings/quote', {
    method: 'POST',
    body: { legs, passengers: [{ age: 70, idVerified: false }, { age: 7, idVerified: false }] },
  });
  assert.equal(qUnverified.status, 200);
  assert.equal(qUnverified.body.quote.legs[0].adults, 2);
  assert.equal(qUnverified.body.quote.legs[0].seniors, 0);
  assert.equal(qUnverified.body.quote.legs[0].children, 0);
  assert.equal(qUnverified.body.quote.legs[0].base, fare * 2);

  // Verified senior (70, 25% off) + verified child (7, 50%)
  const qVerified = await j.req('/api/bookings/quote', {
    method: 'POST',
    body: { legs, passengers: [{ age: 70, idVerified: true }, { age: 7, idVerified: true }] },
  });
  assert.equal(qVerified.status, 200);
  const seniorFare = Math.round(fare * 0.75);
  const childFare = Math.round(fare * 0.5);
  assert.equal(qVerified.body.quote.legs[0].seniors, 1);
  assert.equal(qVerified.body.quote.legs[0].children, 1);
  assert.equal(qVerified.body.quote.legs[0].seniorFare, seniorFare);
  assert.equal(qVerified.body.quote.legs[0].childFare, childFare);
  assert.equal(qVerified.body.quote.legs[0].base, seniorFare + childFare);
  assert.ok(qVerified.body.quote.lines.some((l) => l.label === `Onward senior fare (1 x Rs ${seniorFare}, 25% off)`));
  assert.ok(qVerified.body.quote.lines.some((l) => l.label === `Onward child fare (1 x Rs ${childFare}, 50%)`));

  // Booking without ID number keeps idVerified false and charges full fare
  const bNoId = await j.req('/api/bookings', {
    method: 'POST',
    body: {
      legs,
      passengers: [
        { name: 'Rama Rao', age: 70, gender: 'M', idVerified: true },
        { name: 'Kiran Kumar', age: 7, gender: 'M', idVerified: false },
      ],
      contact: { mobile: '9123456721' },
    },
  });
  assert.equal(bNoId.status, 201);
  assert.equal(bNoId.body.fare.legs[0].base, fare * 2);
  assert.equal(bNoId.body.passengers[0].idVerified, false);
  assert.equal(bNoId.body.passengers[0].fareType, 'ADULT');

  // Booking with valid ID proof & verified applies 25% senior + 50% child discount
  const free2 = []; for (let n = 1; free2.length < 2; n++) if (!bk.has(n) && !free.includes(n)) free2.push(n);
  const bVer = await j.req('/api/bookings', {
    method: 'POST',
    body: {
      legs: [{ ...legs[0], seats: free2 }],
      passengers: [
        { name: 'Rama Rao', age: 70, gender: 'M', idType: 'Aadhaar', idNumber: '123456789012', idVerified: true },
        { name: 'Kiran Kumar', age: 7, gender: 'M', idType: 'Aadhaar', idNumber: '987654321098', idVerified: true },
      ],
      contact: { mobile: '9123456722' },
    },
  });
  assert.equal(bVer.status, 201);
  assert.equal(bVer.body.passengers[0].fareType, 'SENIOR');
  assert.equal(bVer.body.passengers[0].idVerified, true);
  assert.equal(bVer.body.passengers[1].fareType, 'CHILD');
  assert.equal(bVer.body.passengers[1].idVerified, true);
  assert.equal(bVer.body.fare.legs[0].base, seniorFare + childFare);
});
