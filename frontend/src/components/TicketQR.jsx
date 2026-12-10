import React from 'react';
import { money } from '../lib/core.jsx';
import { useLang } from '../lib/i18n.jsx';
import { qrSvgPath } from '../lib/qr.js';
import { Badge, StatusBadge } from './ui.jsx';
import { BrandMark } from './Art.jsx';

// ---------- QR ----------

export function QR({ text, size = 168 }) {
  const { t } = useLang();
  const { d, view } = qrSvgPath(text);
  return <svg width={size} height={size} viewBox={`0 0 ${view} ${view}`} role="img" aria-label={t('qrCodeAria')} shapeRendering="crispEdges" style={{ background: '#fff' }}><path d={d} fill="#4A1C07" /></svg>;
}

// ---------- ticket ----------

export function Ticket({ b }) {
  const { t, tx, tp, tfmtDate } = useLang();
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
      <div className="watermark">{t('demo').toUpperCase()}</div>

      <div className="ticket-head">
        <div className="row" style={{ gap: 12 }}>
          <BrandMark size={36} onDark />
          <div><h2>{t('eticketTitle')}</h2><div className="small" style={{ color: '#FFE0C2' }}>{t('elecReservation')} · {b.tripType === 'ROUND_TRIP' ? t('roundTrip') : t('oneWay')}</div></div>
        </div>
        <div className="right"><div className="xs" style={{ color: '#FFE0C2' }}>{t('pnrRef')}</div><div className="mono bold" style={{ fontSize: 22 }}>{b.pnr}</div></div>
      </div>

      <div className="ticket-demo">
        {t('demoNotValid')}
      </div>

      <div className="ticket-body">
        <div className="ticket-main">

          <div className="row between wrap mb">
            <StatusBadge status={b.status} />

            <span className="small muted">
              {t('ticketNo')}{' '}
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
                    ? t('returnJourney')
                    : t('onwardJourney')}
                </span>

                <span className="small muted">
                  {tfmtDate(L.date, {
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
                  <div className="p">{tp(L.board.name)}</div>
                </div>

                <div className="mid">
                  {tx(L.typeLabel)}
                  <div className="bar" />
                  {t('serviceWord')} {L.serviceNumber}
                </div>

                <div className="right">
                  <div className="t">{L.alight.time}</div>
                  <div className="p">{tp(L.alight.name)}</div>
                </div>
              </div>
              <div className="row wrap small mt" style={{ gap: 18 }}>
                <span><span className="muted">{t('seatsWord')}</span> <b>{L.seats.map((s, i) => b.passengers[i]?.status === 'CANCELLED' ? null : s + ((L.ladiesSeats || []).includes(s) ? ' ♀' : '')).filter(Boolean).join(', ') || '—'}</b>{(L.ladiesSeats || []).length > 0 && <span className="xs muted"> {t('ladiesSeatParen')}</span>}</span>
                <span><span className="muted">{t('routeWord')}</span> <b>{tp(L.origin)} → {tp(L.destination)}</b></span>
                <span><span className="muted">{t('distanceWord')}</span> <b>~{L.distanceKm} km</b></span>
              </div>
            </div>
          ))}

          <table className="table" style={{ fontSize: 13.5 }}>
            <thead><tr><th>{t('passengerCol')}</th><th>{t('ageCol')}</th><th>{t('genderCol')}</th><th>{t('seatCol')}</th><th>{t('statusCol')}</th></tr></thead>
            <tbody>{b.passengers.map((p, i) => <tr key={p.id}><td className="bold">{p.name}{(p.senior ?? p.age >= 60) && <> <Badge tone="gold">{t('seniorCitizen')}</Badge></>}{p.fareType === 'CHILD' && <> <Badge tone="blue">{t('childFare')}</Badge></>}{p.idVerified && <> <Badge tone="green">{t('verified')}</Badge></>}</td><td>{p.age}</td><td>{{ F: t('female'), M: t('male'), O: t('otherGender') }[p.gender]}</td><td className="mono">{b.legs.map((L) => L.seats[i] ? L.seats[i] + ((L.ladiesSeats || []).includes(L.seats[i]) ? ' ♀' : '') : '—').join(' / ')}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
          </table>
          {b.infants?.length > 0 && <div className="small mt"><b>{t('childrenUnder5Free')}</b> {b.infants.map((c) => `${c.name} (${c.age})`).join(', ')}</div>}
        </div>

        <div className="ticket-side">
          <div className="qr">
            <QR text={payload} />
          </div>

          <div className="xs muted mt">
            {t('qrDemoOnly')}
          </div>

          <hr className="divider" />

          <div className="xs muted">
            {t('amountPaidDemo')}
          </div>

          <div className="price">
            {money(b.fare.total)}
          </div>

          <div className="xs muted">
            {b.payment?.method
              ? t('viaMethod', { m: b.payment.method })
              : ''}

            {b.fare.discountApplied
              ? ` · ${t('returnDiscountApplied')}`
              : ''}
          </div>

          <div className="xs muted mt">
            {t('activePassengers', { n: active.length })}
          </div>

          <div
            className="xs mt"
            style={{ color: 'var(--red)', fontWeight: 700 }}
          >
            {t('notValidTravel')}
          </div>
        </div>
      </div>
    </div>
  );
}
