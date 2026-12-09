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

export function seatLayout(type) {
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
  const rate = settings.fares.perKm[type] ?? settings.fares.perKm.OTHER ?? 1.4;
  return Math.max(settings.fares.minFare, round5(km * rate));
}

export function isReservable(settings, type) { return settings.reservableTypes.includes(type); }

// legs: [{ baseFare, seats:[..], role:'onward'|'return' }]
export function quote(settings, legs) {
  const both = legs.length === 2;
  const rd = settings.returnDiscount;
  let total = 0;
  const lines = [];
  const out = legs.map((L) => {
    const base = L.baseFare * L.seats.length;
    const reservation = settings.fares.reservationFeePerSeat * L.seats.length;
    const discount = both && rd.enabled && L.role === 'return' ? Math.round((base * rd.pct) / 100) : 0;
    const sub = base + reservation - discount;
    total += sub;
    return { role: L.role, seats: L.seats.length, baseFarePerSeat: L.baseFare, base, reservation, discount, subtotal: sub };
  });
  const serviceCharge = settings.fares.serviceChargePerBooking;
  total += serviceCharge;
  out.forEach((l) => {
    lines.push({ label: `${l.role === 'return' ? 'Return' : 'Onward'} base fare (${l.seats} x Rs ${l.baseFarePerSeat})`, amount: l.base });
    lines.push({ label: `${l.role === 'return' ? 'Return' : 'Onward'} reservation fee`, amount: l.reservation });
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
    const amount = farePerSeatPaid * seats;
    return { allowed: true, hoursBefore: hours, slab: 'Service cancelled by APSRTC: full fare refund (service charge excluded)', deductionPct: 0, fare: amount, deduction: 0, refund: amount };
  }
  if (hours < c.noCancellationWithinHours) {
    return { allowed: false, hoursBefore: hours, reason: hours < 0 ? 'The journey has already departed.' : `Online cancellation closes ${c.noCancellationWithinHours} hour before departure.` };
  }
  const slab = [...c.slabs].sort((a, b) => b.minHours - a.minHours).find((s) => hours >= s.minHours) || c.slabs.at(-1);
  const fare = farePerSeatPaid * seats;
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
