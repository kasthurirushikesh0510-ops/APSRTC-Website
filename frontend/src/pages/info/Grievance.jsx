import React, { useState } from 'react';
import { api, useApi, useToast, qs, todayIST, fmtDate, fmtDateTime, useTitle } from '../../lib/core.jsx';
import { I, Button, Notice, Empty, Input, Select, PageHero, StatusBadge, Segmented, useForm, req, isMobile } from '../../components/ui.jsx';
import { PlaceInput } from '../../components/PlaceInput.jsx';

export function GrievancePage() {
  useTitle('Grievance');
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
    const er = { name: req(values.name), mobile: isMobile(values.mobile), from: req(values.from), to: req(values.to), type: req(values.type, 'Select a type'), description: values.description.trim().length < 15 ? 'Describe the issue in at least 15 characters' : null };
    Object.keys(er).forEach((k) => !er[k] && delete er[k]);
    setErrors(er); if (Object.keys(er).length) return;
    setBusy(true);
    try { const r = await api('/api/grievances', { method: 'POST', body: values }); setDone(r); setTrack({ ref: r.ref, mobile: values.mobile }); }
    catch (e) { setErrors(e.details || {}); toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const check = async (e) => { e.preventDefault(); setStatus(null); try { setStatus(await api('/api/grievances/status?' + qs(track))); } catch (er) { setStatus({ error: er.message }); } };
  return (
    <>
      <PageHero title="Grievance & Feedback" subtitle="Report an issue with a journey, staff, bus or facility — and track its resolution." crumbs={[{ label: 'Grievance' }]} />
      <div className="container page-body" style={{ maxWidth: 980 }}>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'new', label: 'Register grievance' }, { value: 'track', label: 'Track status' }]} />
        {tab === 'new' && (done ? (
          <div className="card card-pad-lg center mt fade-in"><I.LuCircleCheck size={48} color="var(--green)" /><h2 className="mt">Grievance registered</h2><p>Reference number <b className="mono" style={{ fontSize: 20 }}>{done.ref}</b></p><Notice tone="warn">{done.message}</Notice><div className="row mt" style={{ justifyContent: 'center' }}><Button onClick={() => { setTab('track'); }}>Track status</Button><Button variant="outline" onClick={() => { setDone(null); setValues({ ...values, description: '' }); }}>Submit another</Button></div></div>
        ) : (
          <form className="card card-pad-lg mt" onSubmit={submit} noValidate>
            <div className="form-grid">
              <Input label="Journey date" type="date" max={todayIST()} {...bind('journeyDate')} />
              <Select label="Grievance type" {...bind('type')} placeholder="Select type" options={types || []} />
              <Input label="Passenger name" {...bind('name')} autoComplete="name" />
              <Input label="Mobile number" inputMode="numeric" maxLength={10} {...bind('mobile')} />
              <PlaceInput label="Travel from" value={values.from} onChange={(v) => setValues((s) => ({ ...s, from: v }))} error={errors.from} />
              <PlaceInput label="Travel to" value={values.to} onChange={(v) => setValues((s) => ({ ...s, to: v }))} icon="to" error={errors.to} />
              <Input label="Vehicle number (optional)" {...bind('vehicleNumber')} placeholder="As shown on the bus" />
              <Input label="Service number (optional)" {...bind('serviceNumber')} />
              <Input label="Email (optional)" type="email" {...bind('email')} fieldClass="full" />
              <Input textarea label="Complaint description" {...bind('description')} fieldClass="full" maxLength={1500} hint={`${values.description.length}/1500 — please do not include Aadhaar, bank or card details`} />
            </div>
            <div className="row between wrap mt"><span className="xs muted">Receive a reference number immediately upon submission.</span><Button loading={busy}>Submit grievance</Button></div>
          </form>
        ))}
        {tab === 'track' && (
          <div className="grid mt" style={{ gridTemplateColumns: 'minmax(0,340px) minmax(0,1fr)', gap: 20, alignItems: 'start' }}>
            <form className="card card-pad-lg stack" onSubmit={check}><Input label="Reference number" value={track.ref} onChange={(e) => setTrack({ ...track, ref: e.target.value.toUpperCase() })} placeholder="GRV1234567" required /><Input label="Mobile number" value={track.mobile} maxLength={10} onChange={(e) => setTrack({ ...track, mobile: e.target.value.replace(/\D/g, '') })} required /><Button>Check status</Button></form>
            <div>{status?.error && <Notice tone="error">{status.error}</Notice>}
              {status && !status.error && <div className="card card-pad-lg fade-in"><div className="row between"><h3 className="mb0">{status.ref}</h3><StatusBadge status={status.status} /></div><p className="small muted">{status.type} · {status.from} → {status.to} · journey {fmtDate(status.journeyDate)}</p>
                <div className="vtl mt">{status.timeline.map((t, i) => <div key={i} className={'ev ' + (i === status.timeline.length - 1 ? 'now' : 'done')}><b>{t.status}</b><div className="xs muted">{fmtDateTime(t.at)}</div>{t.note && <div className="small">{t.note}</div>}</div>)}</div>
                {status.response && <Notice title="Response">{status.response}</Notice>}</div>}
              {!status && <div className="card"><Empty icon={I.LuMessageSquare} title="Track a grievance">Enter the reference number you received.</Empty></div>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default GrievancePage;
