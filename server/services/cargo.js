import { digits } from '../lib/util.js';

export const CARGO_STATUSES = [
  { code: 'BOOKED', label: 'Booked' },
  { code: 'RECEIVED_AT_ORIGIN', label: 'Received at origin counter' },
  { code: 'DISPATCHED', label: 'Dispatched' },
  { code: 'IN_TRANSIT', label: 'In transit' },
  { code: 'ARRIVED_AT_DESTINATION', label: 'Arrived at destination' },
  { code: 'OUT_FOR_DELIVERY', label: 'Ready for pickup / out for delivery' },
  { code: 'DELIVERED', label: 'Delivered' },
  { code: 'CANCELLED', label: 'Cancelled' },
];
export const statusLabel = (c) => CARGO_STATUSES.find((s) => s.code === c)?.label || c;

export function newAWB(db) {
  let a;
  do { a = '9' + digits(11); } while (db.findOne('shipments', (s) => s.awb === a));
  return a;
}

// Public tracking view: no names, phone numbers or addresses
export function publicShipment(s) {
  if (!s) return null;
  return {
    awb: s.awb, status: s.status, statusLabel: statusLabel(s.status), origin: s.origin, destination: s.destination,
    bookedAt: s.createdAt, packages: s.packages?.reduce((a, p) => a + (+p.quantity || 1), 0), chargeableKg: s.quote?.chargeableKg,
    dispatch: s.dispatch || null, expectedBy: s.expectedBy || null,
    events: (s.events || []).map((e) => ({ ...e, label: statusLabel(e.status) })), simulated: true,
  };
}
