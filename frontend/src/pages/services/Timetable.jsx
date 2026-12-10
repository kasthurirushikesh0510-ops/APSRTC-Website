import React, { useEffect, useState } from 'react';
import { useApi, useRouter, Link, qs, humanize, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, Badge, Notice, Spinner, Empty, Input, Select, PageHero, Segmented, Pager } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/PlaceInput.jsx';

export function TimetablePage() {
  const { t, tx, tp, tdur } = useLang();
  useTitle(t('timetable'));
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
      <PageHero title={t('timetable')} subtitle={t('ttSub')} crumbs={[{ label: t('timetable') }]} />
      <div className="container page-body stack">
        <Notice title={t('sampleVsVerified')}>{t('sampleVsVerifiedBody')}</Notice>
        <form className="card card-pad-lg" onSubmit={apply}>
          <div className="row between wrap mb"><Segmented value={f.kind} onChange={(k) => { setF({ ...f, kind: k }); setApplied({ ...f, kind: k }); }} options={[{ value: 'long', label: t('longDistance') }, { value: 'city', label: t('cityServices') }, { value: 'all', label: t('allServices') }]} /><span className="small muted">{data ? `${data.total.toLocaleString('en-IN')} ${t('serviceWord')}` : ''}</span></div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, alignItems: 'end' }}>
            <PlaceInput label={t('originBoarding')} value={f.from} onChange={(v) => setF((x) => ({ ...x, from: v }))} />
            <PlaceInput label={t('destination')} value={f.to} onChange={(v) => setF((x) => ({ ...x, to: v }))} icon="to" />
            <Select label={t('category')} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} placeholder={t('allCategories')} options={(data?.types || []).map((ty) => ({ value: ty, label: tx(humanize(ty)) }))} />
            <Input label={t('departsAfter')} type="time" value={f.after} onChange={(e) => setF({ ...f, after: e.target.value })} />
            <Input label={t('departsBefore')} type="time" value={f.before} onChange={(e) => setF({ ...f, before: e.target.value })} />
            <Input label={t('svcNoText')} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="6557" />
            <Button><I.LuSearch size={16} /> {t('searchBtn')}</Button>
          </div>
        </form>
        <div className="card">
          {error && <div className="card-pad"><Notice tone="error">{error.message}</Notice></div>}
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>{t('serviceWord')}</th><th>{t('category')}</th><th>{t('boardingCol')}</th><th>{t('departsCol')}</th><th>{t('alightingCol')}</th><th>{t('arrivesCol')}</th><th>{t('travelCol')}</th><th>{t('routeFullCol')}</th><th /></tr></thead>
              <tbody>
                {loading && !data && <tr><td colSpan={9}><Spinner /></td></tr>}
                {data?.items.map((s) => (
                  <tr key={s.id + s.board} className="clickable" onClick={() => setView(s.id)}>
                    <td className="mono bold">{s.number}</td><td><Badge tone={s.city ? 'gold' : 'gray'}>{tx(s.typeLabel)}</Badge></td>
                    <td>{tp(s.board)}</td><td className="bold">{s.depart}</td><td>{tp(s.alight)}</td><td className="bold">{s.arrive}</td><td className="small">{tdur(s.travelMin)}</td>
                    <td className="small muted">{tp(s.origin)} → {tp(s.destination)}</td>
                    <td><Link to={`/track?service=${encodeURIComponent(s.id)}`} onClick={(e) => e.stopPropagation()} className="small">{t('trackLink')}</Link></td>
                  </tr>
                ))}
                {data && !data.items.length && <tr><td colSpan={9}><Empty title={t('noServicesFound')}>{t('noServicesFoundSub')}</Empty></td></tr>}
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
  const { t, tx, tp } = useLang();
  const { data } = useApi('/api/track/service/' + encodeURIComponent(id));
  const { navigate } = useRouter();
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal"><div className="modal-head"><h3>{data ? `${t('serviceWord')} ${data.number} · ${tx(data.typeLabel)}` : '…'}</h3><button className="icon-btn" onClick={onClose} aria-label={t('close')}><I.LuX size={18} /></button></div>
        <div className="modal-body">{!data ? <Spinner /> : <>
          <p className="small muted">{tp(data.origin)} → {tp(data.destination)} · {data.stopCount} {t('stopsWord')} · ~{data.distanceKm} {t('kmUnit')} · {data.route?.desc}</p>
          <table className="table"><thead><tr><th>#</th><th>{t('stopCol')}</th><th>{t('timeCol')}</th><th>{t('kmUnit')}</th></tr></thead><tbody>{data.stops.map((s) => <tr key={s.seq}><td className="muted">{s.seq + 1}</td><td>{tp(s.name)}</td><td className="mono bold">{s.time}</td><td className="muted">{s.km}</td></tr>)}</tbody></table>
        </>}</div>
        <div className="modal-foot"><Button variant="outline" onClick={onClose}>{t('close')}</Button><Button onClick={() => navigate('/track?service=' + encodeURIComponent(id))}>{t('trackLink')} ({t('simulated')})</Button></div>
      </div>
    </div>
  );
}

export default TimetablePage;
