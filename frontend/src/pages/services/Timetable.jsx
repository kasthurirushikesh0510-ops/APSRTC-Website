import React, { useEffect, useState } from 'react';
import { useApi, useRouter, Link, qs, dur, humanize, useTitle } from '../../lib/core.jsx';
import { I, Button, Badge, Notice, Spinner, Empty, Input, Select, PageHero, Segmented, Pager } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/PlaceInput.jsx';

export function TimetablePage() {
  useTitle('Timetable');
  const { query } = useRouter();
  const [f, setF] = useState({ kind: query.kind || 'long', from: query.from || '', to: query.to || '', type: '', after: '', before: '', q: '' });
  const [applied, setApplied] = useState(f);
  const [page, setPage] = useState(1);
  const { data, loading, error } = useApi('/api/timetable?' + qs({ ...applied, page, pageSize: 25 }));
  const [view, setView] = useState(null);
  useEffect(() => { setPage(1); }, [applied]);
  const apply = (e) => { e?.preventDefault(); setApplied({ ...f }); };
  return (
    <>
      <PageHero title="TimeTable" subtitle="City services and long-distance services from the network dataset. Search by origin, destination, category and departure time." crumbs={[{ label: 'TimeTable' }]} />
      <div className="container page-body stack">
        <Notice title="Sample vs verified schedules">Timings come from a community GTFS dataset (reclaim.city, ODbL) derived from the public APSRTC Live Track app — not an official APSRTC timetable. Integration with APSRTC's own timetable/tracking service requires authorisation.</Notice>
        <form className="card card-pad-lg" onSubmit={apply}>
          <div className="row between wrap mb"><Segmented value={f.kind} onChange={(k) => { setF({ ...f, kind: k }); setApplied({ ...f, kind: k }); }} options={[{ value: 'long', label: 'Long-distance' }, { value: 'city', label: 'City services' }, { value: 'all', label: 'All services' }]} /><span className="small muted">{data ? `${data.total.toLocaleString('en-IN')} services` : ''}</span></div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, alignItems: 'end' }}>
            <PlaceInput label="Origin / boarding" value={f.from} onChange={(v) => setF((x) => ({ ...x, from: v }))} />
            <PlaceInput label="Destination" value={f.to} onChange={(v) => setF((x) => ({ ...x, to: v }))} icon="to" />
            <Select label="Category" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} placeholder="All categories" options={(data?.types || []).map((t) => ({ value: t, label: humanize(t) }))} />
            <Input label="Departs after" type="time" value={f.after} onChange={(e) => setF({ ...f, after: e.target.value })} />
            <Input label="Departs before" type="time" value={f.before} onChange={(e) => setF({ ...f, before: e.target.value })} />
            <Input label="Service no. / text" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="e.g. 6557" />
            <Button><I.LuSearch size={16} /> Search</Button>
          </div>
        </form>
        <div className="card">
          {error && <div className="card-pad"><Notice tone="error">{error.message}</Notice></div>}
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Service</th><th>Category</th><th>Boarding</th><th>Departs</th><th>Alighting</th><th>Arrives</th><th>Travel</th><th>Route (full)</th><th /></tr></thead>
              <tbody>
                {loading && !data && <tr><td colSpan={9}><Spinner /></td></tr>}
                {data?.items.map((s) => (
                  <tr key={s.id + s.board} className="clickable" onClick={() => setView(s.id)}>
                    <td className="mono bold">{s.number}</td><td><Badge tone={s.city ? 'gold' : 'gray'}>{s.typeLabel}</Badge></td>
                    <td>{s.board}</td><td className="bold">{s.depart}</td><td>{s.alight}</td><td className="bold">{s.arrive}</td><td className="small">{dur(s.travelMin)}</td>
                    <td className="small muted">{s.origin} → {s.destination}</td>
                    <td><Link to={`/track?service=${encodeURIComponent(s.id)}`} onClick={(e) => e.stopPropagation()} className="small">Track</Link></td>
                  </tr>
                ))}
                {data && !data.items.length && <tr><td colSpan={9}><Empty title="No services found">Try a different origin or remove filters.</Empty></td></tr>}
              </tbody>
            </table>
          </div>
          {data && <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
        </div>
      </div>
      {view && <ServiceStopsModal id={view} onClose={() => setView(null)} />}
    </>
  );
}

function ServiceStopsModal({ id, onClose }) {
  const { data } = useApi('/api/track/service/' + encodeURIComponent(id));
  const { navigate } = useRouter();
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal"><div className="modal-head"><h3>{data ? `Service ${data.number} · ${data.typeLabel}` : 'Loading…'}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><I.LuX size={18} /></button></div>
        <div className="modal-body">{!data ? <Spinner /> : <>
          <p className="small muted">{data.origin} → {data.destination} · {data.stopCount} stops · ~{data.distanceKm} km · {data.route?.desc}</p>
          <table className="table"><thead><tr><th>#</th><th>Stop</th><th>Time</th><th>Km</th></tr></thead><tbody>{data.stops.map((s) => <tr key={s.seq}><td className="muted">{s.seq + 1}</td><td>{s.name}</td><td className="mono bold">{s.time}</td><td className="muted">{s.km}</td></tr>)}</tbody></table>
        </>}</div>
        <div className="modal-foot"><Button variant="outline" onClick={onClose}>Close</Button><Button onClick={() => navigate('/track?service=' + encodeURIComponent(id))}>Track (simulated)</Button></div>
      </div>
    </div>
  );
}

export default TimetablePage;
