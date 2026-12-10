import React, { Suspense, lazy, useState } from 'react';
import { useApi, useRouter, Link, qs, useTitle } from '../../lib/core.jsx';
import { I, Button, Badge, Notice, Spinner, Empty, PageHero, DemoTag } from '../../components/ui.jsx';

const LazyMapView = lazy(() => import('../../components/MapView.jsx').then((m) => ({ default: m.MapView })));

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
    src={`/media/tourism/${d.id}.webp`}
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
  src={`/media/tourism/${data.id}.webp`}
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
          <div className="small" style={{ color: '#FFE6CC' }}><Link to="/tourism" style={{ color: '#fff' }}>Tourism Explorer</Link> / {data.name}</div>
          <h1 style={{ color: '#fff', margin: '6px 0' }}>{data.name}</h1>
          <div className="row wrap">{data.tags.map((t) => <Badge key={t}>{t}</Badge>)}<span style={{ color: '#FFE6CC' }} className="small"><I.LuMapPin size={14} /> {data.district}</span></div>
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
          <Suspense fallback={<div className="map-box" style={{ height: 300, display: 'grid', placeItems: 'center' }}><Spinner /></div>}>
            <LazyMapView stops={[{ lat: data.lat, lon: data.lon, name: data.name }, ...data.nearbyStops.slice(0, 4).map((s) => ({ ...s, time: 'bus stop' }))].sort((a, b) => a.lon - b.lon)} height={300} banner={null} markersOnly />
          </Suspense>
          <div className="card card-pad"><h4>Nearest stops in dataset</h4>{data.nearbyStops.map((s) => <div key={s.id} className="row small" style={{ padding: '4px 0' }}><I.LuMapPin size={14} color="var(--red)" /> {s.name}</div>)}</div>
        </aside>
      </div>
    </>
  );
}

export default TourismPage;
