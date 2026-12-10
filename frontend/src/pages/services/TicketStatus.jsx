import React, { useState } from 'react';
import { api, useRouter, qs, money, humanize, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, ButtonLink, Badge, Notice, Empty, Input, PageHero, StatusBadge, Segmented, isMobile } from '../../components/ui.jsx';
import { DemoSamples } from './shared.jsx';

export function TicketStatusPage() {
  const { t, tx, tp, tfmtDateTime } = useLang();
  useTitle(t('status'));
  const { query } = useRouter();
  const [tab, setTab] = useState('ticket');
  const [f, setF] = useState({ pnr: query.pnr || '', mobile: '', txn: '', number: '', date: '' });
  const [res, setRes] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (e) => {
    e.preventDefault(); setErr(null); setRes(null);
    if (tab !== 'service' && isMobile(f.mobile)) return setErr({ message: t('validMobile') });
    setBusy(true);
    try {
      const url = tab === 'ticket' ? '/api/status/ticket?' + qs({ pnr: f.pnr.trim(), mobile: f.mobile }) : tab === 'txn' ? '/api/status/transaction?' + qs({ txn: f.txn.trim(), mobile: f.mobile }) : '/api/status/service?' + qs({ number: f.number.trim(), date: f.date });
      setRes({ tab, data: await api(url) });
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHero title={t('status')} subtitle={t('ticketStatusSub')} crumbs={[{ label: t('status') }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,380px) minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
        <form className="card card-pad-lg stack" onSubmit={run}>
          <Segmented value={tab} onChange={(tb) => { setTab(tb); setRes(null); setErr(null); }} options={[{ value: 'ticket', label: t('ticketWord') }, { value: 'txn', label: t('transactionWord') }, { value: 'service', label: t('serviceWord') }]} />
          {tab === 'ticket' && <Input label={t('pnrLabel')} value={f.pnr} onChange={(e) => setF({ ...f, pnr: e.target.value.toUpperCase() })} placeholder="DM12345678" required />}
          {tab === 'txn' && <Input label={t('txnIdLabel')} value={f.txn} onChange={(e) => setF({ ...f, txn: e.target.value.toUpperCase() })} placeholder="TXN1234567890" required />}
          {tab !== 'service' && <Input label={t('regMobileLabel')} inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, '') })} required />}
          {tab === 'service' && <><Input label={t('serviceNumberLabel')} value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} placeholder="6557" required /><Input label={t('dateLabel')} type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></>}
          <Button loading={busy}><I.LuSearch size={16} /> {t('checkStatus')}</Button>
          <DemoSamples onPick={(s) => { setTab('ticket'); setF({ ...f, pnr: s.pnr, mobile: s.mobile }); }} />
        </form>
        <div>
          {err && <div className="card card-pad-lg center"><I.LuCircleX size={44} color="var(--red)" /><h3 className="mt">{t('invalidEnquiry')}</h3><p className="muted">{err.message}</p></div>}
          {!err && !res && <div className="card"><Empty icon={I.LuTicket} title={t('enterDetails')}>{t('enterDetailsSub')}</Empty></div>}
          {res?.tab === 'ticket' && <TicketResult d={res.data} />}
          {res?.tab === 'txn' && <div className="card card-pad-lg"><div className="row between"><h3>{t('transactionWord')} {res.data.txnId}</h3><StatusBadge status={res.data.status} /></div><dl className="kv mt"><dt>{t('amountWord')}</dt><dd>{money(res.data.amount)}</dd><dt>{t('methodCol')}</dt><dd>{res.data.method}</dd><dt>{t('book')}</dt><dd>{res.data.pnr} · {tx(humanize(res.data.bookingStatus))}</dd><dt>{t('timeCol')}</dt><dd>{tfmtDateTime(res.data.at)}</dd>{res.data.failureReason && <><dt>{t('reasonLabel')}</dt><dd>{res.data.failureReason}</dd></>}</dl><Notice className="mt">{t('simulated')}</Notice></div>}
          {res?.tab === 'service' && <div className="stack">{res.data.map((s) => <div key={s.id} className="card card-pad-lg"><div className="row between wrap"><h3 className="mb0">{t('serviceWord')} {s.number} · {tx(s.typeLabel)}</h3><Badge tone={s.alert ? 'amber' : 'green'}>{tx(s.status)}</Badge></div><p className="muted mt">{tp(s.origin)} {s.start} → {tp(s.destination)} {s.end} · {s.stopCount} {t('stopsWord')}</p>{s.alert && <Notice tone="warn">{s.alert}</Notice>}{s.sim && <p className="small">{t('simulated')}: <b>{tx(humanize(s.sim.status))}</b>{s.sim.status === 'running' && ` · ${s.sim.progressPct}%`}</p>}<ButtonLink size="sm" variant="outline" to={`/track?service=${encodeURIComponent(s.id)}`}>{t('trackLink')} ({t('simulated')})</ButtonLink></div>)}</div>}
        </div>
      </div>
    </>
  );
}

function TicketResult({ d }) {
  const { t, tx, tp, tfmtDate, tfmtDateTime } = useLang();
  const icon = { CONFIRMED: [I.LuCircleCheck, 'var(--green)'], WAITLIST: [I.LuClock, 'var(--amber)'], CANCELLED: [I.LuCircleX, 'var(--red)'], PARTIALLY_CANCELLED: [I.LuCircleDot, 'var(--amber)'], PAYMENT_FAILED: [I.LuTriangleAlert, 'var(--red)'] }[d.status] || [I.LuInfo, 'var(--navy)'];
  const Ico = icon[0];
  const title = { CONFIRMED: tx('Confirmed'), WAITLIST: `${tx('Waitlist')}${d.waitlistPosition ? ' · WL ' + d.waitlistPosition : ''}`, CANCELLED: tx('Cancelled'), PARTIALLY_CANCELLED: tx('Partially cancelled'), PAYMENT_FAILED: tx('Payment failed'), PENDING_PAYMENT: tx('Pending payment'), EXPIRED: tx('Expired') }[d.status];
  return (
    <div className="card card-pad-lg fade-in">
      <div className="row between wrap"><div className="status-pill" style={{ color: icon[1] }}><Ico size={28} />{title}</div><span className="mono bold">{d.pnr}</span></div>
      {d.status === 'PAYMENT_FAILED' && <Notice tone="error" className="mt">{t('txnFailed')} — {d.payment?.txnId}</Notice>}
      {d.status === 'WAITLIST' && <Notice tone="warn" className="mt">{tx('Waitlist')} — {t('demo')}</Notice>}
      {d.legs.map((L) => (
        <div key={L.role} className="leg-block mt">
          <div className="row between"><Badge>{L.role === 'return' ? t('returnJourney') : t('onwardJourney')}</Badge><span className="small muted">{tfmtDate(L.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
          <div className="bold mt" style={{ color: 'var(--navy)', marginTop: 8 }}>{L.board.time} {tp(L.board.name)} → {L.alight.time} {tp(L.alight.name)}</div>
          <div className="small muted">{tx(L.typeLabel)} · {t('serviceWord')} {L.serviceNumber} · {t('seatsWord')} {L.seats.filter(Boolean).join(', ') || '—'}</div>
        </div>
      ))}
      <table className="table mt"><thead><tr><th>{t('passengerCol')}</th><th>{t('ageCol')}</th><th>{t('statusCol')}</th></tr></thead><tbody>{d.passengers.map((p, i) => <tr key={i}><td>{p.name}{p.senior && <> <Badge tone="gold">{t('seniorCitizen')}</Badge></>}{p.fareType === 'CHILD' && <> <Badge tone="blue">{t('childFare')}</Badge></>}</td><td>{p.age}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody></table>
      {d.infants?.length > 0 && <p className="small mt">{t('childrenUnder5Free')} {d.infants.map((c) => `${c.name} (${c.age})`).join(', ')}</p>}
      <div className="row wrap mt">{['CONFIRMED', 'PARTIALLY_CANCELLED'].includes(d.status) && <><ButtonLink size="sm" to={`/cancel?pnr=${d.pnr}`} variant="outline">{t('cancelWord')}</ButtonLink></>}<span className="xs muted">{tfmtDateTime(d.bookedAt)} · {t('demo')}</span></div>
    </div>
  );
}

export default TicketStatusPage;
