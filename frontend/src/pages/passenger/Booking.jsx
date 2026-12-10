import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, useApi, useRouter, useSession, useToast, Link, qs, money, todayIST, addDays, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Steps, DemoTag, Input, Select, PageHero, StatusBadge } from '../../components/ui.jsx';
import { SeatMap } from '../../components/SeatMap.jsx';
import { Ticket } from '../../components/TicketQR.jsx';
import { SearchForm } from './Home.jsx';

const getDraft = () => { try { return JSON.parse(sessionStorage.getItem('draft')) || {}; } catch { return {}; } };
const setDraft = (d) => { try { sessionStorage.setItem('draft', JSON.stringify(d)); } catch {} };
const keyStore = { get: (p) => { try { return sessionStorage.getItem('key:' + p); } catch { return null; } }, set: (p, k) => { try { sessionStorage.setItem('key:' + p, k); } catch {} } };
const BUCKETS = [['early', 'before6am', 0, 360], ['morning', 'morning6to12', 360, 720], ['afternoon', 'afternoon12to6', 720, 1080], ['night', 'after6pm', 1080, 1440]];

// =================== search results ===================
export function SearchPage() {
  const { t, tx, tp, tfmtDate, tweekday } = useLang();
  const { query, navigate } = useRouter();
  const { from, to, date, ret, pax = '1', leg = 'onward' } = query;
  const isReturn = leg === 'return';
  useTitle(from && to ? `${from} → ${to}` : t('book'));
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
      <PageHero title={t('book')} subtitle={t('searchPlaceholderSub')} crumbs={[{ label: t('book') }]} />
      <div className="container page-body"><div className="card card-pad-lg"><SearchForm compact /></div>
        <Notice className="mt"><b>{t('onlineResTitle')}</b> {t('onlineResDesc')}</Notice></div>
    </>
  );

  const draft = getDraft();
  const dates = Array.from({ length: 7 }, (_, i) => addDays(sDate, i - 3)).filter((d) => d >= todayIST() && d <= addDays(todayIST(), 60) && (!isReturn || d >= date));
  const goDate = (d) => navigate('/search?' + qs({ ...query, [isReturn ? 'ret' : 'date']: d }), { replace: true });

  return (
    <>
      <section className="page-hero" style={{ paddingBottom: 24 }}>
        <div className="container">
          <div className="crumbs"><Link to="/">{t('home')}</Link> / {t('book')}</div>
          {ret && <Steps steps={[t('onwardJourney'), t('returnJourney'), t('stepPassengers'), t('stepPayment')]} current={isReturn ? 1 : 0} />}
          <div className="row wrap between">
            <h1 style={{ margin: 0 }}>{tp(data?.from || sFrom)} <I.LuArrowRight size={26} style={{ verticalAlign: -4 }} /> {tp(data?.to || sTo)}</h1>
            <div className="row" style={{ color: '#FFF0E0' }}><I.LuCalendar size={16} /> {tfmtDate(sDate, { weekday: 'long', day: 'numeric', month: 'long' })} · {pax} {+pax > 1 ? t('passengerMany') : t('passengerOne')}</div>
          </div>
          <div className="weather-row"><WeatherChip place={data?.from || sFrom} date={sDate} /><WeatherChip place={data?.to || sTo} date={sDate} /></div>
          {isReturn && draft.legs?.[0] && <div className="notice ok mt" style={{ maxWidth: 680 }}><I.LuCircleCheck size={18} /><div>{t('onwardSelected')} <b>{draft.legs[0].summary.depart}</b> {tx(draft.legs[0].summary.typeLabel)} #{draft.legs[0].summary.number}, {t('seatsLower')} {draft.legs[0].seats.join(', ')} · <button className="link-btn" onClick={() => navigate('/search?' + qs({ ...query, leg: '' }))}>{t('change')}</button></div></div>}
        </div>
      </section>
      <div className="container page-body">
        <details className="card card-pad mb"><summary className="bold" style={{ cursor: 'pointer', color: 'var(--navy)' }}><I.LuPencil size={14} /> {t('modifySearch')}</summary><div className="mt"><SearchForm compact initial={{ from, to, date, ret, pax: +pax }} /></div></details>
        <div className="date-strip mb">{dates.map((d) => <button key={d} className={d === sDate ? 'on' : ''} onClick={() => goDate(d)}><div className="d1">{tweekday(d)}</div><div className="d2">{tfmtDate(d, { day: 'numeric', month: 'short' })}</div></button>)}</div>
        <div className="results-layout">
          <aside className="card filters" aria-label={t('filters')}>
            <div className="group row between"><b style={{ color: 'var(--navy)' }}><I.LuSlidersHorizontal size={15} /> {t('filters')}</b><button className="link-btn small" onClick={() => setFilters({ types: [], buckets: [], ac: '', reservable: true, seats: false })}>{t('reset')}</button></div>
            <div className="group"><label className="check"><input type="checkbox" checked={filters.reservable} onChange={(e) => setFilters({ ...filters, reservable: e.target.checked })} /> {t('reservableOnly')}</label><label className="check mt" style={{ marginTop: 8 }}><input type="checkbox" checked={filters.seats} onChange={(e) => setFilters({ ...filters, seats: e.target.checked })} /> {t('seatsAvailPlus', { n: pax })}</label></div>
           <div className="group"><h4>{t('departureTime')}</h4><div className="time-buckets">{BUCKETS.map(([k, lk]) => <button key={k} className={filters.buckets.includes(k) ? 'on' : ''} onClick={() => setFilters((f) => ({ ...f, buckets: f.buckets.includes(k) ? [] : [k] }))}>{k === 'early' ? <I.LuMoon size={15} /> : k === 'night' ? <I.LuMoon size={15} /> : <I.LuSun size={15} />}{t(lk)}</button>)}</div></div>
            <div className="group"><h4>{t('acNonAc')}</h4><div className="segmented" style={{ width: '100%' }}>{[['', tx('All')], ['ac', tx('AC')], ['nonac', tx('Non-AC')]].map(([v, l]) => <button key={v} className={filters.ac === v ? 'on' : ''} style={{ flex: 1 }} onClick={() => setFilters({ ...filters, ac: v })}>{l}</button>)}</div></div>
            <div className="group"><h4>{t('busType')}</h4>{typeOpts.map(([ty, n]) => <label key={ty} className="check" style={{ display: 'flex', marginBottom: 7 }}><input type="checkbox" checked={filters.types.includes(ty)} onChange={() => toggle('types', ty)} /><span className="grow">{tx(ty)}</span><span className="xs muted">{n}</span></label>)}</div>
          </aside>
          <div>
            <div className="card row between wrap" style={{ padding: '8px 12px', marginBottom: 14 }}>
              <span className="small muted">{loading ? t('searching') : t('servicesCountOf', { a: rows.length, b: data?.total || 0 })}</span>
              <div className="sortbar"><span className="xs muted">{t('sortBy')}</span>{[['depart', t('sortDepart')], ['fare', t('sortFare')], ['duration', t('sortDuration')], ['seats', t('sortSeats')]].map(([k, l]) => <button key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{l}</button>)}</div>
            </div>
            {data && <Notice className="mb"><span className="small">{tx(data.notice)} <DemoTag>{tx(data.fareLabel)}</DemoTag></span></Notice>}
            {loading && <Spinner label={t('findingServices')} />}
            {error && <Notice tone="error" title={t('searchFailed')}>{error.message}</Notice>}
            {!loading && data && !rows.length && <div className="card"><Empty icon={I.LuBus} title={t('noServicesMatch')}>{t('noServicesHint')}</Empty></div>}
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
  const { t, tx, tp, tdur } = useLang();
  const low = r.seatsAvailable != null && r.seatsAvailable < 8;
  return (
    <div className="card bus-card fade-in">
      <div className="bus-main">
        <div>
<<<<<<< HEAD
          <div className="bus-name">{r.typeLabel}{r.adminAdded && <span className="badge admin-added" title="This service was added by an administrator in this prototype, not taken from the timetable dataset">Added by admin</span>}</div>
          <div className="small muted">Service <b className="mono">{r.number}</b> · {r.depot} depot</div>
          <div className="xs muted" style={{ marginTop: 4 }}>{r.origin} → {r.destination}</div>
=======
          <div className="bus-name">{tx(r.typeLabel)}</div>
          <div className="small muted">{t('serviceWord')} <b className="mono">{r.number}</b> · {tp(r.depot)} {t('depotWord')}</div>
          <div className="xs muted" style={{ marginTop: 4 }}>{tp(r.origin)} → {tp(r.destination)}</div>
>>>>>>> e26480fb49b646cd03bdcf5f146efb60b5cb981b
        </div>
        <div className="timeline">
          <div><div className="t">{r.depart}</div><div className="p" title={tp(r.board.name)}>{tp(r.board.name)}</div></div>
          <div className="mid">{tdur(r.durationMin)}<div className="bar" />{t('stopsBetween', { n: r.stopsBetween, km: r.distanceKm })}</div>
          <div className="right"><div className="t">{r.arrive}{r.arrivalDayOffset > 0 && <sup className="xs" style={{ color: 'var(--red)' }}> +{r.arrivalDayOffset}</sup>}</div><div className="p" title={tp(r.alight.name)}>{tp(r.alight.name)}</div></div>
        </div>
        <div className="right">
          {r.reservable ? (<>
            <div className="xs muted">{t('demoFareFrom')}</div>
            <div className="price">{money(r.fare)}</div>
            <div className={'xs ' + (low ? '' : 'muted')} style={low ? { color: 'var(--red)', fontWeight: 700 } : {}}>{t('seatsLeftOf', { a: r.seatsAvailable, b: r.totalSeats })}</div>
            <Button size="sm" className="mt" style={{ marginTop: 8 }} disabled={r.departed || r.seatsAvailable < pax} onClick={onToggle}>{r.departed ? t('departed') : open ? t('hideSeats') : t('selectSeats')}</Button>
          </>) : (<><Badge tone="gray">{t('boardAtStop')}</Badge><div className="xs muted mt" style={{ marginTop: 6 }}>{t('notReservable')}</div></>)}
        </div>
      </div>
      <div className="bus-foot">
        <Badge tone={r.ac ? 'blue' : 'gray'}>{r.ac ? tx('AC') : tx('Non-AC')}</Badge>
        {r.layout && <Badge tone="gray">{tx(r.layout)}</Badge>}
        <Badge tone="gray"><I.LuSmartphone size={12} /> {t('mTicket')}</Badge>
        {r.typicalDelayMin != null && Math.abs(r.typicalDelayMin) >= 3 && <Badge tone={r.typicalDelayMin > 10 ? 'amber' : 'gray'}><I.LuClock size={12} /> ~{Math.abs(r.typicalDelayMin)}m</Badge>}
        <span className="grow" />
        <Link to={`/track?service=${encodeURIComponent(r.serviceId)}`} className="small">{t('routeTracking')}</Link>
      </div>
      {open && <SeatPanel r={r} date={date} pax={pax} onContinue={onContinue} />}
    </div>
  );
}

function SeatPanel({ r, date, pax, onContinue }) {
  const { t, tx, tp } = useLang();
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
      {data.busPhotos?.count > 0 && showPhotos && <BusPhotos photos={data.busPhotos} title={tx(r.typeLabel)} onClose={() => setShowPhotos(false)} />}
      <div className="seat-col">
        <div className="row between" style={{ gap: 8, marginBottom: 8 }}>
          <h4 className="mb0">{t('selectSeatCount', { n: pax })}</h4>
          {data.busPhotos?.count > 0 && <Button size="sm" variant={showPhotos ? 'navy' : 'outline'} onClick={() => setShowPhotos(!showPhotos)} aria-expanded={showPhotos}><I.LuImage size={14} /> {showPhotos ? t('hideBusImages') : t('showBusImages')}</Button>}
        </div>
        <SeatMap layout={data.seats.layout} booked={data.seats.booked} selected={sel} max={pax} ladies={data.seats.ladies} onToggle={(n) => setSel((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]))} />
        {sel.some((n) => data.seats.ladies?.includes(n)) && <div className="notice mt" style={{ background: '#FDF2F8', borderColor: '#FBCFE8', color: '#9D174D', padding: '10px 12px', fontSize: 13 }}><I.LuInfo size={16} /><span>{t('seatReservedWomen', { s: sel.filter((n) => data.seats.ladies.includes(n)).join(', ') })}</span></div>}
        <div className="xs muted mt">{t('seatOccDemo')}</div>
      </div>
      <div className="stack" style={{ alignContent: 'start', minWidth: 0 }}>
        <div><h4>{t('boardingPoint')}</h4><div className="points">{data.boardingPoints.map((p) => <label key={p.seq} className={p.seq === fromSeq ? 'on' : ''}><input type="radio" name={'b' + r.serviceId} checked={p.seq === fromSeq} onChange={() => setFromSeq(p.seq)} /><span className="grow">{tp(p.name)}</span><b>{p.time}</b></label>)}</div></div>
        <div><h4>{t('droppingPoint')}</h4><div className="points">{data.droppingPoints.filter((p) => p.seq > fromSeq).map((p) => <label key={p.seq} className={p.seq === toSeq ? 'on' : ''}><input type="radio" name={'d' + r.serviceId} checked={p.seq === toSeq} onChange={() => setToSeq(p.seq)} /><span className="grow">{tp(p.name)}</span><b>{p.time}</b></label>)}</div></div>
      </div>
      <div className="card card-pad" style={{ alignSelf: 'start' }}>
        <h4>{t('journeySummary')}</h4>
        <dl className="kv"><dt>{t('boardingWord')}</dt><dd>{tp(data.leg.board.name)} · {data.leg.board.time}</dd><dt>{t('droppingWord')}</dt><dd>{tp(data.leg.alight.name)} · {data.leg.alight.time}</dd><dt>{t('seatsWord')}</dt><dd>{sel.length ? sel.join(', ') : '—'}</dd><dt>{t('distanceWord')}</dt><dd>~{data.leg.distanceKm} km</dd></dl>
        <hr className="divider" />
        <div className="row between"><span className="muted small">{sel.length || pax} × {money(fare)}</span><span className="price" style={{ fontSize: 20 }}>{money(fare * (sel.length || pax))}</span></div>
        <div className="xs muted">{t('baseFareNote')}</div>
        <Button block className="mt" disabled={sel.length !== pax || loading} onClick={() => onContinue({ serviceId: r.serviceId, date, fromSeq, toSeq, seats: sel, ladies: data.seats.ladies || [], summary: { number: r.number, typeLabel: r.typeLabel, depart: data.leg.board.time, arrive: data.leg.alight.time, board: data.leg.board.name, alight: data.leg.alight.name, fare } })}>
          {sel.length !== pax ? t('selectMoreSeats', { n: pax - sel.length }) : t('continueBtn')} <I.LuArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
}

// bus interior / exterior photos (shown only when the passenger asks)
function BusPhotos({ photos, title, onClose }) {
  const { t } = useLang();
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
        <div><h4 className="mb0">{t('busImagesTitle', { t: title })}</h4><div className="xs muted">{t('busImagesCredit')}</div></div>
        <div className="row" style={{ gap: 8 }}>
          <div className="segmented" role="tablist">
            {['interior', 'exterior'].map((v) => <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} disabled={!photos[v].length} onClick={() => { setView(v); setOpen(null); }}>{v === 'interior' ? t('interior') : t('exterior')} ({photos[v].length})</button>)}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('hideBusImages')}><I.LuX size={16} /></button>
        </div>
      </div>
      <div className="bus-photo-grid">
        {list.map((p, i) => <button key={p.src} type="button" onClick={() => setOpen(i)} aria-label={p.name}><img src={p.src} alt={`${title} ${view}: ${p.name}`} loading="lazy" /><span>{p.name}</span></button>)}
      </div>
      {open != null && list[open] && createPortal(
        <div className="lightbox" onClick={() => setOpen(null)} role="dialog" aria-label={list[open].name}>
          <button className="icon-btn close" onClick={() => setOpen(null)} aria-label={t('close')}><I.LuX size={18} /></button>
          <div className="inner" onClick={(e) => e.stopPropagation()}>
            <img src={list[open].src} alt={list[open].name} />
            <div className="cap row" style={{ justifyContent: 'center', gap: 14 }}>
              {list.length > 1 && <button className="icon-btn" onClick={() => setOpen((open - 1 + list.length) % list.length)} aria-label={t('prevPage')}><I.LuChevronLeft size={18} /></button>}
              <span>{view === 'interior' ? t('interior') : t('exterior')} · {list[open].name} · {open + 1} / {list.length}</span>
              {list.length > 1 && <button className="icon-btn" onClick={() => setOpen((open + 1) % list.length)} aria-label={t('nextPage')}><I.LuChevronRight size={18} /></button>}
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
  const { tx, tp } = useLang();
  const { data } = useApi(place && date ? '/api/weather?' + qs({ place, date }) : null);
  if (!data?.available) return null;
  const icon = data.current?.icon || data.icon;
  const Ico = I[WX_ICON[icon]] || I.LuCloud;
  const rain = data.rainChance != null && data.rainChance >= 30 ? ` · ${data.rainChance}%` : '';
  const tip = `${tp(data.place)}: ${tx(data.label)}, ${data.tMax}°C / ${data.tMin}°C${rain}`;
  return (
    <span className={'weather-chip wx-' + icon} title={tip} aria-label={tip}>
      <Ico size={16} aria-hidden="true" />
      <b>{data.current ? data.current.temp : data.tMax}°</b>
      {!data.current && <span className="lo">{data.tMin}°</span>}
      <span className="pl">{tp(data.place)}</span>
      {rain && <span className="rain">{data.rainChance}%</span>}
    </span>
  );
}

// =================== passenger details ===================
const SENIOR_ID_CARDS = [
  ['Aadhaar', 'idCardAadhaar'],
  ['PAN', 'idCardPan'],
  ['Voter ID', 'idCardVoter'],
  ['Senior Citizen ID Card', 'idCardSenior'],
  ['Passport', 'idCardPassport'],
  ['Ration Card', 'idCardRation'],
];
const DEFAULT_SENIOR_NOTE = 'Passengers aged 60 and above receive a 25% base fare concession once their age proof ID is verified. Carry valid age proof during travel. Configurable demonstration rule - confirm with APSRTC.';

export function PassengersPage() {
  const { t, tx } = useLang();
  useTitle(t('passengerDetails'));
  const { navigate } = useRouter();
  const { user } = useSession();
  const toast = useToast();
  const draft = getDraft();
  const pax = draft.pax || 1;
  const [quote, setQuote] = useState(null);
  const [qErr, setQErr] = useState(null);
  const [people, setPeople] = useState(() => Array.from({ length: pax }, (_, i) => ({
    name: i === 0 && user ? user.name.replace(/ \(.*\)/, '') : '',
    age: '',
    gender: '',
    idType: '',
    idNumber: '',
    idVerified: false,
  })));
  const { data: rules } = useApi('/api/settings/public');
  const seniorAge = rules?.seniorCitizen?.minAge || 60;
  const seniorEnabled = rules?.seniorCitizen?.enabled !== false;
  const seniorPct = rules?.seniorCitizen?.pct ?? 25;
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
  const isSenior = (age) => age !== '' && +age >= seniorAge;
  const isChild = (age) => cf.enabled && age !== '' && +age >= cf.freeBelowAge && +age <= cf.halfUpToAge;
  const tooYoung = (age) => cf.enabled && age !== '' && +age >= 0 && +age < cf.freeBelowAge;
  const ageBand = (age) => (isSenior(age) ? 'senior' : isChild(age) ? 'child' : 'other');
  const isVerifiedFor = (p) => {
    if (!p.idVerified || !p.idNumber?.trim()) return false;
    if (isSenior(p.age)) return Boolean(p.idType);
    return isChild(p.age);
  };
  const pricingKey = people.map((p) => `${p.age === '' ? '' : +p.age}:${isVerifiedFor(p) ? 1 : 0}`).join('|') + `|${seniorAge}:${seniorPct}:${cf.enabled}:${cf.freeBelowAge}:${cf.halfUpToAge}:${cf.pct}`;
  // re-price immediately whenever ages or verification flags change
  useEffect(() => {
    if (!draft.legs?.length) return;
    let stale = false;
    api('/api/bookings/quote', {
      method: 'POST',
      body: {
        legs: draft.legs,
        passengers: people.map((p) => ({
          age: p.age === '' ? null : +p.age,
          idVerified: isVerifiedFor(p),
        })),
      },
    }).then((res) => { if (!stale) { setQuote(res); setQErr(null); } })
      .catch((e) => { if (!stale) setQErr(e); });
    return () => { stale = true; };
  }, [pricingKey]);
  if (!draft.legs?.length || (draft.ret && draft.legs.length < 2)) return <div className="container page-body"><Empty icon={I.LuTicket} title={t('noJourneySel')}><ButtonLink to="/search">{t('search')}</ButtonLink></Empty></div>;

  const validate = () => {
    const e = {};
    people.forEach((p, i) => {
      if (!p.name || p.name.trim().length < 2 || !/^[\p{L}\p{M} .'-]+$/u.test(p.name)) e['n' + i] = t('errValidName');
      if (p.age === '' || !(+p.age >= 0 && +p.age <= 110)) e['a' + i] = t('errValidAge');
      else if (tooYoung(p.age)) e['a' + i] = t('errUnderAge', { n: cf.freeBelowAge });
      if (!p.gender) e['g' + i] = t('selectPrompt');
      else if (p.gender !== 'F') { const bad = seatPlan.map((L) => L.seats[i]).filter((s, k) => seatPlan[k].ladies.includes(s)); if (bad.length) e['g' + i] = t('seatReservedWomen', { s: bad.join(', ') }); }
    });
    if (!/^[6-9]\d{9}$/.test(contact.mobile)) e.mobile = t('validMobile');
    if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)) e.email = t('errValidEmail');
    infants.forEach((c, k) => { if (!c.name || c.name.trim().length < 2) e['in' + k] = t('errValidName'); if (c.age === '' || +c.age < 0 || +c.age >= cf.freeBelowAge) e['ia' + k] = `0–${cf.freeBelowAge - 1}`; });
    if (!agree) e.agree = t('errAcceptTerms');
    setErrs(e);
    return !Object.keys(e).length;
  };
  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const legs = draft.legs.map((L, k) => ({ serviceId: L.serviceId, date: L.date, fromSeq: L.fromSeq, toSeq: L.toSeq, seats: seatPlan[k].seats }));
      const b = await api('/api/bookings', {
        method: 'POST',
        body: {
          legs,
          passengers: people.map((p) => ({
            name: p.name,
            age: +p.age,
            gender: p.gender,
            ...(isSenior(p.age) || isChild(p.age)
              ? {
                  ...(isSenior(p.age) && p.idType ? { idType: p.idType } : isChild(p.age) && p.idNumber.trim() ? { idType: 'Aadhaar' } : {}),
                  ...(p.idNumber.trim() ? { idNumber: p.idNumber.trim() } : {}),
                  idVerified: isVerifiedFor(p),
                }
              : { idVerified: false }),
          })),
          contact,
          infants: infants.map((c) => ({ name: c.name.trim(), age: +c.age })),
        },
      });
      keyStore.set(b.pnr, b.accessKey);
      navigate('/book/pay/' + b.pnr);
    } catch (e) { toast(e.message, 'error'); if (e.status === 409) history.back(); } finally { setBusy(false); }
  };
  const clearVerifyErrs = (i) => setErrs((prev) => {
    if (!prev['idt' + i] && !prev['idn' + i]) return prev;
    const next = { ...prev };
    delete next['idt' + i];
    delete next['idn' + i];
    return next;
  });
  const upd = (i, k, v) => {
    clearVerifyErrs(i);
    setPeople((l) => l.map((p, j) => {
      if (j !== i) return p;
      if (k === 'age' && ageBand(v) !== ageBand(p.age)) {
        return { ...p, age: v, idType: '', idNumber: '', idVerified: false };
      }
      if (k === 'idNumber' && !v.trim()) {
        return { ...p, idNumber: v, idVerified: false };
      }
      if (k === 'idType' && !v) {
        return { ...p, idType: v, idVerified: false };
      }
      return { ...p, [k]: v };
    }));
  };
  const toggleVerify = (i, checked) => {
    const p = people[i];
    if (!checked) {
      clearVerifyErrs(i);
      upd(i, 'idVerified', false);
      return;
    }
    const senior = isSenior(p.age);
    const e = {};
    if (senior && !p.idType) e['idt' + i] = t('errSelectIdCard');
    if (!p.idNumber?.trim()) e['idn' + i] = senior ? t('errEnterIdNumber') : t('errEnterAadhaar');
    if (Object.keys(e).length) {
      setErrs((prev) => ({ ...prev, ...e }));
      return;
    }
    clearVerifyErrs(i);
    upd(i, 'idVerified', true);
  };
  return (
    <>
      <PageHero title={t('passengerDetails')} crumbs={[{ label: t('book'), to: '/search' }, { label: t('stepPassengers') }]} />
      <div className="container page-body">
        <Steps steps={draft.ret ? [t('onwardJourney'), t('returnJourney'), t('stepPassengers'), t('stepPayment')] : [t('stepSelectBus'), t('stepPassengers'), t('stepPayment')]} current={draft.ret ? 2 : 1} />
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 22, alignItems: 'start' }}>
          <form className="stack-lg" onSubmit={submit} noValidate>
            {!user && <Notice title={t('bookingAsGuest')}>{t('guestNotePrefix')} <Link to="/account?next=/book/passengers">{t('signIn')}</Link> {t('guestNoteSuffix')}</Notice>}
            <div className="card">
              <div className="card-head"><h3><I.LuUsers size={17} /> {t('passengers')}</h3><span className="small muted">{t('seatsPerJourney', { n: pax })}</span></div>
              <div className="card-pad stack">
                {people.map((p, i) => {
                  const senior = isSenior(p.age);
                  const child = isChild(p.age);
                  const verified = isVerifiedFor(p);
                  return (
                    <div key={i} className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) 90px 150px 120px', gap: 12, alignItems: 'start' }}>
                      <Input label={t('passengerNameN', { n: i + 1 })} value={p.name} onChange={(e) => upd(i, 'name', e.target.value)} error={errs['n' + i]} autoComplete="name" maxLength={60} />
                      <Input label={t('ageCol')} type="number" min="1" max="110" value={p.age} onChange={(e) => upd(i, 'age', e.target.value)} error={errs['a' + i]} />
                      <Select label={t('genderCol')} value={p.gender} onChange={(e) => upd(i, 'gender', e.target.value)} error={errs['g' + i]} placeholder={t('selectPrompt')} options={[{ value: 'F', label: t('female') }, { value: 'M', label: t('male') }, { value: 'O', label: t('otherGender') }]} />
                      <div className="field"><label>{t('seatCol')}</label><div className="row wrap" style={{ gap: 4, minHeight: 44 }}>{seatPlan.map((L, k) => { const s = L.seats[i]; const lady = L.ladies.includes(s); return <span key={k} className={'badge ' + (lady ? 'pink' : 'gray')} title={(k ? tx('Return') : tx('Onward')) + (lady ? ' · ' + t('ladiesSeat') : '')}>{seatPlan.length > 1 ? (k ? 'R ' : 'O ') : ''}{s}{lady ? ' ♀' : ''}</span>; })}</div></div>
                      {senior && (
                        <div className={'pax-verify-box' + (verified ? ' is-verified' : '')}>
                          <div className="row between wrap" style={{ gap: 8 }}>
                            <Badge tone="gold"><I.LuStar size={12} /> {t('seniorCitizen')} ({seniorAge}+){seniorEnabled && seniorPct > 0 ? ` · ${t('seniorDiscountPct', { pct: seniorPct })}` : ''}</Badge>
                            {verified
                              ? <Badge tone="green"><I.LuCircleCheck size={12} /> {t('verified')}</Badge>
                              : <Badge tone="amber"><I.LuTriangleAlert size={12} /> {t('notVerified')}</Badge>}
                          </div>
                          <div className="pax-verify-grid">
                            <Select
                              label={t('idCardType')}
                              placeholder={t('selectIdCard')}
                              value={p.idType}
                              error={errs['idt' + i]}
                              onChange={(e) => upd(i, 'idType', e.target.value)}
                              options={SENIOR_ID_CARDS.map(([val, key]) => ({ value: val, label: t(key) }))}
                            />
                            <Input
                              label={t('idNumber')}
                              placeholder={t('enterIdNumber')}
                              value={p.idNumber}
                              maxLength={30}
                              error={errs['idn' + i]}
                              onChange={(e) => upd(i, 'idNumber', e.target.value)}
                            />
                            <div className="field">
                              <label aria-hidden="true">{'\u00A0'}</label>
                              <label className={'check verify-check' + (verified ? ' on' : '')}>
                                <input type="checkbox" checked={verified} onChange={(e) => toggleVerify(i, e.target.checked)} />
                                <span>{t('verifyIdDemo')}</span>
                              </label>
                            </div>
                          </div>
                          <div className="xs muted">{verified ? t('seniorVerifiedNote', { pct: seniorPct }) : t('seniorUnverifiedNote', { pct: seniorPct })}</div>
                        </div>
                      )}
                      {child && (
                        <div className={'pax-verify-box' + (verified ? ' is-verified' : '')}>
                          <div className="row between wrap" style={{ gap: 8 }}>
                            <Badge tone="blue"><I.LuBaby size={12} /> {t('childFare')} ({cf.freeBelowAge}–{cf.halfUpToAge}) · {cf.pct}%</Badge>
                            {verified
                              ? <Badge tone="green"><I.LuCircleCheck size={12} /> {t('verified')}</Badge>
                              : <Badge tone="amber"><I.LuTriangleAlert size={12} /> {t('notVerified')}</Badge>}
                          </div>
                          <div className="pax-verify-grid child">
                            <Input
                              label={t('aadhaarCardNumber')}
                              placeholder={t('enterAadhaarNumber')}
                              value={p.idNumber}
                              maxLength={20}
                              error={errs['idn' + i]}
                              onChange={(e) => upd(i, 'idNumber', e.target.value)}
                            />
                            <div className="field">
                              <label aria-hidden="true">{'\u00A0'}</label>
                              <label className={'check verify-check' + (verified ? ' on' : '')}>
                                <input type="checkbox" checked={verified} onChange={(e) => toggleVerify(i, e.target.checked)} />
                                <span>{t('verifyIdDemo')}</span>
                              </label>
                            </div>
                          </div>
                          <div className="xs muted">{verified ? t('childVerifiedNote', { pct: cf.pct }) : t('childUnverifiedNote', { pct: cf.pct })}</div>
                        </div>
                      )}
                      {tooYoung(p.age) && <div className="full" style={{ gridColumn: '1 / -1', marginTop: -6 }}><Notice tone="warn"><span className="small">{tx(cf.note)}</span></Notice></div>}
                    </div>
                  );
                })}
                {seatPlan.some((L) => L.seats.some((s) => L.ladies.includes(s))) && <div className="xs" style={{ color: '#9D174D' }}>{t('ladiesAutoNote')} {tx(rules?.ladiesSeats?.note)}</div>}
                {people.some((p) => isSenior(p.age)) && <Notice title={t('seniorCitizenPax')}><span className="small">{tx(rules?.seniorCitizen?.note || DEFAULT_SENIOR_NOTE)}</span></Notice>}
              </div>
            </div>
            {cf.enabled && <div className="card">
              <div className="card-head"><h3><I.LuBaby size={17} /> {t('childrenUnderN', { n: cf.freeBelowAge })} <span className="badge green" style={{ marginLeft: 6 }}>{t('freeNoTicket')}</span></h3>
                <Button type="button" size="sm" variant="outline" disabled={infants.length >= pax} onClick={() => setInfants([...infants, { name: '', age: '' }])}><I.LuPlus size={14} /> {t('addChild')}</Button></div>
              <div className="card-pad stack">
                {!infants.length && <p className="small muted mb0">{t('childLapNote', { n: cf.freeBelowAge })}</p>}
                {infants.map((c, k) => (
                  <div key={k} className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) 90px 40px', gap: 12, alignItems: 'end' }}>
                    <Input label={t('childNameN', { n: k + 1 })} value={c.name} maxLength={60} error={errs['in' + k]} onChange={(e) => setInfants(infants.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)))} />
                    <Input label={t('ageCol')} type="number" min="0" max={cf.freeBelowAge - 1} value={c.age} error={errs['ia' + k]} onChange={(e) => setInfants(infants.map((x, j) => (j === k ? { ...x, age: e.target.value } : x)))} />
                    <button type="button" className="icon-btn" aria-label={t('close')} onClick={() => setInfants(infants.filter((_, j) => j !== k))} style={{ marginBottom: errs['in' + k] || errs['ia' + k] ? 22 : 3 }}><I.LuTrash2 size={15} /></button>
                  </div>
                ))}
                <p className="xs muted mb0">{tx(cf.note)}</p>
              </div>
            </div>}
            <div className="card">
              <div className="card-head"><h3><I.LuPhone size={17} /> {t('contactDetails')}</h3></div>
              <div className="card-pad form-grid">
                <Input label={t('mobileNumber')} inputMode="numeric" maxLength={10} value={contact.mobile} onChange={(e) => setContact({ ...contact, mobile: e.target.value.replace(/\D/g, '') })} error={errs.mobile} hint={t('mobileHint')} />
                <Input label={t('emailOptional')} type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} error={errs.email} />
              </div>
            </div>
            <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> {t('acceptTerms1')} <Link to="/terms">{t('acceptTermsLink')}</Link> {t('acceptTerms2')}</label>
            {errs.agree && <div className="field-error">{errs.agree}</div>}
            <Button size="lg" loading={busy}>{t('continuePay')} <I.LuArrowRight size={17} /></Button>
          </form>
          <FareSummary legs={draft.legs} quote={quote} error={qErr} />
        </div>
      </div>
    </>
  );
}

function FareSummary({ legs, quote, error, holdUntil }) {
  const { t, tx, tp, tfmtDate } = useLang();
  return (
    <aside className="card summary-box">
      <div className="card-head"><h3>{t('bookingSummary')}</h3><DemoTag>{t('demoFareTag')}</DemoTag></div>
      <div className="card-pad">
        {(quote?.legs || legs).map((L, i) => {
          const s = L.board?.name ? L : null;
          const sm = legs[i]?.summary;
          return (
            <div key={i} className="leg-block" style={{ padding: 12 }}>
              <div className="row between"><Badge>{i ? tx('Return') : tx('Onward')}</Badge><span className="xs muted">{tfmtDate(legs[i]?.date || L.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
              <div className="bold mt" style={{ color: 'var(--navy)', marginTop: 8 }}>{(s?.board.time || sm?.depart)} {tp(s?.board.name || sm?.board)} → {(s?.alight.time || sm?.arrive)} {tp(s?.alight.name || sm?.alight)}</div>
              <div className="xs muted">{tx(s?.typeLabel || sm?.typeLabel)} · #{s?.serviceNumber || sm?.number} · {t('seatsLower')} {(legs[i]?.seats || L.seats).join(', ')}</div>
            </div>
          );
        })}
        {error && <Notice tone="error">{error.message}</Notice>}
        {quote && (
          <div className="fare-lines">
            {quote.quote.lines.map((l, i) => <div key={i} className={'l' + (l.amount < 0 ? ' neg' : '')}><span>{tx(l.label)}</span><span>{l.amount < 0 ? '−' : ''}{money(Math.abs(l.amount))}</span></div>)}
            <div className="l total"><span>{t('totalPayable')}</span><span>{money(quote.quote.total)}</span></div>
            <div className="xs muted">{tx(quote.quote.label)}</div>
          </div>
        )}
        {holdUntil && <HoldTimer until={holdUntil} />}
      </div>
    </aside>
  );
}
function HoldTimer({ until }) {
  const { t } = useLang();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const tm = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(tm); }, []);
  const left = Math.max(0, Date.parse(until) - now);
  return <Notice tone={left < 120000 ? 'warn' : ''} className="mt"><span>{t('seatsHeldFor')} <b className="mono">{String(Math.floor(left / 60000)).padStart(2, '0')}:{String(Math.floor(left / 1000) % 60).padStart(2, '0')}</b></span></Notice>;
}

// =================== payment ===================
const METHODS = [['UPI', 'upi', I.LuSmartphone], ['CARD', 'creditCard', I.LuCreditCard], ['DEBIT_CARD', 'debitCard', I.LuCreditCard], ['NETBANKING', 'netbanking', I.LuLandmark], ['WALLET', 'apsrtcWallet', I.LuWallet]];
const BANKS = ['State Bank of India', 'Andhra Pradesh Grameena Vikas Bank', 'Union Bank of India', 'HDFC Bank', 'ICICI Bank', 'Canara Bank', 'Axis Bank'];
export function PayPage({ pnr }) {
  const { t } = useLang();
  useTitle(t('paymentTitle'));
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
        <h2 className="mt">{b.status === 'PAYMENT_FAILED' ? t('txnFailed') : b.status === 'EXPIRED' ? t('seatHoldExpired') : tx(b.status)}</h2>
        {b.status === 'PAYMENT_FAILED' && <p className="muted">{t('payFailedDetail', { txn: b.payment?.txnId })}</p>}
        <div className="row" style={{ justifyContent: 'center' }}>{b.status === 'CONFIRMED' && <ButtonLink to={'/ticket/' + b.pnr}>{t('viewTicket')}</ButtonLink>}<ButtonLink to="/ticket-status" variant="outline">{t('status')}</ButtonLink><ButtonLink to="/search" variant="ghost">{t('searchAgain')}</ButtonLink></div>
      </div>
    </div>
  );
  const total = b.fare.total;
  const walletBal = wallet?.balance || 0;
  const walletPart = method === 'WALLET' ? total : useWallet ? Math.min(walletBal, total) : 0;
  const pay = async () => {
    if (method === 'WALLET' && walletBal < total) return toast(t('addDemoMoney'), 'error');
    setBusy(true);
    setStage(method === 'UPI' ? t('waitingUpi') : method === 'NETBANKING' ? t('redirectingBank', { bank }) : t('contactingGateway'));
    await new Promise((r) => setTimeout(r, 1400));
    try {
      const instrument = method === 'UPI' ? upi : method === 'NETBANKING' ? bank : method.includes('CARD') ? 'Sandbox card ending 1111' : 'e-Wallet';
      const r = await api(`/api/bookings/${pnr}/pay`, { method: 'POST', body: { key, method, walletAmount: walletPart, simulateFailure: fail, instrument } });
      if (r.ok) { sessionStorage.removeItem('draft'); toast(r.cashback ? t('paySuccessCashback', { amt: r.cashback }) : t('paySuccessDemo'), 'ok'); navigate('/ticket/' + pnr); }
      else { toast(t('payFailedDemo'), 'error'); reload(); }
    } catch (e) { toast(e.message, 'error'); reload(); } finally { setBusy(false); setStage(null); }
  };
  return (
    <>
      <PageHero title={t('paymentTitle')} subtitle={t('simPaySubtitle', { pnr: b.pnr })} crumbs={[{ label: t('book'), to: '/search' }, { label: t('stepPayment') }]} tag={<DemoTag>{t('sandbox')}</DemoTag>} />
      <div className="container page-body">
        <Steps steps={b.tripType === 'ROUND_TRIP' ? [t('onwardJourney'), t('returnJourney'), t('stepPassengers'), t('stepPayment')] : [t('stepSelectBus'), t('stepPassengers'), t('stepPayment')]} current={b.tripType === 'ROUND_TRIP' ? 3 : 2} />
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 22, alignItems: 'start' }}>
          <div className="stack">
            <Notice tone="warn" title={t('paySecurityTitle')}>{t('paySecurityDesc')}</Notice>
            <div className="card pay-methods" style={{ overflow: 'hidden' }}>
              <div className="pay-tabs" role="tablist">{METHODS.map(([k, lk, Ico]) => <button key={k} role="tab" aria-selected={method === k} className={method === k ? 'on' : ''} onClick={() => setMethod(k)}><Ico size={18} />{t(lk)}</button>)}</div>
              <div className="card-pad-lg stack">
                {method === 'UPI' && <><h3>{t('payWithUpi')}</h3><Input label={t('upiIdDemo')} value={upi} onChange={(e) => setUpi(e.target.value)} hint={t('upiHint')} /></>}
                {method.includes('CARD') && <><h3>{method === 'CARD' ? t('creditCard') : t('debitCard')} ({t('sandbox')})</h3>
                  <div className="form-grid"><Input fieldClass="full" label={t('cardNumber')} value="4111 1111 1111 1111" readOnly hint={t('cardHint')} /><Input label={t('nameOnCard')} defaultValue={b.passengers[0].name} /><Input label={t('expiry')} value="12/30" readOnly /></div>
                  <Notice>{t('cvvNote')}</Notice></>}
                {method === 'NETBANKING' && <><h3>{t('netbanking')}</h3><Select label={t('selectBank')} value={bank} onChange={(e) => setBank(e.target.value)} options={BANKS} hint={t('bankHint')} /></>}
                {method === 'WALLET' && <><h3>{t('apsrtcWallet')} ({t('demo')})</h3>{user ? <div className="wallet-card" style={{ padding: 20 }}><div className="small" style={{ opacity: .8 }}>{t('availDemoBal')}</div><div className="bal">{money(walletBal)}</div>{walletBal < total && <div className="small mt"><Link to="/wallet" style={{ color: 'var(--gold)' }}>{t('addDemoMoney')}</Link></div>}</div> : <Notice>{t('signInWallet')} <Link to={'/account?next=/book/pay/' + pnr}>{t('signIn')}</Link></Notice>}</>}
                {user && method !== 'WALLET' && walletBal > 0 && <label className="check"><input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} /> {t('useWalletFirst', { amt: money(walletBal) })}</label>}
                <hr className="divider" />
                <div className="fare-lines">
                  {walletPart > 0 && <div className="l"><span>{t('fromWallet')}</span><span>{money(walletPart)}</span></div>}
                  {walletPart > 0 && walletPart < total && <div className="l"><span>{t('viaLabel', { m: t(METHODS.find((m) => m[0] === method)[1]) })}</span><span>{money(total - walletPart)}</span></div>}
                  <div className="l total"><span>{t('amountWord')}</span><span>{money(total)}</span></div>
                </div>
                <label className="check small"><input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> {t('simFailCheck')}</label>
                {stage && <Notice><span className="row"><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> {stage}</span></Notice>}
                <Button size="lg" loading={busy} onClick={pay}><I.LuLock size={16} /> {t('payDemoBtn', { amt: money(total) })}</Button>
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
  const { t } = useLang();
  useTitle(t('ticketWord') + ' ' + pnr);
  const { query } = useRouter();
  const key = query.key || keyStore.get(pnr);
  const { data: b, error } = useApi(`/api/bookings/${pnr}?` + qs({ key, mobile: query.mobile }));
  if (error) return <div className="container page-body"><Notice tone="error" title={t('cannotOpenTicket')}>{error.message}. <Link to="/ticket-status">{t('status')}</Link></Notice></div>;
  if (!b) return <Spinner />;
  return (
    <>
      <PageHero title={t('yourETicket')} subtitle={t('bookingConfirmedDemo')} crumbs={[{ label: t('ticketWord') }]} tag={<StatusBadge status={b.status} />} />
      <div className="container page-body">
        <div className="row wrap no-print mb" style={{ justifyContent: 'center' }}>
          <Button variant="navy" onClick={() => window.print()}><I.LuPrinter size={16} /> {t('printSavePdf')}</Button>
          <ButtonLink to={`/track?service=${encodeURIComponent(b.legs[0].serviceId)}`} variant="outline"><I.LuNavigation size={16} /> {t('track')}</ButtonLink>
          <ButtonLink to={`/cancel?pnr=${b.pnr}`} variant="outline"><I.LuUndo2 size={16} /> {t('cancel')}</ButtonLink>
        </div>
        <Ticket b={b} />
        <div className="no-print" style={{ maxWidth: 860, margin: '16px auto 0' }}>
          <Notice tone="warn">{t('carryPhotoId')}</Notice>
        </div>
      </div>
    </>
  );
}
