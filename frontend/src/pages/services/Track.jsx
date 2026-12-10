import React, { useEffect, useMemo, useState } from 'react';
import { api, useApi, useRouter, qs, dur, useTitle } from '../../lib/core.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Input, PageHero, DemoTag } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/PlaceInput.jsx';
import { MapView } from '../../components/MapView.jsx';

export function TrackPage() {
  useTitle('Track service');
  const { query, navigate } = useRouter();
  const [number, setNumber] = useState('');
  const [found, setFound] = useState(null);
  const [route, setRoute] = useState({ from: '', to: '' });
  const [err, setErr] = useState(null);
  const id = query.service;
  const find = async (e) => {
    e.preventDefault(); setErr(null);
    try { const l = await api('/api/track/find?number=' + encodeURIComponent(number.trim())); if (!l.length) setErr('No service with that number in the dataset'); else if (l.length === 1) navigate('/track?service=' + encodeURIComponent(l[0].id)); else setFound(l); } catch (e) { setErr(e.message); }
  };
  return (
    <>
      <PageHero title="Track Service" subtitle="Follow a service along its route. Positions are simulated from the published timetable." crumbs={[{ label: 'Track Service' }]} tag={<DemoTag>Simulated location</DemoTag>} />
      <div className="container page-body stack-lg">
        <div className="grid g3">
          <form className="card card-pad-lg stack" onSubmit={find}><h3><I.LuHash size={17} /> By service number</h3><Input label="Service number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="e.g. 6557, 9290/2" required /><Button>Track</Button>{err && <div className="field-error">{err}</div>}</form>
          <form className="card card-pad-lg stack" onSubmit={(e) => { e.preventDefault(); navigate('/timetable?' + qs({ from: route.from, to: route.to })); }}><h3><I.LuRoute size={17} /> By route</h3><PlaceInput label="From" value={route.from} onChange={(v) => setRoute((r) => ({ ...r, from: v }))} /><PlaceInput label="To" value={route.to} onChange={(v) => setRoute((r) => ({ ...r, to: v }))} icon="to" /><Button variant="outline">Find services</Button></form>
          <div className="card card-pad-lg stack"><h3><I.LuCalendarDays size={17} /> Timetables</h3><p className="small muted">Browse city service and all-services timetables, then choose "Track" on any service.</p><ButtonLink to="/timetable?kind=city" variant="outline">City services timetable</ButtonLink><ButtonLink to="/timetable?kind=long" variant="outline">All long-distance services</ButtonLink></div>
        </div>
        {found && !id && <div className="card"><div className="card-head"><h3>Several services use this number</h3></div><div className="card-pad stack">{found.map((s) => <button key={s.id} className="card card-pad hover-lift row between" style={{ cursor: 'pointer', textAlign: 'left' }} onClick={() => navigate('/track?service=' + encodeURIComponent(s.id))}><span><b>{s.origin} → {s.destination}</b><div className="small muted">{s.typeLabel} · {s.start}–{s.end}</div></span><I.LuChevronRight /></button>)}</div></div>}
        {id ? <TrackDetail id={id} /> : <div className="card"><Empty icon={I.LuNavigation} title="Choose a service to track">Try service number <b>6557</b>, or pick one from the timetable.</Empty></div>}
      </div>
    </>
  );
}

function TrackDetail({ id }) {
  const [at, setAt] = useState(null); // simulation minute override
  const [tick, setTick] = useState(0);
  const { data, error } = useApi(`/api/track/service/${encodeURIComponent(id)}?` + qs({ at, t: tick }), [tick]);
  useEffect(() => { if (at != null) return; const t = setInterval(() => setTick((x) => x + 1), 30000); return () => clearInterval(t); }, [at]);
  const stops = useMemo(() => data?.stops || [], [data?.id]);
  if (error) return <Notice tone="error">{error.message}</Notice>;
  if (!data) return <Spinner label="Loading route…" />;
  const sim = data.sim;
  const minToStr = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
  const start = stops[0]?.min, end = stops.at(-1)?.min;
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 20, alignItems: 'start' }}>
      <div className="stack">
        <div className="card card-pad row wrap between">
          <div><h3 className="mb0">Service {data.number} · {data.typeLabel}</h3><div className="small muted">{data.origin} {data.start} → {data.destination} {data.end} · {data.stopCount} stops · ~{data.distanceKm} km · {data.depot} depot</div></div>
          <Badge tone={sim.status === 'running' ? 'green' : sim.status === 'scheduled' ? 'blue' : 'gray'}>{sim.status === 'running' ? `Running (simulated) · ${sim.progressPct}%` : sim.status === 'scheduled' ? `Departs in ${dur(sim.minutesToDeparture)}` : 'Completed for today'}</Badge>
        </div>
        <MapView shape={data.shape} stops={stops} bus={sim.status !== 'scheduled' ? { lat: sim.lat, lon: sim.lon } : null} nextSeq={sim.nextStopSeq} lastSeq={sim.lastStopSeq} banner={data.label} />
        <div className="card card-pad">
          <div className="row between wrap"><b className="small"><I.LuPlay size={14} /> Demo playback — simulate time of day</b><span className="mono bold">{at == null ? 'Now (IST)' : minToStr(at)}</span></div>
          <input type="range" min={start} max={end} step="1" value={at ?? Math.min(Math.max(sim.simulationMinute + (sim.simulationMinute < start % 1440 && end > 1440 ? 1440 : 0), start), end)} onChange={(e) => setAt(+e.target.value)} style={{ width: '100%', accentColor: 'var(--red)' }} aria-label="Simulation time" />
          <div className="row between xs muted"><span>{data.start} departure</span>{at != null && <button className="link-btn" onClick={() => setAt(null)}>Reset to now</button>}<span>{data.end} arrival</span></div>
        </div>
        <Notice tone="warn" title="DEMO TRACKING – SIMULATED LOCATION">{data.note} Live GPS tracking needs an authorised APSRTC data feed.</Notice>
      </div>
      <div className="card">
        <div className="card-head"><h3>Stops & expected times</h3><span className="xs muted">Timetable</span></div>
        <div className="stop-list card-pad" style={{ paddingTop: 6 }}>
          {stops.map((s) => {
            const cls = sim.lastStopSeq != null && s.seq <= sim.lastStopSeq ? 'passed' : s.seq === sim.nextStopSeq ? 'next' : '';
            return (
              <div key={s.seq} className={'stop-item ' + cls}>
                <span className="pin" />
                <div><div className={s.seq === sim.nextStopSeq ? 'bold' : ''}>{s.name}</div>{s.typicalDelayMin != null && Math.abs(s.typicalDelayMin) >= 3 && <div className="xs muted">usually {Math.abs(s.typicalDelayMin)} min {s.typicalDelayMin > 0 ? 'late' : 'early'}</div>}</div>
                <div className="right"><div className="mono bold small">{s.time}</div><div className="xs muted">{s.km} km</div></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default TrackPage;
