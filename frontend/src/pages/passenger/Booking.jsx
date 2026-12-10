import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, useApi, useRouter, useSession, useToast, Link, qs, money, dur, todayIST, addDays, fmtDate, weekday, useTitle } from '../../lib/core.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Steps, DemoTag, Input, Select, PageHero, StatusBadge } from '../../components/ui.jsx';
import { SeatMap, Ticket } from '../../components/widgets.jsx';
import { SearchForm } from './Home.jsx';

const getDraft = () => { try { return JSON.parse(sessionStorage.getItem('draft')) || {}; } catch { return {}; } };
const setDraft = (d) => { try { sessionStorage.setItem('draft', JSON.stringify(d)); } catch {} };
const keyStore = { get: (p) => { try { return sessionStorage.getItem('key:' + p); } catch { return null; } }, set: (p, k) => { try { sessionStorage.setItem('key:' + p, k); } catch {} } };
const BUCKETS = [['early', 'Before 6 AM', 0, 360], ['morning', '6 AM – 12 PM', 360, 720], ['afternoon', '12 – 6 PM', 720, 1080], ['night', 'After 6 PM', 1080, 1440]];

// =================== search results ===================
export function SearchPage() {
  const { query, navigate } = useRouter();
  const { from, to, date, ret, pax = '1', leg = 'onward' } = query;
  const isReturn = leg === 'return';
  useTitle(from && to ? `${from} to ${to}` : 'Book tickets');
  const sFrom = isReturn ? to : from, sTo = isReturn ? from : to, sDate = isReturn ? ret : date;
  const { data, loading, error } = useApi(from && to && sDate ? '/api/search?' + qs({ from: sFrom, to: sTo, date: sDate }) : null);
  const [filters, setFilters] = useState({ types: [], buckets: [], ac: '', reservable: true, seats: false });
  const [sort, setSort] = useState('depart');
  const [open, setOpen] = useState(null);
  useEffect(() => { setOpen(null); }, [sFrom, sTo, sDate]);

  const rows = useMemo(() => {
    let r = data?.results || [];
    if (filters.reservable) r = r.filter((x) => x.reservable);
    if (filters.types.length) r = r.filter((x) => filters.types.includes(x.typeLabel));
    if (filters.buckets.length) r = r.filter((x) => filters.buckets.some((b) => { const B = BUCKETS.find((z) => z[0] === b); return x.departMin >= B[2] && x.departMin < B[3]; }));
    if (filters.ac) r = r.filter((x) => (filters.ac === 'ac' ? x.ac : !x.ac));
    if (filters.seats) r = r.filter((x) => (x.seatsAvailable || 0) >= +pax);
    const s = { depart: (a, b) => a.departMin - b.departMin, fare: (a, b) => (a.fare ?? 1e9) - (b.fare ?? 1e9), duration: (a, b) => a.durationMin - b.durationMin, seats: (a, b) => (b.seatsAvailable || 0) - (a.seatsAvailable || 0) }[sort];
    return [...r].sort(s);
  }, [data, filters, sort, pax]);
  const typeOpts = useMemo(() => { const m = {}; (data?.results || []).forEach((x) => { m[x.typeLabel] = (m[x.typeLabel] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); }, [data]);
  const toggle = (k, v) => setFilters((f) => ({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] }));

  if (!from || !to) return (
    <>
      <PageHero title="Book Tickets" subtitle="Search services across the APSRTC network. One-way, round trip and guest booking supported." crumbs={[{ label: 'Book Tickets' }]} />
      <div className="container page-body"><div className="card card-pad-lg"><SearchForm compact /></div>
        <Notice className="mt"><b>Online bus reservation:</b> Search scheduled services across Andhra Pradesh, choose your seats and boarding points, enter passenger details, and receive an instant e-Ticket with QR verification.</Notice></div>
    </>
  );

  const draft = getDraft();
  const dates = Array.from({ length: 7 }, (_, i) => addDays(sDate, i - 3)).filter((d) => d >= todayIST() && d <= addDays(todayIST(), 60) && (!isReturn || d >= date));
  const goDate = (d) => navigate('/search?' + qs({ ...query, [isReturn ? 'ret' : 'date']: d }), { replace: true });

  return (
    <>
      <section className="page-hero" style={{ paddingBottom: 24 }}>
        <div className="container">
          <div className="crumbs"><Link to="/">Home</Link> / Book Tickets</div>
          {ret && <Steps steps={['Onward journey', 'Return journey', 'Passengers', 'Payment']} current={isReturn ? 1 : 0} />}
          <div className="row wrap between">
            <h1 style={{ margin: 0 }}>{data?.from || sFrom} <I.LuArrowRight size={26} style={{ verticalAlign: -4 }} /> {data?.to || sTo}</h1>
            <div className="row" style={{ color: '#FFF0E0' }}><I.LuCalendar size={16} /> {fmtDate(sDate, { weekday: 'long', day: 'numeric', month: 'long' })} · {pax} passenger{pax > 1 ? 's' : ''}</div>
          </div>
          <div className="weather-row"><WeatherChip place={data?.from || sFrom} date={sDate} /><WeatherChip place={data?.to || sTo} date={sDate} /></div>
          {isReturn && draft.legs?.[0] && <div className="notice ok mt" style={{ maxWidth: 680 }}><I.LuCircleCheck size={18} /><div>Onward selected: <b>{draft.legs[0].summary.depart}</b> {draft.legs[0].summary.typeLabel} #{draft.legs[0].summary.number}, seats {draft.legs[0].seats.join(', ')} · <button className="link-btn" onClick={() => navigate('/search?' + qs({ ...query, leg: '' }))}>change</button></div></div>}
        </div>
      </section>
      <div className="container page-body">
        <details className="card card-pad mb"><summary className="bold" style={{ cursor: 'pointer', color: 'var(--navy)' }}><I.LuPencil size={14} /> Modify search</summary><div className="mt"><SearchForm compact initial={{ from, to, date, ret, pax: +pax }} /></div></details>
        <div className="date-strip mb">{dates.map((d) => <button key={d} className={d === sDate ? 'on' : ''} onClick={() => goDate(d)}><div className="d1">{weekday(d)}</div><div className="d2">{fmtDate(d, { day: 'numeric', month: 'short' })}</div></button>)}</div>
        <div className="results-layout">
          <aside className="card filters" aria-label="Filters">
            <div className="group row between"><b style={{ color: 'var(--navy)' }}><I.LuSlidersHorizontal size={15} /> Filters</b><button className="link-btn small" onClick={() => setFilters({ types: [], buckets: [], ac: '', reservable: true, seats: false })}>Reset</button></div>
            <div className="group"><label className="check"><input type="checkbox" checked={filters.reservable} onChange={(e) => setFilters({ ...filters, reservable: e.target.checked })} /> Reservable services only</label><label className="check mt" style={{ marginTop: 8 }}><input type="checkbox" checked={filters.seats} onChange={(e) => setFilters({ ...filters, seats: e.target.checked })} /> {pax}+ seats available</label></div>
           <div className="group"><h4>Departure time</h4><div className="time-buckets">{BUCKETS.map(([k, l]) => <button key={k} className={filters.buckets.includes(k) ? 'on' : ''} onClick={() => setFilters((f) => ({ ...f, buckets: f.buckets.includes(k) ? [] : [k] }))}>{k === 'early' ? <I.LuMoon size={15} /> : k === 'night' ? <I.LuMoon size={15} /> : <I.LuSun size={15} />}{l}</button>)}</div></div>
            <div className="group"><h4>AC / Non-AC</h4><div className="segmented" style={{ width: '100%' }}>{[['', 'All'], ['ac', 'AC'], ['nonac', 'Non-AC']].map(([v, l]) => <button key={v} className={filters.ac === v ? 'on' : ''} style={{ flex: 1 }} onClick={() => setFilters({ ...filters, ac: v })}>{l}</button>)}</div></div>
            <div className="group"><h4>Bus type</h4>{typeOpts.map(([ty, n]) => <label key={ty} className="check" style={{ display: 'flex', marginBottom: 7 }}><input type="checkbox" checked={filters.types.includes(ty)} onChange={() => toggle('types', ty)} /><span className="grow">{ty}</span><span className="xs muted">{n}</span></label>)}</div>
          </aside>
          <div>
            <div className="card row between wrap" style={{ padding: '8px 12px', marginBottom: 14 }}>
              <span className="small muted">{loading ? 'Searching…' : `${rows.length} of ${data?.total || 0} services`}</span>
              <div className="sortbar"><span className="xs muted">Sort by</span>{[['depart', 'Departure'], ['fare', 'Fare'], ['duration', 'Duration'], ['seats', 'Seats']].map(([k, l]) => <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{l}</button>)}</div>
            </div>
            {data && <Notice className="mb"><span className="small">{data.notice} <DemoTag>{data.fareLabel}</DemoTag></span></Notice>}
            {loading && <Spinner label="Finding services in the network dataset…" />}
            {error && <Notice tone="error" title="Search failed">{error.message}</Notice>}
            {!loading && data && !rows.length && <div className="card"><Empty icon={I.LuBus} title="No services match">Try removing filters, another date, or a nearby major town.</Empty></div>}
            <div className="stack">
              {rows.slice(0, 120).map((r) => (
                <BusCard key={r.serviceId + r.board.seq} r={r} date={sDate} pax={+pax} open={open === r.serviceId} onToggle={() => setOpen(open === r.serviceId ? null : r.serviceId)}
                  onContinue={(sel) => {
                    const d = { ...getDraft(), from, to, date, ret, pax: +pax };
                    d.legs = [...(d.legs || [])]; d.legs[isReturn ? 1 : 0] = sel;
                    if (!ret) d.legs = [sel];
                    setDraft(d);
                    if (ret && !isReturn) navigate('/search?' + qs({ ...query, leg: 'return' }));
                    else navigate('/book/passengers');
                  }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function BusCard({ r, date, pax, open, onToggle, onContinue }) {
  const low = r.seatsAvailable != null && r.seatsAvailable < 8;
  return (
    <div className="card bus-card fade-in">
      <div className="bus-main">
        <div>
          <div className="bus-name">{r.typeLabel}{r.adminAdded && <span className="badge admin-added" title="This service was added by an administrator in this prototype, not taken from the timetable dataset">Added by admin</span>}</div>
          <div className="small muted">Service <b className="mono">{r.number}</b> · {r.depot} depot</div>
          <div className="xs muted" style={{ marginTop: 4 }}>{r.origin} → {r.destination}</div>
        </div>
        <div className="timeline">
          <div><div className="t">{r.depart}</div><div className="p" title={r.board.name}>{r.board.name}</div></div>
          <div className="mid">{dur(r.durationMin)}<div className="bar" />{r.stopsBetween} stops · ~{r.distanceKm} km</div>
          <div className="right"><div className="t">{r.arrive}{r.arrivalDayOffset > 0 && <sup className="xs" style={{ color: 'var(--red)' }}> +{r.arrivalDayOffset}</sup>}</div><div className="p" title={r.alight.name}>{r.alight.name}</div></div>
        </div>
        <div className="right">
          {r.reservable ? (<>
            <div className="xs muted">Demo fare from</div>
            <div className="price">{money(r.fare)}</div>
            <div className={'xs ' + (low ? '' : 'muted')} style={low ? { color: 'var(--red)', fontWeight: 700 } : {}}>{r.seatsAvailable} of {r.totalSeats} seats left</div>
            <Button size="sm" className="mt" style={{ marginTop: 8 }} disabled={r.departed || r.seatsAvailable < pax} onClick={onToggle}>{r.departed ? 'Departed' : open ? 'Hide seats' : 'Select seats'}</Button>
          </>) : (<><Badge tone="gray">Board at stop</Badge><div className="xs muted mt" style={{ marginTop: 6 }}>Not reservable online</div></>)}
        </div>
      </div>
      <div className="bus-foot">
        <Badge tone={r.ac ? 'blue' : 'gray'}>{r.ac ? 'AC' : 'Non-AC'}</Badge>
        {r.layout && <Badge tone="gray">{r.layout}</Badge>}
        <Badge tone="gray"><I.LuSmartphone size={12} /> m-Ticket</Badge>
        {r.typicalDelayMin != null && Math.abs(r.typicalDelayMin) >= 3 && <Badge tone={r.typicalDelayMin > 10 ? 'amber' : 'gray'}><I.LuClock size={12} /> Usually {Math.abs(r.typicalDelayMin)} min {r.typicalDelayMin > 0 ? 'late' : 'early'} here</Badge>}
        <span className="grow" />
        <Link to={`/track?service=${encodeURIComponent(r.serviceId)}`} className="small">Route & tracking</Link>
      </div>
      {open && <SeatPanel r={r} date={date} pax={pax} onContinue={onContinue} />}
    </div>
  );
}

function SeatPanel({ r, date, pax, onContinue }) {
  const [fromSeq, setFromSeq] = useState(r.board.seq);
  const [toSeq, setToSeq] = useState(r.alight.seq);
  const [sel, setSel] = useState([]);
  const { data, loading, error } = useApi('/api/seatmap?' + qs({ serviceId: r.serviceId, date, fromSeq, toSeq }));
  useEffect(() => setSel([]), [fromSeq, toSeq]);
  const [showPhotos, setShowPhotos] = useState(false);
  if (error) return <div className="seat-panel"><Notice tone="error">{error.message}</Notice></div>;
  if (!data) return <div className="seat-panel"><Spinner /></div>;
  const fare = data.leg.baseFare;
  return (
    <div className="seat-panel fade-in">
      {data.busPhotos?.count > 0 && showPhotos && <BusPhotos photos={data.busPhotos} title={r.typeLabel} onClose={() => setShowPhotos(false)} />}
      <div className="seat-col">
        <div className="row between" style={{ gap: 8, marginBottom: 8 }}>
          <h4 className="mb0">Select {pax} seat{pax > 1 ? 's' : ''}</h4>
          {data.busPhotos?.count > 0 && <Button size="sm" variant={showPhotos ? 'navy' : 'outline'} onClick={() => setShowPhotos(!showPhotos)} aria-expanded={showPhotos}><I.LuImage size={14} /> {showPhotos ? 'Hide bus images' : 'Show bus images'}</Button>}
        </div>
        <SeatMap layout={data.seats.layout} booked={data.seats.booked} selected={sel} max={pax} ladies={data.seats.ladies} onToggle={(n) => setSel((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]))} />
        {sel.some((n) => data.seats.ladies?.includes(n)) && <div className="notice mt" style={{ background: '#FDF2F8', borderColor: '#FBCFE8', color: '#9D174D', padding: '10px 12px', fontSize: 13 }}><I.LuInfo size={16} /><span>Seat {sel.filter((n) => data.seats.ladies.includes(n)).join(', ')} is reserved for women — a female passenger must travel in it.</span></div>}
        <div className="xs muted mt">Seat occupancy is simulated for demonstration.</div>
      </div>
      <div className="stack" style={{ alignContent: 'start', minWidth: 0 }}>
        <div><h4>Boarding point</h4><div className="points">{data.boardingPoints.map((p) => <label key={p.seq} className={p.seq === fromSeq ? 'on' : ''}><input type="radio" name={'b' + r.serviceId} checked={p.seq === fromSeq} onChange={() => setFromSeq(p.seq)} /><span className="grow">{p.name}</span><b>{p.time}</b></label>)}</div></div>
        <div><h4>Dropping point</h4><div className="points">{data.droppingPoints.filter((p) => p.seq > fromSeq).map((p) => <label key={p.seq} className={p.seq === toSeq ? 'on' : ''}><input type="radio" name={'d' + r.serviceId} checked={p.seq === toSeq} onChange={() => setToSeq(p.seq)} /><span className="grow">{p.name}</span><b>{p.time}</b></label>)}</div></div>
      </div>
      <div className="card card-pad" style={{ alignSelf: 'start' }}>
        <h4>Journey summary</h4>
        <dl className="kv"><dt>Boarding</dt><dd>{data.leg.board.name} · {data.leg.board.time}</dd><dt>Dropping</dt><dd>{data.leg.alight.name} · {data.leg.alight.time}</dd><dt>Seats</dt><dd>{sel.length ? sel.join(', ') : '—'}</dd><dt>Distance</dt><dd>~{data.leg.distanceKm} km</dd></dl>
        <hr className="divider" />
        <div className="row between"><span className="muted small">{sel.length || pax} × {money(fare)}</span><span className="price" style={{ fontSize: 20 }}>{money(fare * (sel.length || pax))}</span></div>
        <div className="xs muted">Base fare (demo). Reservation fee and service charge added at checkout.</div>
        <Button block className="mt" disabled={sel.length !== pax || loading} onClick={() => onContinue({ serviceId: r.serviceId, date, fromSeq, toSeq, seats: sel, ladies: data.seats.ladies || [], summary: { number: r.number, typeLabel: r.typeLabel, depart: data.leg.board.time, arrive: data.leg.alight.time, board: data.leg.board.name, alight: data.leg.alight.name, fare } })}>
          {sel.length !== pax ? `Select ${pax - sel.length} more seat${pax - sel.length > 1 ? 's' : ''}` : 'Continue'} <I.LuArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
}

// bus interior / exterior photos (shown only when the passenger asks)
function BusPhotos({ photos, title, onClose }) {
  const [view, setView] = useState(photos.interior.length ? 'interior' : 'exterior');
  const [open, setOpen] = useState(null);
  const list = photos[view];
  useEffect(() => {
    if (open == null) return;
    const k = (e) => { if (e.key === 'Escape') setOpen(null); if (e.key === 'ArrowRight') setOpen((i) => (i + 1) % list.length); if (e.key === 'ArrowLeft') setOpen((i) => (i - 1 + list.length) % list.length); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [open, list.length]);
  return (
    <div className="bus-photos fade-in">
      <div className="row between wrap" style={{ gap: 10 }}>
        <div><h4 className="mb0">{title} — bus images</h4><div className="xs muted">Representative photos of this bus type · © the photographers credited on each image</div></div>
        <div className="row" style={{ gap: 8 }}>
          <div className="segmented" role="tablist">
            {['interior', 'exterior'].map((v) => <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} disabled={!photos[v].length} onClick={() => { setView(v); setOpen(null); }}>{v === 'interior' ? 'Interior' : 'Exterior'} ({photos[v].length})</button>)}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Hide bus images"><I.LuX size={16} /></button>
        </div>
      </div>
      <div className="bus-photo-grid">
        {list.map((p, i) => <button key={p.src} type="button" onClick={() => setOpen(i)} aria-label={`Open ${view} photo ${i + 1}`}><img src={p.src} alt={`${title} ${view}: ${p.name}`} loading="lazy" /><span>{p.name}</span></button>)}
      </div>
      {open != null && list[open] && createPortal(
        <div className="lightbox" onClick={() => setOpen(null)} role="dialog" aria-label={`${view} photo`}>
          <button className="icon-btn close" onClick={() => setOpen(null)} aria-label="Close"><I.LuX size={18} /></button>
          <div className="inner" onClick={(e) => e.stopPropagation()}>
            <img src={list[open].src} alt={list[open].name} />
            <div className="cap row" style={{ justifyContent: 'center', gap: 14 }}>
              {list.length > 1 && <button className="icon-btn" onClick={() => setOpen((open - 1 + list.length) % list.length)} aria-label="Previous photo"><I.LuChevronLeft size={18} /></button>}
              <span>{view === 'interior' ? 'Interior' : 'Exterior'} · {list[open].name} · {open + 1} / {list.length}</span>
              {list.length > 1 && <button className="icon-btn" onClick={() => setOpen((open + 1) % list.length)} aria-label="Next photo"><I.LuChevronRight size={18} /></button>}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// small forecast chip for a city on the travel date; renders nothing if the forecast isn't available
const WX_ICON = { sun: 'LuSun', 'cloud-sun': 'LuCloudSun', cloud: 'LuCloud', fog: 'LuCloudFog', drizzle: 'LuCloudDrizzle', rain: 'LuCloudRain', snow: 'LuCloudSnow', storm: 'LuCloudLightning' };
function WeatherChip({ place, date }) {
  const { data } = useApi(place && date ? '/api/weather?' + qs({ place, date }) : null);
  if (!data?.available) return null;
  const icon = data.current?.icon || data.icon;
  const Ico = I[WX_ICON[icon]] || I.LuCloud;
  const rain = data.rainChance != null && data.rainChance >= 30 ? ` · ${data.rainChance}% rain` : '';
  const tip = `${data.place}: ${data.label}, ${data.tMax}°C / ${data.tMin}°C${rain}${data.current ? ` · now ${data.current.temp}°C` : ''}. Forecast from Open-Meteo.`;
  return (
    <span className={'weather-chip wx-' + icon} title={tip} aria-label={tip}>
      <Ico size={16} aria-hidden="true" />
      <b>{data.current ? data.current.temp : data.tMax}°</b>
      {!data.current && <span className="lo">{data.tMin}°</span>}
      <span className="pl">{data.place}</span>
      {rain && <span className="rain">{data.rainChance}%</span>}
    </span>
  );
}

// =================== passenger details ===================
export function PassengersPage() {
  useTitle('Passenger details');
  const { navigate } = useRouter();
  const { user } = useSession();
  const toast = useToast();
  const draft = getDraft();
  const pax = draft.pax || 1;
  const [quote, setQuote] = useState(null);
  const [qErr, setQErr] = useState(null);
  const [people, setPeople] = useState(() => Array.from({ length: pax }, (_, i) => ({ name: i === 0 && user ? user.name.replace(/ \(.*\)/, '') : '', age: '', gender: '' })));
  const { data: rules } = useApi('/api/settings/public');
  const seniorAge = rules?.seniorCitizen?.minAge || 60;
  // give ladies seats to female passengers first; everyone else gets the remaining seats
  const seatPlan = useMemo(() => (draft.legs || []).map((L) => {
    const ladies = L.ladies || [];
    const ls = L.seats.filter((s) => ladies.includes(s)), ns = L.seats.filter((s) => !ladies.includes(s));
    const out = Array(people.length);
    people.forEach((p, i) => { if (p.gender === 'F') out[i] = ls.length ? ls.shift() : ns.shift(); });
    people.forEach((p, i) => { if (p.gender !== 'F') out[i] = ns.length ? ns.shift() : ls.shift(); });
    return { seats: out, ladies };
  }), [people, draft.legs]);
  const [contact, setContact] = useState({ mobile: user?.mobile || '', email: user?.email || '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);
  useEffect(() => { if (user) { setContact((c) => ({ mobile: c.mobile || user.mobile, email: c.email || user.email })); setPeople((p) => p.map((x, i) => (i === 0 && !x.name ? { ...x, name: user.name.replace(/ \(.*\)/, '') } : x))); } }, [user]);
  const [infants, setInfants] = useState([]);
  const cf = rules?.childFare || { enabled: true, freeBelowAge: 5, halfUpToAge: 12, pct: 50 };
  const isChild = (age) => cf.enabled && age !== '' && +age >= cf.freeBelowAge && +age <= cf.halfUpToAge;
  const tooYoung = (age) => cf.enabled && age !== '' && +age >= 0 && +age < cf.freeBelowAge;
  const agesKey = people.map((p) => (p.age === '' ? '' : +p.age)).join(',');
  // re-price whenever ages change (children pay the child fare)
  useEffect(() => {
    if (!draft.legs?.length) return;
    const t = setTimeout(() => {
      api('/api/bookings/quote', { method: 'POST', body: { legs: draft.legs, ages: people.map((p) => (p.age === '' ? null : +p.age)) } }).then(setQuote).catch(setQErr);
    }, 250);
    return () => clearTimeout(t);
  }, [agesKey]);
  if (!draft.legs?.length || (draft.ret && draft.legs.length < 2)) return <div className="container page-body"><Empty icon={I.LuTicket} title="No journey selected"><ButtonLink to="/search">Search buses</ButtonLink></Empty></div>;

  const validate = () => {
    const e = {};
    people.forEach((p, i) => {
      if (!p.name || p.name.trim().length < 2 || !/^[\p{L}\p{M} .'-]+$/u.test(p.name)) e['n' + i] = 'Enter a valid name';
      if (p.age === '' || !(+p.age >= 0 && +p.age <= 110)) e['a' + i] = 'Enter age';
      else if (tooYoung(p.age)) e['a' + i] = `Under ${cf.freeBelowAge}: no ticket needed`;
      if (!p.gender) e['g' + i] = 'Select';
      else if (p.gender !== 'F') { const bad = seatPlan.map((L) => L.seats[i]).filter((s, k) => seatPlan[k].ladies.includes(s)); if (bad.length) e['g' + i] = `Seat ${bad.join(', ')} is reserved for women`; }
    });
    if (!/^[6-9]\d{9}$/.test(contact.mobile)) e.mobile = 'Enter a valid 10-digit mobile number';
    if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)) e.email = 'Enter a valid email';
    infants.forEach((c, k) => { if (!c.name || c.name.trim().length < 2) e['in' + k] = 'Enter name'; if (c.age === '' || +c.age < 0 || +c.age >= cf.freeBelowAge) e['ia' + k] = `0–${cf.freeBelowAge - 1}`; });
    if (!agree) e.agree = 'Please accept to continue';
    setErrs(e);
    return !Object.keys(e).length;
  };
  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const legs = draft.legs.map((L, k) => ({ serviceId: L.serviceId, date: L.date, fromSeq: L.fromSeq, toSeq: L.toSeq, seats: seatPlan[k].seats }));
      const b = await api('/api/bookings', { method: 'POST', body: { legs, passengers: people.map((p) => ({ ...p, age: +p.age })), contact, infants: infants.map((c) => ({ name: c.name.trim(), age: +c.age })) } });
      keyStore.set(b.pnr, b.accessKey);
      navigate('/book/pay/' + b.pnr);
    } catch (e) { toast(e.message, 'error'); if (e.status === 409) history.back(); } finally { setBusy(false); }
  };
  const upd = (i, k, v) => setPeople((l) => l.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  return (
    <>
      <PageHero title="Passenger details" crumbs={[{ label: 'Book Tickets', to: '/search' }, { label: 'Passengers' }]} />
      <div className="container page-body">
        <Steps steps={draft.ret ? ['Onward journey', 'Return journey', 'Passengers', 'Payment'] : ['Select bus & seats', 'Passengers', 'Payment']} current={draft.ret ? 2 : 1} />
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 22, alignItems: 'start' }}>
          <form className="stack-lg" onSubmit={submit} noValidate>
            {!user && <Notice title="Booking as a guest">No registration needed. <Link to="/account?next=/book/passengers">Sign in</Link> to save this booking to your account and pay with the e-Wallet.</Notice>}
            <div className="card">
              <div className="card-head"><h3><I.LuUsers size={17} /> Passengers</h3><span className="small muted">{pax} seat{pax > 1 ? 's' : ''} per journey</span></div>
              <div className="card-pad stack">
                {people.map((p, i) => (
                  <div key={i} className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) 90px 150px 120px', gap: 12, alignItems: 'start' }}>
                    <Input label={`Passenger ${i + 1} name`} value={p.name} onChange={(e) => upd(i, 'name', e.target.value)} error={errs['n' + i]} autoComplete="name" maxLength={60} />
                    <Input label="Age" type="number" min="1" max="110" value={p.age} onChange={(e) => upd(i, 'age', e.target.value)} error={errs['a' + i]} />
                    <Select label="Gender" value={p.gender} onChange={(e) => upd(i, 'gender', e.target.value)} error={errs['g' + i]} placeholder="Select" options={[{ value: 'F', label: 'Female' }, { value: 'M', label: 'Male' }, { value: 'O', label: 'Other' }]} />
                    <div className="field"><label>Seat</label><div className="row wrap" style={{ gap: 4, minHeight: 44 }}>{seatPlan.map((L, k) => { const s = L.seats[i]; const lady = L.ladies.includes(s); return <span key={k} className={'badge ' + (lady ? 'pink' : 'gray')} title={(k ? 'Return' : 'Onward') + (lady ? ' · ladies seat' : '')}>{seatPlan.length > 1 ? (k ? 'R ' : 'O ') : ''}{s}{lady ? ' ♀' : ''}</span>; })}</div></div>
                    {+p.age >= seniorAge && <div className="full" style={{ gridColumn: '1 / -1', marginTop: -6 }}><Badge tone="gold"><I.LuStar size={12} /> Senior citizen ({seniorAge}+)</Badge></div>}
                    {isChild(p.age) && <div className="full" style={{ gridColumn: '1 / -1', marginTop: -6 }}><Badge tone="blue"><I.LuBaby size={12} /> Child ({cf.freeBelowAge}–{cf.halfUpToAge}) · {cf.pct === 50 ? 'half' : cf.pct + '%'} fare</Badge></div>}
                    {tooYoung(p.age) && <div className="full" style={{ gridColumn: '1 / -1', marginTop: -6 }}><Notice tone="warn"><span className="small">Children under {cf.freeBelowAge} travel free and don't need a seat. Remove this passenger by going back and choosing {pax - 1 || 'fewer'} seat{pax - 1 === 1 ? '' : 's'}, then add the child under <b>“Children under {cf.freeBelowAge}”</b> below.</span></Notice></div>}
                  </div>
                ))}
                {seatPlan.some((L) => L.seats.some((s) => L.ladies.includes(s))) && <div className="xs" style={{ color: '#9D174D' }}>♀ Ladies seats are given to female passengers automatically. {rules?.ladiesSeats?.note}</div>}
                {people.some((p) => +p.age >= seniorAge) && <Notice title="Senior citizen passenger"><span className="small">{rules?.seniorCitizen?.note || 'Carry valid age proof.'}</span></Notice>}
              </div>
            </div>
            {cf.enabled && <div className="card">
              <div className="card-head"><h3><I.LuBaby size={17} /> Children under {cf.freeBelowAge} <span className="badge green" style={{ marginLeft: 6 }}>Free · no ticket</span></h3>
                <Button type="button" size="sm" variant="outline" disabled={infants.length >= pax} onClick={() => setInfants([...infants, { name: '', age: '' }])}><I.LuPlus size={14} /> Add child</Button></div>
              <div className="card-pad stack">
                {!infants.length && <p className="small muted mb0">Travelling with a child under {cf.freeBelowAge}? Add them here — they travel free on an adult's lap without a seat (up to one per ticketed passenger).</p>}
                {infants.map((c, k) => (
                  <div key={k} className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) 90px 40px', gap: 12, alignItems: 'end' }}>
                    <Input label={`Child ${k + 1} name`} value={c.name} maxLength={60} error={errs['in' + k]} onChange={(e) => setInfants(infants.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)))} />
                    <Input label="Age" type="number" min="0" max={cf.freeBelowAge - 1} value={c.age} error={errs['ia' + k]} onChange={(e) => setInfants(infants.map((x, j) => (j === k ? { ...x, age: e.target.value } : x)))} />
                    <button type="button" className="icon-btn" aria-label="Remove child" onClick={() => setInfants(infants.filter((_, j) => j !== k))} style={{ marginBottom: errs['in' + k] || errs['ia' + k] ? 22 : 3 }}><I.LuTrash2 size={15} /></button>
                  </div>
                ))}
                <p className="xs muted mb0">{cf.note}</p>
              </div>
            </div>}
            <div className="card">
              <div className="card-head"><h3><I.LuPhone size={17} /> Contact details</h3></div>
              <div className="card-pad form-grid">
                <Input label="Mobile number" inputMode="numeric" maxLength={10} value={contact.mobile} onChange={(e) => setContact({ ...contact, mobile: e.target.value.replace(/\D/g, '') })} error={errs.mobile} hint="Used for ticket status and cancellation" />
                <Input label="Email (optional)" type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} error={errs.email} />
              </div>
            </div>
            <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I accept the <Link to="/terms">terms and conditions</Link> of APSRTC online booking.</label>
            {errs.agree && <div className="field-error">{errs.agree}</div>}
            <Button size="lg" loading={busy}>Continue to payment <I.LuArrowRight size={17} /></Button>
          </form>
          <FareSummary legs={draft.legs} quote={quote} error={qErr} />
        </div>
      </div>
    </>
  );
}

function FareSummary({ legs, quote, error, holdUntil }) {
  return (
    <aside className="card summary-box">
      <div className="card-head"><h3>Booking summary</h3><DemoTag>Demo fare</DemoTag></div>
      <div className="card-pad">
        {(quote?.legs || legs).map((L, i) => {
          const s = L.board?.name ? L : null;
          const sm = legs[i]?.summary;
          return (
            <div key={i} className="leg-block" style={{ padding: 12 }}>
              <div className="row between"><Badge>{i ? 'Return' : 'Onward'}</Badge><span className="xs muted">{fmtDate(legs[i]?.date || L.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
              <div className="bold mt" style={{ color: 'var(--navy)', marginTop: 8 }}>{(s?.board.time || sm?.depart)} {s?.board.name || sm?.board} → {(s?.alight.time || sm?.arrive)} {s?.alight.name || sm?.alight}</div>
              <div className="xs muted">{s?.typeLabel || sm?.typeLabel} · #{s?.serviceNumber || sm?.number} · seats {(legs[i]?.seats || L.seats).join(', ')}</div>
            </div>
          );
        })}
        {error && <Notice tone="error">{error.message}</Notice>}
        {quote && (
          <div className="fare-lines">
            {quote.quote.lines.map((l, i) => <div key={i} className={'l' + (l.amount < 0 ? ' neg' : '')}><span>{l.label}</span><span>{l.amount < 0 ? '−' : ''}{money(Math.abs(l.amount))}</span></div>)}
            <div className="l total"><span>Total payable</span><span>{money(quote.quote.total)}</span></div>
            <div className="xs muted">{quote.quote.label}</div>
          </div>
        )}
        {holdUntil && <HoldTimer until={holdUntil} />}
      </div>
    </aside>
  );
}
function HoldTimer({ until }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Date.parse(until) - now);
  return <Notice tone={left < 120000 ? 'warn' : ''} className="mt"><span>Seats held for <b className="mono">{String(Math.floor(left / 60000)).padStart(2, '0')}:{String(Math.floor(left / 1000) % 60).padStart(2, '0')}</b></span></Notice>;
}

// =================== payment ===================
const METHODS = [['UPI', 'UPI', I.LuSmartphone], ['CARD', 'Credit card', I.LuCreditCard], ['DEBIT_CARD', 'Debit card', I.LuCreditCard], ['NETBANKING', 'Internet banking', I.LuLandmark], ['WALLET', 'APSRTC e-Wallet', I.LuWallet]];
const BANKS = ['State Bank of India', 'Andhra Pradesh Grameena Vikas Bank', 'Union Bank of India', 'HDFC Bank', 'ICICI Bank', 'Canara Bank', 'Axis Bank'];
export function PayPage({ pnr }) {
  useTitle('Payment');
  const { navigate } = useRouter();
  const { user } = useSession();
  const toast = useToast();
  const key = keyStore.get(pnr);
  const { data: b, error, reload } = useApi(`/api/bookings/${pnr}?` + qs({ key }));
  const { data: wallet } = useApi(user ? '/api/wallet' : null, [user]);
  const [method, setMethod] = useState('UPI');
  const [useWallet, setUseWallet] = useState(false);
  const [fail, setFail] = useState(false);
  const [upi, setUpi] = useState('demo@upi');
  const [bank, setBank] = useState(BANKS[0]);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(null);
  if (error) return <div className="container page-body"><Notice tone="error">{error.message}</Notice></div>;
  if (!b) return <Spinner />;
  if (b.status !== 'PENDING_PAYMENT') return (
    <div className="container page-body" style={{ maxWidth: 640 }}>
      <div className="card card-pad-lg center">
        {b.status === 'CONFIRMED' ? <I.LuCircleCheck size={48} color="var(--green)" /> : <I.LuCircleX size={48} color="var(--red)" />}
        <h2 className="mt">{b.status === 'PAYMENT_FAILED' ? 'Transaction failed' : b.status === 'EXPIRED' ? 'Seat hold expired' : 'Booking ' + b.status.toLowerCase()}</h2>
        <p className="muted">{b.status === 'PAYMENT_FAILED' ? `This was a simulated failure. Transaction ${b.payment?.txnId} is recorded so you can demonstrate the "Failed transaction" status enquiry.` : ''}</p>
        <div className="row" style={{ justifyContent: 'center' }}>{b.status === 'CONFIRMED' && <ButtonLink to={'/ticket/' + b.pnr}>View ticket</ButtonLink>}<ButtonLink to="/ticket-status" variant="outline">Ticket status</ButtonLink><ButtonLink to="/search" variant="ghost">Search again</ButtonLink></div>
      </div>
    </div>
  );
  const total = b.fare.total;
  const walletBal = wallet?.balance || 0;
  const walletPart = method === 'WALLET' ? total : useWallet ? Math.min(walletBal, total) : 0;
  const pay = async () => {
    if (method === 'WALLET' && walletBal < total) return toast('Insufficient wallet balance — add demo money or use another method', 'error');
    setBusy(true);
    setStage(method === 'UPI' ? 'Waiting for approval in your UPI app (simulated)…' : method === 'NETBANKING' ? `Redirecting to ${bank} (simulated)…` : 'Contacting payment gateway sandbox…');
    await new Promise((r) => setTimeout(r, 1400));
    try {
      const instrument = method === 'UPI' ? upi : method === 'NETBANKING' ? bank : method.includes('CARD') ? 'Sandbox card ending 1111' : 'e-Wallet';
      const r = await api(`/api/bookings/${pnr}/pay`, { method: 'POST', body: { key, method, walletAmount: walletPart, simulateFailure: fail, instrument } });
      if (r.ok) { sessionStorage.removeItem('draft'); toast(r.cashback ? `Payment successful · ₹${r.cashback} demo cashback credited` : 'Payment successful (demo)', 'ok'); navigate('/ticket/' + pnr); }
      else { toast('Payment failed (simulated)', 'error'); reload(); }
    } catch (e) { toast(e.message, 'error'); reload(); } finally { setBusy(false); setStage(null); }
  };
  return (
    <>
      <PageHero title="Payment" subtitle={`Booking ${b.pnr} · simulated payment interface`} crumbs={[{ label: 'Book Tickets', to: '/search' }, { label: 'Payment' }]} tag={<DemoTag>Sandbox</DemoTag>} />
      <div className="container page-body">
        <Steps steps={b.tripType === 'ROUND_TRIP' ? ['Onward journey', 'Return journey', 'Passengers', 'Payment'] : ['Select bus & seats', 'Passengers', 'Payment']} current={b.tripType === 'ROUND_TRIP' ? 3 : 2} />
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 22, alignItems: 'start' }}>
          <div className="stack">
            <Notice tone="warn" title="Payment security">Card CVV, internet-banking passwords, and UPI PINs are never collected on this page.</Notice>
            <div className="card pay-methods" style={{ overflow: 'hidden' }}>
              <div className="pay-tabs" role="tablist">{METHODS.map(([k, l, Ico]) => <button key={k} role="tab" aria-selected={method === k} className={method === k ? 'on' : ''} onClick={() => setMethod(k)}><Ico size={18} />{l}</button>)}</div>
              <div className="card-pad-lg stack">
                {method === 'UPI' && <><h3>Pay with UPI</h3><Input label="UPI ID (demo)" value={upi} onChange={(e) => setUpi(e.target.value)} hint="A collect request is simulated. You will never be asked for your UPI PIN here." /></>}
                {method.includes('CARD') && <><h3>{method === 'CARD' ? 'Credit card' : 'Debit card'} (sandbox)</h3>
                  <div className="form-grid"><Input fieldClass="full" label="Card number" value="4111 1111 1111 1111" readOnly hint="Sandbox test number — fixed for the demo" /><Input label="Name on card" defaultValue={b.passengers[0].name} /><Input label="Expiry" value="12/30" readOnly /></div>
                  <Notice>CVV is not collected here; card payments are processed through a hosted, PCI-compliant payment gateway.</Notice></>}
                {method === 'NETBANKING' && <><h3>Internet banking</h3><Select label="Select your bank" value={bank} onChange={(e) => setBank(e.target.value)} options={BANKS} hint="A simulated bank approval replaces the bank login page. No passwords are collected." /></>}
                {method === 'WALLET' && <><h3>APSRTC e-Wallet (demo)</h3>{user ? <div className="wallet-card" style={{ padding: 20 }}><div className="small" style={{ opacity: .8 }}>Available demo balance</div><div className="bal">{money(walletBal)}</div>{walletBal < total && <div className="small mt">Insufficient for {money(total)}. <Link to="/wallet" style={{ color: 'var(--gold)' }}>Add demo money</Link></div>}</div> : <Notice>Sign in to pay with the e-Wallet. <Link to={'/account?next=/book/pay/' + pnr}>Sign in</Link></Notice>}</>}
                {user && method !== 'WALLET' && walletBal > 0 && <label className="check"><input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} /> Use e-Wallet balance ({money(walletBal)}) first</label>}
                <hr className="divider" />
                <div className="fare-lines">
                  {walletPart > 0 && <div className="l"><span>From e-Wallet</span><span>{money(walletPart)}</span></div>}
                  {walletPart > 0 && walletPart < total && <div className="l"><span>Via {METHODS.find((m) => m[0] === method)[1]}</span><span>{money(total - walletPart)}</span></div>}
                  <div className="l total"><span>Amount</span><span>{money(total)}</span></div>
                </div>
                <label className="check small"><input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> Simulate a failed transaction (for demonstration)</label>
                {stage && <Notice><span className="row"><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> {stage}</span></Notice>}
                <Button size="lg" loading={busy} onClick={pay}><I.LuLock size={16} /> Pay {money(total)} (demo)</Button>
              </div>
            </div>
          </div>
          <FareSummary legs={b.legs} quote={{ legs: b.legs, quote: b.fare }} holdUntil={b.holdUntil} />
        </div>
      </div>
    </>
  );
}

// =================== ticket ===================
export function TicketPage({ pnr }) {
  useTitle('Ticket ' + pnr);
  const { query } = useRouter();
  const key = query.key || keyStore.get(pnr);
  const { data: b, error } = useApi(`/api/bookings/${pnr}?` + qs({ key, mobile: query.mobile }));
  if (error) return <div className="container page-body"><Notice tone="error" title="Cannot open ticket">{error.message}. Use <Link to="/ticket-status">Ticket Status</Link> with your mobile number.</Notice></div>;
  if (!b) return <Spinner />;
  return (
    <>
      <PageHero title="Your e-Ticket" subtitle="Booking confirmed in the demonstration system." crumbs={[{ label: 'Ticket' }]} tag={<StatusBadge status={b.status} />} />
      <div className="container page-body">
        <div className="row wrap no-print mb" style={{ justifyContent: 'center' }}>
          <Button variant="navy" onClick={() => window.print()}><I.LuPrinter size={16} /> Print / Save as PDF</Button>
          <ButtonLink to={`/track?service=${encodeURIComponent(b.legs[0].serviceId)}`} variant="outline"><I.LuNavigation size={16} /> Track service</ButtonLink>
          <ButtonLink to={`/cancel?pnr=${b.pnr}`} variant="outline"><I.LuUndo2 size={16} /> Cancel ticket</ButtonLink>
        </div>
        <Ticket b={b} />
        <div className="no-print" style={{ maxWidth: 860, margin: '16px auto 0' }}>
          <Notice tone="warn">Please carry a valid government-issued photo ID along with this e-Ticket during your journey.</Notice>
        </div>
      </div>
    </>
  );
}
