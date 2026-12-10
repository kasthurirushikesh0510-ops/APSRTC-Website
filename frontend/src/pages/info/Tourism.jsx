import React, { Suspense, lazy, useState } from 'react';
import { useApi, useRouter, Link, qs, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, Badge, Notice, Spinner, Empty, PageHero, DemoTag } from '../../components/ui.jsx';

const LazyMapView = lazy(() => import('../../components/MapView.jsx').then((m) => ({ default: m.MapView })));

export function TourismPage() {
  const { t, tx } = useLang();
  useTitle(t('tourism'));
  const { data } = useApi('/api/tourism');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('All');
  const tags = ['All', ...new Set((data || []).flatMap((d) => d.tags))];
  const list = (data || []).filter((d) => (tag === 'All' || d.tags.includes(tag)) && (!q || (d.name + d.description + d.district + tx(d.name) + tx(d.district)).toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <PageHero title={t('tourismPageTitle')} subtitle={t('tourismPageSub')} crumbs={[{ label: t('tourism') }]} />
      <div className="container page-body">
        <div className="row wrap mb"><div className="place-input" style={{ flex: '1 1 260px' }}><span className="icon"><I.LuSearch size={16} /></span><input className="input" placeholder={t('searchDestinations')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('searchDestinations')} /></div>
          <div className="chip-row">{tags.map((tg) => <button key={tg} className="chip" style={{ cursor: 'pointer', ...(tg === tag ? { background: 'var(--navy)', color: '#fff' } : {}) }} onClick={() => setTag(tg)}>{tx(tg)}</button>)}</div></div>
        {!data ? <Spinner /> : <div className="grid g3">{list.map((d) => (
          <Link key={d.id} to={`/tourism/${d.id}`} className="card dest-card hover-lift">
      <div className="dest-art">
  <img
    src={`/media/tourism/${d.id}.jpg`}
    alt={tx(d.name)}
  />

  <div className="tagline">
    {d.tags.map((x) => (
      <Badge key={x}>{tx(x)}</Badge>
    ))}
  </div>
</div>
            <div className="card-pad"><h3 className="mb0">{tx(d.name)}</h3><div className="xs muted mb" style={{ marginBottom: 8 }}>{tx(d.district)} · {tx(d.bestTime)}</div><p className="small muted mb0">{tx(d.description)}</p></div>
          </Link>
        ))}</div>}
        {data && !list.length && <Empty title={t('noDestMatch')} />}
        <p className="xs muted mt">{t('tourismDisclaimer')}</p>
      </div>
    </>
  );
}

export function TourismDetail({ id }) {
  const { t, tx, tp } = useLang();
  const { data, error } = useApi('/api/tourism/' + id);
  useTitle(data ? tx(data.name) : t('tourism'));
  const { navigate } = useRouter();
  if (error) return <div className="container page-body"><Notice tone="error">{error.message}</Notice></div>;
  if (!data) return <Spinner />;
  return (
    <>
      <section style={{ position: 'relative', height: 340, overflow: 'hidden', background: 'var(--navy)' }}>
      <img
  src={`/media/tourism/${data.id}.jpg`}
  alt={tx(data.name)}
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
          <div className="small" style={{ color: '#FFE6CC' }}><Link to="/tourism" style={{ color: '#fff' }}>{t('tourism')}</Link> / {tx(data.name)}</div>
          <h1 style={{ color: '#fff', margin: '6px 0' }}>{tx(data.name)}</h1>
          <div className="row wrap">{data.tags.map((tg) => <Badge key={tg}>{tx(tg)}</Badge>)}<span style={{ color: '#FFE6CC' }} className="small"><I.LuMapPin size={14} /> {tx(data.district)}</span></div>
        </div>
      </section>
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 380px', gap: 22, alignItems: 'start' }}>
        <div className="stack">
          <div className="card card-pad-lg"><h2>{t('aboutHeading')}</h2><p>{tx(data.description)}</p><dl className="kv"><dt>{t('bestTime')}</dt><dd>{tx(data.bestTime)}</dd><dt>{t('locationLabel')}</dt><dd>{data.lat.toFixed(3)}°N, {data.lon.toFixed(3)}°E</dd></dl></div>
          <div className="card card-pad-lg"><h3>{t('attractions')}</h3><div className="grid g2" style={{ gap: 10 }}>{data.attractions.map((a) => <div key={a} className="row" style={{ gap: 10 }}><I.LuStar size={16} color="var(--gold)" /><span>{tx(a)}</span></div>)}</div></div>
          <div className="card">
            <div className="card-head"><h3>{t('gettingThere')}</h3><DemoTag>{t('datasetTag')}</DemoTag></div>
            <div className="card-pad stack">
              {data.connections.map((c) => (
                <div key={c.hub} className="leg-block" style={{ marginBottom: 0 }}>
                  <div className="row between wrap"><b style={{ color: 'var(--navy)' }}>{t('fromHub', { h: tp(c.hub) })}</b><Badge tone={c.services ? 'green' : 'gray'}>{t('servicesPerDay', { n: c.services })}</Badge></div>
                  {c.sample?.length > 0 && <table className="table mt" style={{ fontSize: 13 }}><tbody>{c.sample.map((s) => <tr key={s.serviceId}><td className="mono bold">{s.depart}</td><td>{tx(s.type)} #{s.number}</td><td className="muted">→ {tp(s.alight)} · {s.arrive}</td><td><Link to={`/track?service=${encodeURIComponent(s.serviceId)}`}>{t('routeWord')}</Link></td></tr>)}</tbody></table>}
                  {c.services > 0 && <Button size="sm" variant="outline" className="mt" onClick={() => navigate('/search?' + qs({ from: c.hub, to: data.nearbyStops?.[0]?.name || data.name, date: new Date(Date.now() + 86400000 + 330 * 60000).toISOString().slice(0, 10), pax: 1 }))}>{t('search')}</Button>}
                </div>
              ))}
              <p className="xs muted">{tx(data.dataNote)}</p>
            </div>
          </div>
        </div>
        <aside className="stack summary-box">
          <Suspense fallback={<div className="map-box" style={{ height: 300, display: 'grid', placeItems: 'center' }}><Spinner /></div>}>
            <LazyMapView stops={[{ lat: data.lat, lon: data.lon, name: tx(data.name) }, ...data.nearbyStops.slice(0, 4).map((s) => ({ ...s, name: tp(s.name), time: t('busStopWord') }))].sort((a, b) => a.lon - b.lon)} height={300} banner={null} markersOnly />
          </Suspense>
          <div className="card card-pad"><h4>{t('nearestStops')}</h4>{data.nearbyStops.map((s) => <div key={s.id} className="row small" style={{ padding: '4px 0' }}><I.LuMapPin size={14} color="var(--red)" /> {tp(s.name)}</div>)}</div>
        </aside>
      </div>
    </>
  );
}

export default TourismPage;
