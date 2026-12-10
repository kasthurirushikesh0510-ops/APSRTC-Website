import React, { useEffect, useMemo, useState } from 'react';
import { api, useApi, useRouter, qs, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Input, PageHero, DemoTag } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/PlaceInput.jsx';
import { MapView } from '../../components/MapView.jsx';

export function TrackPage() {
  const { t, tx, tp } = useLang();
  useTitle(t('track'));
  const { query, navigate } = useRouter();
  const [number, setNumber] = useState('');
  const [found, setFound] = useState(null);
  const [route, setRoute] = useState({ from: '', to: '' });
  const [err, setErr] = useState(null);
  const id = query.service;
  const find = async (e) => {
    e.preventDefault(); setErr(null);
    try { const l = await api('/api/track/find?number=' + encodeURIComponent(number.trim())); if (!l.length) setErr(t('noServicesFound')); else if (l.length === 1) navigate('/track?service=' + encodeURIComponent(l[0].id)); else setFound(l); } catch (e) { setErr(e.message); }
  };
  return (
    <>
      <PageHero title={t('track')} subtitle={t('trackSub')} crumbs={[{ label: t('track') }]} tag={<DemoTag>{t('simLocationTag')}</DemoTag>} />
      <div className="container page-body stack-lg">
        <div className="grid g3">
          <form className="card card-pad-lg stack" onSubmit={find}><h3><I.LuHash size={17} /> {t('bySvcNumber')}</h3><Input label={t('serviceNumberLabel')} value={number} onChange={(e) => setNumber(e.target.value)} placeholder="6557, 9290/2" required /><Button>{t('trackLink')}</Button>{err && <div className="field-error">{err}</div>}</form>
          <form className="card card-pad-lg stack" onSubmit={(e) => { e.preventDefault(); navigate('/timetable?' + qs({ from: route.from, to: route.to })); }}><h3><I.LuRoute size={17} /> {t('byRoute')}</h3><PlaceInput label={t('from')} value={route.from} onChange={(v) => setRoute((r) => ({ ...r, from: v }))} /><PlaceInput label={t('to')} value={route.to} onChange={(v) => setRoute((r) => ({ ...r, to: v }))} icon="to" /><Button variant="outline">{t('findServicesBtn')}</Button></form>
          <div className="card card-pad-lg stack"><h3><I.LuCalendarDays size={17} /> {t('timetablesCard')}</h3><p className="small muted">{t('timetablesCardDesc')}</p><ButtonLink to="/timetable?kind=city" variant="outline">{t('citySvcTtBtn')}</ButtonLink><ButtonLink to="/timetable?kind=long" variant="outline">{t('longSvcTtBtn')}</ButtonLink></div>
        </div>
        {found && !id && <div className="card"><div className="card-head"><h3>{t('allServices')}</h3></div><div className="card-pad stack">{found.map((s) => <button key={s.id} className="card card-pad hover-lift row between" style={{ cursor: 'pointer', textAlign: 'left' }} onClick={() => navigate('/track?service=' + encodeURIComponent(s.id))}><span><b>{tp(s.origin)} → {tp(s.destination)}</b><div className="small muted">{tx(s.typeLabel)} · {s.start}–{s.end}</div></span><I.LuChevronRight /></button>)}</div></div>}
        {id ? <TrackDetail id={id} /> : <div className="card"><Empty icon={I.LuNavigation} title={t('chooseSvcTrack')}>{t('chooseSvcTrackSub')}</Empty></div>}
      </div>
    </>
  );
}

function TrackDetail({ id }) {
  const { t, tx, tp, tdur } = useLang();
  const [at, setAt] = useState(null);
  const [tick, setTick] = useState(0);
  const { data, error } = useApi(`/api/track/service/${encodeURIComponent(id)}?` + qs({ at, t: tick }), [tick]);
  useEffect(() => { if (at != null) return; const tm = setInterval(() => setTick((x) => x + 1), 30000); return () => clearInterval(tm); }, [at]);
  const stops = useMemo(() => data?.stops || [], [data?.id]);
  if (error) return <Notice tone="error">{error.message}</Notice>;
  if (!data) return <Spinner label={t('loadingRoute')} />;
  const sim = data.sim;
  const minToStr = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
  const start = stops[0]?.min, end = stops.at(-1)?.min;
  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 360px', gap: 20, alignItems: 'start' }}>
      <div className="stack">
        <div className="card card-pad row wrap between">
          <div><h3 className="mb0">{t('serviceWord')} {data.number} · {tx(data.typeLabel)}</h3><div className="small muted">{tp(data.origin)} {data.start} → {tp(data.destination)} {data.end} · {data.stopCount} {t('stopsWord')} · ~{data.distanceKm} {t('kmUnit')} · {tp(data.depot)} {t('depotWord')}</div></div>
          <Badge tone={sim.status === 'running' ? 'green' : sim.status === 'scheduled' ? 'blue' : 'gray'}>{sim.status === 'running' ? `${tx('Running')} (${t('simulated')}) · ${sim.progressPct}%` : sim.status === 'scheduled' ? `${tdur(sim.minutesToDeparture)}` : tx('Completed')}</Badge>
        </div>
        <MapView shape={data.shape} stops={stops} bus={sim.status !== 'scheduled' ? { lat: sim.lat, lon: sim.lon } : null} nextSeq={sim.nextStopSeq} lastSeq={sim.lastStopSeq} banner={data.label} />
        <div className="card card-pad">
          <div className="row between wrap"><b className="small"><I.LuPlay size={14} /> {t('demoPlayback')}</b><span className="mono bold">{at == null ? t('nowIst') : minToStr(at)}</span></div>
          <input type="range" min={start} max={end} step="1" value={at ?? Math.min(Math.max(sim.simulationMinute + (sim.simulationMinute < start % 1440 && end > 1440 ? 1440 : 0), start), end)} onChange={(e) => setAt(+e.target.value)} style={{ width: '100%', accentColor: 'var(--red)' }} aria-label={t('simTimeAria')} />
          <div className="row between xs muted"><span>{data.start}</span>{at != null && <button className="link-btn" onClick={() => setAt(null)}>{t('resetToNow')}</button>}<span>{data.end}</span></div>
        </div>
        <Notice tone="warn" title={tx('DEMO TRACKING – SIMULATED LOCATION')}>{tx(data.note)}</Notice>
      </div>
      <div className="card">
        <div className="card-head"><h3>{t('stopsExpTimes')}</h3><span className="xs muted">{t('timetable')}</span></div>
        <div className="stop-list card-pad" style={{ paddingTop: 6 }}>
          {stops.map((s) => {
            const cls = sim.lastStopSeq != null && s.seq <= sim.lastStopSeq ? 'passed' : s.seq === sim.nextStopSeq ? 'next' : '';
            return (
              <div key={s.seq} className={'stop-item ' + cls}>
                <span className="pin" />
                <div><div className={s.seq === sim.nextStopSeq ? 'bold' : ''}>{tp(s.name)}</div>{s.typicalDelayMin != null && Math.abs(s.typicalDelayMin) >= 3 && <div className="xs muted">~{Math.abs(s.typicalDelayMin)}m</div>}</div>
                <div className="right"><div className="mono bold small">{s.time}</div><div className="xs muted">{s.km} {t('kmUnit')}</div></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default TrackPage;
