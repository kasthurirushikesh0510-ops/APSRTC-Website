import React, { useState } from 'react';
import { api, useRouter, qs, money, fmtDate, fmtDateTime, humanize, useTitle } from '../../lib/core.jsx';
import { I, Button, ButtonLink, Badge, Notice, Empty, Input, PageHero, StatusBadge, Segmented, isMobile } from '../../components/ui.jsx';
import { DemoSamples } from './shared.jsx';

export function TicketStatusPage() {
  useTitle('Ticket status');
  const { query } = useRouter();
  const [tab, setTab] = useState('ticket');
  const [f, setF] = useState({ pnr: query.pnr || '', mobile: '', txn: '', number: '', date: '' });
  const [res, setRes] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (e) => {
    e.preventDefault(); setErr(null); setRes(null);
    if (tab !== 'service' && isMobile(f.mobile)) return setErr({ message: 'Enter the registered 10-digit mobile number' });
    setBusy(true);
    try {
      const url = tab === 'ticket' ? '/api/status/ticket?' + qs({ pnr: f.pnr.trim(), mobile: f.mobile }) : tab === 'txn' ? '/api/status/transaction?' + qs({ txn: f.txn.trim(), mobile: f.mobile }) : '/api/status/service?' + qs({ number: f.number.trim(), date: f.date });
      setRes({ tab, data: await api(url) });
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHero title="Ticket Status" subtitle="Ticket enquiry, transaction status and service status." crumbs={[{ label: 'Ticket Status' }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,380px) minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
        <form className="card card-pad-lg stack" onSubmit={run}>
          <Segmented value={tab} onChange={(t) => { setTab(t); setRes(null); setErr(null); }} options={[{ value: 'ticket', label: 'Ticket' }, { value: 'txn', label: 'Transaction' }, { value: 'service', label: 'Service' }]} />
          {tab === 'ticket' && <Input label="Ticket number / PNR (booking reference)" value={f.pnr} onChange={(e) => setF({ ...f, pnr: e.target.value.toUpperCase() })} placeholder="e.g. DM12345678" required />}
          {tab === 'txn' && <Input label="Transaction ID" value={f.txn} onChange={(e) => setF({ ...f, txn: e.target.value.toUpperCase() })} placeholder="e.g. TXN1234567890" required />}
          {tab !== 'service' && <Input label="Registered mobile number" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, '') })} required />}
          {tab === 'service' && <><Input label="Service number" value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} placeholder="e.g. 6557" required /><Input label="Date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></>}
          <Button loading={busy}><I.LuSearch size={16} /> Check status</Button>
          <DemoSamples onPick={(s) => { setTab('ticket'); setF({ ...f, pnr: s.pnr, mobile: s.mobile }); }} />
        </form>
        <div>
          {err && <div className="card card-pad-lg center"><I.LuCircleX size={44} color="var(--red)" /><h3 className="mt">Invalid enquiry</h3><p className="muted">{err.message}</p></div>}
          {!err && !res && <div className="card"><Empty icon={I.LuTicket} title="Enter your details">Ticket, transaction, and service status results appear here.</Empty></div>}
          {res?.tab === 'ticket' && <TicketResult d={res.data} />}
          {res?.tab === 'txn' && <div className="card card-pad-lg"><div className="row between"><h3>Transaction {res.data.txnId}</h3><StatusBadge status={res.data.status} /></div><dl className="kv mt"><dt>Amount</dt><dd>{money(res.data.amount)}</dd><dt>Method</dt><dd>{res.data.method}</dd><dt>Booking</dt><dd>{res.data.pnr} · {humanize(res.data.bookingStatus)}</dd><dt>Time</dt><dd>{fmtDateTime(res.data.at)}</dd>{res.data.failureReason && <><dt>Reason</dt><dd>{res.data.failureReason}</dd></>}</dl><Notice className="mt">Simulated transaction record.</Notice></div>}
          {res?.tab === 'service' && <div className="stack">{res.data.map((s) => <div key={s.id} className="card card-pad-lg"><div className="row between wrap"><h3 className="mb0">Service {s.number} · {s.typeLabel}</h3><Badge tone={s.alert ? 'amber' : 'green'}>{s.status}</Badge></div><p className="muted mt">{s.origin} {s.start} → {s.destination} {s.end} · {s.stopCount} stops</p>{s.alert && <Notice tone="warn">{s.alert}</Notice>}{s.sim && <p className="small">Simulated position: <b>{humanize(s.sim.status)}</b>{s.sim.status === 'running' && ` · ${s.sim.progressPct}% of route`}</p>}<ButtonLink size="sm" variant="outline" to={`/track?service=${encodeURIComponent(s.id)}`}>Track (simulated)</ButtonLink></div>)}</div>}
        </div>
      </div>
    </>
  );
}

function TicketResult({ d }) {
  const icon = { CONFIRMED: [I.LuCircleCheck, 'var(--green)'], WAITLIST: [I.LuClock, 'var(--amber)'], CANCELLED: [I.LuCircleX, 'var(--red)'], PARTIALLY_CANCELLED: [I.LuCircleDot, 'var(--amber)'], PAYMENT_FAILED: [I.LuTriangleAlert, 'var(--red)'] }[d.status] || [I.LuInfo, 'var(--navy)'];
  const Ico = icon[0];
  const title = { CONFIRMED: 'Confirmed', WAITLIST: `Waiting list${d.waitlistPosition ? ' · WL ' + d.waitlistPosition : ''}`, CANCELLED: 'Cancelled', PARTIALLY_CANCELLED: 'Partially cancelled', PAYMENT_FAILED: 'Failed transaction', PENDING_PAYMENT: 'Payment pending', EXPIRED: 'Expired' }[d.status];
  return (
    <div className="card card-pad-lg fade-in">
      <div className="row between wrap"><div className="status-pill" style={{ color: icon[1] }}><Ico size={28} />{title}</div><span className="mono bold">{d.pnr}</span></div>
      {d.status === 'PAYMENT_FAILED' && <Notice tone="error" className="mt">Payment did not complete, so no ticket was issued. Transaction {d.payment?.txnId}. Any amount debited in a real system would be auto-reversed by the bank — this record is simulated.</Notice>}
      {d.status === 'WAITLIST' && <Notice tone="warn" className="mt">Seats are not yet allotted. Sample waiting-list ticket for demonstration.</Notice>}
      {d.legs.map((L) => (
        <div key={L.role} className="leg-block mt">
          <div className="row between"><Badge>{L.role === 'return' ? 'Return' : 'Onward'}</Badge><span className="small muted">{fmtDate(L.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
          <div className="bold mt" style={{ color: 'var(--navy)', marginTop: 8 }}>{L.board.time} {L.board.name} → {L.alight.time} {L.alight.name}</div>
          <div className="small muted">{L.typeLabel} · Service {L.serviceNumber} · Seats {L.seats.filter(Boolean).join(', ') || 'not allotted'}</div>
        </div>
      ))}
      <table className="table mt"><thead><tr><th>Passenger</th><th>Age</th><th>Status</th></tr></thead><tbody>{d.passengers.map((p, i) => <tr key={i}><td>{p.name}{p.senior && <> <Badge tone="gold">Senior citizen</Badge></>}{p.fareType === 'CHILD' && <> <Badge tone="blue">Child fare</Badge></>}</td><td>{p.age}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody></table>
      {d.infants?.length > 0 && <p className="small mt">Children under 5 (free, no seat): {d.infants.map((c) => `${c.name} (${c.age})`).join(', ')}</p>}
      <div className="row wrap mt">{['CONFIRMED', 'PARTIALLY_CANCELLED'].includes(d.status) && <><ButtonLink size="sm" to={`/cancel?pnr=${d.pnr}`} variant="outline">Cancel</ButtonLink></>}<span className="xs muted">Booked {fmtDateTime(d.bookedAt)} · demo record</span></div>
    </div>
  );
}

export default TicketStatusPage;
