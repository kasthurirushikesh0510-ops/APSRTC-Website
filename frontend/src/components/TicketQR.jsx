import React from 'react';
import { money, fmtDate } from '../lib/core.jsx';
import { qrSvgPath } from '../lib/qr.js';
import { Badge, StatusBadge } from './ui.jsx';
import { BrandMark } from './Art.jsx';

// ---------- QR ----------

export function QR({ text, size = 168 }) {
  const { d, view } = qrSvgPath(text);
  return <svg width={size} height={size} viewBox={`0 0 ${view} ${view}`} role="img" aria-label="QR code" shapeRendering="crispEdges" style={{ background: '#fff' }}><path d={d} fill="#4A1C07" /></svg>;
}

// ---------- ticket ----------

export function Ticket({ b }) {
  const payload =
    `APSRTC-ETICKET|PNR:${b.pnr}|TKT:${b.ticket?.number || '-'}|` +
    b.legs.map((L) =>
      `${L.serviceNumber}@${L.date} ${L.board.time} ${L.board.name}>${L.alight.name} S:${L.seats.join(',')}`
    ).join('|');

  const active = b.passengers.filter(
    (p) => p.status !== 'CANCELLED'
  );

  return (
    <div className="ticket">
      <div className="watermark">DEMO</div>

      <div className="ticket-head">
        <div className="row" style={{ gap: 12 }}>
          <BrandMark size={36} onDark />
          <div><h2>APSRTC e-Ticket</h2><div className="small" style={{ color: '#FFE0C2' }}>Electronic Reservation · {b.tripType === 'ROUND_TRIP' ? 'Round trip' : 'One way'}</div></div>
        </div>
        <div className="right"><div className="xs" style={{ color: '#FFE0C2' }}>PNR / Booking reference</div><div className="mono bold" style={{ fontSize: 22 }}>{b.pnr}</div></div>
      </div>

      <div className="ticket-demo">
        DEMO ONLY – NOT VALID FOR TRAVEL
      </div>

      <div className="ticket-body">
        <div className="ticket-main">

          <div className="row between wrap mb">
            <StatusBadge status={b.status} />

            <span className="small muted">
              Ticket no.{' '}
              <b className="mono">
                {b.ticket?.number || '—'}
              </b>
            </span>
          </div>

          {b.legs.map((L) => (
            <div className="leg-block" key={L.role}>

              <div className="row between wrap">
                <span className="badge">
                  {L.role === 'return'
                    ? 'Return journey'
                    : 'Onward journey'}
                </span>

                <span className="small muted">
                  {fmtDate(L.date, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                </span>
              </div>

              <div className="timeline mt">
                <div>
                  <div className="t">{L.board.time}</div>
                  <div className="p">{L.board.name}</div>
                </div>

                <div className="mid">
                  {L.typeLabel}
                  <div className="bar" />
                  Service {L.serviceNumber}
                </div>

                <div className="right">
                  <div className="t">{L.alight.time}</div>
                  <div className="p">{L.alight.name}</div>
                </div>
              </div>
              <div className="row wrap small mt" style={{ gap: 18 }}>
                <span><span className="muted">Seats</span> <b>{L.seats.map((s, i) => b.passengers[i]?.status === 'CANCELLED' ? null : s + ((L.ladiesSeats || []).includes(s) ? ' ♀' : '')).filter(Boolean).join(', ') || '—'}</b>{(L.ladiesSeats || []).length > 0 && <span className="xs muted"> (♀ ladies seat)</span>}</span>
                <span><span className="muted">Route</span> <b>{L.origin} → {L.destination}</b></span>
                <span><span className="muted">Distance</span> <b>~{L.distanceKm} km</b></span>
              </div>
            </div>
          ))}

          <table className="table" style={{ fontSize: 13.5 }}>
            <thead><tr><th>Passenger</th><th>Age</th><th>Gender</th><th>Seat</th><th>Status</th></tr></thead>
            <tbody>{b.passengers.map((p, i) => <tr key={p.id}><td className="bold">{p.name}{(p.senior ?? p.age >= 60) && <> <Badge tone="gold">Senior citizen</Badge></>}{p.fareType === 'CHILD' && <> <Badge tone="blue">Child fare</Badge></>}</td><td>{p.age}</td><td>{{ F: 'Female', M: 'Male', O: 'Other' }[p.gender]}</td><td className="mono">{b.legs.map((L) => L.seats[i] ? L.seats[i] + ((L.ladiesSeats || []).includes(L.seats[i]) ? ' ♀' : '') : '—').join(' / ')}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
          </table>
          {b.infants?.length > 0 && <div className="small mt"><b>Children under 5 (free, no seat):</b> {b.infants.map((c) => `${c.name} (${c.age})`).join(', ')}</div>}
        </div>

        <div className="ticket-side">
          <div className="qr">
            <QR text={payload} />
          </div>

          <div className="xs muted mt">
            QR encodes demo booking data only
          </div>

          <hr className="divider" />

          <div className="xs muted">
            Amount paid (demo)
          </div>

          <div className="price">
            {money(b.fare.total)}
          </div>

          <div className="xs muted">
            {b.payment?.method
              ? `via ${b.payment.method}`
              : ''}

            {b.fare.discountApplied
              ? ' · return discount applied'
              : ''}
          </div>

          <div className="xs muted mt">
            {active.length} active passenger(s)
          </div>

          <div
            className="xs mt"
            style={{ color: 'var(--red)', fontWeight: 700 }}
          >
            Not valid for travel
          </div>
        </div>
      </div>
    </div>
  );
}
