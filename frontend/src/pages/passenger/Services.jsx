import React, { useEffect, useMemo, useState } from 'react';
import { api, useApi, useRouter, useToast, Link, qs, money, dur, todayIST, fmtDate, fmtDateTime, humanize, useTitle } from '../../lib/core.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Input, Select, PageHero, StatusBadge, Segmented, DemoTag, Pager, isMobile } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/widgets.jsx';
import { MapView } from '../../components/MapView.jsx';

// =================== Ticket status ===================
export function TicketStatusPage() {
  useTitle('Ticket status');
  const { query } = useRouter();
  const [tab, setTab] = useState('ticket');
  const [f, setF] = useState({ pnr: query.pnr || '', mobile: '', txn: '', number: '', date: todayIST() });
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
function DemoSamples({ onPick }) {
  const [s, setS] = useState(null);
  useEffect(() => { api('/api/demo/showcase').then(setS).catch(() => {}); }, []);
  if (!s) return null;
  return (
    <div className="xs muted">
      <div className="bold" style={{ marginBottom: 4 }}>Demo samples (mobile {s.mobile}):</div>
      <div className="chip-row">{[['confirmed', 'Confirmed'], ['waitlist', 'Waiting list'], ['cancelled', 'Cancelled'], ['partial', 'Partial'], ['failed', 'Failed']].filter(([k]) => s[k]).map(([k, l]) => <button key={k} type="button" className="chip" style={{ cursor: 'pointer' }} onClick={() => onPick({ pnr: s[k], mobile: s.mobile })}>{l}</button>)}</div>
    </div>
  );
}

// =================== Cancel ===================
export function CancelPage() {
  useTitle('Cancel ticket');
  const { query } = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ pnr: query.pnr || '', mobile: '' });
  const [data, setData] = useState(null);
  const [sel, setSel] = useState([]);
  const [preview, setPreview] = useState(null);
  const [refundTo, setRefundTo] = useState('SOURCE');
  const [done, setDone] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const lookup = async (e) => {
    e?.preventDefault(); setErr(null); setDone(null); setPreview(null); setSel([]);
    if (isMobile(f.mobile)) return setErr({ message: 'Enter the registered 10-digit mobile number' });
    setBusy(true);
    try { setData(await api('/api/cancel/lookup', { method: 'POST', body: f })); } catch (e) { setErr(e); setData(null); } finally { setBusy(false); }
  };
  useEffect(() => {
    if (!sel.length || !data) { setPreview(null); return; }
    api('/api/cancel/preview', { method: 'POST', body: { ...f, passengerIds: sel } }).then(setPreview).catch((e) => setPreview({ error: e.message }));
  }, [sel]);
  const confirm = async () => {
    setBusy(true);
    try { const r = await api('/api/cancel/confirm', { method: 'POST', body: { ...f, passengerIds: sel, refundTo } }); setDone(r); toast('Cancellation recorded (demo)', 'ok'); const d = await api('/api/cancel/lookup', { method: 'POST', body: f }); setData(d); setSel([]); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const b = data?.booking;
  const rules = data?.rules;
  return (
    <>
      <PageHero title="Cancel Ticket & Refund Enquiry" subtitle="Cancel some or all passengers and see the refund calculated with the published cancellation slabs." crumbs={[{ label: 'Cancel Ticket' }]} tag={<DemoTag>Simulated</DemoTag>} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,360px) minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
        <div className="stack">
          <form className="card card-pad-lg stack" onSubmit={lookup}>
            <Input label="Ticket number / PNR" value={f.pnr} onChange={(e) => setF({ ...f, pnr: e.target.value.toUpperCase() })} placeholder="DM12345678" required />
            <Input label="Registered mobile number" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, '') })} required />
            <Button loading={busy}>Find booking</Button>
            <DemoSamples onPick={(s) => setF(s)} />
          </form>
          <CancellationRules />
        </div>
        <div className="stack">
          {err && <Notice tone="error" title="Not found">{err.message}</Notice>}
          {!b && !err && <div className="card"><Empty icon={I.LuUndo2} title="Find your booking">Enter your ticket number and mobile number.</Empty></div>}
          {b && (
            <div className="card">
              <div className="card-head"><h3>{b.pnr} · {b.legs[0].board.name} → {b.legs[0].alight.name}</h3><StatusBadge status={b.status} /></div>
              <div className="card-pad">
                {b.legs.map((L) => <div key={L.role} className="small mb"><Badge>{L.role}</Badge> <b>{fmtDate(L.date)}</b> {L.board.time} · {L.typeLabel} #{L.serviceNumber} · seats {L.seats.filter(Boolean).join(', ')}</div>)}
                <table className="table"><thead><tr><th></th><th>Passenger</th><th>Seat(s)</th><th>Status</th></tr></thead>
                  <tbody>{b.passengers.map((p, i) => (
                    <tr key={p.id}><td><input type="checkbox" aria-label={'Select ' + p.name} disabled={p.status === 'CANCELLED' || !['CONFIRMED', 'PARTIALLY_CANCELLED'].includes(b.status)} checked={sel.includes(p.id)} onChange={() => setSel((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} style={{ accentColor: 'var(--red)', width: 17, height: 17 }} /></td>
                      <td className="bold">{p.name}</td><td>{b.legs.map((L) => L.seats[i]).filter(Boolean).join(' / ')}</td><td><StatusBadge status={p.status} /></td></tr>
                  ))}</tbody></table>
                {preview?.error && <Notice tone="error" className="mt">{preview.error}</Notice>}
                {preview && !preview.error && (
                  <div className="card card-pad mt" style={{ background: 'var(--bg)' }}>
                    <h4>{preview.partial ? 'Partial cancellation' : 'Full cancellation'} — demo refund calculation</h4>
                    {preview.legs.map((l) => <div key={l.role} className="fare-lines"><div className="l"><span className="bold">{humanize(l.role)} · {l.allowed ? l.slab : l.reason}</span><span /></div>{l.allowed && <><div className="l"><span>Fare paid for {l.seats.length} seat(s)</span><span>{money(l.fare)}</span></div><div className="l neg" style={{ color: 'var(--red)' }}><span>Cancellation charge ({l.deductionPct}%)</span><span>−{money(l.deduction)}</span></div></>}</div>)}
                    <div className="fare-lines"><div className="l"><span className="muted">Non-refundable reservation fee</span><span className="muted">{money(preview.nonRefundable)}</span></div><div className="l total"><span>Estimated refund (demo)</span><span>{money(preview.refund)}</span></div></div>
                    <div className="row wrap mt"><span className="small bold">Refund to:</span><Segmented value={refundTo} onChange={setRefundTo} options={[{ value: 'SOURCE', label: 'Original payment method' }, ...(b.userId ? [{ value: 'WALLET', label: 'e-Wallet (instant, demo)' }] : [])]} /></div>
                    <Button variant="primary" className="mt" loading={busy} onClick={confirm}>Confirm cancellation of {sel.length} passenger{sel.length > 1 ? 's' : ''}</Button>
                    <p className="xs muted mt">{rules?.source}</p>
                  </div>
                )}
              </div>
            </div>
          )}
          {done && <Notice tone="ok" title={`Cancelled · refund ${done.refund.id}`}>Refund of {money(done.refund.amount)} — {humanize(done.refund.status)} to {done.refund.method}. {done.refund.note}</Notice>}
          {data?.refunds?.length > 0 && (
            <div className="card"><div className="card-head"><h3>Refund status</h3></div>
              <table className="table"><thead><tr><th>Refund ID</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead><tbody>{data.refunds.map((r) => <tr key={r.id}><td className="mono">{r.id}</td><td>{money(r.amount)}</td><td className="small">{r.method}</td><td><StatusBadge status={r.status} /></td><td className="small">{fmtDateTime(r.createdAt)}</td></tr>)}</tbody></table>
              <div className="card-pad xs muted">Simulated refunds. No processing time is guaranteed; actual refunds are determined by APSRTC.</div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
export function CancellationRules() {
  const { data } = useApi('/api/settings/public');
  const c = data?.cancellation;
  if (!c) return null;
  return (
    <div className="card card-pad-lg">
      <h4>Published cancellation slabs</h4>
      <table className="table" style={{ fontSize: 13 }}><tbody>{c.slabs.map((s) => <tr key={s.label}><td>{s.label}</td><td className="right bold">{s.pct ? s.pct + '% of fare' : 'Charges only'}</td></tr>)}<tr><td>Less than {c.noCancellationWithinHours} hour before departure</td><td className="right bold">Not allowed online</td></tr></tbody></table>
      <p className="xs muted mt">{c.nonRefundable} {c.source}</p>
    </div>
  );
}

// =================== Track ===================
export function TrackPage() {
  useTitle('Track service');
  const { query, navigate } = useRouter();
  const [number, setNumber] = useState('');
  const [found, setFound] = useState(null);
  const [route, setRoute] = useState({ from: '', to: '' });
  const [err, setErr] = useState(null);
  const id = query.service;
  const find = async (e) => {
    e.preventDefault(); setErr(null);
    try { const l = await api('/api/track/find?number=' + encodeURIComponent(number.trim())); if (!l.length) setErr('No service with that number in the dataset'); else if (l.length === 1) navigate('/track?service=' + encodeURIComponent(l[0].id)); else setFound(l); } catch (e) { setErr(e.message); }
  };
  return (
    <>
      <PageHero title="Track Service" subtitle="Follow a service along its route. Positions are simulated from the published timetable." crumbs={[{ label: 'Track Service' }]} tag={<DemoTag>Simulated location</DemoTag>} />
      <div className="container page-body stack-lg">
        <div className="grid g3">
          <form className="card card-pad-lg stack" onSubmit={find}><h3><I.LuHash size={17} /> By service number</h3><Input label="Service number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="e.g. 6557, 9290/2" required /><Button>Track</Button>{err && <div className="field-error">{err}</div>}</form>
          <form className="card card-pad-lg stack" onSubmit={(e) => { e.preventDefault(); navigate('/timetable?' + qs({ from: route.from, to: route.to })); }}><h3><I.LuRoute size={17} /> By route</h3><PlaceInput label="From" value={route.from} onChange={(v) => setRoute((r) => ({ ...r, from: v }))} /><PlaceInput label="To" value={route.to} onChange={(v) => setRoute((r) => ({ ...r, to: v }))} icon="to" /><Button variant="outline">Find services</Button></form>
          <div className="card card-pad-lg stack"><h3><I.LuCalendarDays size={17} /> Timetables</h3><p className="small muted">Browse city service and all-services timetables, then choose "Track" on any service.</p><ButtonLink to="/timetable?kind=city" variant="outline">City services timetable</ButtonLink><ButtonLink to="/timetable?kind=long" variant="outline">All long-distance services</ButtonLink></div>
        </div>
        {found && !id && <div className="card"><div className="card-head"><h3>Several services use this number</h3></div><div className="card-pad stack">{found.map((s) => <button key={s.id} className="card card-pad hover-lift row between" style={{ cursor: 'pointer', textAlign: 'left' }} onClick={() => navigate('/track?service=' + encodeURIComponent(s.id))}><span><b>{s.origin} → {s.destination}</b><div className="small muted">{s.typeLabel} · {s.start}–{s.end}</div></span><I.LuChevronRight /></button>)}</div></div>}
        {id ? <TrackDetail id={id} /> : <div className="card"><Empty icon={I.LuNavigation} title="Choose a service to track">Try service number <b>6557</b>, or pick one from the timetable.</Empty></div>}
      </div>
    </>
  );
}
function TrackDetail({ id }) {
  const [at, setAt] = useState(null); // simulation minute override
  const [tick, setTick] = useState(0);
  const { data, error } = useApi(`/api/track/service/${encodeURIComponent(id)}?` + qs({ at, t: tick }), [tick]);
  useEffect(() => { if (at != null) return; const t = setInterval(() => setTick((x) => x + 1), 30000); return () => clearInterval(t); }, [at]);
  const stops = useMemo(() => data?.stops || [], [data?.id]);
  if (error) return <Notice tone="error">{error.message}</Notice>;
  if (!data) return <Spinner label="Loading route…" />;
  const sim = data.sim;
  const minToStr = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
  const start = stops[0]?.min, end = stops.at(-1)?.min;
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 20, alignItems: 'start' }}>
      <div className="stack">
        <div className="card card-pad row wrap between">
          <div><h3 className="mb0">Service {data.number} · {data.typeLabel}</h3><div className="small muted">{data.origin} {data.start} → {data.destination} {data.end} · {data.stopCount} stops · ~{data.distanceKm} km · {data.depot} depot</div></div>
          <Badge tone={sim.status === 'running' ? 'green' : sim.status === 'scheduled' ? 'blue' : 'gray'}>{sim.status === 'running' ? `Running (simulated) · ${sim.progressPct}%` : sim.status === 'scheduled' ? `Departs in ${dur(sim.minutesToDeparture)}` : 'Completed for today'}</Badge>
        </div>
        <MapView shape={data.shape} stops={stops} bus={sim.status !== 'scheduled' ? { lat: sim.lat, lon: sim.lon } : null} nextSeq={sim.nextStopSeq} lastSeq={sim.lastStopSeq} banner={data.label} />
        <div className="card card-pad">
          <div className="row between wrap"><b className="small"><I.LuPlay size={14} /> Demo playback — simulate time of day</b><span className="mono bold">{at == null ? 'Now (IST)' : minToStr(at)}</span></div>
          <input type="range" min={start} max={end} step="1" value={at ?? Math.min(Math.max(sim.simulationMinute + (sim.simulationMinute < start % 1440 && end > 1440 ? 1440 : 0), start), end)} onChange={(e) => setAt(+e.target.value)} style={{ width: '100%', accentColor: 'var(--red)' }} aria-label="Simulation time" />
          <div className="row between xs muted"><span>{data.start} departure</span>{at != null && <button className="link-btn" onClick={() => setAt(null)}>Reset to now</button>}<span>{data.end} arrival</span></div>
        </div>
        <Notice tone="warn" title="DEMO TRACKING – SIMULATED LOCATION">{data.note} Live GPS tracking needs an authorised APSRTC data feed.</Notice>
      </div>
      <div className="card">
        <div className="card-head"><h3>Stops & expected times</h3><span className="xs muted">Timetable</span></div>
        <div className="stop-list card-pad" style={{ paddingTop: 6 }}>
          {stops.map((s) => {
            const cls = sim.lastStopSeq != null && s.seq <= sim.lastStopSeq ? 'passed' : s.seq === sim.nextStopSeq ? 'next' : '';
            return (
              <div key={s.seq} className={'stop-item ' + cls}>
                <span className="pin" />
                <div><div className={s.seq === sim.nextStopSeq ? 'bold' : ''}>{s.name}</div>{s.typicalDelayMin != null && Math.abs(s.typicalDelayMin) >= 3 && <div className="xs muted">usually {Math.abs(s.typicalDelayMin)} min {s.typicalDelayMin > 0 ? 'late' : 'early'}</div>}</div>
                <div className="right"><div className="mono bold small">{s.time}</div><div className="xs muted">{s.km} km</div></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// =================== Timetable ===================
export function TimetablePage() {
  useTitle('Timetable');
  const { query, navigate } = useRouter();
  const [f, setF] = useState({ kind: query.kind || 'long', from: query.from || '', to: query.to || '', type: '', after: '', before: '', q: '' });
  const [applied, setApplied] = useState(f);
  const [page, setPage] = useState(1);
  const { data, loading, error } = useApi('/api/timetable?' + qs({ ...applied, page, pageSize: 25 }));
  const [view, setView] = useState(null);
  useEffect(() => { setPage(1); }, [applied]);
  const apply = (e) => { e?.preventDefault(); setApplied({ ...f }); };
  return (
    <>
      <PageHero title="TimeTable" subtitle="City services and long-distance services from the network dataset. Search by origin, destination, category and departure time." crumbs={[{ label: 'TimeTable' }]} />
      <div className="container page-body stack">
        <Notice title="Sample vs verified schedules">Timings come from a community GTFS dataset (reclaim.city, ODbL) derived from the public APSRTC Live Track app — not an official APSRTC timetable. Integration with APSRTC's own timetable/tracking service requires authorisation.</Notice>
        <form className="card card-pad-lg" onSubmit={apply}>
          <div className="row between wrap mb"><Segmented value={f.kind} onChange={(k) => { setF({ ...f, kind: k }); setApplied({ ...f, kind: k }); }} options={[{ value: 'long', label: 'Long-distance' }, { value: 'city', label: 'City services' }, { value: 'all', label: 'All services' }]} /><span className="small muted">{data ? `${data.total.toLocaleString('en-IN')} services` : ''}</span></div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, alignItems: 'end' }}>
            <PlaceInput label="Origin / boarding" value={f.from} onChange={(v) => setF((x) => ({ ...x, from: v }))} />
            <PlaceInput label="Destination" value={f.to} onChange={(v) => setF((x) => ({ ...x, to: v }))} icon="to" />
            <Select label="Category" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} placeholder="All categories" options={(data?.types || []).map((t) => ({ value: t, label: humanize(t) }))} />
            <Input label="Departs after" type="time" value={f.after} onChange={(e) => setF({ ...f, after: e.target.value })} />
            <Input label="Departs before" type="time" value={f.before} onChange={(e) => setF({ ...f, before: e.target.value })} />
            <Input label="Service no. / text" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="e.g. 6557" />
            <Button><I.LuSearch size={16} /> Search</Button>
          </div>
        </form>
        <div className="card">
          {error && <div className="card-pad"><Notice tone="error">{error.message}</Notice></div>}
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Service</th><th>Category</th><th>Boarding</th><th>Departs</th><th>Alighting</th><th>Arrives</th><th>Travel</th><th>Route (full)</th><th /></tr></thead>
              <tbody>
                {loading && !data && <tr><td colSpan={9}><Spinner /></td></tr>}
                {data?.items.map((s) => (
                  <tr key={s.id + s.board} className="clickable" onClick={() => setView(s.id)}>
                    <td className="mono bold">{s.number}</td><td><Badge tone={s.city ? 'gold' : 'gray'}>{s.typeLabel}</Badge></td>
                    <td>{s.board}</td><td className="bold">{s.depart}</td><td>{s.alight}</td><td className="bold">{s.arrive}</td><td className="small">{dur(s.travelMin)}</td>
                    <td className="small muted">{s.origin} → {s.destination}</td>
                    <td><Link to={`/track?service=${encodeURIComponent(s.id)}`} onClick={(e) => e.stopPropagation()} className="small">Track</Link></td>
                  </tr>
                ))}
                {data && !data.items.length && <tr><td colSpan={9}><Empty title="No services found">Try a different origin or remove filters.</Empty></td></tr>}
              </tbody>
            </table>
          </div>
          {data && <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
        </div>
      </div>
      {view && <ServiceStopsModal id={view} onClose={() => setView(null)} />}
    </>
  );
}
function ServiceStopsModal({ id, onClose }) {
  const { data } = useApi('/api/track/service/' + encodeURIComponent(id));
  const { navigate } = useRouter();
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal"><div className="modal-head"><h3>{data ? `Service ${data.number} · ${data.typeLabel}` : 'Loading…'}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><I.LuX size={18} /></button></div>
        <div className="modal-body">{!data ? <Spinner /> : <>
          <p className="small muted">{data.origin} → {data.destination} · {data.stopCount} stops · ~{data.distanceKm} km · {data.route?.desc}</p>
          <table className="table"><thead><tr><th>#</th><th>Stop</th><th>Time</th><th>Km</th></tr></thead><tbody>{data.stops.map((s) => <tr key={s.seq}><td className="muted">{s.seq + 1}</td><td>{s.name}</td><td className="mono bold">{s.time}</td><td className="muted">{s.km}</td></tr>)}</tbody></table>
        </>}</div>
        <div className="modal-foot"><Button variant="outline" onClick={onClose}>Close</Button><Button onClick={() => navigate('/track?service=' + encodeURIComponent(id))}>Track (simulated)</Button></div>
      </div>
    </div>
  );
}
