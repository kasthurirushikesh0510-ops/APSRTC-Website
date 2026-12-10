import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useApi, useRouter, Link, qs, todayIST, addDays, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { prefetchHandlers } from '../../lib/prefetch.js';
import { loaderFor } from '../../routes/loaders.js';
import { I, Button, ButtonLink, Segmented, Accordion, Badge, Notice, DemoTag, Spinner, ChunkErrorBoundary } from '../../components/ui.jsx';
import { PlaceInput, RouteLine } from '../../components/PlaceInput.jsx';
import { Scene, BusArt } from '../../components/Art.jsx';

const LazyMitraChat = lazy(() => import('../../components/MitraChat.jsx'));

function InlineMitra() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);
  const placeholder = <div className="card" style={{ height: 640, display: 'grid', placeItems: 'center' }}><Spinner /></div>;
  return (
    <div ref={ref} style={{ minHeight: 640 }}>
      {visible ? (
        <ChunkErrorBoundary>
          <Suspense fallback={placeholder}>
            <LazyMitraChat embedded />
          </Suspense>
        </ChunkErrorBoundary>
      ) : placeholder}
    </div>
  );
}

export function SearchForm({ initial = {}, compact }) {
  const { t } = useLang();
  const { navigate } = useRouter();
  const [trip, setTrip] = useState(initial.ret ? 'round' : 'one');
  const [from, setFrom] = useState(initial.from || '');
  const [to, setTo] = useState(initial.to || '');
  const [date, setDate] = useState(initial.date || addDays(todayIST(), 1));
  const [ret, setRet] = useState(initial.ret || addDays(todayIST(), 3));
  const [pax, setPax] = useState(initial.pax || 1);
  const [err, setErr] = useState({});
  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (!from.trim()) er.from = 'Enter origin'; if (!to.trim()) er.to = 'Enter destination';
    if (from && to && from.trim().toLowerCase() === to.trim().toLowerCase()) er.to = 'Must differ from origin';
    if (trip === 'round' && ret < date) er.ret = 'Return must be on or after journey date';
    setErr(er);
    if (Object.keys(er).length) return;
    sessionStorage.removeItem('draft');
    navigate('/search?' + qs({ from, to, date, ret: trip === 'round' ? ret : '', pax }));
  };
  return (
    <form className={compact ? '' : 'search-card'} onSubmit={submit} aria-label="Search buses">
      <div className="row between wrap">
        <Segmented value={trip} onChange={setTrip} options={[{ value: 'one', label: t('oneWay') }, { value: 'round', label: t('roundTrip') }]} />
        {trip === 'round' && <span className="small muted"><I.LuBadgePercent size={15} style={{ verticalAlign: -3, color: 'var(--red)' }} /> Return-journey offer applies when both journeys are booked together</span>}
      </div>
      <div className={'search-grid' + (trip === 'one' ? ' oneway' : '')}>
        <PlaceInput label={t('from')} value={from} onChange={setFrom} error={err.from} />
        <button type="button" className="swap-btn" onClick={() => { setFrom(to); setTo(from); }} aria-label="Swap origin and destination"><I.LuArrowLeftRight size={18} /></button>
        <PlaceInput label={t('to')} value={to} onChange={setTo} icon="to" error={err.to} />
        <div className="field wide"><label htmlFor="jd">{t('date')}</label><input id="jd" className="input" type="date" value={date} min={todayIST()} max={addDays(todayIST(), 60)} onChange={(e) => setDate(e.target.value)} /></div>
        {trip === 'round' && <div className="field wide"><label htmlFor="rd">{t('returnDate')}</label><input id="rd" className={'input' + (err.ret ? ' invalid' : '')} type="date" value={ret} min={date} max={addDays(todayIST(), 60)} onChange={(e) => setRet(e.target.value)} />{err.ret && <span className="field-error">{err.ret}</span>}</div>}
        <div className="field wide"><label htmlFor="px">{t('passengers')}</label><select id="px" className="select" value={pax} onChange={(e) => setPax(+e.target.value)}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} {n > 1 ? 'passengers' : 'passenger'}</option>)}</select></div>
        <Button size="lg" className="wide"><I.LuSearch size={18} /> {t('search')}</Button>
      </div>
    </form>
  );
}

const CITIES = [
  { name: 'Vijayawada', lat: 16.51, lon: 80.62, image: '/Vijayawada.webp', landmark: 'Prakasam Barrage', placement: 'bottom' },
  { name: 'Visakhapatnam', lat: 17.69, lon: 83.22, image: '/visakhapatnam.webp', landmark: 'RK Beach Coastline', placement: 'bottom-left' },
  { name: 'Tirupati', lat: 13.63, lon: 79.42, image: '/Tirupathi.webp', landmark: 'Tirumala Temple', placement: 'top' },
  { name: 'Kurnool', lat: 15.83, lon: 78.04, image: '/Kurnool.webp', landmark: 'Konda Reddy Fort', placement: 'top-right' },
];
const pos = (lat, lon) => ({ left: `${((lon - 76.6) / 8.3) * 100}%`, top: `${((19.3 - lat) / 6.9) * 100}%` });

function HeroNetworkMap() {
  const [activeCity, setActiveCity] = useState(null);
  const [nudge, setNudge] = useState({ x: 0, y: 0 });
  const popupRefs = useRef({});

  const updateBounds = useCallback((cityName) => {
    const el = cityName ? popupRefs.current[cityName] : null;
    if (!el) {
      setNudge({ x: 0, y: 0 });
      return;
    }
    const prevX = el.style.getPropertyValue('--nudge-x');
    const prevY = el.style.getPropertyValue('--nudge-y');
    el.style.setProperty('--nudge-x', '0px');
    el.style.setProperty('--nudge-y', '0px');
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--nudge-x', prevX || '0px');
    el.style.setProperty('--nudge-y', prevY || '0px');

    const pad = 12;
    const headerEl = document.querySelector('.header');
    const minTop = headerEl ? Math.max(pad, headerEl.getBoundingClientRect().bottom + 8) : pad;
    const maxBottom = window.innerHeight - pad;
    const minLeft = pad;
    const maxRight = window.innerWidth - pad;

    let dx = 0;
    let dy = 0;
    if (rect.right > maxRight) dx = maxRight - rect.right;
    else if (rect.left < minLeft) dx = minLeft - rect.left;
    if (rect.bottom > maxBottom) dy = maxBottom - rect.bottom;
    else if (rect.top < minTop) dy = minTop - rect.top;

    setNudge({ x: Math.round(dx), y: Math.round(dy) });
  }, []);

  useLayoutEffect(() => {
    updateBounds(activeCity);
  }, [activeCity, updateBounds]);

  useEffect(() => {
    if (!activeCity) return undefined;
    const onResize = () => updateBounds(activeCity);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize);
    };
  }, [activeCity, updateBounds]);

  return (
    <div className="hero-art">
      <img className="hero-map-img" src="/network-art.webp" alt="" aria-hidden="true" fetchPriority="high" loading="eager" />
      {CITIES.map((city) => {
        const isActive = activeCity === city.name;
        const popupStyle = isActive
          ? { '--nudge-x': `${nudge.x}px`, '--nudge-y': `${nudge.y}px` }
          : undefined;
        return (
          <div
            key={city.name}
            className={'city-pin' + (isActive ? ' is-active' : '')}
            style={pos(city.lat, city.lon)}
            onMouseEnter={() => setActiveCity(city.name)}
            onMouseLeave={() => setActiveCity((cur) => (cur === city.name ? null : cur))}
          >
            <button
              type="button"
              className="city-trigger"
              aria-label={`${city.name} — ${city.landmark}`}
              aria-expanded={isActive}
              onFocus={() => setActiveCity(city.name)}
              onBlur={() => setActiveCity((cur) => (cur === city.name ? null : cur))}
            >
              <span className="city-dot" aria-hidden="true" />
              <span className="city-label">{city.name}</span>
            </button>
            <div
              ref={(node) => { popupRefs.current[city.name] = node; }}
              className={`city-popup-pos place-${city.placement}`}
              style={popupStyle}
              aria-hidden={!isActive}
            >
              <div className="city-popup" role="tooltip">
                <img className="city-popup-img" src={city.image} alt={`${city.name} — ${city.landmark}`} loading="eager" decoding="async" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Home() {
  useTitle();
  const { t } = useLang();
  const { navigate } = useRouter();
  const { data } = useApi('/api/content/home');
  const { data: faqs } = useApi('/api/content/list/faqs');
  const net = data?.network;
  const tomorrow = addDays(todayIST(), 1);
  const tiles = [
    ['/ticket-status', t('status'), I.LuTicket], ['/cancel', t('cancel'), I.LuCircleX], ['/track', t('track'), I.LuNavigation],
    ['/timetable', t('timetable'), I.LuCalendarDays], ['/wallet', t('wallet'), I.LuWallet], ['/grievance', t('grievance'), I.LuMessageSquare],
  ];
  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="fade-in">
            <div className="eyebrow"><I.LuBus size={16} /> APSRTC · Passenger services platform</div>
            <h1>{t('heroTitle')}</h1>
            <p className="lead">{t('heroText')}</p>
            {net && (
              <>
                <div className="hero-stats">
                  <div><div className="n">{net.services.toLocaleString('en-IN')}</div><div className="l">daily services mapped</div></div>
                  <div><div className="n">{net.stops.toLocaleString('en-IN')}</div><div className="l">bus stops</div></div>
                  <div><div className="n">{net.depots}</div><div className="l">depots in dataset</div></div>
                </div>
                <div className="hero-source">Network figures from the community GTFS dataset (reclaim.city, Nov 2026) — unofficial.</div>
              </>
            )}
          </div>
          <HeroNetworkMap />
        </div>
      </section>

      <div className="container search-wrap">
        <SearchForm />
        <div className="quick-tiles">
          {tiles.map(([to, l, Ico]) => <Link key={to} to={to} className="tile hover-lift" {...prefetchHandlers(loaderFor(to))}><span className="ico"><Ico size={18} /></span><span className="t">{l}</span></Link>)}
        </div>
      </div>

      {/* announcements + promotions */}
      <section className="section">
        <div className="container grid" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', gap: 24 }}>
          <div className="card card-pad-lg">
            <div className="row between"><h2 style={{ margin: 0 }}>{t('announcements')}</h2><Badge tone="gray">{data?.announcements?.length || 0} active</Badge></div>
            <div className="ann-list mt">
              {data?.announcements?.map((a) => (
                <div className="ann" key={a.id}>
                  <div className="date"><I.LuBell size={18} /></div>
                  <div className="grow">
                    <div className="row wrap" style={{ gap: 8 }}><b style={{ color: 'var(--navy)' }}>{a.title}</b><Badge tone={a.tag === 'Notice' ? 'amber' : 'red'}>{a.tag}</Badge></div>
                    <div className="small muted">{a.body}</div>
                    <div className="xs muted mt" style={{ marginTop: 4 }}>Source: {a.source}{a.link && <> · <Link to={a.link}>Read more</Link></>}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="band red" style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="kicker" style={{ color: 'var(--gold)' }}>Round-trip booking</span>
            <h2>Book onward and return together</h2>
            <p>Choose both journeys in one search, see a combined summary with a separate fare breakdown for each leg, and pay once.</p>
            {data?.returnDiscount?.enabled && <div className="chip-row"><span className="chip"><I.LuBadgePercent size={15} /> {data.returnDiscount.pct}% off return base fare</span><span className="chip">Demo rule</span></div>}
            <p className="xs mt" style={{ opacity: .85 }}>{data?.returnDiscount?.conditions}</p>
            <div style={{ marginTop: 'auto' }}><Button variant="gold" onClick={() => window.scrollTo({ top: 300, behavior: 'smooth' })}>Plan a round trip <I.LuArrowRight size={16} /></Button></div>
          </div>
        </div>
      </section>

      {/* popular routes */}
      <section className="section alt">
        <div className="container">
          <div className="section-head">
            <div><span className="kicker">From the network dataset</span><h2>{t('popular')}</h2><p>Daily intercity services counted from the timetable dataset. Select a route to see tomorrow's buses.</p></div>
            <ButtonLink to="/timetable" variant="outline">Full timetable</ButtonLink>
          </div>
          <div className="grid g3">
            {(data?.popularRoutes || Array(6).fill(null)).slice(0, 9).map((r, i) => r ? (
              <button key={i} className="card route-card hover-lift" onClick={() => navigate('/search?' + qs({ from: r.from, to: r.to, date: tomorrow, pax: 1 }))}>
                <RouteLine from={r.from} to={r.to} />
                <div className="row wrap small muted" style={{ gap: 14 }}><span><b style={{ color: 'var(--navy)' }}>{r.servicesPerDay}</b> services/day</span>{r.firstDeparture && <span>First at <b style={{ color: 'var(--navy)' }}>{r.firstDeparture}</b></span>}</div>
                <div className="chip-row">{r.types.filter((ty) => ty !== 'Category not specified').map((ty) => <Badge key={ty} tone="gray">{ty}</Badge>)}</div>
              </button>
            ) : <div key={i} className="skeleton" style={{ height: 130 }} />)}
          </div>
        </div>
      </section>

      {/* women + bus pass */}
      <section className="section">
        <div className="container grid g2">
          <div className="band navy">
            <span className="kicker" style={{ color: 'var(--gold)' }}><I.LuHeart size={13} /> {t('women')}</span>
            <h2>Travel facility for women on five bus categories</h2>
            <p>Women can avail of the applicable travel facility by showing their Aadhaar card, subject to official conditions.</p>
            <div className="chip-row">{['Pallevelugu', 'Ultra Pallevelugu', 'City Ordinary', 'Metro Express', 'Express'].map((c) => <span className="chip" key={c}>{c}</span>)}</div>
            <div className="row mt-lg"><ButtonLink to="/women" variant="gold">View details</ButtonLink><span className="xs" style={{ opacity: .8 }}>Information only — confirm current conditions with APSRTC.</span></div>
          </div>
          <div className="card card-pad-lg" style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="kicker"><I.LuAccessibility size={13} /> {t('buspass')}</span>
            <h2>Digital PwD Bus Pass</h2>
            <p className="muted">Under the Divyanga Shakthi scheme, eligible persons with disabilities apply with their SADAREM ID through the APSRTC Official Mobile App or Mana Mitra WhatsApp (9552300009). The pass carries a QR code for verification.</p>
            <div className="grid g3" style={{ gap: 10 }}>
              {[['Zero-fare', '5 categories'], ['50% concession', 'select categories'], ['Rs 100', 'issuance fee']].map(([a, b]) => <div key={a} className="card" style={{ padding: 12, background: 'var(--bg)' }}><div className="bold" style={{ color: 'var(--navy)' }}>{a}</div><div className="xs muted">{b}</div></div>)}
            </div>
            <div className="mt-lg" style={{ marginTop: 'auto', paddingTop: 16 }}><ButtonLink to="/bus-pass" variant="outline">Eligibility & how to apply</ButtonLink></div>
          </div>
        </div>
      </section>

      {/* tracking + timetable + Mitra */}
      <section className="section alt">
        <div className="container grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 32, alignItems: 'center' }}>
          <div>
            <span className="kicker">Timetable & tracking</span>
            <h2>Every service, every stop — searchable</h2>
            <p className="muted">Search city and long-distance timetables by origin, destination, category and time, then follow any service along its route on the map.</p>
            <div className="grid g2 mt" style={{ gap: 12 }}>
              <Link to="/timetable" className="tile hover-lift" {...prefetchHandlers(loaderFor('/timetable'))}><span className="ico"><I.LuCalendarDays size={18} /></span><span className="t">City & long-distance timetable</span><span className="d">{net ? `${net.cityServices.toLocaleString('en-IN')} city · ${(net.services - net.cityServices).toLocaleString('en-IN')} intercity services` : '…'}</span></Link>
              <Link to="/track" className="tile hover-lift" {...prefetchHandlers(loaderFor('/track'))}><span className="ico"><I.LuNavigation size={18} /></span><span className="t">Track a service</span><span className="d">By service number or route · <DemoTag>Simulated</DemoTag></span></Link>
            </div>
            <div className="card mt-lg" style={{ padding: '28px 20px 10px', background: '#FFF3E6' }}><BusArt /></div>
          </div>
          <div>
            <span className="kicker">{t('mitra')}</span>
            <h2 className="mb">Ask in English, తెలుగు or हिन्दी</h2>
            <InlineMitra />
          </div>
        </div>
      </section>

      {/* cargo */}
      <section className="section">
        <div className="container">
          <div className="band navy" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr)', gap: 28, alignItems: 'center' }}>
            <div>
              <span className="kicker" style={{ color: 'var(--gold)' }}><I.LuPackage size={13} /> Cargo & logistics</span>
              <h2>Send parcels across Andhra Pradesh by APSRTC buses</h2>
              <p>A dedicated business portal: book consignments, generate AWB numbers, track every transit update and download shipment reports.</p>
              <div className="row wrap"><ButtonLink to="/logistics" variant="gold">Open logistics portal</ButtonLink><ButtonLink to="/logistics/track" variant="light">Track an AWB</ButtonLink></div>
            </div>
            <div className="grid g2" style={{ gap: 10 }}>
              {[['Business booking', I.LuBriefcase], ['AWB tracking', I.LuQrCode], ['Shipment dashboard', I.LuLayoutDashboard], ['Cargo enquiry', I.LuInbox]].map(([l, Ico]) => <div key={l} style={{ background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.15)', borderRadius: 12, padding: 16 }}><Ico size={20} color="#F2B705" /><div className="bold mt" style={{ marginTop: 8 }}>{l}</div></div>)}
            </div>
          </div>
        </div>
      </section>

      {/* tourism */}
      <section className="section alt">
        <div className="container">
          <div className="section-head"><div><span className="kicker">{t('tourism')}</span><h2>Discover Andhra Pradesh by bus</h2><p>Hill stations, caves, canyons, backwaters, temples and coastline — with the services in our dataset that reach nearby stops.</p></div><ButtonLink to="/tourism" variant="outline">All destinations</ButtonLink></div>
          <div className="grid g4">
            {(data?.tourism || []).slice(0, 8).map((d) => (
              <Link key={d.id} to={`/tourism/${d.id}`} className="card dest-card hover-lift">
         <div className="dest-art">
  <img
    src={`/media/tourism/${d.id}.webp`}
    alt={d.name}
  />

  <div className="tagline">
    {d.tags.slice(0, 2).map((x) => (
      <Badge key={x}>{x}</Badge>
    ))}
  </div>
</div>
                <div style={{ padding: 14 }}><div className="bold" style={{ color: 'var(--navy)' }}>{d.name}</div><div className="xs muted">{d.district}</div></div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* services */}
      <section className="section">
        <div className="container">
          <div className="section-head"><div><span className="kicker">One place</span><h2>{t('services')}</h2></div></div>
          <div className="grid g4">
            {[
              ['/search', 'Book tickets', 'One-way, round trip and guest booking', I.LuTicket], ['/ticket-status', 'Ticket enquiry', 'Ticket, transaction and service status', I.LuSearch],
              ['/cancel', 'Cancellation & refund', 'Partial or full cancellation (demo)', I.LuUndo2], ['/wallet', 'e-Wallet', 'Prepaid demo balance and cashback', I.LuWallet],
              ['/grievance', 'Grievance', 'Raise and track complaints', I.LuMessageSquare], ['/gallery', 'Gallery', 'Buses, stations and network visuals', I.LuImage],
              ['/account', 'My account', 'History, cancellations, notifications', I.LuUser], ['/help', 'Help & FAQs', 'Answers and mobile apps', I.LuLifeBuoy],
            ].map(([to, tt, d, Ico]) => <Link key={to} to={to} className="tile hover-lift"><span className="ico"><Ico size={19} /></span><span className="t">{tt}</span><span className="d">{d}</span></Link>)}
          </div>
        </div>
      </section>

      {/* gallery strip + faq */}
      <section className="section alt">
        <div className="container grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 32 }}>
          <div>
            <span className="kicker">{t('gallery')}</span><h2>The network at a glance</h2>
            <Link to="/gallery" className="card" style={{ display: 'block', overflow: 'hidden', background: 'var(--navy)' }}><img src="/media/network.png" alt="Visualisation of every APSRTC service in the dataset (reclaim.city)" /></Link>
            <p className="xs muted mt">Visualisation: reclaim.city (ODbL). <Link to="/gallery">Open gallery →</Link></p>
          </div>
          <div>
            <span className="kicker">Help</span><h2>{t('faq')}</h2>
            <Accordion items={(faqs || []).slice(0, 6)} />
            <ButtonLink to="/help" variant="ghost" className="mt">All FAQs <I.LuArrowRight size={16} /></ButtonLink>
          </div>
        </div>
      </section>

      {/* app + contact */}
      <section className="section">
        <div className="container grid g2">
          <div className="card card-pad-lg row top" style={{ gap: 18 }}>
            <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico" style={{ width: 54, height: 54 }}><I.LuSmartphone size={26} /></span></span>
            <div>
              <h3>APSRTC official mobile app</h3>
              <p className="muted small">The official APSRTC app is available on Google Play and the App Store (as referenced in the APSRTC FAQ). Search for <b>"APSRTC Official"</b> in your store. Direct store links will be added once verified.</p>
              <Badge tone="amber">Links pending verification</Badge>
            </div>
          </div>
          <div className="card card-pad-lg row top" style={{ gap: 18 }}>
            <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico" style={{ width: 54, height: 54 }}><I.LuHeadset size={26} /></span></span>
            <div>
              <h3>Contact and support</h3>
              <p className="muted small">APSRTC 24x7 customer support: <a href="tel:149"><b>149</b></a> / <a href="tel:08662570005"><b>0866-2570005</b></a> (per APSRTC FAQ). Online support: online.support@apsrtconline.in</p>
              <ButtonLink to="/contact" variant="outline" size="sm">All contacts</ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
