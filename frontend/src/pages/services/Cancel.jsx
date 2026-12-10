import React, { useEffect, useState } from 'react';
import { api, useApi, useRouter, useToast, money, fmtDate, fmtDateTime, humanize, useTitle } from '../../lib/core.jsx';
import { I, Button, Badge, Notice, Empty, Input, PageHero, StatusBadge, Segmented, DemoTag, isMobile } from '../../components/ui.jsx';
import { DemoSamples } from './shared.jsx';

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

export default CancelPage;
