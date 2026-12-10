import React, { useEffect, useState } from 'react';
import { api, useApi, useRouter, useToast, money, humanize, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, Badge, Notice, Empty, Input, PageHero, StatusBadge, Segmented, DemoTag, isMobile } from '../../components/ui.jsx';
import { DemoSamples } from './shared.jsx';

export function CancelPage() {
  const { t, tx, tp, tfmtDate, tfmtDateTime } = useLang();
  useTitle(t('cancel'));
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
    if (isMobile(f.mobile)) return setErr({ message: t('validMobile') });
    setBusy(true);
    try { setData(await api('/api/cancel/lookup', { method: 'POST', body: f })); } catch (e) { setErr(e); setData(null); } finally { setBusy(false); }
  };
  useEffect(() => {
    if (!sel.length || !data) { setPreview(null); return; }
    api('/api/cancel/preview', { method: 'POST', body: { ...f, passengerIds: sel } }).then(setPreview).catch((e) => setPreview({ error: e.message }));
  }, [sel]);
  const confirm = async () => {
    setBusy(true);
    try { const r = await api('/api/cancel/confirm', { method: 'POST', body: { ...f, passengerIds: sel, refundTo } }); setDone(r); toast(tx('Cancelled'), 'ok'); const d = await api('/api/cancel/lookup', { method: 'POST', body: f }); setData(d); setSel([]); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const b = data?.booking;
  const rules = data?.rules;
  return (
    <>
      <PageHero title={t('cancelHeroTitle')} subtitle={t('cancelHeroSub')} crumbs={[{ label: t('cancel') }]} tag={<DemoTag>{t('simulated')}</DemoTag>} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,360px) minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
        <div className="stack">
          <form className="card card-pad-lg stack" onSubmit={lookup}>
            <Input label={t('pnrLabel')} value={f.pnr} onChange={(e) => setF({ ...f, pnr: e.target.value.toUpperCase() })} placeholder="DM12345678" required />
            <Input label={t('regMobileLabel')} inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, '') })} required />
            <Button loading={busy}>{t('findBooking')}</Button>
            <DemoSamples onPick={(s) => setF(s)} />
          </form>
          <CancellationRules />
        </div>
        <div className="stack">
          {err && <Notice tone="error" title={t('notFound')}>{err.message}</Notice>}
          {!b && !err && <div className="card"><Empty icon={I.LuUndo2} title={t('findYourBooking')}>{t('findBookingHint')}</Empty></div>}
          {b && (
            <div className="card">
              <div className="card-head"><h3>{b.pnr} · {tp(b.legs[0].board.name)} → {tp(b.legs[0].alight.name)}</h3><StatusBadge status={b.status} /></div>
              <div className="card-pad">
                {b.legs.map((L) => <div key={L.role} className="small mb"><Badge>{L.role === 'return' ? t('returnJourney') : t('onwardJourney')}</Badge> <b>{tfmtDate(L.date)}</b> {L.board.time} · {tx(L.typeLabel)} #{L.serviceNumber} · {t('seatsLower')} {L.seats.filter(Boolean).join(', ')}</div>)}
                <table className="table"><thead><tr><th></th><th>{t('passengerCol')}</th><th>{t('seatCol')}</th><th>{t('statusCol')}</th></tr></thead>
                  <tbody>{b.passengers.map((p, i) => (
                    <tr key={p.id}><td><input type="checkbox" aria-label={p.name} disabled={p.status === 'CANCELLED' || !['CONFIRMED', 'PARTIALLY_CANCELLED'].includes(b.status)} checked={sel.includes(p.id)} onChange={() => setSel((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))} style={{ accentColor: 'var(--red)', width: 17, height: 17 }} /></td>
                      <td className="bold">{p.name}</td><td>{b.legs.map((L) => L.seats[i]).filter(Boolean).join(' / ')}</td><td><StatusBadge status={p.status} /></td></tr>
                  ))}</tbody></table>
                {preview?.error && <Notice tone="error" className="mt">{preview.error}</Notice>}
                {preview && !preview.error && (
                  <div className="card card-pad mt" style={{ background: 'var(--bg)' }}>
                    <h4>{preview.partial ? tx('Partially cancelled') : tx('Cancelled')} — {t('demo')}</h4>
                    {preview.legs.map((l) => <div key={l.role} className="fare-lines"><div className="l"><span className="bold">{tx(humanize(l.role))} · {l.allowed ? tx(l.slab) : l.reason}</span><span /></div>{l.allowed && <><div className="l"><span>{t('seatsWord')} ({l.seats.length})</span><span>{money(l.fare)}</span></div><div className="l neg" style={{ color: 'var(--red)' }}><span>{t('cancelWord')} ({l.deductionPct}%)</span><span>−{money(l.deduction)}</span></div></>}</div>)}
                    <div className="fare-lines"><div className="l"><span className="muted">{tx('Reservation fee and e-ticket service charges are not refundable.')}</span><span className="muted">{money(preview.nonRefundable)}</span></div><div className="l total"><span>{t('refundStatus')} ({t('demo')})</span><span>{money(preview.refund)}</span></div></div>
                    <div className="row wrap mt"><span className="small bold">{t('methodCol')}:</span><Segmented value={refundTo} onChange={setRefundTo} options={[{ value: 'SOURCE', label: t('creditCard') + ' / UPI' }, ...(b.userId ? [{ value: 'WALLET', label: t('apsrtcWallet') }] : [])]} /></div>
                    <Button variant="primary" className="mt" loading={busy} onClick={confirm}>{t('cancel')} ({sel.length})</Button>
                    <p className="xs muted mt">{tx(rules?.source)}</p>
                  </div>
                )}
              </div>
            </div>
          )}
          {done && <Notice tone="ok" title={`${tx('Cancelled')} · ${done.refund.id}`}>{money(done.refund.amount)} — {tx(humanize(done.refund.status))} ({done.refund.method})</Notice>}
          {data?.refunds?.length > 0 && (
            <div className="card"><div className="card-head"><h3>{t('refundStatus')}</h3></div>
              <table className="table"><thead><tr><th>{t('refundId')}</th><th>{t('amountWord')}</th><th>{t('methodCol')}</th><th>{t('statusCol')}</th><th>{t('dateLabel')}</th></tr></thead><tbody>{data.refunds.map((r) => <tr key={r.id}><td className="mono">{r.id}</td><td>{money(r.amount)}</td><td className="small">{r.method}</td><td><StatusBadge status={r.status} /></td><td className="small">{tfmtDateTime(r.createdAt)}</td></tr>)}</tbody></table>
              <div className="card-pad xs muted">{t('simulatedRefundsNote')}</div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function CancellationRules() {
  const { t, tx } = useLang();
  const { data } = useApi('/api/settings/public');
  const c = data?.cancellation;
  if (!c) return null;
  return (
    <div className="card card-pad-lg">
      <h4>{t('publishedSlabs')}</h4>
      <table className="table" style={{ fontSize: 13 }}><tbody>{c.slabs.map((s) => <tr key={s.label}><td>{tx(s.label)}</td><td className="right bold">{s.pct ? t('pctOfFare', { pct: s.pct }) : t('chargesOnly')}</td></tr>)}<tr><td>{t('lessThan1Hr', { h: c.noCancellationWithinHours })}</td><td className="right bold">{t('notAllowedOnline')}</td></tr></tbody></table>
      <p className="xs muted mt">{tx(c.nonRefundable)} {tx(c.source)}</p>
    </div>
  );
}

export default CancelPage;
