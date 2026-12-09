import React, { useMemo, useState } from 'react';
import { api, useApi, useRouter, useSession, useToast, Link, qs, money, todayIST, fmtDate, fmtDateTime, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Input, Select, PageHero, StatusBadge, Accordion, DemoTag, Segmented, useForm, req, isMobile } from '../../components/ui.jsx';
import { PlaceInput, MitraChat, QR } from '../../components/widgets.jsx';
import { Scene, GalleryArt } from '../../components/Art.jsx';
import { MapView } from '../../components/MapView.jsx';

// =================== Gallery ===================
export function GalleryPage() {
  useTitle('Gallery');
  const { data } = useApi('/api/content/list/gallery');
  const [cat, setCat] = useState('All');
  const [open, setOpen] = useState(null);
  const cats = ['All', ...new Set((data || []).map((g) => g.category))];
  const list = (data || []).filter((g) => cat === 'All' || g.category === cat);
  return (
    <>
      <PageHero title="APSRTC Gallery" subtitle="Buses, stations, services and network visualisations." crumbs={[{ label: 'Gallery' }]} />
      <div className="container page-body">
        <Notice className="mb">Network visualisations are from the reclaim.city dataset (ODbL). Other tiles are original illustrations — authorised APSRTC photographs can be uploaded from the admin dashboard.</Notice>
        <div className="chip-row mb">{cats.map((c) => <button key={c} className="chip" style={{ cursor: 'pointer', ...(c === cat ? { background: 'var(--navy)', color: '#fff', borderColor: 'var(--navy)' } : {}) }} onClick={() => setCat(c)}>{c}</button>)}</div>
        {!data ? <Spinner /> : (
          <div className="gallery-grid">
            {list.map((g) => (
              <button key={g.id} className="gallery-item hover-lift" onClick={() => setOpen(g)} aria-label={'Open ' + g.title}>
                {g.src ? <img src={g.src} alt={g.title} loading="lazy" /> : <GalleryArt kind={g.illustration} />}
                <div className="cap"><b style={{ color: 'var(--navy)' }}>{g.title}</b><div className="xs muted">{g.category}{g.credit ? ' · ' + g.credit : g.kind === 'illustration' ? ' · Illustration' : ''}</div></div>
              </button>
            ))}
          </div>
        )}
      </div>
      {open && (
        <div className="lightbox" onClick={() => setOpen(null)} role="dialog" aria-label={open.title}>
          <button className="icon-btn close" onClick={() => setOpen(null)} aria-label="Close"><I.LuX size={18} /></button>
          <div className="inner" onClick={(e) => e.stopPropagation()}>
            {open.src ? <img src={open.src} alt={open.title} /> : <div style={{ background: '#fff', borderRadius: 10, overflow: 'hidden', maxWidth: 800 }}><GalleryArt kind={open.illustration} /></div>}
            <div className="cap"><b>{open.title}</b> · {open.category}{open.credit ? ' · ' + open.credit : ''}</div>
          </div>
        </div>
      )}
    </>
  );
}

// =================== Wallet ===================
export function WalletPage() {
  useTitle('e-Wallet');
  const { user } = useSession();
  const toast = useToast();
  const { data, reload } = useApi(user ? '/api/wallet' : null, [user]);
  const [amt, setAmt] = useState(500);
  const [method, setMethod] = useState('UPI');
  const [busy, setBusy] = useState(false);
  const topup = async () => {
    setBusy(true);
    try { await new Promise((r) => setTimeout(r, 900)); await api('/api/wallet/topup', { method: 'POST', body: { amount: +amt, method } }); toast(`₹${amt} added (demo)`, 'ok'); reload(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHero title="APSRTC e-Wallet" subtitle="A prepaid balance for faster bookings, refunds and cashback." crumbs={[{ label: 'Wallet' }]} tag={<DemoTag>Prototype simulation</DemoTag>} />
      <div className="container page-body">
        <Notice tone="warn" className="mb" title="Not the official APSRTC Wallet">No real money is processed. Balances and transactions are mock records for demonstration and no payment credentials are stored.</Notice>
        {user === undefined ? <Spinner /> : !user ? (
          <div className="card card-pad-lg center" style={{ maxWidth: 560, margin: '0 auto' }}><I.LuWallet size={44} color="var(--red)" /><h2 className="mt">Sign in to use the e-Wallet</h2><p className="muted">The wallet is linked to your passenger account. Demo account: ravi@apsrtc2.demo / Demo@1234</p><ButtonLink to="/account?next=/wallet">Sign in or register</ButtonLink></div>
        ) : !data ? <Spinner /> : (
          <div className="grid" style={{ gridTemplateColumns: 'minmax(0,380px) minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
            <div className="stack">
              <div className="wallet-card"><div className="small" style={{ opacity: .8 }}>Available balance (demo)</div><div className="bal">{money(data.balance)}</div><div className="small mt" style={{ opacity: .8 }}>{user.name}</div></div>
              <div className="card card-pad-lg stack">
                <h3>Add money (demo)</h3>
                <div className="chip-row">{[200, 500, 1000, 2000].map((v) => <button key={v} className="chip" style={{ cursor: 'pointer', ...(+amt === v ? { borderColor: 'var(--red)', color: 'var(--red)' } : {}) }} onClick={() => setAmt(v)}>₹{v}</button>)}</div>
                <Input label="Amount" type="number" min={data.settings.minTopup} max={data.settings.maxTopup} value={amt} onChange={(e) => setAmt(e.target.value)} hint={`₹${data.settings.minTopup}–₹${data.settings.maxTopup} per top-up; max balance ₹${data.settings.maxBalance}`} />
                <Select label="Method (simulated)" value={method} onChange={(e) => setMethod(e.target.value)} options={[{ value: 'UPI', label: 'UPI' }, { value: 'CARD', label: 'Card (sandbox)' }, { value: 'NETBANKING', label: 'Internet banking' }]} />
                <Button loading={busy} onClick={topup}><I.LuPlus size={16} /> Add ₹{amt || 0}</Button>
              </div>
              {data.settings.cashbackPct > 0 && <Notice title="Promotional cashback (configured)">{data.settings.cashbackLabel}</Notice>}
            </div>
            <div className="card">
              <div className="card-head"><h3>Transaction history</h3><span className="small muted">{data.transactions.length} entries</span></div>
              <div className="table-wrap"><table className="table">
                <thead><tr><th>Date</th><th>Description</th><th className="right">Amount</th><th className="right">Balance</th></tr></thead>
                <tbody>{data.transactions.map((t) => <tr key={t.id}><td className="small">{fmtDateTime(t.createdAt)}</td><td>{t.description}<div className="xs muted mono">{t.ref}</div></td><td className="right bold" style={{ color: t.type === 'CREDIT' ? 'var(--green)' : 'var(--red)' }}>{t.type === 'CREDIT' ? '+' : '−'}{money(t.amount)}</td><td className="right">{money(t.balanceAfter)}</td></tr>)}</tbody>
              </table></div>
              {!data.transactions.length && <Empty title="No transactions yet" />}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// =================== Grievance ===================
export function GrievancePage() {
  useTitle('Grievance');
  const toast = useToast();
  const { data: types } = useApi('/api/grievances/types');
  const [tab, setTab] = useState('new');
  const { values, setValues, errors, setErrors, bind } = useForm({ journeyDate: todayIST(), name: '', mobile: '', email: '', vehicleNumber: '', from: '', to: '', serviceNumber: '', type: '', description: '' });
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [track, setTrack] = useState({ ref: '', mobile: '' });
  const [status, setStatus] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    const er = { name: req(values.name), mobile: isMobile(values.mobile), from: req(values.from), to: req(values.to), type: req(values.type, 'Select a type'), description: values.description.trim().length < 15 ? 'Describe the issue in at least 15 characters' : null };
    Object.keys(er).forEach((k) => !er[k] && delete er[k]);
    setErrors(er); if (Object.keys(er).length) return;
    setBusy(true);
    try { const r = await api('/api/grievances', { method: 'POST', body: values }); setDone(r); setTrack({ ref: r.ref, mobile: values.mobile }); }
    catch (e) { setErrors(e.details || {}); toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const check = async (e) => { e.preventDefault(); setStatus(null); try { setStatus(await api('/api/grievances/status?' + qs(track))); } catch (er) { setStatus({ error: er.message }); } };
  return (
    <>
      <PageHero title="Grievance & Feedback" subtitle="Report an issue with a journey, staff, bus or facility — and track its resolution." crumbs={[{ label: 'Grievance' }]} />
      <div className="container page-body" style={{ maxWidth: 980 }}>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'new', label: 'Register grievance' }, { value: 'track', label: 'Track status' }]} />
        {tab === 'new' && (done ? (
          <div className="card card-pad-lg center mt fade-in"><I.LuCircleCheck size={48} color="var(--green)" /><h2 className="mt">Grievance registered</h2><p>Reference number <b className="mono" style={{ fontSize: 20 }}>{done.ref}</b></p><Notice tone="warn">{done.message}</Notice><div className="row mt" style={{ justifyContent: 'center' }}><Button onClick={() => { setTab('track'); }}>Track status</Button><Button variant="outline" onClick={() => { setDone(null); setValues({ ...values, description: '' }); }}>Submit another</Button></div></div>
        ) : (
          <form className="card card-pad-lg mt" onSubmit={submit} noValidate>
            <div className="form-grid">
              <Input label="Journey date" type="date" max={todayIST()} {...bind('journeyDate')} />
              <Select label="Grievance type" {...bind('type')} placeholder="Select type" options={types || []} />
              <Input label="Passenger name" {...bind('name')} autoComplete="name" />
              <Input label="Mobile number" inputMode="numeric" maxLength={10} {...bind('mobile')} />
              <PlaceInput label="Travel from" value={values.from} onChange={(v) => setValues((s) => ({ ...s, from: v }))} error={errors.from} />
              <PlaceInput label="Travel to" value={values.to} onChange={(v) => setValues((s) => ({ ...s, to: v }))} icon="to" error={errors.to} />
              <Input label="Vehicle number (optional)" {...bind('vehicleNumber')} placeholder="As shown on the bus" />
              <Input label="Service number (optional)" {...bind('serviceNumber')} />
              <Input label="Email (optional)" type="email" {...bind('email')} fieldClass="full" />
              <Input textarea label="Complaint description" {...bind('description')} fieldClass="full" maxLength={1500} hint={`${values.description.length}/1500 — please do not include Aadhaar, bank or card details`} />
            </div>
            <div className="row between wrap mt"><span className="xs muted">Prototype record — not forwarded to APSRTC.</span><Button loading={busy}>Submit grievance</Button></div>
          </form>
        ))}
        {tab === 'track' && (
          <div className="grid mt" style={{ gridTemplateColumns: 'minmax(0,340px) minmax(0,1fr)', gap: 20, alignItems: 'start' }}>
            <form className="card card-pad-lg stack" onSubmit={check}><Input label="Reference number" value={track.ref} onChange={(e) => setTrack({ ...track, ref: e.target.value.toUpperCase() })} placeholder="GRV1234567" required /><Input label="Mobile number" value={track.mobile} maxLength={10} onChange={(e) => setTrack({ ...track, mobile: e.target.value.replace(/\D/g, '') })} required /><Button>Check status</Button></form>
            <div>{status?.error && <Notice tone="error">{status.error}</Notice>}
              {status && !status.error && <div className="card card-pad-lg fade-in"><div className="row between"><h3 className="mb0">{status.ref}</h3><StatusBadge status={status.status} /></div><p className="small muted">{status.type} · {status.from} → {status.to} · journey {fmtDate(status.journeyDate)}</p>
                <div className="vtl mt">{status.timeline.map((t, i) => <div key={i} className={'ev ' + (i === status.timeline.length - 1 ? 'now' : 'done')}><b>{t.status}</b><div className="xs muted">{fmtDateTime(t.at)}</div>{t.note && <div className="small">{t.note}</div>}</div>)}</div>
                {status.response && <Notice title="Response">{status.response}</Notice>}</div>}
              {!status && <div className="card"><Empty icon={I.LuMessageSquare} title="Track a grievance">Enter the reference number you received.</Empty></div>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// =================== Women's travel information ===================
export function WomenPage() {
  useTitle("Women's travel information");
  const { data } = useApi('/api/content/page/women');
  const { lang } = useLang();
  if (!data) return <Spinner />;
  return (
    <>
      <PageHero title={data.title} subtitle={data.summary} crumbs={[{ label: "Women's Travel Information" }]} tag={<Badge tone="gold">Information only</Badge>} />
      <div className="container page-body stack-lg">
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          {data.categories.map((c, i) => (
            <div key={c.name} className="card cat-card hover-lift">
              <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico"><I.LuBus size={20} /></span></span>
              <div className="xs muted">Category {i + 1}</div>
              <h3 className="mb0">{c.name}</h3>
              <div className="small" style={{ color: 'var(--navy)' }}>{c.te} · {c.hi}</div>
              <div className="small muted">{c.note}</div>
            </div>
          ))}
        </div>
        <div className="grid g2">
          <div className="card card-pad-lg">
            <h3><I.LuIdCard size={18} /> What to show</h3>
            <p>Show your <b>Aadhaar card</b> to the conductor when boarding one of the five categories above, subject to official conditions.</p>
            <p className="small muted">{data.schemeNote}</p>
            <Notice tone="warn" title="Please confirm before travel">{data.advisory}</Notice>
          </div>
          <div className="card card-pad-lg">
            <h3>Frequently asked questions</h3>
            <Accordion items={data.faqs} />
            <p className="small mt">Ask in English, Telugu or Hindi: <Link to="/mitra">APSRTC Mitra</Link></p>
          </div>
        </div>
        <Notice><b>Privacy:</b> this website never asks for Aadhaar numbers or images, performs no Aadhaar OTP verification and does not book free-fare tickets. Looking for the Digital PwD Bus Pass? See <Link to="/bus-pass">Digital Bus Pass Information</Link>.</Notice>
      </div>
    </>
  );
}

// =================== Digital bus pass ===================
export function BusPassPage() {
  useTitle('Digital bus pass information');
  const { data } = useApi('/api/content/page/buspass');
  if (!data) return <Spinner />;
  return (
    <>
      <PageHero title={data.title} subtitle={data.subtitle} crumbs={[{ label: 'Digital Bus Pass Information' }]} tag={<Badge tone="gold">Information only</Badge>} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <div className="stack">
          {data.sections.map((s, i) => (
            <div key={i} className="card card-pad-lg row top" style={{ gap: 16 }}>
              <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico">{[I.LuInfo, I.LuIdCard, I.LuQrCode, I.LuBus, I.LuUsers, I.LuCreditCard, I.LuCalendarDays, I.LuSmartphone][i] ? React.createElement([I.LuInfo, I.LuIdCard, I.LuQrCode, I.LuBus, I.LuUsers, I.LuCreditCard, I.LuCalendarDays, I.LuSmartphone][i], { size: 19 }) : null}</span></span>
              <div><h3>{s.h}</h3><p className="mb0 muted">{s.p}</p></div>
            </div>
          ))}
          <div className="card card-pad-lg"><h3>Frequently asked questions</h3><Accordion items={data.faqs} /></div>
          <p className="xs muted">Source: {data.source}</p>
        </div>
        <aside className="stack summary-box">
          <div className="card card-pad-lg center">
            <div className="kicker">QR verification concept</div>
            <div style={{ position: 'relative', display: 'inline-block' }}><QR text="APSRTC 2.0 PROTOTYPE - DIGITAL PWD BUS PASS CONCEPT - NON-OPERATIONAL - NO PERSONAL DATA" size={150} /></div>
            <div className="demo-tag mt" style={{ marginTop: 10 }}>Non-operational illustration</div>
            <p className="small muted mt">{data.qrConcept}</p>
          </div>
          <Notice tone="warn" title="Not connected to SADAREM">This prototype does not collect SADAREM IDs, Aadhaar details, certificates, photographs or medical information, and does not connect to any government identity system.</Notice>
          <div className="card card-pad-lg"><h4>Apply officially</h4><p className="small">APSRTC Official Mobile App, or WhatsApp "Mana Mitra" <a href="https://wa.me/919552300009" target="_blank" rel="noreferrer"><b>9552300009</b></a>.</p><Link to="/women" className="small">Looking for women's travel information? →</Link></div>
        </aside>
      </div>
    </>
  );
}

// =================== Tourism ===================
export function TourismPage() {
  useTitle('Tourism explorer');
  const { data } = useApi('/api/tourism');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('All');
  const tags = ['All', ...new Set((data || []).flatMap((d) => d.tags))];
  const list = (data || []).filter((d) => (tag === 'All' || d.tags.includes(tag)) && (!q || (d.name + d.description + d.district).toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <PageHero title="Andhra Pradesh Tourism Explorer" subtitle="Plan trips to hills, caves, canyons, backwaters, temples and beaches — and see which services in our dataset reach them." crumbs={[{ label: 'Tourism Explorer' }]} />
      <div className="container page-body">
        <div className="row wrap mb"><div className="place-input" style={{ flex: '1 1 260px' }}><span className="icon"><I.LuSearch size={16} /></span><input className="input" placeholder="Search destinations" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search destinations" /></div>
          <div className="chip-row">{tags.map((t) => <button key={t} className="chip" style={{ cursor: 'pointer', ...(t === tag ? { background: 'var(--navy)', color: '#fff' } : {}) }} onClick={() => setTag(t)}>{t}</button>)}</div></div>
        {!data ? <Spinner /> : <div className="grid g3">{list.map((d) => (
          <Link key={d.id} to={`/tourism/${d.id}`} className="card dest-card hover-lift">
      <div className="dest-art">
  <img
    src={`/media/tourism/${d.id}.jpg`}
    alt={d.name}
  />

  <div className="tagline">
    {d.tags.map((x) => (
      <Badge key={x}>{x}</Badge>
    ))}
  </div>
</div>
            <div className="card-pad"><h3 className="mb0">{d.name}</h3><div className="xs muted mb" style={{ marginBottom: 8 }}>{d.district} · best {d.bestTime}</div><p className="small muted mb0">{d.description}</p></div>
          </Link>
        ))}</div>}
        {data && !list.length && <Empty title="No destinations match" />}
        <p className="xs muted mt">Illustrations are original artwork. Destination descriptions are general information; check local conditions before travel.</p>
      </div>
    </>
  );
}
export function TourismDetail({ id }) {
  const { data, error } = useApi('/api/tourism/' + id);
  useTitle(data?.name);
  const { navigate } = useRouter();
  if (error) return <div className="container page-body"><Notice tone="error">{error.message}</Notice></div>;
  if (!data) return <Spinner />;
  return (
    <>
      <section style={{ position: 'relative', height: 340, overflow: 'hidden', background: 'var(--navy)' }}>
      <img
  src={`/media/tourism/${data.id}.jpg`}
  alt={data.name}
  style={{
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover'
  }}
/>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(11,26,46,0) 30%, rgba(11,26,46,.85))' }} />
        <div className="container" style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', paddingBottom: 28 }}>
          <div className="small" style={{ color: '#DCE4EF' }}><Link to="/tourism" style={{ color: '#fff' }}>Tourism Explorer</Link> / {data.name}</div>
          <h1 style={{ color: '#fff', margin: '6px 0' }}>{data.name}</h1>
          <div className="row wrap">{data.tags.map((t) => <Badge key={t}>{t}</Badge>)}<span style={{ color: '#DCE4EF' }} className="small"><I.LuMapPin size={14} /> {data.district}</span></div>
        </div>
      </section>
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 380px', gap: 22, alignItems: 'start' }}>
        <div className="stack">
          <div className="card card-pad-lg"><h2>About</h2><p>{data.description}</p><dl className="kv"><dt>Best time</dt><dd>{data.bestTime}</dd><dt>Location</dt><dd>{data.lat.toFixed(3)}°N, {data.lon.toFixed(3)}°E</dd></dl></div>
          <div className="card card-pad-lg"><h3>Attractions</h3><div className="grid g2" style={{ gap: 10 }}>{data.attractions.map((a) => <div key={a} className="row" style={{ gap: 10 }}><I.LuStar size={16} color="var(--gold)" /><span>{a}</span></div>)}</div></div>
          <div className="card">
            <div className="card-head"><h3>Getting there by bus</h3><DemoTag>Dataset</DemoTag></div>
            <div className="card-pad stack">
              {data.connections.map((c) => (
                <div key={c.hub} className="leg-block" style={{ marginBottom: 0 }}>
                  <div className="row between wrap"><b style={{ color: 'var(--navy)' }}>From {c.hub}</b><Badge tone={c.services ? 'green' : 'gray'}>{c.services} service{c.services === 1 ? '' : 's'}/day in dataset</Badge></div>
                  {c.sample?.length > 0 && <table className="table mt" style={{ fontSize: 13 }}><tbody>{c.sample.map((s) => <tr key={s.serviceId}><td className="mono bold">{s.depart}</td><td>{s.type} #{s.number}</td><td className="muted">to {s.alight} · {s.arrive}</td><td><Link to={`/track?service=${encodeURIComponent(s.serviceId)}`}>Route</Link></td></tr>)}</tbody></table>}
                  {c.services > 0 && <Button size="sm" variant="outline" className="mt" onClick={() => navigate('/search?' + qs({ from: c.hub, to: data.nearbyStops?.[0]?.name || data.name, date: new Date(Date.now() + 86400000 + 330 * 60000).toISOString().slice(0, 10), pax: 1 }))}>Search tickets</Button>}
                </div>
              ))}
              <p className="xs muted">{data.dataNote}</p>
            </div>
          </div>
        </div>
        <aside className="stack summary-box">
          <MapView stops={[{ lat: data.lat, lon: data.lon, name: data.name }, ...data.nearbyStops.slice(0, 4).map((s) => ({ ...s, time: 'bus stop' }))].sort((a, b) => a.lon - b.lon)} height={300} banner={null} markersOnly />
          <div className="card card-pad"><h4>Nearest stops in dataset</h4>{data.nearbyStops.map((s) => <div key={s.id} className="row small" style={{ padding: '4px 0' }}><I.LuMapPin size={14} color="var(--red)" /> {s.name}</div>)}</div>
        </aside>
      </div>
    </>
  );
}

// =================== Mitra page ===================
export function MitraPage() {
  useTitle('APSRTC Mitra');
  return (
    <>
      <PageHero title="APSRTC Mitra" subtitle="A multilingual assistant for passenger, cargo and information services — in English, Telugu and Hindi, with voice input where your browser supports it." crumbs={[{ label: 'APSRTC Mitra' }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <MitraChat embedded />
        <aside className="stack">
          <div className="card card-pad-lg"><h4>How Mitra answers</h4><ul className="small muted" style={{ paddingLeft: 18, margin: 0 }}><li>Bus routes and timings from the timetable dataset ("buses from Guntur to Tirupati").</li><li>Ticket status with PNR + mobile, AWB tracking with the AWB number.</li><li>An editable knowledge base in three languages (admin dashboard).</li><li>An optional AI provider, configured by environment variable and grounded in the same facts.</li></ul></div>
          <Notice tone="warn" title="Guard-rails">Mitra does not invent fares, schedules, official rules, refund amounts or live bus locations. For anything it cannot answer it points to APSRTC customer support (149).</Notice>
          <div className="card card-pad-lg"><h4>Voice</h4><p className="small muted mb0">Tap the microphone to speak (en-IN, te-IN, hi-IN via the browser's speech recognition) and the speaker icon to have replies read aloud.</p></div>
        </aside>
      </div>
    </>
  );
}

// =================== Help / Contact / About / Privacy / Terms ===================
export function HelpPage() {
  useTitle('Help and support');
  const { data } = useApi('/api/content/list/faqs');
  const [cat, setCat] = useState('All');
  const cats = ['All', ...new Set((data || []).map((f) => f.cat))];
  return (
    <>
      <PageHero title="Help and Support" subtitle="Answers to common questions about booking, payments, cancellations, passes, cargo and more." crumbs={[{ label: 'Help and Support' }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <div className="card card-pad-lg">
          <div className="chip-row mb">{cats.map((c) => <button key={c} className="chip" style={{ cursor: 'pointer', ...(c === cat ? { background: 'var(--navy)', color: '#fff' } : {}) }} onClick={() => setCat(c)}>{c}</button>)}</div>
          {!data ? <Spinner /> : <Accordion items={data.filter((f) => cat === 'All' || f.cat === cat)} />}
        </div>
        <aside className="stack">
          <div className="card card-pad-lg"><h4><I.LuSmartphone size={16} /> Mobile applications</h4><p className="small muted">The official APSRTC app is available on Google Play and the App Store (per the APSRTC FAQ). Search "APSRTC Official" in your app store. Direct links will be added once verified.</p></div>
          <div className="card card-pad-lg"><h4><I.LuHeadset size={16} /> Still need help?</h4><p className="small">24x7: <a href="tel:149">149</a> / <a href="tel:08662570005">0866-2570005</a></p><ButtonLink to="/mitra" size="sm" variant="outline">Ask APSRTC Mitra</ButtonLink> <ButtonLink to="/grievance" size="sm" variant="ghost">Raise a grievance</ButtonLink></div>
        </aside>
      </div>
    </>
  );
}
export function ContactPage() {
  useTitle('Contact us');
  const { data } = useApi('/api/content/page/contacts');
  return (
    <>
      <PageHero title="Contact Us" subtitle="Helplines and support desks. Verified details are marked with their source; unverified ones are clearly shown as placeholders." crumbs={[{ label: 'Contact Us' }]} />
      <div className="container page-body grid g2">
        {(data?.groups || []).map((g) => (
          <div key={g.group} className="card card-pad-lg">
            <h3>{g.group}</h3>
            {g.items.map((it) => (
              <div key={it.label} className="row top" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico" style={{ width: 34, height: 34 }}>{it.href?.startsWith('tel') ? <I.LuPhone size={16} /> : it.href?.startsWith('mailto') ? <I.LuMail size={16} /> : <I.LuInfo size={16} />}</span></span>
                <div className="grow"><div className="xs muted">{it.label}</div>{it.href ? <a href={it.href} target={it.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className="bold">{it.value}</a> : <div className={'bold ' + (it.placeholder ? 'muted' : '')}>{it.value}</div>}
                  <div className="xs">{it.placeholder ? <Badge tone="amber">Placeholder</Badge> : it.source && <span className="muted">Source: {it.source}</span>}</div></div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
export function AboutPage() {
  useTitle('About');
  const { data: cats } = useApi('/api/content/list/categories');
  const { data: home } = useApi('/api/content/home');
  const net = home?.network;
  return (
    <>
      <PageHero title="About APSRTC" subtitle="The Andhra Pradesh State Road Transport Corporation and this APSRTC 2.0 proposal." crumbs={[{ label: 'About' }]} />
      <div className="container page-body stack-lg">
        <div className="grid g2">
          <div className="card card-pad-lg"><h2>APSRTC overview</h2><p>APSRTC is the state road transport undertaking of Andhra Pradesh, headquartered at RTC House, Pandit Nehru Bus Station, Vijayawada. It operates rural, intercity, interstate and city bus services, a cargo and logistics service, and online reservation through apsrtconline.in.</p>
            <dl className="kv"><dt>Founded</dt><dd>11 January 1958</dd><dt>Fleet</dt><dd>11,495 buses (March 2025)</dd><dt>Depots</dt><dd>129 (March 2025)</dd><dt>Bus stations</dt><dd>423 (March 2025)</dd></dl>
            <p className="xs muted mt">Figures as published in public records (Wikipedia, citing APSRTC, March 2025). For reference only.</p></div>
          <div className="card card-pad-lg"><h2>Network connectivity</h2><p>The community timetable dataset used by this prototype maps:</p>
            {net && <div className="grid g2" style={{ gap: 12 }}>{[['Daily services', net.services], ['Bus stops', net.stops], ['Corridors / routes', net.routes], ['City services', net.cityServices]].map(([l, v]) => <div key={l} className="card stat" style={{ background: 'var(--bg)' }}><div className="v">{v.toLocaleString('en-IN')}</div><div className="l">{l}</div></div>)}</div>}
            <p className="xs muted mt">{net?.source}</p></div>
        </div>
        <div>
          <div className="section-head"><div><span className="kicker">Bus categories</span><h2>Service categories</h2><p>Categories documented in APSRTC reference material, plus categories found in the timetable dataset. Dataset counts are services per day.</p></div></div>
          <div className="grid g3">{(cats || []).map((c) => (
            <div key={c.id} className="card cat-card">
              <div className="row between"><h3 className="mb0">{c.name}</h3><Badge tone={c.ac ? 'blue' : 'gray'}>{c.ac ? 'AC' : 'Non-AC'}</Badge></div>
              <div className="xs muted">{c.tier} · {c.layout}</div>
              <p className="small muted mb0">{c.description}</p>
              <div className="xs">{c.datasetServices ? <Badge tone="green">{c.datasetServices.toLocaleString('en-IN')} services/day in dataset</Badge> : <Badge tone="gray">Not in imported dataset</Badge>}{c.fromDataset && <> <Badge tone="gold">From dataset</Badge></>}</div>
            </div>
          ))}</div>
        </div>
        <div className="card card-pad-lg"><h2>About APSRTC 2.0</h2>
          <p>APSRTC 2.0 is a proposal by four students of SRM University – AP to modernise passenger, cargo and information services. It is a <b>prototype</b>: it is not approved, endorsed or operated by APSRTC and is not connected to APSRTC systems.</p>
          <div className="grid g4 mt">{[['Existing services represented', 'Booking, ticket status, cancellation, timetable, tracking, wallet, gallery, grievance, logistics, passes', 'blue'], ['New improvements proposed', 'Round-trip planner, multilingual Mitra, tourism explorer, punctuality insights, unified admin', 'green'], ['Simulated', 'Payments, wallet, seat occupancy, fares, GPS positions, refunds, cargo tracking', 'amber'], ['Needs APSRTC authorisation', 'OPRS reservation, payment gateway, live GPS, SADAREM, logistics network, SMS/email', 'red']].map(([h, p, tone]) => <div key={h} className="card card-pad" style={{ background: 'var(--bg)' }}><Badge tone={tone}>{h}</Badge><p className="small muted mt mb0">{p}</p></div>)}</div>
        </div>
      </div>
    </>
  );
}
export function LegalPage({ kind }) {
  useTitle(kind === 'privacy' ? 'Privacy policy' : 'Terms');
  const privacy = [
    ['What this prototype collects', 'Passenger names, ages, genders and a mobile number/email for demonstration bookings; account details if you register; grievance and cargo enquiry text you submit. Do not enter real personal data during demonstrations.'],
    ['What it never collects', 'Card CVVs, banking passwords, UPI PINs, Aadhaar numbers or images, SADAREM IDs, disability certificates or medical information.'],
    ['How it is stored', 'In a local file on the demonstration server. Passwords are hashed with scrypt; sessions use signed, HTTP-only cookies; administrators see masked mobile numbers unless their role requires full details, and every admin action is written to an audit log.'],
    ['Sharing', 'No data is sent to APSRTC or third parties. If an AI provider is configured for APSRTC Mitra, only the chat message and public knowledge-base text are sent to that provider.'],
    ['Retention', 'Demonstration data can be reset at any time with the reseed command. Uploaded gallery images stay on the demo server until removed.'],
    ['Contact', 'For questions about this prototype, contact the project team (see Contact Us).'],
  ];
  const terms = [
    ['Prototype status', 'APSRTC 2.0 is a student-developed prototype. It is not an official APSRTC service and is not approved, endorsed or operated by APSRTC. These terms are separate from, and do not replace, the official APSRTC e-ticket terms and conditions.'],
    ['Tickets', 'All tickets generated here are marked "DEMO ONLY – NOT VALID FOR TRAVEL" and cannot be used on APSRTC buses.'],
    ['Fares and schedules', 'Fares are indicative demonstration values. Timetables come from a community dataset (reclaim.city, ODbL) and may be incomplete or outdated. Always confirm with APSRTC.'],
    ['Payments, wallet and refunds', 'All payments, wallet balances, cashback and refunds are simulated; no money moves. Refund calculations use APSRTC\'s published slabs for illustration only.'],
    ['Tracking and cargo', 'Bus positions are simulated from the timetable. Cargo bookings, AWB numbers and tracking events are demonstration records and use sample rates.'],
    ['Acceptable use', 'Do not attempt to misuse the demonstration, upload unlawful content or enter real sensitive data.'],
  ];
  const list = kind === 'privacy' ? privacy : terms;
  return (
    <>
      <PageHero title={kind === 'privacy' ? 'Privacy Policy (prototype)' : 'Terms and Conditions (prototype)'} subtitle={kind === 'privacy' ? 'How this demonstration handles information.' : 'Prototype terms — distinct from official APSRTC terms.'} crumbs={[{ label: kind === 'privacy' ? 'Privacy' : 'Terms' }]} />
      <div className="container page-body" style={{ maxWidth: 860 }}>
        <div className="card card-pad-lg stack">{list.map(([h, p]) => <div key={h}><h3>{h}</h3><p className="muted mb0">{p}</p></div>)}<p className="xs muted">Last updated December 2026.</p></div>
      </div>
    </>
  );
}
