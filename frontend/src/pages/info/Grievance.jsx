import React, { useState } from 'react';
import { api, useApi, useToast, qs, todayIST, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Button, Notice, Empty, Input, Select, PageHero, StatusBadge, Segmented, useForm, req, isMobile } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/PlaceInput.jsx';

export function GrievancePage() {
  const { t, tx, tp, tfmtDate, tfmtDateTime } = useLang();
  useTitle(t('grievance'));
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
    const er = { name: req(values.name, t('required')), mobile: isMobile(values.mobile) ? t('validMobile') : null, from: req(values.from, t('required')), to: req(values.to, t('required')), type: req(values.type, t('selectType')), description: values.description.trim().length < 15 ? t('required') : null };
    Object.keys(er).forEach((k) => !er[k] && delete er[k]);
    setErrors(er); if (Object.keys(er).length) return;
    setBusy(true);
    try { const r = await api('/api/grievances', { method: 'POST', body: values }); setDone(r); setTrack({ ref: r.ref, mobile: values.mobile }); }
    catch (e2) { setErrors(e2.details || {}); toast(e2.message, 'error'); } finally { setBusy(false); }
  };
  const check = async (e) => { e.preventDefault(); setStatus(null); try { setStatus(await api('/api/grievances/status?' + qs(track))); } catch (er) { setStatus({ error: er.message }); } };
  return (
    <>
      <PageHero title={t('grvTitle')} subtitle={t('grvSub')} crumbs={[{ label: t('grievance') }]} />
      <div className="container page-body" style={{ maxWidth: 980 }}>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'new', label: t('registerGrv') }, { value: 'track', label: t('trackStatusTab') }]} />
        {tab === 'new' && (done ? (
          <div className="card card-pad-lg center mt fade-in"><I.LuCircleCheck size={48} color="var(--green)" /><h2 className="mt">{t('grvRegistered')}</h2><p>{t('refNumber')} <b className="mono" style={{ fontSize: 20 }}>{done.ref}</b></p><Notice tone="warn">{done.message}</Notice><div className="row mt" style={{ justifyContent: 'center' }}><Button onClick={() => { setTab('track'); }}>{t('trackStatusTab')}</Button><Button variant="outline" onClick={() => { setDone(null); setValues({ ...values, description: '' }); }}>{t('submitAnother')}</Button></div></div>
        ) : (
          <form className="card card-pad-lg mt" onSubmit={submit} noValidate>
            <div className="form-grid">
              <Input label={t('date')} type="date" max={todayIST()} {...bind('journeyDate')} />
              <Select label={t('grvType')} {...bind('type')} placeholder={t('selectType')} options={(types || []).map((gt) => ({ value: gt, label: tx(gt) }))} />
              <Input label={t('fullName')} {...bind('name')} autoComplete="name" />
              <Input label={t('mobileNumber')} inputMode="numeric" maxLength={10} {...bind('mobile')} />
              <PlaceInput label={t('travelFrom')} value={values.from} onChange={(v) => setValues((s) => ({ ...s, from: v }))} error={errors.from} />
              <PlaceInput label={t('travelTo')} value={values.to} onChange={(v) => setValues((s) => ({ ...s, to: v }))} icon="to" error={errors.to} />
              <Input label={t('vehicleOpt')} {...bind('vehicleNumber')} placeholder={t('vehiclePh')} />
              <Input label={t('svcOpt')} {...bind('serviceNumber')} />
              <Input label={t('emailOptional')} type="email" {...bind('email')} fieldClass="full" />
              <Input textarea label={t('complaintDesc')} {...bind('description')} fieldClass="full" maxLength={1500} hint={`${values.description.length}/1500`} />
            </div>
            <div className="row between wrap mt"><span className="xs muted">{t('grvSubmitNote')}</span><Button loading={busy}>{t('submitGrv')}</Button></div>
          </form>
        ))}
        {tab === 'track' && (
          <div className="grid mt" style={{ gridTemplateColumns: 'minmax(0,340px) minmax(0,1fr)', gap: 20, alignItems: 'start' }}>
            <form className="card card-pad-lg stack" onSubmit={check}><Input label={t('refNumber')} value={track.ref} onChange={(e) => setTrack({ ...track, ref: e.target.value.toUpperCase() })} placeholder="GRV1234567" required /><Input label={t('mobileNumber')} value={track.mobile} maxLength={10} onChange={(e) => setTrack({ ...track, mobile: e.target.value.replace(/\D/g, '') })} required /><Button>{t('checkStatus')}</Button></form>
            <div>{status?.error && <Notice tone="error">{status.error}</Notice>}
              {status && !status.error && <div className="card card-pad-lg fade-in"><div className="row between"><h3 className="mb0">{status.ref}</h3><StatusBadge status={status.status} /></div><p className="small muted">{tx(status.type)} · {tp(status.from)} → {tp(status.to)} · {tfmtDate(status.journeyDate)}</p>
                <div className="vtl mt">{status.timeline.map((tm, i) => <div key={i} className={'ev ' + (i === status.timeline.length - 1 ? 'now' : 'done')}><b>{tx(tm.status)}</b><div className="xs muted">{tfmtDateTime(tm.at)}</div>{tm.note && <div className="small">{tm.note}</div>}</div>)}</div>
                {status.response && <Notice title={t('responseLabel')}>{status.response}</Notice>}</div>}
              {!status && <div className="card"><Empty icon={I.LuMessageSquare} title={t('trackAGrv')}>{t('enterRefReceived')}</Empty></div>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default GrievancePage;
