// Booking engine: legs, seat maps, holds, payment simulation, cancellation & refunds.
import { HttpError } from '../lib/app.js';
import { rid, digits, hhmm, addDays, nowIST, istToDate, titleCase } from '../lib/util.js';
<<<<<<< HEAD
import { seatLayout, simulatedBooked, farePerSeat, isReservable, quote, cancellationQuote, ladiesSeatsFor, isSenior, fareFactor } from './pricing.js';
=======
import { seatLayout, simulatedBooked, farePerSeat, isReservable, quote, cancellationQuote, ladiesSeatsFor, isSenior, fareDetails } from './pricing.js';
>>>>>>> e26480fb49b646cd03bdcf5f146efb60b5cb981b
import { runsOn } from './customservices.js';

export function makeBookingEngine({ db, net, settings: getSettings, audit, notify }) {
  const ACTIVE = new Set(['CONFIRMED', 'PARTIALLY_CANCELLED', 'PENDING_PAYMENT']);

  function legInfo({ serviceId, date, fromSeq, toSeq }) {
    const s = net.byId.get(serviceId);
    if (!s) throw new HttpError(404, 'Service not found');
    fromSeq = +fromSeq; toSeq = +toSeq;
    if (!(fromSeq >= 0 && toSeq > fromSeq && toSeq < s.stops.length)) throw new HttpError(422, 'Invalid boarding / dropping points');
    const settings = getSettings();
    const km = net.cumKm(s);
    const distance = km[toSeq] - km[fromSeq];
    const depMin = s.times[fromSeq], arrMin = s.times[toSeq];
    const departure = istToDate(date, depMin % 1440);
    const arrival = new Date(departure.getTime() + (arrMin - depMin) * 60000);
    return {
      serviceId, serviceNumber: s.num, type: s.type, typeLabel: net.svcSummary(s).typeLabel, date,
      fromSeq, toSeq, depMin, arrMin,
      board: { name: titleCase(net.stops[s.stops[fromSeq]][1]), time: hhmm(depMin) },
      alight: { name: titleCase(net.stops[s.stops[toSeq]][1]), time: hhmm(arrMin) },
      origin: titleCase(net.stops[s.stops[0]][1]), destination: titleCase(net.stops[s.stops.at(-1)][1]),
      departure: departure.toISOString(), arrival: arrival.toISOString(),
      arrivalDate: new Date(arrival.getTime() + 330 * 60000).toISOString().slice(0, 10),
      durationMin: arrMin - depMin, distanceKm: Math.round(distance),
      baseFare: farePerSeat(settings, s.type, distance), reservable: isReservable(settings, s.type) && runsOn(s, date),
      layout: seatLayout(s.type),
    };
  }

  function takenSeats(serviceId, date, excludeBookingId) {
    const layout = seatLayout(net.byId.get(serviceId).type);
    const taken = simulatedBooked(serviceId, date, layout.total);
    const now = Date.now();
    for (const b of db.all('bookings')) {
      if (b.id === excludeBookingId || !ACTIVE.has(b.status)) continue;
      if (b.status === 'PENDING_PAYMENT' && Date.parse(b.holdUntil) < now) continue;
      for (const L of b.legs) {
        if (L.serviceId !== serviceId || L.date !== date) continue;
        L.seats.forEach((seat, i) => { if (b.passengers[i]?.status !== 'CANCELLED') taken.add(seat); });
      }
    }
    return { layout, taken };
  }

  function seatMap(q) {
    const leg = legInfo(q);
    const { taken } = takenSeats(q.serviceId, q.date);
    const settings = getSettings();
    return { leg, seats: { layout: leg.layout, booked: [...taken].sort((a, b) => a - b), available: leg.layout.total - taken.size, ladies: ladiesSeatsFor(settings, leg.layout), ladiesNote: settings.ladiesSeats?.note }, seniorCitizen: settings.seniorCitizen };
  }

  function validateDate(date, depMin) {
    const s = getSettings();
    const today = nowIST();
    if (date < today.date) throw new HttpError(422, 'Journey date is in the past');
    if (date > addDays(today.date, s.advanceReservationDays)) throw new HttpError(422, `Reservations open ${s.advanceReservationDays} days in advance (demo rule)`);
    if (date === today.date && depMin % 1440 < today.minutes + 15) throw new HttpError(422, 'This service has already departed or is about to depart');
  }

  function newPNR() { let p; do { p = 'DM' + digits(8); } while (db.findOne('bookings', (b) => b.pnr === p)); return p; }

  // Create a pending booking (seat hold) from legs + passengers + contact
  function createBooking({ legs, passengers, contact, user, allowPast = false, infants = [] }) {
    const settings = getSettings();
    const cf = settings.childFare;
    if (cf?.enabled) {
      passengers.forEach((p, i) => {
        if (+p.age < cf.freeBelowAge) throw new HttpError(422, `${p.name}: children under ${cf.freeBelowAge} travel free without a ticket. Add them as an accompanying child instead of a seat.`, { ['passenger' + i]: { age: `Under ${cf.freeBelowAge} - no ticket needed` } });
      });
    }
    infants = (infants || []).map((c) => ({ name: String(c.name || '').replace(/[<>]/g, '').trim().slice(0, 60), age: +c.age }));
    if (infants.length > passengers.length) throw new HttpError(422, 'Each child under 5 must travel with a ticketed passenger (at most one per passenger)');
    infants.forEach((c) => {
      if (c.name.length < 2) throw new HttpError(422, 'Enter the name of each child under 5');
      if (!(Number.isInteger(c.age) && c.age >= 0 && c.age < (cf?.freeBelowAge || 5))) throw new HttpError(422, `${c.name}: age must be between 0 and ${(cf?.freeBelowAge || 5) - 1}`);
    });
    if (!legs?.length || legs.length > 2) throw new HttpError(422, 'Select one or two journeys');
    if (!passengers?.length || passengers.length > settings.maxSeatsPerBooking) throw new HttpError(422, `Between 1 and ${settings.maxSeatsPerBooking} passengers allowed`);
    const built = legs.map((L, k) => {
      const info = legInfo(L);
      if (!info.reservable) throw new HttpError(422, `${info.typeLabel} services are not available for advance online reservation`);
      if (!allowPast) validateDate(L.date, info.depMin);
      const seats = (L.seats || []).map(Number);
      if (seats.length !== passengers.length) throw new HttpError(422, `Select ${passengers.length} seat(s) for the ${k ? 'return' : 'onward'} journey`);
      if (new Set(seats).size !== seats.length) throw new HttpError(422, 'Duplicate seats selected');
      const { taken, layout } = takenSeats(L.serviceId, L.date);
      for (const seat of seats) {
        if (!(seat >= 1 && seat <= layout.total)) throw new HttpError(422, `Seat ${seat} does not exist`);
        if (taken.has(seat)) throw new HttpError(409, `Seat ${seat} was just booked by someone else. Please choose another seat.`);
      }
      const ladies = ladiesSeatsFor(settings, layout);
      seats.forEach((seat, p) => {
        if (ladies.includes(seat) && passengers[p].gender !== 'F') {
          throw new HttpError(422, `Seat ${seat} is reserved for women. Give it to a female passenger or choose another seat for ${passengers[p].name}.`, { ['passenger' + p]: { gender: `Seat ${seat} is a ladies seat` } });
        }
      });
      const { layout: _l, reservable, ...rest } = info;
      return { ...rest, role: k === 0 ? 'onward' : 'return', seats, ladiesSeats: seats.filter((x) => ladies.includes(x)) };
    });
    if (built.length === 2 && built[1].departure <= built[0].arrival) throw new HttpError(422, 'Return journey must depart after the onward journey arrives');
    const maskId = (s) => { const t = String(s || '').trim(); return t.length > 4 ? 'X'.repeat(Math.max(4, t.length - 4)) + t.slice(-4) : t; };
    const details = passengers.map((p) => {
      const hasVer = p.idVerified !== undefined;
      const isVer = p.idVerified === true && Boolean(p.idNumber?.trim()) && (!isSenior(settings, p.age) || Boolean(p.idType));
      return fareDetails(settings, p.age, hasVer ? isVer : undefined);
    });
    const factors = details.map((d) => d.factor);
    const fareTypes = details.map((d) => d.fareType);
    const fare = quote(settings, built.map((L) => ({ baseFare: L.baseFare, seats: L.seats, role: L.role, factors, fareTypes })));
    built.forEach((L, k) => { L.seatFares = fare.legs[k].seatFares; L.discountPerSeat = fare.legs[k].discount ? Math.round(fare.legs[k].discount / L.seats.length) : 0; });
    const b = db.insert('bookings', {
      pnr: newPNR(), status: 'PENDING_PAYMENT', demo: true,
      userId: user?.id || null, guest: !user,
      contact: { mobile: contact.mobile, email: contact.email || '' },
      passengers: passengers.map((p, i) => {
        const verified = p.idVerified === undefined ? undefined : (p.idVerified === true && Boolean(p.idNumber?.trim()) && (!isSenior(settings, p.age) || Boolean(p.idType)));
        return {
          id: 'P' + (i + 1), name: p.name, age: +p.age, gender: p.gender, status: 'CONFIRMED',
          senior: isSenior(settings, p.age), fareType: details[i].fareType,
          ...(verified !== undefined ? { idVerified: verified } : {}),
          ...(p.idType ? { idType: p.idType } : {}),
          ...(p.idNumber ? { idNumber: maskId(p.idNumber) } : {}),
        };
      }),
      infants,
      seniorCount: passengers.filter((p) => isSenior(settings, p.age)).length,
      legs: built, fare, tripType: built.length === 2 ? 'ROUND_TRIP' : 'ONE_WAY',
      holdUntil: new Date(Date.now() + settings.holdMinutes * 60000).toISOString(),
      accessKey: rid('', 24),
    });
    return b;
  }

  function wallet(userId) {
    let w = db.findOne('wallets', (x) => x.userId === userId);
    if (!w) w = db.insert('wallets', { userId, balance: 0, currency: 'INR', demo: true });
    return w;
  }
  function walletTxn(userId, type, amount, description, ref) {
    const w = wallet(userId);
    const balance = +(w.balance + (type === 'DEBIT' ? -amount : amount)).toFixed(2);
    if (balance < 0) throw new HttpError(422, 'Insufficient wallet balance');
    db.update('wallets', w.id, { balance });
    return db.insert('walletTransactions', { userId, walletId: w.id, type, amount, balanceAfter: balance, description, ref, demo: true });
  }

  // Simulated payment. Never receives CVV / PIN / passwords.
  function pay(booking, { method, walletAmount = 0, simulateFailure = false, instrument = '', user }) {
    if (booking.status !== 'PENDING_PAYMENT') throw new HttpError(409, 'This booking is not awaiting payment');
    if (Date.parse(booking.holdUntil) < Date.now()) {
      db.update('bookings', booking.id, { status: 'EXPIRED' });
      throw new HttpError(410, 'Seat hold expired. Please search again.');
    }
    const settings = getSettings();
    const total = booking.fare.total;
    walletAmount = Math.min(+walletAmount || 0, total);
    if (method === 'WALLET') walletAmount = total;
    if (walletAmount > 0 && !user) throw new HttpError(401, 'Sign in to use the e-Wallet');
    if (walletAmount > 0 && wallet(user.id).balance < walletAmount) throw new HttpError(422, 'Insufficient wallet balance');
    const txnId = 'TXN' + digits(10);
    if (simulateFailure) {
      db.insert('payments', { id: txnId, bookingId: booking.id, pnr: booking.pnr, amount: total, method, status: 'FAILED', walletPart: 0, instrument, failureReason: 'Simulated failure for demonstration', demo: true });
      db.update('bookings', booking.id, { status: 'PAYMENT_FAILED', payment: { txnId, method, status: 'FAILED' } });
      audit?.('system', 'payment.failed', booking.pnr);
      return { ok: false, txnId, booking: db.get('bookings', booking.id) };
    }
    if (walletAmount > 0) walletTxn(user.id, 'DEBIT', walletAmount, `Ticket ${booking.pnr}`, booking.pnr);
    db.insert('payments', { id: txnId, bookingId: booking.id, pnr: booking.pnr, amount: total, method, status: 'SUCCESS', walletPart: walletAmount, gatewayPart: total - walletAmount, instrument, demo: true });
    let cashback = 0;
    if (user && walletAmount === total && settings.wallet.cashbackPct > 0) {
      cashback = Math.round((total * settings.wallet.cashbackPct) / 100);
      walletTxn(user.id, 'CREDIT', cashback, `Cashback (demo promotion) on ${booking.pnr}`, booking.pnr);
    }
    const ticketNo = 'TKT' + digits(9);
    const updated = db.update('bookings', booking.id, {
      status: 'CONFIRMED', userId: booking.userId || user?.id || null,
      payment: { txnId, method, status: 'SUCCESS', walletPart: walletAmount, gatewayPart: total - walletAmount, cashback, paidAt: new Date().toISOString() },
      ticket: { number: ticketNo, issuedAt: new Date().toISOString(), validity: 'DEMO ONLY - NOT VALID FOR TRAVEL' },
    });
    if (updated.userId) notify?.(updated.userId, 'Booking confirmed', `Ticket ${updated.pnr} confirmed for ${updated.legs[0].board.name} to ${updated.legs[0].alight.name} on ${updated.legs[0].date} (demo).`, `/ticket/${updated.pnr}`);
    return { ok: true, txnId, cashback, booking: updated };
  }

  function cancellationPreview(booking, passengerIds) {
    const settings = getSettings();
    if (!['CONFIRMED', 'PARTIALLY_CANCELLED'].includes(booking.status)) throw new HttpError(409, `Ticket status is ${booking.status.replace(/_/g, ' ').toLowerCase()} - cannot cancel`);
    const idx = booking.passengers.map((p, i) => (passengerIds.includes(p.id) && p.status !== 'CANCELLED' ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) throw new HttpError(422, 'Select at least one passenger to cancel');
    const legs = booking.legs.map((L) => {
      const paid = idx.reduce((a, i) => a + (L.seatFares ? L.seatFares[i] : L.baseFare - (L.discountPerSeat || 0)), 0);
      const q = cancellationQuote(settings, { departure: new Date(L.departure), farePerSeatPaid: paid / idx.length, seats: idx.length, serviceCancelled: !!L.serviceCancelled });
      return { role: L.role, serviceNumber: L.serviceNumber, date: L.date, seats: idx.map((i) => L.seats[i]), ...q };
    });
    const allowedLegs = legs.filter((l) => l.allowed);
    if (!allowedLegs.length) throw new HttpError(422, legs[0].reason || 'Cancellation is not allowed for this ticket');
    const refund = allowedLegs.reduce((a, l) => a + l.refund, 0);
    const nonRefundable = idx.length * settings.fares.reservationFeePerSeat * allowedLegs.length;
    return { passengerIdx: idx, legs, refund, deduction: allowedLegs.reduce((a, l) => a + l.deduction, 0), nonRefundable, partial: idx.length < booking.passengers.filter((p) => p.status !== 'CANCELLED').length, rules: settings.cancellation };
  }

  function cancel(booking, passengerIds, { refundTo = 'SOURCE', by = 'passenger' } = {}) {
    const pv = cancellationPreview(booking, passengerIds);
    if (refundTo === 'WALLET' && !booking.userId) throw new HttpError(422, 'Wallet refunds are available for signed-in bookings only');
    const passengers = booking.passengers.map((p, i) => (pv.passengerIdx.includes(i) ? { ...p, status: 'CANCELLED', cancelledAt: new Date().toISOString() } : p));
    const allCancelled = passengers.every((p) => p.status === 'CANCELLED');
    const cancellation = db.insert('cancellations', {
      bookingId: booking.id, pnr: booking.pnr, passengers: pv.passengerIdx.map((i) => booking.passengers[i].name), passengerIds,
      legs: pv.legs, refundAmount: pv.refund, deduction: pv.deduction, partial: pv.partial, by, demo: true,
    });
    const refund = db.insert('refunds', {
      id: 'RFD' + digits(9), cancellationId: cancellation.id, bookingId: booking.id, pnr: booking.pnr, amount: pv.refund,
      method: refundTo === 'WALLET' ? 'E-Wallet (demo)' : `Original payment method (${booking.payment?.method || 'demo'})`,
      status: refundTo === 'WALLET' ? 'CREDITED' : 'INITIATED', demo: true,
      note: 'Simulated refund. No money is transferred. Actual refunds and timelines are determined by APSRTC.',
    });
    if (refundTo === 'WALLET' && pv.refund > 0) walletTxn(booking.userId, 'CREDIT', pv.refund, `Refund for ${booking.pnr}`, refund.id);
    const updated = db.update('bookings', booking.id, { passengers, status: allCancelled ? 'CANCELLED' : 'PARTIALLY_CANCELLED' });
    if (booking.userId) notify?.(booking.userId, 'Ticket cancelled', `${pv.passengerIdx.length} passenger(s) cancelled on ${booking.pnr}. Demo refund of Rs ${pv.refund} ${refund.status.toLowerCase()}.`, `/ticket/${booking.pnr}`);
    return { booking: updated, cancellation, refund, preview: pv };
  }

  return { legInfo, seatMap, takenSeats, createBooking, pay, wallet, walletTxn, cancellationPreview, cancel, validateDate };
}

export const publicBooking = (b, full = true) => {
  if (!b) return null;
  const { accessKey, ...rest } = b;
  return full ? rest : { pnr: b.pnr, status: b.status };
};
