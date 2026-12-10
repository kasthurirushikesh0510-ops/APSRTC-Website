// Demonstration business rules. Fares, seat occupancy and cargo rates are NOT in the
// dataset; they are produced here by transparent, admin-configurable demo formulas.
import { seeded, istToDate, nowIST } from '../lib/util.js';
import { isAC } from './network.js';

export const DEFAULT_SETTINGS = {
  fares: {
    label: 'Indicative demonstration fare - not an APSRTC tariff',
    perKm: {
      'EXPRESS': 1.15, 'SAPTAGIRI EXPRESS': 1.2, 'ULTRA DELUXE': 1.35, 'ULTRA DELUXE-TEN': 1.35, 'SUPER LUXURY': 1.55,
      'INDRA AC': 1.9, 'AMARAVATHI MULTIAXLE AC': 2.4, 'GREEN SAPTAGIRI(2+2 AC EV)': 1.8, 'GREEN SAPTAGIRI(2+2 AC GHAT EV)': 1.8,
      'AERO EXPRESS': 2.0, 'METRO LUXURY A/C': 1.6, 'OTHER': 1.4,
    },
    minFare: 40,
    reservationFeePerSeat: 20,
    serviceChargePerBooking: 15,
  },
  reservableTypes: ['EXPRESS', 'SAPTAGIRI EXPRESS', 'ULTRA DELUXE', 'ULTRA DELUXE-TEN', 'SUPER LUXURY', 'INDRA AC',
    'AMARAVATHI MULTIAXLE AC', 'GREEN SAPTAGIRI(2+2 AC EV)', 'GREEN SAPTAGIRI(2+2 AC GHAT EV)', 'AERO EXPRESS', 'OTHER'],
  advanceReservationDays: 60,
  holdMinutes: 10,
  maxSeatsPerBooking: 6,
  ladiesSeats: {
    enabled: true,
    seats2x2: [1, 2, 3, 4],
    seats2x3: [1, 2, 3, 4, 5],
    note: 'Seats reserved for women passengers. Demonstration rule - seat numbers are configurable; confirm the official reservation with APSRTC.',
  },
  childFare: {
    enabled: true,
    freeBelowAge: 5,
    halfUpToAge: 12,
    pct: 50,
    note: 'Children under 5 travel free without a ticket or seat (on an adult\'s lap). Children aged 5 to 12 pay half the base fare; the reservation fee is charged per seat. Configurable demonstration rule - confirm with APSRTC.',
  },
  seniorCitizen: {
    minAge: 60,
    enabled: true,
    pct: 25,
    note: 'Passengers aged 60 and above receive a 25% base fare concession once their age proof ID is verified. Carry valid age proof during travel. Configurable demonstration rule - confirm with APSRTC.',
  },
  returnDiscount: {
    enabled: true,
    pct: 10,
    conditions: 'Applied to the return-journey base fare only when onward and return journeys are booked together in one transaction. Represents the return-journey offer advertised on apsrtconline.in; it is a configurable demonstration rule - confirm current eligibility with APSRTC.',
  },
  cancellation: {
    source: 'Cancellation slabs as published at apsrtc.ap.gov.in ("How to Cancel"), retrieved December 2026. Demonstration calculation only - the actual refund is determined by APSRTC.',
    slabs: [
      { label: 'More than 48 hours before departure', minHours: 48, pct: 0 },
      { label: '48 to 24 hours before departure', minHours: 24, pct: 10 },
      { label: '24 to 2 hours before departure', minHours: 2, pct: 25 },
      { label: '2 hours to 1 hour before departure', minHours: 1, pct: 50 },
    ],
    noCancellationWithinHours: 1,
    nonRefundable: 'Reservation fee and e-ticket service charges are not refundable.',
  },
  wallet: { cashbackPct: 2, cashbackLabel: 'Demo promotion: 2% cashback to wallet on bookings paid fully from the e-Wallet', minTopup: 100, maxTopup: 10000, maxBalance: 20000 },
  cargo: {
    label: 'Sample tariff for demonstration - not APSRTC Logistics rates',
    slabs: [{ uptoKm: 100, perKg: 6 }, { uptoKm: 300, perKg: 9 }, { uptoKm: 600, perKg: 12 }, { uptoKm: 99999, perKg: 15 }],
    minCharge: 60,
    volumetricDivisor: 5000,
    categories: { 'Documents': 1, 'General parcel': 1, 'Textiles & garments': 1, 'Household goods': 1.1, 'Medicines': 1.15, 'Electronics': 1.3, 'Perishables': 1.25 },
    handlingPerPackage: 10,
  },
  promotions: [
    { id: 'p1', title: 'Return journey offer', text: '10% off the return-journey base fare when booked together with the onward journey (demonstration rule).', active: true },
    { id: 'p2', title: 'e-Wallet cashback', text: '2% cashback to your demo wallet on bookings paid fully from the e-Wallet.', active: true },
  ],
};

export function mergeSettings(stored = {}) {
  const out = structuredClone(DEFAULT_SETTINGS);
  for (const [k, v] of Object.entries(stored || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...out[k], ...v } : v;
  }
  return out;
}

const round5 = (x) => Math.round(x / 5) * 5;

// sleeper coaches: 2+1 berths on a lower and an upper deck, 15 each (berths 1-15 lower, 16-30 upper)
export const isSleeper = (type) => /SLEEPER|STAR LINER/.test(String(type || ''));
function sleeperLayout() {
  const decks = []; let n = 1;
  for (const name of ['Lower deck', 'Upper deck']) {
    const rows = [];
    for (let r = 0; r < 5; r++) rows.push([n++, null, n++, n++]);
    decks.push({ name, from: rows[0][0], to: n - 1, rows });
  }
  return { kind: 'sleeper', label: '2+1 sleeper', berth: true, decks, rows: decks.flatMap((d) => d.rows), total: 30 };
}

export function seatLayout(type) {
  if (isSleeper(type)) return sleeperLayout();
  const twoTwo = isAC(type) || /SUPER LUXURY|ULTRA DELUXE|OTHER|AERO|METRO LUXURY/.test(type);
  const rows = [];
  let n = 1;
  if (twoTwo) {
    for (let r = 0; r < 10; r++) rows.push([n++, n++, null, n++, n++]);
    return { kind: '2+2', label: '2+2 seater', rows, total: 40 };
  }
  for (let r = 0; r < 10; r++) rows.push([n++, n++, null, n++, n++, n++]);
  return { kind: '2+3', label: '2+3 seater', rows, total: 50 };
}

// deterministic simulated occupancy, lighter for dates further ahead
export function simulatedBooked(serviceId, date, total) {
  const rng = seeded(serviceId + '|' + date);
  const daysAhead = Math.max(0, (Date.parse(date) - Date.parse(nowIST().date)) / 86400000);
  const base = 0.15 + rng() * 0.55;
  const occ = Math.max(0.05, base - Math.min(0.35, daysAhead * 0.012));
  const seats = Array.from({ length: total }, (_, i) => i + 1);
  for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
  return new Set(seats.slice(0, Math.round(total * occ)));
}

export function farePerSeat(settings, type, km) {
  const rate = settings.fares.perKm[type] ?? CUSTOM_TYPES.get(type) ?? settings.fares.perKm.OTHER ?? 1.4;
  return Math.max(settings.fares.minFare, round5(km * rate));
}

// bus types used by admin-added services (Admin > Services (admin-added)): type -> fare per km or null
export const CUSTOM_TYPES = new Map();
export function isReservable(settings, type) { return settings.reservableTypes.includes(type) || CUSTOM_TYPES.has(type); }

// fare share and type for a passenger by age and optional ID verification state
export function fareDetails(settings, age, verified) {
  if (age == null || age === '') return { factor: 1, fareType: 'ADULT' };
  const n = +age;
  const s = settings.seniorCitizen;
  if (n >= (s?.minAge || 60)) {
    const enabled = s?.enabled !== false;
    const pct = s?.pct ?? 25;
    if (enabled && verified === true && pct > 0) {
      return { factor: (100 - pct) / 100, fareType: 'SENIOR' };
    }
    return { factor: 1, fareType: 'ADULT' };
  }
  const c = settings.childFare;
  if (c?.enabled && n >= c.freeBelowAge && n <= c.halfUpToAge) {
    if (verified === false) return { factor: 1, fareType: 'ADULT' };
    return { factor: (c.pct ?? 50) / 100, fareType: 'CHILD' };
  }
  return { factor: 1, fareType: 'ADULT' };
}

export function fareFactor(settings, age, verified) {
  return fareDetails(settings, age, verified).factor;
}

// legs: [{ baseFare, seats:[..], role:'onward'|'return', factors?:[1, 0.75, 0.5, ...], fareTypes?:[...] }]
export function quote(settings, legs) {
  const both = legs.length === 2;
  const rd = settings.returnDiscount;
  const seniorPct = settings.seniorCitizen?.pct ?? 25;
  const childPct = settings.childFare?.pct ?? 50;
  let total = 0;
  const lines = [];
  const out = legs.map((L) => {
    const factors = L.seats.map((_, i) => L.factors?.[i] ?? 1);
    const fareTypes = L.seats.map((_, i) => {
      if (factors[i] === 1) return 'ADULT';
      if (L.fareTypes?.[i]) return L.fareTypes[i];
      return Math.abs(factors[i] - childPct / 100) < 0.001 ? 'CHILD' : 'SENIOR';
    });
    const disc = both && rd.enabled && L.role === 'return' ? rd.pct / 100 : 0;
    const gross = factors.map((f) => Math.round(L.baseFare * f));
    const seatFares = gross.map((g) => g - Math.round(g * disc)); // base fare actually paid per seat
    const base = gross.reduce((a, b) => a + b, 0);
    const discount = base - seatFares.reduce((a, b) => a + b, 0);
    const reservation = settings.fares.reservationFeePerSeat * L.seats.length;
    const sub = base + reservation - discount;
    total += sub;
    const adults = fareTypes.filter((t) => t === 'ADULT').length;
    const seniors = fareTypes.filter((t) => t === 'SENIOR').length;
    const children = fareTypes.filter((t) => t === 'CHILD').length;
    const seniorAmount = gross.reduce((s, g, i) => (fareTypes[i] === 'SENIOR' ? s + g : s), 0);
    const childAmount = gross.reduce((s, g, i) => (fareTypes[i] === 'CHILD' ? s + g : s), 0);
    const seniorFare = seniors ? gross[fareTypes.indexOf('SENIOR')] : 0;
    const childFare = children ? gross[fareTypes.indexOf('CHILD')] : 0;
    return {
      role: L.role, seats: L.seats.length, adults, seniors, seniorFare, seniorAmount,
      children, childFare, childAmount, baseFarePerSeat: L.baseFare, base, reservation, discount, subtotal: sub, seatFares,
    };
  });
  const serviceCharge = settings.fares.serviceChargePerBooking;
  total += serviceCharge;
  out.forEach((l) => {
    const leg = l.role === 'return' ? 'Return' : 'Onward';
    if (l.adults) lines.push({ label: `${leg} base fare (${l.adults} x Rs ${l.baseFarePerSeat})`, amount: l.baseFarePerSeat * l.adults });
    if (l.seniors) lines.push({ label: `${leg} senior fare (${l.seniors} x Rs ${l.seniorFare}, ${seniorPct}% off)`, amount: l.seniorAmount });
    if (l.children) lines.push({ label: `${leg} child fare (${l.children} x Rs ${l.childFare}, ${childPct}%)`, amount: l.childAmount });
    lines.push({ label: `${leg} reservation fee`, amount: l.reservation });
    if (l.discount) lines.push({ label: `Return journey discount (${rd.pct}%)`, amount: -l.discount });
  });
  lines.push({ label: 'e-Ticket service charge', amount: serviceCharge });
  return { legs: out, lines, serviceCharge, total, discountApplied: out.some((l) => l.discount > 0), label: settings.fares.label };
}

export function departureTime(date, minutes) { return istToDate(date, minutes % 1440); }

// refund for a set of passengers on one leg
export function cancellationQuote(settings, { departure, farePerSeatPaid, seats, serviceCancelled = false, now = new Date() }) {
  const c = settings.cancellation;
  const hours = (departure.getTime() - now.getTime()) / 3600000;
  if (serviceCancelled) {
    const amount = Math.round(farePerSeatPaid * seats);
    return { allowed: true, hoursBefore: hours, slab: 'Service cancelled by APSRTC: full fare refund (service charge excluded)', deductionPct: 0, fare: amount, deduction: 0, refund: amount };
  }
  if (hours < c.noCancellationWithinHours) {
    return { allowed: false, hoursBefore: hours, reason: hours < 0 ? 'The journey has already departed.' : `Online cancellation closes ${c.noCancellationWithinHours} hour before departure.` };
  }
  const slab = [...c.slabs].sort((a, b) => b.minHours - a.minHours).find((s) => hours >= s.minHours) || c.slabs.at(-1);
  const fare = Math.round(farePerSeatPaid * seats);
  const deduction = Math.round((fare * slab.pct) / 100);
  return { allowed: true, hoursBefore: hours, slab: slab.label, deductionPct: slab.pct, fare, deduction, refund: fare - deduction, note: c.nonRefundable, source: c.source };
}

export function cargoQuote(settings, { km, packages }) {
  const c = settings.cargo;
  const rate = c.slabs.find((s) => km <= s.uptoKm).perKg;
  let charge = 0, actual = 0, chargeable = 0, count = 0;
  const lines = packages.map((p) => {
    const qty = Math.max(1, +p.quantity || 1);
    const vol = p.length && p.width && p.height ? (p.length * p.width * p.height) / c.volumetricDivisor : 0;
    const w = Math.max(+p.weightKg || 0, vol);
    const mult = c.categories[p.category] ?? 1;
    const amt = Math.max(c.minCharge, Math.round(w * rate * mult)) * qty + c.handlingPerPackage * qty;
    charge += amt; actual += (+p.weightKg || 0) * qty; chargeable += w * qty; count += qty;
    return { category: p.category, quantity: qty, weightKg: +p.weightKg, volumetricKg: +vol.toFixed(2), chargeableKg: +w.toFixed(2), multiplier: mult, amount: amt };
  });
  return { km: Math.round(km), ratePerKg: rate, lines, packages: count, actualKg: +actual.toFixed(2), chargeableKg: +chargeable.toFixed(2), total: charge, label: c.label };
}

// seats reserved for women on a given bus layout ('2+2' or '2+3')
export function ladiesSeatsFor(settings, layout) {
  const L = settings.ladiesSeats;
  if (!L?.enabled) return [];
  const list = layout.kind === 'sleeper' ? (L.sleeperBerths || [1, 2, 3]) : layout.kind === '2+2' ? L.seats2x2 : L.seats2x3;
  return (list || []).map(Number).filter((n) => n >= 1 && n <= layout.total);
}
export const isSenior = (settings, age) => +age >= (settings.seniorCitizen?.minAge || 60);
