import React, { useEffect, useState } from 'react';
import { api, useApi, useRouter, useSession, useToast, Link, money, fmtDate, fmtDateTime, humanize, useTitle } from '../../lib/core.jsx';
import { useLang, LANGS } from '../../lib/i18n.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Input, Select, PageHero, StatusBadge, Segmented, useForm, req, isMobile } from '../../components/ui.jsx';

export default function AccountPage() {
  const { user } = useSession();
  useTitle('My account');
  if (user === undefined) return <Spinner />;
  return user ? <Dashboard /> : <AuthForms />;
}

function AuthForms() {
  const { query, navigate } = useRouter();
  const { setUser } = useSession();
  const toast = useToast();
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const login = useForm({ email: '', password: '' });
  const reg = useForm({ name: '', email: '', mobile: '', password: '', confirm: '' });
  const fp = useForm({ email: '', code: '', password: '' });
  const [code, setCode] = useState(null);
  const done = (u) => { setUser(u); toast('Welcome, ' + u.name.split(' ')[0], 'ok'); navigate(query.next || '/account'); };
  const run = async (fn) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e); } finally { setBusy(false); } };
  return (
    <>
      <PageHero title="My Account" subtitle="Sign in to see your booking history, cancellations, wallet and notifications. Booking without an account is always possible." crumbs={[{ label: 'My Account' }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,460px) minmax(0,1fr)', gap: 24, alignItems: 'start' }}>
        <div className="card card-pad-lg stack">
          <Segmented value={mode} onChange={(m) => { setMode(m); setErr(null); }} options={[{ value: 'login', label: 'Sign in' }, { value: 'register', label: 'Register' }, { value: 'forgot', label: 'Forgot password' }]} />
          {err && <Notice tone="error">{err.message}</Notice>}
          {mode === 'login' && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => done(await api('/api/auth/login', { method: 'POST', body: login.values }))); }}>
            <Input label="Email or mobile number" {...login.bind('email')} autoComplete="username" required />
            <Input label="Password" type="password" {...login.bind('password')} autoComplete="current-password" required />
            <Button loading={busy} block>Sign in</Button>
            <button type="button" className="link-btn small" onClick={() => login.setValues({ email: 'ravi@apsrtc2.demo', password: 'Demo@1234' })}>Use demo passenger account</button>
          </form>}
          {mode === 'register' && <form className="stack" onSubmit={(e) => {
            e.preventDefault();
            const v = reg.values;
            const er = { name: req(v.name), email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email) ? null : 'Enter a valid email', mobile: isMobile(v.mobile), password: v.password.length >= 8 && /\d/.test(v.password) && /[A-Za-z]/.test(v.password) ? null : 'At least 8 characters with letters and numbers', confirm: v.confirm === v.password ? null : 'Passwords do not match' };
            Object.keys(er).forEach((k) => !er[k] && delete er[k]); reg.setErrors(er);
            if (!Object.keys(er).length) run(async () => { try { done(await api('/api/auth/register', { method: 'POST', body: v })); } catch (e2) { reg.setErrors(e2.details || {}); throw e2; } });
          }} noValidate>
            <Input label="Full name" {...reg.bind('name')} autoComplete="name" />
            <Input label="Email" type="email" {...reg.bind('email')} autoComplete="email" />
            <Input label="Mobile number" inputMode="numeric" maxLength={10} {...reg.bind('mobile')} />
            <Input label="Password" type="password" {...reg.bind('password')} autoComplete="new-password" hint="At least 8 characters, letters and numbers. Stored as a salted scrypt hash." />
            <Input label="Confirm password" type="password" {...reg.bind('confirm')} autoComplete="new-password" />
            <Button loading={busy} block>Create account</Button>
          </form>}
          {mode === 'forgot' && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => {
            if (!code) { const r = await api('/api/auth/forgot', { method: 'POST', body: { email: fp.values.email } }); setCode(r); }
            else { await api('/api/auth/reset', { method: 'POST', body: fp.values }); toast('Password updated — please sign in', 'ok'); setMode('login'); setCode(null); }
          }); }}>
            <Input label="Registered email" type="email" {...fp.bind('email')} required />
            {code && <><Notice tone="warn" title="Demonstration">{code.message}{code.demoResetCode && <> Your demo reset code is <b className="mono">{code.demoResetCode}</b>.</>}</Notice>
              <Input label="Reset code" {...fp.bind('code')} maxLength={6} required /><Input label="New password" type="password" {...fp.bind('password')} required /></>}
            <Button loading={busy} block>{code ? 'Set new password' : 'Send reset code'}</Button>
          </form>}
        </div>
        <div className="card card-pad-lg">
          <h3>Why create an account?</h3>
          <div className="stack">{[[I.LuHistory, 'Booking history', 'All your tickets in one place, including round trips.'], [I.LuWallet, 'e-Wallet (demo)', 'Pay faster, receive refunds instantly and earn configured cashback.'], [I.LuBell, 'Notifications', 'Booking, cancellation and refund updates.'], [I.LuUndo2, 'Cancellation history', 'Track every cancellation and refund status.']].map(([Ico, t, d]) => <div key={t} className="row top"><span className="tile" style={{ padding: 0, border: 0 }}><span className="ico" style={{ width: 36, height: 36 }}><Ico size={17} /></span></span><div><b>{t}</b><div className="small muted">{d}</div></div></div>)}</div>
          <Notice className="mt">Guest booking is available without registration — just search and book.</Notice>
        </div>
      </div>
    </>
  );
}

function Dashboard() {
  const { user, setUser } = useSession();
  const { query, navigate } = useRouter();
  const toast = useToast();
  const tab = query.tab || 'bookings';
  const setTab = (t) => navigate('/account?tab=' + t, { replace: true });
  const { data: bookings } = useApi('/api/account/bookings');
  const { data: cancels } = useApi(tab === 'cancellations' ? '/api/account/cancellations' : null);
  const { data: notes, reload: reloadNotes } = useApi('/api/account/notifications');
  const { data: wallet } = useApi('/api/wallet');
  const unread = (notes || []).filter((n) => !n.read).length;
  const logout = async () => { await api('/api/auth/logout', { method: 'POST' }); setUser(null); toast('Signed out'); navigate('/'); };
  const tabs = [['bookings', 'My bookings', I.LuTicket], ['cancellations', 'Cancellations', I.LuUndo2], ['notifications', `Notifications${unread ? ` (${unread})` : ''}`, I.LuBell], ['profile', 'Profile', I.LuUser], ['settings', 'Account settings', I.LuSettings]];
  return (
    <>
      <PageHero title={`Namaskaram, ${user.name.split(' ')[0]}`} subtitle={user.email} crumbs={[{ label: 'My Account' }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: '240px minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
        <aside className="stack">
          <div className="card card-pad side-nav">
            {tabs.map(([k, l, Ico]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Ico size={17} />{l}</button>)}
            <Link to="/wallet"><I.LuWallet size={17} /> Wallet · {money(wallet?.balance)}</Link>
            <button onClick={logout}><I.LuLogOut size={17} /> Sign out</button>
          </div>
        </aside>
        <div>
          {tab === 'bookings' && (!bookings ? <Spinner /> : !bookings.length ? <div className="card"><Empty icon={I.LuTicket} title="No bookings yet"><ButtonLink to="/search">Book a ticket</ButtonLink></Empty></div> : (
            <div className="stack">{bookings.map((b) => (
              <div key={b.pnr} className="card card-pad row wrap between">
                <div className="grow"><div className="row wrap" style={{ gap: 8 }}><b className="mono">{b.pnr}</b><StatusBadge status={b.status} />{b.tripType === 'ROUND_TRIP' && <Badge tone="blue">Round trip</Badge>}</div>
                  <div className="bold mt" style={{ color: 'var(--navy)', marginTop: 6 }}>{b.legs[0].board.name} → {b.legs[0].alight.name}</div>
                  <div className="small muted">{fmtDate(b.legs[0].date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {b.legs[0].board.time} · {b.legs[0].typeLabel} #{b.legs[0].serviceNumber} · {b.passengers.length} passenger(s)</div></div>
                <div className="right"><div className="price" style={{ fontSize: 19 }}>{money(b.fare.total)}</div>
                  <div className="row" style={{ gap: 6, marginTop: 6 }}>{['CONFIRMED', 'PARTIALLY_CANCELLED', 'CANCELLED'].includes(b.status) && <ButtonLink size="sm" variant="outline" to={'/ticket/' + b.pnr}>Ticket</ButtonLink>}{['CONFIRMED', 'PARTIALLY_CANCELLED'].includes(b.status) && <ButtonLink size="sm" variant="ghost" to={'/cancel?pnr=' + b.pnr}>Cancel</ButtonLink>}</div></div>
              </div>
            ))}</div>
          ))}
          {tab === 'cancellations' && (!cancels ? <Spinner /> : !cancels.length ? <div className="card"><Empty title="No cancellations" /></div> : (
            <div className="card table-wrap"><table className="table"><thead><tr><th>PNR</th><th>Passengers</th><th>Type</th><th>Refund</th><th>Refund status</th><th>Date</th></tr></thead>
              <tbody>{cancels.map((c) => <tr key={c.id}><td className="mono bold">{c.pnr}</td><td>{c.passengers.join(', ')}</td><td>{c.partial ? 'Partial' : 'Full'}</td><td className="bold">{money(c.refundAmount)}</td><td>{c.refund && <StatusBadge status={c.refund.status} />}<div className="xs muted">{c.refund?.method}</div></td><td className="small">{fmtDateTime(c.createdAt)}</td></tr>)}</tbody></table></div>
          ))}
          {tab === 'notifications' && (
            <div className="card">
              <div className="card-head"><h3>Notifications</h3>{unread > 0 && <Button size="sm" variant="ghost" onClick={async () => { await api('/api/account/notifications/read', { method: 'POST' }); reloadNotes(); }}>Mark all read</Button>}</div>
              {(notes || []).map((n) => <div key={n.id} className="row top" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', background: n.read ? '' : 'var(--red-50)' }}><I.LuBell size={17} color={n.read ? 'var(--subtle)' : 'var(--red)'} /><div className="grow"><b>{n.title}</b><div className="small muted">{n.body}</div><div className="xs muted">{fmtDateTime(n.createdAt)}</div></div>{n.link && <Link to={n.link} className="small">Open</Link>}</div>)}
              {notes && !notes.length && <Empty title="No notifications" />}
            </div>
          )}
          {tab === 'profile' && <ProfileForm />}
          {tab === 'settings' && <PasswordForm />}
        </div>
      </div>
    </>
  );
}
function ProfileForm() {
  const { user, setUser } = useSession();
  const { setLang } = useLang();
  const toast = useToast();
  const f = useForm({ name: user.name, mobile: user.mobile, language: user.preferences?.language || 'en', notifications: user.preferences?.notifications !== false });
  const [busy, setBusy] = useState(false);
  return (
    <form className="card card-pad-lg" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { const u = await api('/api/account/profile', { method: 'PUT', body: f.values }); setUser(u); setLang(u.preferences.language); toast('Profile saved', 'ok'); } catch (er) { f.setErrors(er.details || {}); toast(er.message, 'error'); } finally { setBusy(false); } }}>
      <h3>Profile</h3>
      <div className="form-grid"><Input label="Name" {...f.bind('name')} /><Input label="Mobile" maxLength={10} {...f.bind('mobile')} /><Input label="Email" value={user.email} disabled hint="Contact support to change email" /><Select label="Preferred language" {...f.bind('language')} options={LANGS.map((l) => ({ value: l.code, label: l.label }))} /></div>
      <label className="check mt"><input type="checkbox" checked={f.values.notifications} onChange={(e) => f.setValues({ ...f.values, notifications: e.target.checked })} /> Booking and refund notifications</label>
      <div className="mt"><Button loading={busy}>Save profile</Button></div>
    </form>
  );
}
function PasswordForm() {
  const toast = useToast();
  const f = useForm({ current: '', password: '' });
  return (
    <form className="card card-pad-lg" style={{ maxWidth: 520 }} onSubmit={async (e) => { e.preventDefault(); try { await api('/api/account/password', { method: 'PUT', body: f.values }); toast('Password changed', 'ok'); f.setValues({ current: '', password: '' }); } catch (er) { f.setErrors(er.details || {}); toast(er.message, 'error'); } }}>
      <h3>Change password</h3>
      <div className="stack"><Input label="Current password" type="password" {...f.bind('current')} autoComplete="current-password" /><Input label="New password" type="password" {...f.bind('password')} autoComplete="new-password" hint="At least 8 characters with letters and numbers" /><Button>Update password</Button></div>
    </form>
  );
}
