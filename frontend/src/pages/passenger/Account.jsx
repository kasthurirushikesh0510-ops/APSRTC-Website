import React, { useState } from 'react';
import { api, useApi, useRouter, useSession, useToast, Link, money, useTitle } from '../../lib/core.jsx';
import { useLang, LANGS } from '../../lib/i18n.jsx';
import { I, Button, ButtonLink, Badge, Notice, Spinner, Empty, Input, Select, PageHero, StatusBadge, Segmented, useForm, req, isMobile } from '../../components/ui.jsx';

export default function AccountPage() {
  const { t } = useLang();
  const { user } = useSession();
  useTitle(t('account'));
  if (user === undefined) return <Spinner />;
  return user ? <Dashboard /> : <AuthForms />;
}

function AuthForms() {
  const { t } = useLang();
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
  const done = (u) => { setUser(u); toast(t('welcomeUser', { name: u.name.split(' ')[0] }), 'ok'); navigate(query.next || '/account'); };
  const run = async (fn) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e); } finally { setBusy(false); } };
  return (
    <>
      <PageHero title={t('account')} subtitle={t('signInSubtitle')} crumbs={[{ label: t('account') }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,460px) minmax(0,1fr)', gap: 24, alignItems: 'start' }}>
        <div className="card card-pad-lg stack">
          <Segmented value={mode} onChange={(m) => { setMode(m); setErr(null); }} options={[{ value: 'login', label: t('signIn') }, { value: 'register', label: t('register') }, { value: 'forgot', label: t('forgotPassword') }]} />
          {err && <Notice tone="error">{err.message}</Notice>}
          {mode === 'login' && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => done(await api('/api/auth/login', { method: 'POST', body: login.values }))); }}>
            <Input label={t('emailOrMobile')} {...login.bind('email')} autoComplete="username" required />
            <Input label={t('password')} type="password" {...login.bind('password')} autoComplete="current-password" required />
            <Button loading={busy} block>{t('signIn')}</Button>
            <button type="button" className="link-btn small" onClick={() => login.setValues({ email: 'ravi@apsrtc2.demo', password: 'Demo@1234' })}>{t('useDemoPassenger')}</button>
          </form>}
          {mode === 'register' && <form className="stack" onSubmit={(e) => {
            e.preventDefault();
            const v = reg.values;
            const er = { name: req(v.name, t('required')), email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email) ? null : t('errValidEmail'), mobile: isMobile(v.mobile) ? t('validMobile') : null, password: v.password.length >= 8 && /\d/.test(v.password) && /[A-Za-z]/.test(v.password) ? null : t('passwordReq'), confirm: v.confirm === v.password ? null : t('passwordsMismatch') };
            Object.keys(er).forEach((k) => !er[k] && delete er[k]); reg.setErrors(er);
            if (!Object.keys(er).length) run(async () => { try { done(await api('/api/auth/register', { method: 'POST', body: v })); } catch (e2) { reg.setErrors(e2.details || {}); throw e2; } });
          }} noValidate>
            <Input label={t('fullName')} {...reg.bind('name')} autoComplete="name" />
            <Input label={t('email')} type="email" {...reg.bind('email')} autoComplete="email" />
            <Input label={t('mobileNumber')} inputMode="numeric" maxLength={10} {...reg.bind('mobile')} />
            <Input label={t('password')} type="password" {...reg.bind('password')} autoComplete="new-password" hint={t('passwordHint')} />
            <Input label={t('confirmPassword')} type="password" {...reg.bind('confirm')} autoComplete="new-password" />
            <Button loading={busy} block>{t('createAccount')}</Button>
          </form>}
          {mode === 'forgot' && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => {
            if (!code) { const r = await api('/api/auth/forgot', { method: 'POST', body: { email: fp.values.email } }); setCode(r); }
            else { await api('/api/auth/reset', { method: 'POST', body: fp.values }); toast(t('passwordUpdated'), 'ok'); setMode('login'); setCode(null); }
          }); }}>
            <Input label={t('registeredEmail')} type="email" {...fp.bind('email')} required />
            {code && <><Notice tone="warn" title={t('demo')}>{code.message}{code.demoResetCode && <> <b className="mono">{code.demoResetCode}</b></>}</Notice>
              <Input label={t('resetCode')} {...fp.bind('code')} maxLength={6} required /><Input label={t('newPassword')} type="password" {...fp.bind('password')} required /></>}
            <Button loading={busy} block>{code ? t('setNewPassword') : t('sendResetCode')}</Button>
          </form>}
        </div>
        <div className="card card-pad-lg">
          <h3>{t('whyCreateAccount')}</h3>
          <div className="stack">{[[I.LuHistory, t('bookingHistory'), t('bookingHistoryDesc')], [I.LuWallet, t('tileWalletTitle'), t('walletDemoDesc')], [I.LuBell, t('notifications'), t('notificationsDesc')], [I.LuUndo2, t('cancelHistory'), t('cancelHistoryDesc')]].map(([Ico, tt, d]) => <div key={tt} className="row top"><span className="tile" style={{ padding: 0, border: 0 }}><span className="ico" style={{ width: 36, height: 36 }}><Ico size={17} /></span></span><div><b>{tt}</b><div className="small muted">{d}</div></div></div>)}</div>
          <Notice className="mt">{t('guestAcctNotice')}</Notice>
        </div>
      </div>
    </>
  );
}

function Dashboard() {
  const { t, tx, tp, tfmtDate, tfmtDateTime } = useLang();
  const { user, setUser } = useSession();
  const { query, navigate } = useRouter();
  const toast = useToast();
  const tab = query.tab || 'bookings';
  const setTab = (tb) => navigate('/account?tab=' + tb, { replace: true });
  const { data: bookings } = useApi('/api/account/bookings');
  const { data: cancels } = useApi(tab === 'cancellations' ? '/api/account/cancellations' : null);
  const { data: notes, reload: reloadNotes } = useApi('/api/account/notifications');
  const { data: wallet } = useApi('/api/wallet');
  const unread = (notes || []).filter((n) => !n.read).length;
  const logout = async () => { await api('/api/auth/logout', { method: 'POST' }); setUser(null); toast(t('signOut')); navigate('/'); };
  const tabs = [['bookings', t('myBookings'), I.LuTicket], ['cancellations', t('cancellations'), I.LuUndo2], ['notifications', `${t('notifications')}${unread ? ` (${unread})` : ''}`, I.LuBell], ['profile', t('profile'), I.LuUser], ['settings', t('accountSettings'), I.LuSettings]];
  return (
    <>
      <PageHero title={t('namaskaramUser', { name: user.name.split(' ')[0] })} subtitle={user.email} crumbs={[{ label: t('account') }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: '240px minmax(0,1fr)', gap: 22, alignItems: 'start' }}>
        <aside className="stack">
          <div className="card card-pad side-nav">
            {tabs.map(([k, l, Ico]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Ico size={17} />{l}</button>)}
            <Link to="/wallet"><I.LuWallet size={17} /> {t('wallet')} · {money(wallet?.balance)}</Link>
            <button onClick={logout}><I.LuLogOut size={17} /> {t('signOut')}</button>
          </div>
        </aside>
        <div>
          {tab === 'bookings' && (!bookings ? <Spinner /> : !bookings.length ? <div className="card"><Empty icon={I.LuTicket} title={t('noBookingsYet')}><ButtonLink to="/search">{t('bookATicket')}</ButtonLink></Empty></div> : (
            <div className="stack">{bookings.map((b) => (
              <div key={b.pnr} className="card card-pad row wrap between">
                <div className="grow"><div className="row wrap" style={{ gap: 8 }}><b className="mono">{b.pnr}</b><StatusBadge status={b.status} />{b.tripType === 'ROUND_TRIP' && <Badge tone="blue">{t('roundTrip')}</Badge>}</div>
                  <div className="bold mt" style={{ color: 'var(--navy)', marginTop: 6 }}>{tp(b.legs[0].board.name)} → {tp(b.legs[0].alight.name)}</div>
                  <div className="small muted">{tfmtDate(b.legs[0].date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {b.legs[0].board.time} · {tx(b.legs[0].typeLabel)} #{b.legs[0].serviceNumber} · {b.passengers.length} {t('passengerMany')}</div></div>
                <div className="right"><div className="price" style={{ fontSize: 19 }}>{money(b.fare.total)}</div>
                  <div className="row" style={{ gap: 6, marginTop: 6 }}>{['CONFIRMED', 'PARTIALLY_CANCELLED', 'CANCELLED'].includes(b.status) && <ButtonLink size="sm" variant="outline" to={'/ticket/' + b.pnr}>{t('ticketWord')}</ButtonLink>}{['CONFIRMED', 'PARTIALLY_CANCELLED'].includes(b.status) && <ButtonLink size="sm" variant="ghost" to={'/cancel?pnr=' + b.pnr}>{t('cancelWord')}</ButtonLink>}</div></div>
              </div>
            ))}</div>
          ))}
          {tab === 'cancellations' && (!cancels ? <Spinner /> : !cancels.length ? <div className="card"><Empty title={t('noCancellations')} /></div> : (
            <div className="card table-wrap"><table className="table"><thead><tr><th>PNR</th><th>{t('passengers')}</th><th>{t('category')}</th><th>{t('refundStatus')}</th><th>{t('statusCol')}</th><th>{t('dateLabel')}</th></tr></thead>
              <tbody>{cancels.map((c) => <tr key={c.id}><td className="mono bold">{c.pnr}</td><td>{c.passengers.join(', ')}</td><td>{c.partial ? tx('Partially cancelled') : tx('Cancelled')}</td><td className="bold">{money(c.refundAmount)}</td><td>{c.refund && <StatusBadge status={c.refund.status} />}<div className="xs muted">{c.refund?.method}</div></td><td className="small">{tfmtDateTime(c.createdAt)}</td></tr>)}</tbody></table></div>
          ))}
          {tab === 'notifications' && (
            <div className="card">
              <div className="card-head"><h3>{t('notifications')}</h3>{unread > 0 && <Button size="sm" variant="ghost" onClick={async () => { await api('/api/account/notifications/read', { method: 'POST' }); reloadNotes(); }}>{t('markAllRead')}</Button>}</div>
              {(notes || []).map((n) => <div key={n.id} className="row top" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', background: n.read ? '' : 'var(--red-50)' }}><I.LuBell size={17} color={n.read ? 'var(--subtle)' : 'var(--red)'} /><div className="grow"><b>{n.title}</b><div className="small muted">{n.body}</div><div className="xs muted">{tfmtDateTime(n.createdAt)}</div></div>{n.link && <Link to={n.link} className="small">{t('open')}</Link>}</div>)}
              {notes && !notes.length && <Empty title={t('noNotifications')} />}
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
  const { setLang, t } = useLang();
  const toast = useToast();
  const f = useForm({ name: user.name, mobile: user.mobile, language: user.preferences?.language || 'en', notifications: user.preferences?.notifications !== false });
  const [busy, setBusy] = useState(false);
  return (
    <form className="card card-pad-lg" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { const u = await api('/api/account/profile', { method: 'PUT', body: f.values }); setUser(u); setLang(u.preferences.language); toast(t('saveProfile'), 'ok'); } catch (er) { f.setErrors(er.details || {}); toast(er.message, 'error'); } finally { setBusy(false); } }}>
      <h3>{t('profile')}</h3>
      <div className="form-grid"><Input label={t('fullName')} {...f.bind('name')} /><Input label={t('mobileNumber')} maxLength={10} {...f.bind('mobile')} /><Input label={t('email')} value={user.email} disabled hint={t('emailChangeHint')} /><Select label={t('preferredLang')} {...f.bind('language')} options={LANGS.map((l) => ({ value: l.code, label: l.label }))} /></div>
      <label className="check mt"><input type="checkbox" checked={f.values.notifications} onChange={(e) => f.setValues({ ...f.values, notifications: e.target.checked })} /> {t('bookingRefundNotes')}</label>
      <div className="mt"><Button loading={busy}>{t('saveProfile')}</Button></div>
    </form>
  );
}
function PasswordForm() {
  const { t } = useLang();
  const toast = useToast();
  const f = useForm({ current: '', password: '' });
  return (
    <form className="card card-pad-lg" style={{ maxWidth: 520 }} onSubmit={async (e) => { e.preventDefault(); try { await api('/api/account/password', { method: 'PUT', body: f.values }); toast(t('changePassword'), 'ok'); f.setValues({ current: '', password: '' }); } catch (er) { f.setErrors(er.details || {}); toast(er.message, 'error'); } }}>
      <h3>{t('changePassword')}</h3>
      <div className="stack"><Input label={t('currentPassword')} type="password" {...f.bind('current')} autoComplete="current-password" /><Input label={t('newPassword')} type="password" {...f.bind('password')} autoComplete="new-password" hint={t('passwordReq')} /><Button>{t('updatePassword')}</Button></div>
    </form>
  );
}
