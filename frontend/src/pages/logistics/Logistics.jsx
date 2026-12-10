import React, { useEffect, useState } from 'react';
import { api, useApi, useRouter, useSession, useToast, Link, qs, money, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Input, Select, StatusBadge, DemoTag, Pager, Accordion, useForm, isMobile, Modal } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/PlaceInput.jsx';
import { BusArt } from '../../components/Art.jsx';
import { Donut } from '../../components/Charts.jsx';

const Hero = ({ title, sub, children }) => (
  <section className="lg-hero"><div className="container"><h1 style={{ fontSize: 'clamp(26px,3.4vw,38px)' }}>{title}</h1>{sub && <p style={{ maxWidth: 680 }}>{sub}</p>}{children}</div></section>
);

export function LgHome() {
  const { t } = useLang();
  useTitle(t('logistics'));
  const { navigate } = useRouter();
  const [awb, setAwb] = useState('');
  return (
    <>
      <section className="lg-hero">
        <div className="container grid" style={{ gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,.9fr)', gap: 28, alignItems: 'center' }}>
          <div>
            <div className="eyebrow"><I.LuPackage size={16} /> {t('cargoKicker')}</div>
            <h1>{t('lgHeroTitle')}</h1>
            <p style={{ fontSize: 17 }}>{t('lgHeroDesc')}</p>
            <form className="awb-box mt-lg" onSubmit={(e) => { e.preventDefault(); navigate('/logistics/track?awb=' + awb.trim()); }}>
              <input className="input" placeholder={t('enterAwbPh')} value={awb} onChange={(e) => setAwb(e.target.value.replace(/\D/g, ''))} aria-label="AWB" maxLength={12} />
              <Button variant="primary">{t('trackLink')}</Button>
            </form>
            <p className="xs mt" style={{ color: '#FFE0C2' }}>{t('simulated')}</p>
          </div>
          <div style={{ background: 'rgba(255,255,255,.06)', borderRadius: 18, padding: '30px 20px' }}><BusArt body="#FFFFFF" stripe="#F2B705" label="APSRTC LOGISTICS" /></div>
        </div>
      </section>
      <section className="section">
        <div className="container grid g4">
          {[['/logistics/book', t('lgBook'), t('lgStep1Desc'), I.LuBriefcase], ['/logistics/track', t('lgTrack'), t('lgStep3Desc'), I.LuQrCode], ['/logistics/business', t('lgBusiness'), t('shipDash'), I.LuLayoutDashboard], ['/logistics/enquiry', t('lgEnquiry'), t('cargoEnq'), I.LuInbox]].map(([to, tt, d, Ico]) => <Link key={to} to={to} className="tile hover-lift"><span className="ico"><Ico size={19} /></span><span className="t">{tt}</span><span className="d">{d}</span></Link>)}
        </div>
        <div className="container mt-lg grid g3">
          {[['1', t('lgStep1Title'), t('lgStep1Desc')], ['2', t('lgStep2Title'), t('lgStep2Desc')], ['3', t('lgStep3Title'), t('lgStep3Desc')]].map(([n, tt, d]) => <div key={n} className="card card-pad-lg"><div className="price" style={{ color: 'var(--red)' }}>{n}</div><h3>{tt}</h3><p className="muted small mb0">{d}</p></div>)}
        </div>
        <div className="container mt"><Notice tone="warn">{t('lgRateWarn')} <a href="https://logistics-new.apsrtconline.in/" target="_blank" rel="noopener noreferrer">logistics-new.apsrtconline.in</a></Notice></div>
      </section>
    </>
  );
}

export function LgLogin() {
  const { t } = useLang();
  useTitle(t('lgBizLogin'));
  const { setBusiness } = useSession();
  const { navigate, query } = useRouter();
  const f = useForm({ loginId: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Hero title={t('lgBizLogin')} sub={t('cargoParcelSub')} />
      <div className="container page-body" style={{ maxWidth: 480 }}>
        <form className="card card-pad-lg stack" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { setBusiness(await api('/api/logistics/auth/login', { method: 'POST', body: f.values })); navigate(query.next || '/logistics/business'); } catch (er) { setErr(er); } finally { setBusy(false); } }}>
          {err && <Notice tone="error">{err.message}</Notice>}
          <Input label={t('bizIdLabel')} {...f.bind('loginId')} autoComplete="username" required />
          <Input label={t('password')} type="password" {...f.bind('password')} autoComplete="current-password" required />
          <Button loading={busy} block>{t('signIn')}</Button>
          <div className="row between small"><Link to="/logistics/forgot">{t('forgotPassword')}?</Link><button type="button" className="link-btn" onClick={() => f.setValues({ loginId: 'BIZDEMO01', password: 'Biz@2026' })}>{t('demo')}</button></div>
        </form>
      </div>
    </>
  );
}
export function LgForgot() {
  const { t } = useLang();
  useTitle(t('forgotPassword'));
  const toast = useToast();
  const { navigate } = useRouter();
  const f = useForm({ loginId: '', code: '', password: '' });
  const [r, setR] = useState(null);
  const [err, setErr] = useState(null);
  return (
    <>
      <Hero title={t('forgotPassword')} sub={t('cargoParcelSub')} />
      <div className="container page-body" style={{ maxWidth: 480 }}>
        <form className="card card-pad-lg stack" onSubmit={async (e) => { e.preventDefault(); setErr(null); try { if (!r) setR(await api('/api/logistics/auth/forgot', { method: 'POST', body: { loginId: f.values.loginId } })); else { await api('/api/logistics/auth/reset', { method: 'POST', body: f.values }); toast('OK', 'ok'); navigate('/logistics/login'); } } catch (er) { setErr(er); } }}>
          {err && <Notice tone="error">{err.message}</Notice>}
          <Input label={t('bizIdLabel')} {...f.bind('loginId')} required />
          {r && <><Notice tone="warn">{r.message}{r.demoResetCode && <> <b className="mono">{r.demoResetCode}</b></>}</Notice><Input label={t('resetCode')} {...f.bind('code')} required /><Input label={t('newPassword')} type="password" {...f.bind('password')} required /></>}
          <Button block>{r ? t('setNewPassword') : t('sendResetCode')}</Button>
        </form>
      </div>
    </>
  );
}

const blankPkg = { category: 'General parcel', quantity: 1, weightKg: '', length: '', width: '', height: '', description: '' };
export function LgBook() {
  const { t, tx, tp } = useLang();
  useTitle(t('lgBook'));
  const { business } = useSession();
  const toast = useToast();
  const { data: s } = useApi('/api/settings/public');
  const [route, setRoute] = useState({ origin: '', destination: '' });
  const sender = useForm({ name: '', mobile: '', address: '', pincode: '' });
  const receiver = useForm({ name: '', mobile: '', address: '', pincode: '' });
  const [pkgs, setPkgs] = useState([{ ...blankPkg }]);
  const [declared, setDeclared] = useState('');
  const [quote, setQuote] = useState(null);
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (business) sender.setValues((v) => ({ ...v, name: v.name || business.contactName?.replace(/ \(.*\)/, '') || '', mobile: v.mobile || business.mobile || '' })); }, [business]);
  if (business === undefined) return <Spinner />;
  if (!business) return (<><Hero title={t('lgBook')} sub={t('lgBizLogin')} /><div className="container page-body center"><ButtonLink to="/logistics/login?next=/logistics/book">{t('lgBizLogin')}</ButtonLink></div></>);
  const getQuote = async () => {
    try { setQuote(await api('/api/logistics/quote', { method: 'POST', body: { ...route, packages: pkgs.map(num) } })); } catch (e) { setQuote(null); toast(e.message, 'error'); }
  };
  const num = (p) => ({ ...p, quantity: +p.quantity, weightKg: +p.weightKg, length: p.length ? +p.length : undefined, width: p.width ? +p.width : undefined, height: p.height ? +p.height : undefined });
  const submit = async (e) => {
    e.preventDefault();
    const chk = (f) => { const er = {}; if (!f.values.name || f.values.name.length < 2) er.name = t('required'); if (isMobile(f.values.mobile)) er.mobile = t('validMobile'); if (!f.values.address || f.values.address.length < 5) er.address = t('required'); if (f.values.pincode && !/^\d{6}$/.test(f.values.pincode)) er.pincode = '6 digits'; f.setErrors(er); return !Object.keys(er).length; };
    const ok = [chk(sender), chk(receiver)].every(Boolean);
    if (!ok || !route.origin || !route.destination) return toast(t('required'), 'error');
    setBusy(true);
    try { setDone(await api('/api/logistics/bookings', { method: 'POST', body: { ...route, sender: sender.values, receiver: receiver.values, packages: pkgs.map(num), declaredValue: +declared || 0 } })); window.scrollTo(0, 0); }
    catch (er) { toast(er.message, 'error'); } finally { setBusy(false); }
  };
  if (done) return (
    <><Hero title={tx('Booked')} sub={t('lgStep2Desc')} />
      <div className="container page-body" style={{ maxWidth: 720 }}>
        <div className="card card-pad-lg center"><I.LuCircleCheck size={48} color="var(--green)" /><div className="xs muted mt">{t('awbDemoLabel')}</div><div className="mono bold" style={{ fontSize: 30, color: 'var(--navy)' }}>{done.awb}</div>
          <p className="muted">{tp(done.origin)} → {tp(done.destination)} · {done.quote.packages} · {done.quote.chargeableKg} kg · <b>{money(done.quote.total)}</b></p>
          <div className="row" style={{ justifyContent: 'center' }}><ButtonLink to={'/logistics/track?awb=' + done.awb}>{t('lgTrack')}</ButtonLink><Button variant="outline" onClick={() => window.print()}><I.LuPrinter size={16} /> {t('printSlipBtn')}</Button><Button variant="ghost" onClick={() => { setDone(null); setQuote(null); setPkgs([{ ...blankPkg }]); receiver.setValues({ name: '', mobile: '', address: '', pincode: '' }); }}>{t('newBookingBtn')}</Button></div>
        </div></div></>
  );
  return (
    <>
      <Hero title={t('lgBook')} sub={business.name} />
      <form className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }} onSubmit={submit} noValidate>
        <div className="stack">
          <div className="card card-pad-lg"><h3>{t('routeWord')}</h3><div className="form-grid"><PlaceInput label={t('from')} value={route.origin} onChange={(v) => { setRoute((r) => ({ ...r, origin: v })); setQuote(null); }} /><PlaceInput label={t('to')} value={route.destination} onChange={(v) => { setRoute((r) => ({ ...r, destination: v })); setQuote(null); }} icon="to" /></div></div>
          <div className="grid g2">
            {[[t('senderDetails'), sender], [t('receiverDetails'), receiver]].map(([tl, f]) => <div key={tl} className="card card-pad-lg stack"><h3>{tl}</h3><Input label={t('fullName')} {...f.bind('name')} /><Input label={t('mobileNumber')} maxLength={10} inputMode="numeric" {...f.bind('mobile')} /><Input label={t('addressLabel')} {...f.bind('address')} /><Input label={t('pinCodeLabel')} maxLength={6} {...f.bind('pincode')} /></div>)}
          </div>
          <div className="card">
            <div className="card-head"><h3>{t('parcelDetails')}</h3><Button type="button" size="sm" variant="outline" onClick={() => { setPkgs([...pkgs, { ...blankPkg }]); setQuote(null); }} disabled={pkgs.length >= 10}><I.LuPlus size={14} /> {t('addLine')}</Button></div>
            <div className="card-pad stack">
              {pkgs.map((p, i) => (
                <div key={i} className="grid" style={{ gridTemplateColumns: 'minmax(140px,1.4fr) 80px 100px 80px 80px 80px 40px', gap: 8, alignItems: 'end' }}>
                  <Select label={t('category')} value={p.category} onChange={(e) => { const n = [...pkgs]; n[i] = { ...p, category: e.target.value }; setPkgs(n); setQuote(null); }} options={(s?.cargoCategories || []).map((c) => ({ value: c, label: tx(c) }))} />
                  {[['quantity', t('qtyLabel')], ['weightKg', t('weightKgLabel')], ['length', t('lengthCmLabel')], ['width', t('widthCmLabel')], ['height', t('heightCmLabel')]].map(([k, l]) => <Input key={k} label={l} type="number" min="0" value={p[k]} onChange={(e) => { const n = [...pkgs]; n[i] = { ...p, [k]: e.target.value }; setPkgs(n); setQuote(null); }} />)}
                  <button type="button" className="icon-btn" disabled={pkgs.length === 1} onClick={() => setPkgs(pkgs.filter((_, j) => j !== i))} aria-label={t('close')}><I.LuTrash2 size={15} /></button>
                </div>
              ))}
              <Input label={t('declaredValLabel')} type="number" value={declared} onChange={(e) => setDeclared(e.target.value)} fieldClass="" />
            </div>
          </div>
        </div>
        <aside className="card summary-box">
          <div className="card-head"><h3>{t('bookingSummary')}</h3><DemoTag>{t('demo')}</DemoTag></div>
          <div className="card-pad stack">
            <Button type="button" variant="outline" block onClick={getQuote} disabled={!route.origin || !route.destination || pkgs.some((p) => !p.weightKg)}>{t('calcChargesBtn')}</Button>
            {quote && <div className="fare-lines">
              <div className="l"><span>{tp(quote.origin)} → {tp(quote.destination)}</span><span>~{quote.km} {t('kmUnit')}</span></div>
              <div className="l"><span>{t('rateSlabLabel')}</span><span>₹{quote.ratePerKg}/kg</span></div>
              {quote.lines.map((l, i) => <div key={i} className="l"><span>{l.quantity} × {tx(l.category)} ({l.chargeableKg} kg)</span><span>{money(l.amount)}</span></div>)}
              <div className="l total"><span>{t('totalPayable')}</span><span>{money(quote.total)}</span></div>
              <div className="xs muted">{tx(quote.label)}. {quote.directServices ? t('directSvcCorridor', { n: quote.directServices }) : t('noDirectSvcCorridor')}</div>
            </div>}
            <Button loading={busy} block disabled={!quote}>{t('confirmGenAwb')}</Button>
          </div>
        </aside>
      </form>
    </>
  );
}

export function LgTrack() {
  const { t } = useLang();
  useTitle(t('lgTrack'));
  const { query, navigate } = useRouter();
  const [awb, setAwb] = useState(query.awb || '');
  const { data, error, loading } = useApi(query.awb ? '/api/logistics/track/' + query.awb : null);
  const [samples, setSamples] = useState([]);
  useEffect(() => { api('/api/demo/showcase').then((s) => setSamples(s.awbs || [])).catch(() => {}); }, []);
  return (
    <>
      <Hero title={t('lgTrack')} sub={t('awbTracking')}>
        <form className="awb-box mt" onSubmit={(e) => { e.preventDefault(); navigate('/logistics/track?awb=' + awb.trim(), { replace: true }); }}>
          <input className="input" placeholder={t('enterAwbPh')} value={awb} onChange={(e) => setAwb(e.target.value.replace(/\D/g, ''))} maxLength={12} aria-label="AWB" />
          <Button>{t('trackLink')}</Button>
        </form>
        {samples.length > 0 && <div className="row wrap mt small" style={{ color: '#FFE0C2' }}>AWB ({t('demo')}): {samples.map((a) => <button key={a} className="chip" style={{ cursor: 'pointer', background: 'rgba(255,255,255,.14)', color: '#fff', borderColor: 'rgba(255,255,255,.28)' }} onClick={() => { setAwb(a); navigate('/logistics/track?awb=' + a, { replace: true }); }}>{a}</button>)}</div>}
      </Hero>
      <div className="container page-body" style={{ maxWidth: 900 }}>
        {loading && <Spinner />}
        {error && <Notice tone="error" title={t('notFound')}>{error.message}</Notice>}
        {!query.awb && <div className="card"><Empty icon={I.LuQrCode} title={t('enterAwbPh')} /></div>}
        {data && <ShipmentView s={data} />}
      </div>
    </>
  );
}
const FLOW = ['BOOKED', 'RECEIVED_AT_ORIGIN', 'DISPATCHED', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'OUT_FOR_DELIVERY', 'DELIVERED'];
function ShipmentView({ s }) {
  const { t, tx, tp, tfmtDate, tfmtDateTime } = useLang();
  const idx = FLOW.indexOf(s.status);
  return (
    <div className="card fade-in">
      <div className="card-head"><div><div className="xs muted">AWB</div><h3 className="mono">{s.awb}</h3></div><div className="row"><DemoTag>{t('simulated')}</DemoTag><StatusBadge status={s.statusLabel} /></div></div>
      <div className="card-pad-lg">
        <div className="grid g4" style={{ gap: 12 }}>{[[t('from'), tp(s.origin)], [t('to'), tp(s.destination)], [tx('Booked'), tfmtDate(s.bookedAt)], [tx('Dispatched'), s.dispatch ? `${t('serviceWord')} ${s.dispatch.serviceNumber}` : '—']].map(([l, v]) => <div key={l}><div className="xs muted">{l}</div><div className="bold">{v}</div></div>)}</div>
        <div className="row mt-lg" style={{ gap: 4 }}>{FLOW.map((f, i) => <div key={f} title={f} style={{ flex: 1, height: 8, borderRadius: 4, background: s.status === 'CANCELLED' ? 'var(--red-100)' : i <= idx ? 'var(--green)' : 'var(--border)' }} />)}</div>
        <div className="row between xs muted mt" style={{ marginTop: 6 }}><span>{tx('Booked')}</span><span>{tx('Delivered')}</span></div>
        <h4 className="mt-lg">{t('awbTracking')}</h4>
        <div className="vtl">{[...s.events].reverse().map((e, i) => <div key={i} className={'ev ' + (i === 0 ? 'now' : 'done')}><b>{tx(e.label)}</b> <span className="small muted">· {e.location}</span><div className="xs muted">{tfmtDateTime(e.at)}</div>{e.note && <div className="small">{e.note}</div>}</div>)}</div>
      </div>
    </div>
  );
}

export function LgBusiness() {
  const { t, tx, tp, tfmtDate } = useLang();
  useTitle(t('lgBusiness'));
  const { business, setBusiness } = useSession();
  const { navigate } = useRouter();
  const [f, setF] = useState({ status: '', q: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const { data } = useApi(business ? '/api/logistics/shipments?' + qs({ ...f, page, pageSize: 10 }) : null, [business]);
  const [view, setView] = useState(null);
  if (business === undefined) return <Spinner />;
  if (!business) return (<><Hero title={t('lgBusiness')} sub={t('lgBizLogin')} /><div className="container page-body center"><ButtonLink to="/logistics/login?next=/logistics/business">{t('lgBizLogin')}</ButtonLink></div></>);
  const s = data?.summary;
  return (
    <>
      <Hero title={t('lgBusiness')} sub={business.name}>
        <div className="row wrap mt"><ButtonLink to="/logistics/book" variant="gold"><I.LuPlus size={16} /> {t('lgBook')}</ButtonLink><a className="btn btn-light" href={'/api/logistics/shipments?' + qs({ ...f, format: 'csv' })}><I.LuDownload size={16} /> CSV</a><Button variant="light" onClick={async () => { await api('/api/logistics/auth/logout', { method: 'POST' }); setBusiness(null); navigate('/logistics'); }}><I.LuLogOut size={16} /> {t('signOut')}</Button></div>
      </Hero>
      <div className="container page-body stack">
        {s && <div className="grid g4">{[[tx('All'), s.total], [tx('Booked'), s.booked], [tx('In transit'), s.inTransit], [tx('Delivered'), s.delivered]].map(([l, v]) => <div key={l} className="card stat"><div className="v">{v}</div><div className="l">{l}</div></div>)}</div>}
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 20, alignItems: 'start' }}>
          <div className="card">
            <div className="toolbar">
              <input className="input" style={{ maxWidth: 220 }} placeholder={t('searchAwbPh')} value={f.q} onChange={(e) => { setF({ ...f, q: e.target.value }); setPage(1); }} aria-label={t('searchBtn')} />
              <select className="select" style={{ maxWidth: 220 }} value={f.status} onChange={(e) => { setF({ ...f, status: e.target.value }); setPage(1); }} aria-label={t('statusCol')}><option value="">{t('allStatusesOpt')}</option>{(data?.statuses || []).map((x) => <option key={x.code} value={x.code}>{tx(x.label)}</option>)}</select>
              <input className="input" type="date" style={{ maxWidth: 160 }} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label={t('from')} />
              <input className="input" type="date" style={{ maxWidth: 160 }} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label={t('to')} />
            </div>
            <div className="table-wrap"><table className="table"><thead><tr><th>AWB</th><th>{t('dateLabel')}</th><th>{t('routeWord')}</th><th>{t('receiverShort')}</th><th>kg</th><th>{t('amountWord')}</th><th>{t('statusCol')}</th></tr></thead>
              <tbody>{data?.items.map((x) => <tr key={x.id} className="clickable" onClick={() => setView(x)}><td className="mono bold">{x.awb}</td><td className="small">{tfmtDate(x.createdAt)}</td><td>{tp(x.origin)} → {tp(x.destination)}</td><td>{x.receiver.name}</td><td>{x.quote.chargeableKg}</td><td>{money(x.quote.total)}</td><td><StatusBadge status={x.statusLabel} /></td></tr>)}</tbody></table></div>
            {data && !data.items.length && <Empty title={t('noShipmentsMatch')} />}
            {data && <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
          </div>
          <div className="card card-pad-lg"><h4>{t('statusCol')}</h4>{s && <Donut data={s.byStatus} />}<p className="xs muted">{t('spendToDate')} <b>{money(s?.spend)}</b></p></div>
        </div>
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={'AWB ' + (view?.awb || '')} wide>{view && <><ShipmentView s={{ ...view, bookedAt: view.createdAt, packages: view.quote.packages, chargeableKg: view.quote.chargeableKg }} /><div className="grid g2 mt"><div className="card card-pad"><h4>{t('senderShort')}</h4><div className="small">{view.sender.name} · {view.sender.mobile}<br />{view.sender.address}</div></div><div className="card card-pad"><h4>{t('receiverShort')}</h4><div className="small">{view.receiver.name} · {view.receiver.mobile}<br />{view.receiver.address}</div></div></div></>}</Modal>
    </>
  );
}

export function LgEnquiry() {
  const { t, tx } = useLang();
  useTitle(t('lgEnquiry'));
  const toast = useToast();
  const f = useForm({ trackingNumber: '', mobile: '', name: '', subject: 'Consignment status', message: '' });
  const [done, setDone] = useState(null);
  return (
    <>
      <Hero title={t('lgEnquiry')} sub={t('cargoParcelSub')} />
      <div className="container page-body" style={{ maxWidth: 720 }}>
        {done ? <div className="card card-pad-lg center"><I.LuCircleCheck size={44} color="var(--green)" /><h2 className="mt">{t('grvRegistered')}</h2><p>{t('refNumber')} <b className="mono">{done.ref}</b></p><Notice tone="warn">{done.message}</Notice></div> : (
          <form className="card card-pad-lg" noValidate onSubmit={async (e) => { e.preventDefault(); const er = {}; if (isMobile(f.values.mobile)) er.mobile = t('validMobile'); if (f.values.name.length < 2) er.name = t('required'); if (f.values.message.length < 10) er.message = t('required'); f.setErrors(er); if (Object.keys(er).length) return; try { setDone(await api('/api/logistics/enquiries', { method: 'POST', body: f.values })); } catch (er2) { f.setErrors(er2.details || {}); toast(er2.message, 'error'); } }}>
            <div className="form-grid">
              <Input label="AWB" {...f.bind('trackingNumber')} />
              <Input label={t('mobileNumber')} maxLength={10} inputMode="numeric" {...f.bind('mobile')} />
              <Input label={t('fullName')} {...f.bind('name')} />
              <Select label={t('category')} {...f.bind('subject')} options={['Consignment status', 'Rates and tariffs', 'Bulk / contract booking', 'Damage or loss', 'Business account', 'Other'].map((o) => ({ value: o, label: tx(o) }))} />
              <Input textarea label={t('descriptionCol')} {...f.bind('message')} fieldClass="full" maxLength={1000} />
            </div>
            <Button className="mt">{t('submitGrv')}</Button>
          </form>
        )}
      </div>
    </>
  );
}
export function LgHelp() {
  const { t } = useLang();
  useTitle(t('help'));
  return (
    <>
      <Hero title={t('help')} sub={t('cargoParcelSub')} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 22, alignItems: 'start' }}>
        <div className="card card-pad-lg"><Accordion items={[
          { q: 'What is an AWB number?', a: 'An Air Waybill number uniquely identifies a consignment. AWBs are 12-digit tracking numbers generated automatically at booking.' },
          { q: 'How are charges calculated?', a: 'By chargeable weight (the higher of actual and volumetric weight: L×W×H/5000), a distance slab and a category multiplier, plus handling per package. These are sample rates for demonstration only.' },
          { q: 'Where do I hand over consignments?', a: 'At the cargo counter in the origin bus station. Counter details would come from APSRTC Logistics.' },
          { q: 'Can I track without logging in?', a: 'Yes — Track AWB is public and shows status and transit events without any personal details.' },
          { q: 'Is this the official APSRTC Logistics portal?', a: 'Official APSRTC Logistics services are also available at logistics-new.apsrtconline.in.' },
        ]} /></div>
        <div className="card card-pad-lg"><h4>{t('contact')}</h4><p className="small"><Badge tone="amber">{t('placeholderTag')}</Badge></p><p className="small">APSRTC 24x7: <a href="tel:149">149</a></p><ButtonLink to="/logistics/enquiry" size="sm" variant="outline">{t('lgEnquiry')}</ButtonLink></div>
      </div>
    </>
  );
}
