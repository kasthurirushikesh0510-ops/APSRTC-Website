import React, { useEffect, useState } from 'react';
import { api, useApi, useRouter, useSession, useToast, Link, qs, money, fmtDate, fmtDateTime, useTitle } from '../../lib/core.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Input, Select, StatusBadge, DemoTag, Pager, Accordion, useForm, isMobile, Modal } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/widgets.jsx';
import { BusArt } from '../../components/Art.jsx';
import { Donut } from '../../components/Charts.jsx';

const Hero = ({ title, sub, children }) => (
  <section className="lg-hero"><div className="container"><h1 style={{ fontSize: 'clamp(26px,3.4vw,38px)' }}>{title}</h1>{sub && <p style={{ maxWidth: 680 }}>{sub}</p>}{children}</div></section>
);

export function LgHome() {
  useTitle('Logistics');
  const { navigate } = useRouter();
  const [awb, setAwb] = useState('');
  return (
    <>
      <section className="lg-hero">
        <div className="container grid" style={{ gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,.9fr)', gap: 28, alignItems: 'center' }}>
          <div>
            <div className="eyebrow"><I.LuPackage size={16} /> APSRTC Cargo & Logistics · prototype</div>
            <h1>Parcels that ride the state's bus network</h1>
            <p style={{ fontSize: 17 }}>Business booking, AWB tracking and shipment dashboards for consignments carried on APSRTC services between bus-station cargo counters.</p>
            <form className="awb-box mt-lg" onSubmit={(e) => { e.preventDefault(); navigate('/logistics/track?awb=' + awb.trim()); }}>
              <input className="input" placeholder="Enter AWB number to track" value={awb} onChange={(e) => setAwb(e.target.value.replace(/\D/g, ''))} aria-label="AWB number" maxLength={12} />
              <Button variant="primary">Track</Button>
            </form>
            <p className="xs mt" style={{ color: '#A9B6CA' }}>Tracking events are simulated. Not connected to APSRTC's live logistics network.</p>
          </div>
          <div style={{ background: 'rgba(255,255,255,.06)', borderRadius: 18, padding: '30px 20px' }}><BusArt body="#FFFFFF" stripe="#F2B705" label="APSRTC LOGISTICS" /></div>
        </div>
      </section>
      <section className="section">
        <div className="container grid g4">
          {[['/logistics/book', 'Business Booking', 'Book consignments with sender, receiver and package details', I.LuBriefcase], ['/logistics/track', 'Track AWB', 'Follow every transit update', I.LuQrCode], ['/logistics/business', 'Business Tracking', 'Shipment list, filters, summaries and reports', I.LuLayoutDashboard], ['/logistics/enquiry', 'Cargo Enquiry', 'Ask about a consignment or rates', I.LuInbox]].map(([to, t, d, Ico]) => <Link key={to} to={to} className="tile hover-lift"><span className="ico"><Ico size={19} /></span><span className="t">{t}</span><span className="d">{d}</span></Link>)}
        </div>
        <div className="container mt-lg grid g3">
          {[['1', 'Book online', 'Business customers sign in and book with package details. An AWB number is generated immediately.'], ['2', 'Hand over at counter', 'Drop the consignment at the origin bus-station cargo counter for dispatch on a scheduled service.'], ['3', 'Track to delivery', 'Received, dispatched, in transit, arrived, ready for pickup, delivered — each step is recorded.']].map(([n, t, d]) => <div key={n} className="card card-pad-lg"><div className="price" style={{ color: 'var(--red)' }}>{n}</div><h3>{t}</h3><p className="muted small mb0">{d}</p></div>)}
        </div>
        <div className="container mt"><Notice tone="warn">Rates in this portal are <b>sample rates</b> for demonstration and not APSRTC Logistics tariffs. Official portal: <a href="https://logistics-new.apsrtconline.in/" target="_blank" rel="noreferrer">logistics-new.apsrtconline.in</a></Notice></div>
      </section>
    </>
  );
}

export function LgLogin() {
  useTitle('Business login');
  const { setBusiness } = useSession();
  const { navigate, query } = useRouter();
  const f = useForm({ loginId: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Hero title="Business Login" sub="For registered business customers of the cargo service." />
      <div className="container page-body" style={{ maxWidth: 480 }}>
        <form className="card card-pad-lg stack" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { setBusiness(await api('/api/logistics/auth/login', { method: 'POST', body: f.values })); navigate(query.next || '/logistics/business'); } catch (er) { setErr(er); } finally { setBusy(false); } }}>
          {err && <Notice tone="error">{err.message}</Notice>}
          <Input label="Business ID" {...f.bind('loginId')} autoComplete="username" required />
          <Input label="Password" type="password" {...f.bind('password')} autoComplete="current-password" required />
          <Button loading={busy} block>Sign in</Button>
          <div className="row between small"><Link to="/logistics/forgot">Forgot password?</Link><button type="button" className="link-btn" onClick={() => f.setValues({ loginId: 'BIZDEMO01', password: 'Biz@2026' })}>Use demo business</button></div>
        </form>
      </div>
    </>
  );
}
export function LgForgot() {
  useTitle('Forgot password');
  const toast = useToast();
  const { navigate } = useRouter();
  const f = useForm({ loginId: '', code: '', password: '' });
  const [r, setR] = useState(null);
  const [err, setErr] = useState(null);
  return (
    <>
      <Hero title="Forgot Password" sub="Reset the password for your business account." />
      <div className="container page-body" style={{ maxWidth: 480 }}>
        <form className="card card-pad-lg stack" onSubmit={async (e) => { e.preventDefault(); setErr(null); try { if (!r) setR(await api('/api/logistics/auth/forgot', { method: 'POST', body: { loginId: f.values.loginId } })); else { await api('/api/logistics/auth/reset', { method: 'POST', body: f.values }); toast('Password reset — please sign in', 'ok'); navigate('/logistics/login'); } } catch (er) { setErr(er); } }}>
          {err && <Notice tone="error">{err.message}</Notice>}
          <Input label="Business ID" {...f.bind('loginId')} required />
          {r && <><Notice tone="warn">{r.message}{r.demoResetCode && <> Demo code: <b className="mono">{r.demoResetCode}</b></>}</Notice><Input label="Reset code" {...f.bind('code')} required /><Input label="New password" type="password" {...f.bind('password')} required hint="8+ characters with letters and numbers" /></>}
          <Button block>{r ? 'Reset password' : 'Send reset code'}</Button>
        </form>
      </div>
    </>
  );
}

const blankPkg = { category: 'General parcel', quantity: 1, weightKg: '', length: '', width: '', height: '', description: '' };
export function LgBook() {
  useTitle('Business booking');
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
  if (!business) return (<><Hero title="Business Booking" sub="Sign in with your business account to book consignments." /><div className="container page-body center"><ButtonLink to="/logistics/login?next=/logistics/book">Business Login</ButtonLink></div></>);
  const getQuote = async () => {
    try { setQuote(await api('/api/logistics/quote', { method: 'POST', body: { ...route, packages: pkgs.map(num) } })); } catch (e) { setQuote(null); toast(e.message, 'error'); }
  };
  const num = (p) => ({ ...p, quantity: +p.quantity, weightKg: +p.weightKg, length: p.length ? +p.length : undefined, width: p.width ? +p.width : undefined, height: p.height ? +p.height : undefined });
  const submit = async (e) => {
    e.preventDefault();
    const chk = (f) => { const er = {}; if (!f.values.name || f.values.name.length < 2) er.name = 'Required'; if (isMobile(f.values.mobile)) er.mobile = isMobile(f.values.mobile); if (!f.values.address || f.values.address.length < 5) er.address = 'Enter address'; if (f.values.pincode && !/^\d{6}$/.test(f.values.pincode)) er.pincode = '6 digits'; f.setErrors(er); return !Object.keys(er).length; };
    const ok = [chk(sender), chk(receiver)].every(Boolean);
    if (!ok || !route.origin || !route.destination) return toast('Please complete the highlighted fields', 'error');
    setBusy(true);
    try { setDone(await api('/api/logistics/bookings', { method: 'POST', body: { ...route, sender: sender.values, receiver: receiver.values, packages: pkgs.map(num), declaredValue: +declared || 0 } })); window.scrollTo(0, 0); }
    catch (er) { toast(er.message, 'error'); } finally { setBusy(false); }
  };
  if (done) return (
    <><Hero title="Consignment booked" sub="Hand the consignment over at the origin cargo counter." />
      <div className="container page-body" style={{ maxWidth: 720 }}>
        <div className="card card-pad-lg center"><I.LuCircleCheck size={48} color="var(--green)" /><div className="xs muted mt">AWB number (demo)</div><div className="mono bold" style={{ fontSize: 30, color: 'var(--navy)' }}>{done.awb}</div>
          <p className="muted">{done.origin} → {done.destination} · {done.quote.packages} package(s) · {done.quote.chargeableKg} kg chargeable · <b>{money(done.quote.total)}</b> (sample rate)</p>
          <div className="row" style={{ justifyContent: 'center' }}><ButtonLink to={'/logistics/track?awb=' + done.awb}>Track consignment</ButtonLink><Button variant="outline" onClick={() => window.print()}><I.LuPrinter size={16} /> Print booking slip</Button><Button variant="ghost" onClick={() => { setDone(null); setQuote(null); setPkgs([{ ...blankPkg }]); receiver.setValues({ name: '', mobile: '', address: '', pincode: '' }); }}>New booking</Button></div>
        </div></div></>
  );
  return (
    <>
      <Hero title="Business Booking" sub={`Signed in as ${business.name}`} />
      <form className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }} onSubmit={submit} noValidate>
        <div className="stack">
          <div className="card card-pad-lg"><h3>Route</h3><div className="form-grid"><PlaceInput label="Origin (cargo counter town)" value={route.origin} onChange={(v) => { setRoute((r) => ({ ...r, origin: v })); setQuote(null); }} /><PlaceInput label="Destination" value={route.destination} onChange={(v) => { setRoute((r) => ({ ...r, destination: v })); setQuote(null); }} icon="to" /></div></div>
          <div className="grid g2">
            {[['Sender details', sender], ['Receiver details', receiver]].map(([t, f]) => <div key={t} className="card card-pad-lg stack"><h3>{t}</h3><Input label="Name" {...f.bind('name')} /><Input label="Mobile" maxLength={10} inputMode="numeric" {...f.bind('mobile')} /><Input label="Address" {...f.bind('address')} /><Input label="PIN code" maxLength={6} {...f.bind('pincode')} /></div>)}
          </div>
          <div className="card">
            <div className="card-head"><h3>Parcel details</h3><Button type="button" size="sm" variant="outline" onClick={() => { setPkgs([...pkgs, { ...blankPkg }]); setQuote(null); }} disabled={pkgs.length >= 10}><I.LuPlus size={14} /> Add line</Button></div>
            <div className="card-pad stack">
              {pkgs.map((p, i) => (
                <div key={i} className="grid" style={{ gridTemplateColumns: 'minmax(140px,1.4fr) 80px 100px 80px 80px 80px 40px', gap: 8, alignItems: 'end' }}>
                  <Select label="Cargo category" value={p.category} onChange={(e) => { const n = [...pkgs]; n[i] = { ...p, category: e.target.value }; setPkgs(n); setQuote(null); }} options={s?.cargoCategories || []} />
                  {[['quantity', 'Qty'], ['weightKg', 'Weight kg'], ['length', 'L cm'], ['width', 'W cm'], ['height', 'H cm']].map(([k, l]) => <Input key={k} label={l} type="number" min="0" value={p[k]} onChange={(e) => { const n = [...pkgs]; n[i] = { ...p, [k]: e.target.value }; setPkgs(n); setQuote(null); }} />)}
                  <button type="button" className="icon-btn" disabled={pkgs.length === 1} onClick={() => setPkgs(pkgs.filter((_, j) => j !== i))} aria-label="Remove line"><I.LuTrash2 size={15} /></button>
                </div>
              ))}
              <Input label="Declared value (₹, optional)" type="number" value={declared} onChange={(e) => setDeclared(e.target.value)} fieldClass="" />
            </div>
          </div>
        </div>
        <aside className="card summary-box">
          <div className="card-head"><h3>Booking summary</h3><DemoTag>Sample rates</DemoTag></div>
          <div className="card-pad stack">
            <Button type="button" variant="outline" block onClick={getQuote} disabled={!route.origin || !route.destination || pkgs.some((p) => !p.weightKg)}>Calculate charges</Button>
            {quote && <div className="fare-lines">
              <div className="l"><span>{quote.origin} → {quote.destination}</span><span>~{quote.km} km</span></div>
              <div className="l"><span>Rate slab</span><span>₹{quote.ratePerKg}/kg</span></div>
              {quote.lines.map((l, i) => <div key={i} className="l"><span>{l.quantity} × {l.category} ({l.chargeableKg} kg{l.volumetricKg > l.weightKg ? ', volumetric' : ''})</span><span>{money(l.amount)}</span></div>)}
              <div className="l total"><span>Total (sample)</span><span>{money(quote.total)}</span></div>
              <div className="xs muted">{quote.label}. {quote.directServices ? `${quote.directServices} direct services/day on this corridor in dataset.` : 'No direct service in dataset — transhipment assumed.'}</div>
            </div>}
            <Button loading={busy} block disabled={!quote}>Confirm booking & generate AWB</Button>
          </div>
        </aside>
      </form>
    </>
  );
}

export function LgTrack() {
  useTitle('Track AWB');
  const { query, navigate } = useRouter();
  const [awb, setAwb] = useState(query.awb || '');
  const { data, error, loading } = useApi(query.awb ? '/api/logistics/track/' + query.awb : null);
  const [samples, setSamples] = useState([]);
  useEffect(() => { api('/api/demo/showcase').then((s) => setSamples(s.awbs || [])).catch(() => {}); }, []);
  return (
    <>
      <Hero title="Track AWB" sub="Air Waybill / consignment tracking">
        <form className="awb-box mt" onSubmit={(e) => { e.preventDefault(); navigate('/logistics/track?awb=' + awb.trim(), { replace: true }); }}>
          <input className="input" placeholder="12-digit AWB number" value={awb} onChange={(e) => setAwb(e.target.value.replace(/\D/g, ''))} maxLength={12} aria-label="AWB number" />
          <Button>Track</Button>
        </form>
        {samples.length > 0 && <div className="row wrap mt small" style={{ color: '#A9B6CA' }}>Demo AWBs: {samples.map((a) => <button key={a} className="chip" style={{ cursor: 'pointer', background: 'rgba(255,255,255,.1)', color: '#fff', borderColor: 'rgba(255,255,255,.2)' }} onClick={() => { setAwb(a); navigate('/logistics/track?awb=' + a, { replace: true }); }}>{a}</button>)}</div>}
      </Hero>
      <div className="container page-body" style={{ maxWidth: 900 }}>
        {loading && <Spinner />}
        {error && <Notice tone="error" title="Not found">{error.message}</Notice>}
        {!query.awb && <div className="card"><Empty icon={I.LuQrCode} title="Enter an AWB number" /></div>}
        {data && <ShipmentView s={data} />}
      </div>
    </>
  );
}
const FLOW = ['BOOKED', 'RECEIVED_AT_ORIGIN', 'DISPATCHED', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'OUT_FOR_DELIVERY', 'DELIVERED'];
function ShipmentView({ s }) {
  const idx = FLOW.indexOf(s.status);
  return (
    <div className="card fade-in">
      <div className="card-head"><div><div className="xs muted">AWB</div><h3 className="mono">{s.awb}</h3></div><div className="row"><DemoTag>Simulated tracking</DemoTag><StatusBadge status={s.statusLabel} /></div></div>
      <div className="card-pad-lg">
        <div className="grid g4" style={{ gap: 12 }}>{[['Origin', s.origin], ['Destination', s.destination], ['Booked', fmtDate(s.bookedAt)], ['Dispatch', s.dispatch ? `Service ${s.dispatch.serviceNumber}` : 'Pending']].map(([l, v]) => <div key={l}><div className="xs muted">{l}</div><div className="bold">{v}</div></div>)}</div>
        <div className="row mt-lg" style={{ gap: 4 }}>{FLOW.map((f, i) => <div key={f} title={f} style={{ flex: 1, height: 8, borderRadius: 4, background: s.status === 'CANCELLED' ? 'var(--red-100)' : i <= idx ? 'var(--green)' : 'var(--border)' }} />)}</div>
        <div className="row between xs muted mt" style={{ marginTop: 6 }}><span>Booked</span><span>Delivered</span></div>
        <h4 className="mt-lg">Transit updates</h4>
        <div className="vtl">{[...s.events].reverse().map((e, i) => <div key={i} className={'ev ' + (i === 0 ? 'now' : 'done')}><b>{e.label}</b> <span className="small muted">· {e.location}</span><div className="xs muted">{fmtDateTime(e.at)}</div>{e.note && <div className="small">{e.note}</div>}</div>)}</div>
        <div className="xs muted">{s.packages} package(s){s.chargeableKg ? ` · ${s.chargeableKg} kg` : ''}{s.expectedBy ? ` · expected by ${fmtDate(s.expectedBy)}` : ''}. Personal details are not shown on public tracking.</div>
      </div>
    </div>
  );
}

export function LgBusiness() {
  useTitle('Business tracking');
  const { business, setBusiness } = useSession();
  const { navigate } = useRouter();
  const [f, setF] = useState({ status: '', q: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const { data } = useApi(business ? '/api/logistics/shipments?' + qs({ ...f, page, pageSize: 10 }) : null, [business]);
  const [view, setView] = useState(null);
  if (business === undefined) return <Spinner />;
  if (!business) return (<><Hero title="Business Tracking" sub="Sign in to see your shipments." /><div className="container page-body center"><ButtonLink to="/logistics/login?next=/logistics/business">Business Login</ButtonLink></div></>);
  const s = data?.summary;
  return (
    <>
      <Hero title="Business Tracking" sub={business.name}>
        <div className="row wrap mt"><ButtonLink to="/logistics/book" variant="gold"><I.LuPlus size={16} /> New booking</ButtonLink><a className="btn btn-light" href={'/api/logistics/shipments?' + qs({ ...f, format: 'csv' })}><I.LuDownload size={16} /> Download report (CSV)</a><Button variant="light" onClick={async () => { await api('/api/logistics/auth/logout', { method: 'POST' }); setBusiness(null); navigate('/logistics'); }}><I.LuLogOut size={16} /> Sign out</Button></div>
      </Hero>
      <div className="container page-body stack">
        {s && <div className="grid g4">{[['Total shipments', s.total], ['Awaiting dispatch', s.booked], ['In transit', s.inTransit], ['Delivered', s.delivered]].map(([l, v]) => <div key={l} className="card stat"><div className="v">{v}</div><div className="l">{l}</div></div>)}</div>}
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 20, alignItems: 'start' }}>
          <div className="card">
            <div className="toolbar">
              <input className="input" style={{ maxWidth: 220 }} placeholder="Search AWB, receiver, city" value={f.q} onChange={(e) => { setF({ ...f, q: e.target.value }); setPage(1); }} aria-label="Search" />
              <select className="select" style={{ maxWidth: 220 }} value={f.status} onChange={(e) => { setF({ ...f, status: e.target.value }); setPage(1); }} aria-label="Status filter"><option value="">All statuses</option>{(data?.statuses || []).map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}</select>
              <input className="input" type="date" style={{ maxWidth: 160 }} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="From date" />
              <input className="input" type="date" style={{ maxWidth: 160 }} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="To date" />
            </div>
            <div className="table-wrap"><table className="table"><thead><tr><th>AWB</th><th>Booked</th><th>Route</th><th>Receiver</th><th>Kg</th><th>Amount</th><th>Status</th></tr></thead>
              <tbody>{data?.items.map((x) => <tr key={x.id} className="clickable" onClick={() => setView(x)}><td className="mono bold">{x.awb}</td><td className="small">{fmtDate(x.createdAt)}</td><td>{x.origin} → {x.destination}</td><td>{x.receiver.name}</td><td>{x.quote.chargeableKg}</td><td>{money(x.quote.total)}</td><td><StatusBadge status={x.statusLabel} /></td></tr>)}</tbody></table></div>
            {data && !data.items.length && <Empty title="No shipments match" />}
            {data && <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
          </div>
          <div className="card card-pad-lg"><h4>Shipments by status</h4>{s && <Donut data={s.byStatus} />}<p className="xs muted">Spend to date (sample rates): <b>{money(s?.spend)}</b></p></div>
        </div>
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={'Shipment ' + (view?.awb || '')} wide>{view && <><ShipmentView s={{ ...view, bookedAt: view.createdAt, packages: view.quote.packages, chargeableKg: view.quote.chargeableKg }} /><div className="grid g2 mt"><div className="card card-pad"><h4>Sender</h4><div className="small">{view.sender.name} · {view.sender.mobile}<br />{view.sender.address}</div></div><div className="card card-pad"><h4>Receiver</h4><div className="small">{view.receiver.name} · {view.receiver.mobile}<br />{view.receiver.address}</div></div></div></>}</Modal>
    </>
  );
}

export function LgEnquiry() {
  useTitle('Cargo enquiry');
  const toast = useToast();
  const f = useForm({ trackingNumber: '', mobile: '', name: '', subject: 'Consignment status', message: '' });
  const [done, setDone] = useState(null);
  return (
    <>
      <Hero title="Cargo Enquiry" sub="Ask about a consignment, rates or bulk bookings." />
      <div className="container page-body" style={{ maxWidth: 720 }}>
        {done ? <div className="card card-pad-lg center"><I.LuCircleCheck size={44} color="var(--green)" /><h2 className="mt">Enquiry recorded</h2><p>Reference <b className="mono">{done.ref}</b></p><Notice tone="warn">{done.message}</Notice></div> : (
          <form className="card card-pad-lg" noValidate onSubmit={async (e) => { e.preventDefault(); const er = {}; if (isMobile(f.values.mobile)) er.mobile = isMobile(f.values.mobile); if (f.values.name.length < 2) er.name = 'Required'; if (f.values.message.length < 10) er.message = 'At least 10 characters'; f.setErrors(er); if (Object.keys(er).length) return; try { setDone(await api('/api/logistics/enquiries', { method: 'POST', body: f.values })); } catch (er2) { f.setErrors(er2.details || {}); toast(er2.message, 'error'); } }}>
            <div className="form-grid">
              <Input label="Tracking (AWB) number" {...f.bind('trackingNumber')} hint="Optional" />
              <Input label="Mobile number" maxLength={10} inputMode="numeric" {...f.bind('mobile')} />
              <Input label="Your name" {...f.bind('name')} />
              <Select label="Subject" {...f.bind('subject')} options={['Consignment status', 'Rates and tariffs', 'Bulk / contract booking', 'Damage or loss', 'Business account', 'Other']} />
              <Input textarea label="Enquiry details" {...f.bind('message')} fieldClass="full" maxLength={1000} />
            </div>
            <Button className="mt">Submit enquiry</Button>
          </form>
        )}
      </div>
    </>
  );
}
export function LgHelp() {
  useTitle('Logistics help');
  return (
    <>
      <Hero title="Help and Support" sub="Cargo service questions." />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 22, alignItems: 'start' }}>
        <div className="card card-pad-lg"><Accordion items={[
          { q: 'What is an AWB number?', a: 'An Air Waybill number uniquely identifies a consignment. In this prototype AWBs are 12-digit demo numbers generated at booking.' },
          { q: 'How are charges calculated?', a: 'By chargeable weight (the higher of actual and volumetric weight: L×W×H/5000), a distance slab and a category multiplier, plus handling per package. These are sample rates for demonstration only.' },
          { q: 'Where do I hand over consignments?', a: 'At the cargo counter in the origin bus station. Counter details would come from APSRTC Logistics.' },
          { q: 'Can I track without logging in?', a: 'Yes — Track AWB is public and shows status and transit events without any personal details.' },
          { q: 'Is this the official APSRTC Logistics portal?', a: 'No. The official portal is logistics-new.apsrtconline.in. This prototype is not connected to APSRTC\'s logistics network.' },
        ]} /></div>
        <div className="card card-pad-lg"><h4>Contact</h4><p className="small">Cargo helpline: <Badge tone="amber">Placeholder — to be confirmed</Badge></p><p className="small">APSRTC 24x7: <a href="tel:149">149</a></p><ButtonLink to="/logistics/enquiry" size="sm" variant="outline">Send an enquiry</ButtonLink></div>
      </div>
    </>
  );
}
