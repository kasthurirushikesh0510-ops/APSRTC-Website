import React, { useEffect, useMemo, useState } from 'react';
import { api, useApi, useRouter, useSession, useToast, Link, qs, money, fmtDate, fmtDateTime, humanize, addDays, todayIST, useDebounced, useTitle } from '../../lib/core.jsx';
import { I, Button, Badge, Notice, Spinner, Empty, Input, Select, StatusBadge, Pager, Modal, DemoTag } from '../../components/ui.jsx';
import { BrandMark } from '../../components/Art.jsx';
import { LineChart, BarChart, BarList, Donut } from '../../components/Charts.jsx';

const ICONS = { layout: I.LuLayoutDashboard, activity: I.LuActivity, chart: I.LuChartBar, users: I.LuUsers, ticket: I.LuTicket, search: I.LuSearch, x: I.LuCircleX, refund: I.LuUndo2, wallet: I.LuWallet, message: I.LuMessageSquare, bus: I.LuBus, layers: I.LuLayers, route: I.LuRoute, pin: I.LuMapPin, clock: I.LuClock, calendar: I.LuCalendarDays, alert: I.LuTriangleAlert, package: I.LuPackage, briefcase: I.LuBriefcase, inbox: I.LuInbox, image: I.LuImage, map: I.LuMap, card: I.LuIdCard, heart: I.LuHeart, bot: I.LuBot, help: I.LuLifeBuoy, bell: I.LuBell, shield: I.LuShield, file: I.LuFileText, settings: I.LuSettings };

export default function AdminApp() {
  const { staff, setStaff } = useSession();
  const { path } = useRouter();
  if (staff === undefined) return <Spinner />;
  if (!staff) return <AdminLogin onLogin={setStaff} />;
  const key = path.split('/')[2] || 'dashboard';
  return <AdminShell moduleKey={key} />;
}

function AdminLogin({ onLogin }) {
  useTitle('Administration');
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const demo = [['admin@apsrtc2.demo', 'Admin@2026', 'Super admin'], ['ops@apsrtc2.demo', 'Ops@2026', 'Operations'], ['support@apsrtc2.demo', 'Support@2026', 'Support'], ['logistics@apsrtc2.demo', 'Cargo@2026', 'Logistics'], ['content@apsrtc2.demo', 'Content@2026', 'Content']];
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--navy-900)', padding: 16 }}>
      <div style={{ width: 'min(440px, 100%)' }}>
        <div className="brand mb" style={{ color: '#fff', justifyContent: 'center', flexDirection: 'column', gap: 8 }}><BrandMark size={42} onDark /><div className="brand-tag" style={{ color: '#F5C29B' }}>Unified Operations &amp; Administration</div></div>
        <form className="card card-pad-lg stack" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { onLogin(await api('/api/admin/auth/login', { method: 'POST', body: f })); } catch (er) { setErr(er); } finally { setBusy(false); } }}>
          <h2 className="mb0">Staff sign in</h2>
          {err && <Notice tone="error">{err.message}</Notice>}
          <Input label="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="username" required />
          <Input label="Password" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" required />
          <Button loading={busy} block>Sign in</Button>
          <details className="small"><summary className="muted" style={{ cursor: 'pointer' }}>Demonstration accounts (role-based access)</summary><div className="stack mt" style={{ gap: 4 }}>{demo.map(([e, p, r]) => <button type="button" key={e} className="chip" style={{ cursor: 'pointer', justifyContent: 'space-between' }} onClick={() => setF({ email: e, password: p })}><span>{r}</span><span className="muted mono xs">{e}</span></button>)}</div></details>
          <Link to="/" className="small center">← Back to passenger portal</Link>
        </form>
      </div>
    </div>
  );
}

// extra words people may type, per module
const KEYWORDS = {
  dashboard: 'home overview kpi summary', insights: 'punctuality delay depot performance on time fleet analytics', reports: 'export csv report analytics revenue download',
  passengers: 'users customers accounts people', bookings: 'pnr tickets reservations orders', 'ticket-status': 'pnr enquiry lookup find ticket status',
  cancellations: 'cancel cancelled', refunds: 'refund money back', wallet: 'ewallet balance cashback top up', grievances: 'complaint complaints feedback issue grv',
  buses: 'fleet vehicle registration bus', categories: 'bus type class ac sleeper vennela indra', routes: 'corridor route', stops: 'bus stop station place',
  trips: 'service services trip number', timetable: 'schedule timings time table', schedules: 'assignment bus allocation', 'service-alerts': 'delay cancelled service alert status',
  shipments: 'cargo parcel awb consignment logistics tracking', businesses: 'business customer cargo account login', enquiries: 'cargo enquiry question',
  gallery: 'photos images pictures upload', tourism: 'tourist places destinations photos araku', buspass: 'pwd divyang sadarem pass disability', women: 'ladies women free travel aadhaar',
  knowledge: 'mitra chatbot ai faq answers', faqs: 'questions help', notifications: 'announcement broadcast message notice', roles: 'staff users admin role permission password',
  audit: 'logs history activity', settings: 'logo branding fare discount ladies seats senior child configuration',
};
function matchModules(modules, q) {
  const k = q.trim().toLowerCase();
  if (!k) return [];
  const words = k.split(/\s+/);
  return modules.map((m) => {
    const hay = `${m.label} ${m.group} ${m.key} ${KEYWORDS[m.key] || ''}`.toLowerCase();
    let score = 0;
    if (m.label.toLowerCase().startsWith(k)) score += 10;
    if (m.label.toLowerCase().includes(k)) score += 5;
    words.forEach((w) => { if (hay.includes(w)) score += 2; });
    return { m, score };
  }).filter((x) => x.score > 0 && words.every((w) => `${x.m.label} ${x.m.group} ${x.m.key} ${KEYWORDS[x.m.key] || ''}`.toLowerCase().includes(w))).sort((a, b) => b.score - a.score).map((x) => x.m);
}
// record shortcuts: PNR, AWB, grievance, refund, transaction numbers
function recordShortcuts(modules, q) {
  const v = q.trim().toUpperCase();
  const has = (k) => modules.some((m) => m.key === k);
  const out = [];
  if (/^DM\d{3,8}$/.test(v) && has('bookings')) out.push({ label: `Find booking ${v}`, to: '/admin/bookings?q=' + v, icon: I.LuTicket });
  if (/^9\d{3,11}$/.test(v) && has('shipments')) out.push({ label: `Find consignment AWB ${v}`, to: '/admin/shipments?q=' + v, icon: I.LuPackage });
  if (/^GRV\d{2,7}$/.test(v) && has('grievances')) out.push({ label: `Find grievance ${v}`, to: '/admin/grievances?q=' + v, icon: I.LuMessageSquare });
  if (/^RFD\d{2,9}$/.test(v) && has('refunds')) out.push({ label: `Find refund ${v}`, to: '/admin/refunds?q=' + v, icon: I.LuUndo2 });
  if (/^[6-9]\d{9}$/.test(v) && has('bookings')) out.push({ label: `Bookings with mobile ${v}`, to: '/admin/bookings?q=' + v, icon: I.LuPhone });
  if (/^AP-?DEMO-?\d+$/.test(v) && has('buses')) out.push({ label: `Find bus ${v}`, to: '/admin/buses?q=' + v, icon: I.LuBus });
  return out;
}

function AdminSearch({ modules, onGo, autoFocus, dark }) {
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const { navigate } = useRouter();
  const results = [...recordShortcuts(modules, q), ...matchModules(modules, q).map((m) => ({ label: m.label, sub: m.group, to: '/admin/' + m.key, icon: ICONS[m.icon] || I.LuCircle }))].slice(0, 8);
  useEffect(() => setHi(0), [q]);
  const go = (r) => { if (!r) return; navigate(r.to); setQ(''); onGo?.(); };
  return (
    <div className={'admin-search' + (dark ? ' dark' : '')}>
      <div className="place-input">
        <span className="icon"><I.LuSearch size={15} /></span>
        <input className="input" value={q} autoFocus={autoFocus} placeholder="Search modules, PNR, AWB…" aria-label="Search admin" role="combobox" aria-expanded={results.length > 0}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, results.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
            if (e.key === 'Enter') { e.preventDefault(); go(results[hi]); }
            if (e.key === 'Escape') { setQ(''); onGo?.(); }
          }} />
      </div>
      {q.trim() && (
        <div className="admin-search-results" role="listbox">
          {results.length ? results.map((r, i) => (
            <button key={r.to + r.label} type="button" role="option" aria-selected={i === hi} className={i === hi ? 'hi' : ''} onMouseEnter={() => setHi(i)} onMouseDown={(e) => { e.preventDefault(); go(r); }}>
              <r.icon size={15} /><span className="grow">{r.label}</span>{r.sub && <span className="xs muted">{r.sub}</span>}
            </button>
          )) : <div className="xs muted" style={{ padding: '10px 12px' }}>No module matches "{q}"</div>}
        </div>
      )}
    </div>
  );
}

function AdminShell({ moduleKey }) {
  const { staff, setStaff } = useSession();
  const { navigate } = useRouter();
  const { data: meta, error } = useApi('/api/admin/meta');
  const [side, setSide] = useState(false);
  const [palette, setPalette] = useState(false);
  const mod = meta?.modules.find((m) => m.key === moduleKey);
  useEffect(() => { const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  useTitle('Admin · ' + (mod?.label || ''));
  useEffect(() => setSide(false), [moduleKey]);
  if (error) return <div className="container page-body"><Notice tone="error">{error.message}</Notice></div>;
  if (!meta) return <Spinner />;
  const groups = [...new Set(meta.modules.map((m) => m.group))];
  return (
    <div className="admin">
      <aside className={'admin-side' + (side ? ' open' : '')}>
        <Link to="/admin" className="brand" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}><BrandMark size={32} onDark /><div className="brand-tag">Administration</div></Link>
        {groups.map((g) => <div key={g}><div className="grp">{g}</div>{meta.modules.filter((m) => m.group === g).map((m) => { const Ico = ICONS[m.icon] || I.LuCircle; return <Link key={m.key} to={'/admin/' + m.key} className={m.key === moduleKey ? 'on' : ''}><Ico size={16} />{m.label}</Link>; })}</div>)}
      </aside>
      <div style={{ minWidth: 0 }}>
        <div className="admin-top">
          <button className="icon-btn burger" style={{ display: 'inline-grid', marginLeft: 0 }} onClick={() => setSide(!side)} aria-label="Toggle menu"><I.LuMenu size={18} /></button>
          <h3 className="mb0 grow" style={{ fontSize: 17 }}>{mod?.label || 'Not permitted'}</h3>
          <Badge tone="blue">Live operations</Badge>
          <span className="small muted hide-sm" title={staff.roleLabel}><I.LuShieldCheck size={15} /> {staff.name} · <b>{humanize(staff.role)}</b></span>
          <Link to="/" className="icon-btn" title="Passenger portal" aria-label="Passenger portal"><I.LuHouse size={16} /></Link>
          <button className="icon-btn" title="Sign out" aria-label="Sign out" onClick={async () => { await api('/api/admin/auth/logout', { method: 'POST' }); setStaff(null); navigate('/admin'); }}><I.LuLogOut size={16} /></button>
        </div>
        <main className="admin-main">
          {!mod ? <Notice tone="error" title="Access denied">Your role ({humanize(staff.role)}) does not have access to this module.</Notice>
            : mod.key === 'dashboard' ? <Dashboard />
            : mod.key === 'insights' ? <Insights />
            : mod.key === 'reports' ? <Reports />
            : mod.key === 'settings' ? <Settings />
            : mod.key === 'ticket-status' ? <TicketLookup />
            : mod.page ? <PageEditor mod={mod} />
            : <Resource mod={mod} meta={meta} key={mod.key} />}
        </main>
      </div>
      {palette && (
        <div className="modal-back" style={{ alignItems: 'start', paddingTop: '12vh' }} onMouseDown={(e) => e.target === e.currentTarget && setPalette(false)}>
          <div className="modal" style={{ overflow: 'visible' }} role="dialog" aria-label="Search admin">
            <div className="modal-body"><AdminSearch modules={meta.modules} autoFocus onGo={() => setPalette(false)} />
              <p className="xs muted mt mb0">Type a module (e.g. "refunds", "complaint", "logo") or a PNR, AWB, GRV, refund or mobile number. ↑ ↓ to move, Enter to open, Esc to close.</p></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- dashboard ----------
function Dashboard() {
  const { data } = useApi('/api/admin/dashboard');
  if (!data) return <Spinner />;
  return (
    <div className="stack-lg">
      <div className="grid g4">{data.kpis.map((k) => <div key={k.key} className="card kpi"><div className="l">{k.label}</div><div className="v">{k.money ? money(k.value) : k.value.toLocaleString('en-IN')}</div></div>)}</div>
      {data.bookingsByDay.length > 0 && <div className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', gap: 20 }}>
        <div className="card"><div className="card-head"><h3>Bookings & demo revenue — last 30 days</h3></div><div className="card-pad"><LineChart data={data.bookingsByDay} x={(d) => fmtDate(d.date, { day: 'numeric', month: 'short' })} series={[{ key: 'revenue', label: 'Revenue', money: true, color: '#C9490C' }]} /><BarChart data={data.bookingsByDay} label={(d) => fmtDate(d.date, { day: 'numeric' })} value={(d) => d.bookings} height={130} color="#B71C2C" /></div></div>
        <div className="card"><div className="card-head"><h3>Payment methods</h3></div><div className="card-pad"><Donut data={data.byPayment} /></div><div className="card-head" style={{ borderTop: '1px solid var(--border)' }}><h3>By category</h3></div><div className="card-pad"><BarList data={data.byCategory} /></div></div>
      </div>}
      {data.ageGroups?.length > 0 && <div className="grid g2">
        <div className="card"><div className="card-head"><h3>Passengers by age group</h3><Link to="/admin/reports?type=seniors" className="small">Senior citizens report</Link></div><div className="card-pad"><BarList data={data.ageGroups.map((g) => ({ ...g, color: /Senior/.test(g.label) ? '#B45309' : '#183153' }))} /></div></div>
        <div className="card"><div className="card-head"><h3>Passengers by gender</h3></div><div className="card-pad"><Donut data={data.genders.map((g) => ({ ...g, color: g.label === 'Female' ? '#DB2777' : g.label === 'Male' ? '#183153' : '#64748B' }))} /></div></div>
      </div>}
      <div className="grid g3">
        {data.grievancesByType.length > 0 && <div className="card"><div className="card-head"><h3>Grievances by type</h3></div><div className="card-pad"><BarList data={data.grievancesByType} color="#B71C2C" /></div></div>}
        {data.grievancesByStatus.length > 0 && <div className="card"><div className="card-head"><h3>Grievance status</h3></div><div className="card-pad"><Donut data={data.grievancesByStatus} /></div></div>}
        {data.cargoByStatus.length > 0 && <div className="card"><div className="card-head"><h3>Cargo by status</h3></div><div className="card-pad"><BarList data={data.cargoByStatus} color="#2F7D9A" /></div></div>}
        <div className="card"><div className="card-head"><h3>Network (dataset)</h3></div><div className="card-pad"><BarList data={Object.entries(data.network.typeCounts).map(([label, value]) => ({ label: humanize(label), value })).sort((a, b) => b.value - a.value).slice(0, 8)} /><p className="xs muted mt">{data.network.source}</p></div></div>
      </div>
      {data.recentBookings.length > 0 && <div className="card"><div className="card-head"><h3>Recent bookings</h3><Link to="/admin/bookings" className="small">All bookings</Link></div><div className="table-wrap"><table className="table"><thead><tr><th>PNR</th><th>Route</th><th>Journey</th><th>Amount</th><th>Mobile</th><th>Status</th></tr></thead><tbody>{data.recentBookings.map((b) => <tr key={b.id}><td className="mono bold">{b.pnr}</td><td>{b.route}</td><td>{fmtDate(b.journeyDate)}</td><td>{money(b.fareTotal)}</td><td className="mono small">{b.mobile}</td><td><StatusBadge status={b.status} /></td></tr>)}</tbody></table></div></div>}
    </div>
  );
}

// ---------- insights (real dataset statistics) ----------
function Insights() {
  const { data } = useApi('/api/admin/insights');
  if (!data) return <Spinner />;
  return (
    <div className="stack-lg">
      <Notice title="Operational insights from the community dataset">{data.source} Punctuality figures are from one week of GPS observations (latest day: {fmtDate(data.observedDate)}). They are indicative, not official APSRTC statistics.</Notice>
      <div className="grid g2">
        <div className="card"><div className="card-head"><h3>Departures by hour of day</h3></div><div className="card-pad"><BarChart data={data.departuresByHour} label={(d) => String(d.hour).padStart(2, '0')} value={(d) => d.services} /></div></div>
        <div className="card"><div className="card-head"><h3>Services per day by category</h3></div><div className="card-pad"><BarList data={data.typeCounts.slice(0, 10)} /></div></div>
      </div>
      <div className="card"><div className="card-head"><h3>Punctuality by service type</h3><span className="xs muted">end-of-trip delay · on time = −2 to +5 min</span></div><div className="table-wrap"><table className="table"><thead><tr><th>Type</th><th>Services observed</th><th>Median delay (min)</th><th>80th percentile (min)</th><th>On time</th></tr></thead><tbody>{data.punctualityByType.map((r) => <tr key={r.type}><td className="bold">{r.type}</td><td>{r.services}</td><td>{r.median}</td><td>{r.p80}</td><td><div className="row" style={{ gap: 8 }}><div className="track" style={{ width: 90, height: 8, background: '#EEF1F5', borderRadius: 4 }}><div style={{ width: r.onTime + '%', height: '100%', background: 'var(--green)', borderRadius: 4 }} /></div>{r.onTime}%</div></td></tr>)}</tbody></table></div></div>
      <div className="grid g2">
        <div className="card"><div className="card-head"><h3>Most punctual depots</h3></div><div className="card-pad"><BarList data={data.depotsBest.map((d) => ({ label: d.depot, value: d.onTime, color: '#15803D' }))} suffix="%" /></div></div>
        <div className="card"><div className="card-head"><h3>Depots needing attention</h3></div><div className="card-pad"><BarList data={data.depotsWorst.map((d) => ({ label: d.depot, value: d.onTime, color: '#B71C2C' }))} suffix="%" /></div></div>
      </div>
      <div className="grid g2">
        <div className="card"><div className="card-head"><h3>Observed fleet by depot (top 12)</h3></div><div className="card-pad"><BarList data={data.fleetTop.map((f) => ({ label: f.depot, value: f.buses }))} /></div></div>
        <div className="card"><div className="card-head"><h3>Daily coverage (services · with GPS)</h3></div><div className="card-pad"><LineChart data={data.coverage} x={(d) => fmtDate(d.date, { day: 'numeric', month: 'short' })} series={[{ key: 'services', label: 'Services' }, { key: 'gps', label: 'With GPS', color: '#F2B705' }]} /></div></div>
      </div>
    </div>
  );
}

// ---------- reports ----------
function Reports() {
  const { query } = useRouter();
  const [type, setType] = useState(query.type || 'bookings');
  const [from, setFrom] = useState(addDays(todayIST(), -30));
  const [to, setTo] = useState(todayIST());
  const { data, error } = useApi('/api/admin/reports/' + type + '?' + qs({ from, to }));
  const cols = data?.rows?.[0] ? Object.keys(data.rows[0]) : [];
  return (
    <div className="card">
      <div className="toolbar">
        <select className="select" style={{ maxWidth: 220 }} value={type} onChange={(e) => setType(e.target.value)} aria-label="Report type">{[['bookings', 'Bookings'], ['seniors', 'Senior citizen passengers'], ['revenue', 'Revenue (daily)'], ['cancellations', 'Cancellations'], ['grievances', 'Grievances'], ['cargo', 'Cargo shipments'], ['wallet', 'Wallet transactions']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input className="input" type="date" style={{ maxWidth: 160 }} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
        <input className="input" type="date" style={{ maxWidth: 160 }} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        <span className="grow" />
        <a className="btn btn-navy btn-sm" href={`/api/admin/reports/${type}?` + qs({ from, to, format: 'csv' })}><I.LuDownload size={15} /> Export CSV</a>
        <Button size="sm" variant="outline" onClick={() => window.print()}><I.LuPrinter size={15} /> Print</Button>
      </div>
      {error && <div className="card-pad"><Notice tone="error">{error.message}</Notice></div>}
      {data && type === 'revenue' && data.rows.length > 0 && <div className="card-pad"><LineChart data={data.rows} x={(d) => fmtDate(d.date, { day: 'numeric', month: 'short' })} series={[{ key: 'gross', label: 'Gross', money: true }, { key: 'wallet', label: 'Via wallet', money: true, color: '#F2B705' }]} /></div>}
      <div className="table-wrap"><table className="table"><thead><tr>{cols.map((c) => <th key={c}>{humanize(c)}</th>)}</tr></thead><tbody>{data?.rows.slice(0, 200).map((r, i) => <tr key={i}>{cols.map((c) => <td key={c} className={/amount|gross|refund/.test(c) ? 'bold' : ''}>{typeof r[c] === 'boolean' ? (r[c] ? 'Yes' : 'No') : /amount|gross|refund|discount|wallet|deduction/.test(c) && typeof r[c] === 'number' ? money(r[c]) : String(r[c])}</td>)}</tr>)}</tbody></table></div>
      {data && <div className="pager"><span>{data.count} rows · {data.note}</span></div>}
      {data && !data.rows.length && <Empty title="No records in this period" />}
    </div>
  );
}

// ---------- ticket lookup ----------
function TicketLookup() {
  const { query } = useRouter();
  const [q, setQ] = useState((query.q || '').toUpperCase());
  const deb = useDebounced(q, 300);
  const { data } = useApi(deb.length >= 4 ? '/api/admin/r/bookings?' + qs({ q: deb, pageSize: 10 }) : null);
  const [view, setView] = useState(null);
  return (
    <div className="stack">
      <div className="card card-pad-lg"><Input label="PNR or mobile number" value={q} onChange={(e) => setQ(e.target.value.toUpperCase())} placeholder="Type at least 4 characters" /></div>
      {data && <div className="card table-wrap"><table className="table"><thead><tr><th>PNR</th><th>Route</th><th>Journey</th><th>Passengers</th><th>Mobile</th><th>Status</th></tr></thead><tbody>{data.items.map((b) => <tr key={b.id} className="clickable" onClick={() => setView(b.id)}><td className="mono bold">{b.pnr}</td><td>{b.route}</td><td>{fmtDate(b.journeyDate)}</td><td>{b.passengersCount}</td><td className="mono">{b.mobile}</td><td><StatusBadge status={b.status} /></td></tr>)}</tbody></table>{!data.items.length && <Empty title="No match" />}</div>}
      {view && <RecordModal mod={{ key: 'bookings', label: 'Booking' }} id={view} onClose={() => setView(null)} />}
    </div>
  );
}

// ---------- generic resource ----------
const cell = (v, k) => {
  if (v == null || v === '') return <span className="muted">—</span>;
  if (typeof v === 'boolean') return v ? <Badge tone="green">Yes</Badge> : <Badge tone="gray">No</Badge>;
  if (/status/i.test(k)) return <StatusBadge status={v} />;
  if (/At$/.test(k)) return <span className="small">{fmtDateTime(v)}</span>;
  if (/amount|fareTotal|refundAmount|deduction|balanceAfter/.test(k) && typeof v === 'number') return money(v);
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'object') return <span className="small muted">{JSON.stringify(v).slice(0, 60)}</span>;
  if (/^(pnr|awb|ref|id|regNo|loginId|number|serviceNumber)$/.test(k)) return <span className="mono bold">{v}</span>;
  return String(v);
};
function Resource({ mod, meta }) {
  const toast = useToast();
  const { query } = useRouter();
  const [q, setQ] = useState(query.q || '');
  useEffect(() => { if (query.q != null) setQ(query.q); }, [query.q]);
  const deb = useDebounced(q, 250);
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'createdAt', dir: 'desc' });
  const params = { q: deb, page, pageSize: 15, sort: sort.key, dir: sort.dir, ...Object.fromEntries(Object.entries(filters).map(([k, v]) => ['f_' + k, v])) };
  const { data, loading, error, reload } = useApi(`/api/admin/r/${mod.key}?` + qs(params));
  const [view, setView] = useState(null);
  const [edit, setEdit] = useState(null);
  const [special, setSpecial] = useState(null);
  useEffect(() => setPage(1), [deb, filters]);
  const cols = mod.columns || [];
  const remove = async (row) => { if (!confirmDelete(row)) return; try { await api(`/api/admin/r/${mod.key}/${row.id}`, { method: 'DELETE' }); toast('Deleted', 'ok'); reload(); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div className="stack">
      {mod.virtual && <Notice>Read-only view of the imported network dataset (reclaim.city GTFS, ODbL). Edit the source data and re-run the import script to update.</Notice>}
      {/sample|Buses/.test(mod.label) && <Notice tone="warn">Sample fleet records with placeholder registrations (AP-DEMO-xxxx) — not real APSRTC vehicles.</Notice>}
      <div className="card">
        <div className="toolbar">
          <div className="place-input" style={{ flex: '1 1 220px', maxWidth: 320 }}><span className="icon"><I.LuSearch size={15} /></span><input className="input" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
          {(mod.filters || []).map((f) => <select key={f.key} className="select" style={{ maxWidth: 200 }} value={filters[f.key] || ''} onChange={(e) => setFilters({ ...filters, [f.key]: e.target.value })} aria-label={'Filter ' + f.key}><option value="">{humanize(f.key)}: all</option>{f.options.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}</select>)}
          {mod.virtual === true && mod.key === 'timetable' && <select className="select" style={{ maxWidth: 180 }} value={filters.kind || ''} onChange={(e) => setFilters({ ...filters, kind: e.target.value })}><option value="">All services</option><option value="city">City</option><option value="long">Long-distance</option></select>}
          <span className="grow" />
          <a className="btn btn-outline btn-sm" href={`/api/admin/r/${mod.key}?` + qs({ ...params, format: 'csv' })}><I.LuDownload size={14} /> CSV</a>
          {mod.crud && mod.write && <Button size="sm" onClick={() => setEdit({})}><I.LuPlus size={15} /> New</Button>}
          {mod.upload && mod.write && <Button size="sm" variant="navy" onClick={() => setSpecial({ type: 'upload' })}><I.LuUpload size={15} /> Upload image</Button>}
          {mod.actions.includes('createShipment') && mod.write && <Button size="sm" variant="navy" onClick={() => setSpecial({ type: 'awb' })}><I.LuQrCode size={15} /> Generate AWB</Button>}
          {mod.actions.includes('broadcast') && mod.write && <Button size="sm" variant="navy" onClick={() => setSpecial({ type: 'broadcast' })}><I.LuSend size={15} /> Broadcast</Button>}
        </div>
        {error && <div className="card-pad"><Notice tone="error">{error.message}</Notice></div>}
        <div className="table-wrap">
          <table className="table">
            <thead><tr>{cols.map((c) => <th key={c} style={{ cursor: mod.virtual ? 'default' : 'pointer' }} onClick={() => !mod.virtual && setSort({ key: c, dir: sort.key === c && sort.dir === 'desc' ? 'asc' : 'desc' })}>{humanize(c.replace(/([A-Z])/g, ' $1'))}{sort.key === c && (sort.dir === 'desc' ? ' ↓' : ' ↑')}</th>)}<th /></tr></thead>
            <tbody>
              {loading && !data && <tr><td colSpan={cols.length + 1}><Spinner /></td></tr>}
              {data?.items.map((r) => (
                <tr key={r.id + (r.board || '')} className="clickable" onClick={() => (!mod.virtual || ['trips', 'timetable'].includes(mod.key)) && setView(r.id)}>
                  {cols.map((c) => <td key={c}>{cell(r[c], c)}</td>)}
                  <td className="right" onClick={(e) => e.stopPropagation()} style={{ whiteSpace: 'nowrap' }}>
                    {mod.crud && mod.write && mod.fields && <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => setEdit(r)}><I.LuPencil size={14} /></button>}{' '}
                    {mod.crud && mod.write && <button className="icon-btn" title="Delete" aria-label="Delete" onClick={() => remove(r)}><I.LuTrash2 size={14} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data && !data.items.length && <Empty title="No records" />}
        {data && <Pager page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </div>
      {view && <RecordModal mod={mod} meta={meta} id={view} onClose={() => setView(null)} onChanged={reload} />}
      {edit && <EditModal mod={mod} row={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {special?.type === 'upload' && <UploadModal onClose={() => setSpecial(null)} onDone={() => { setSpecial(null); reload(); }} />}
      {special?.type === 'awb' && <AwbModal meta={meta} onClose={() => setSpecial(null)} onDone={() => { setSpecial(null); reload(); }} />}
      {special?.type === 'broadcast' && <BroadcastModal onClose={() => setSpecial(null)} />}
    </div>
  );
}
const confirmDelete = (row) => window.confirm(`Delete this record${row.name || row.title ? ` (${row.name || row.title})` : ''}? This cannot be undone.`);

function RecordModal({ mod, meta, id, onClose, onChanged }) {
  const toast = useToast();
  const { data, reload } = useApi(`/api/admin/r/${mod.key}/${encodeURIComponent(id)}`);
  const [form, setForm] = useState({});
  const act = async (url, body, msg) => { try { await api(url, { method: 'POST', body }); toast(msg, 'ok'); reload(); onChanged?.(); setForm({}); } catch (e) { toast(e.message, 'error'); } };
  return (
    <Modal open onClose={onClose} title={`${mod.label} · ${data?.pnr || data?.awb || data?.ref || data?.number || data?.name || data?.title || ''}`} wide>
      {!data ? <Spinner /> : <div className="stack">
        {mod.key === 'grievances' && mod.write && <div className="card card-pad" style={{ background: 'var(--bg)' }}><h4>Update status</h4><div className="form-grid"><Select label="Status" value={form.status || data.status} onChange={(e) => setForm({ ...form, status: e.target.value })} options={['Open', 'In progress', 'Resolved', 'Closed']} /><Input label="Response visible to passenger" value={form.publicNote || ''} onChange={(e) => setForm({ ...form, publicNote: e.target.value })} /><Input textarea label="Internal note" fieldClass="full" value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div><Button className="mt" onClick={() => act(`/api/admin/grievances/${data.id}/status`, { status: form.status || data.status, note: form.note, publicNote: form.publicNote }, 'Grievance updated')}>Save update</Button>
          {data.notes?.length > 0 && <div className="mt"><h4>Internal notes</h4>{data.notes.map((n, i) => <div key={i} className="small" style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}><b>{n.by}</b> · {fmtDateTime(n.at)}<div>{n.text}</div></div>)}</div>}</div>}
        {mod.key === 'shipments' && mod.write && <div className="card card-pad" style={{ background: 'var(--bg)' }}><h4>Add tracking event</h4><div className="form-grid"><Select label="Status" value={form.status || ''} onChange={(e) => setForm({ ...form, status: e.target.value })} placeholder="Select" options={(meta?.cargoStatuses || []).map((s) => ({ value: s.code, label: s.label }))} /><Input label="Location" value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} /><Input label="Service number (on dispatch)" value={form.serviceNumber || ''} onChange={(e) => setForm({ ...form, serviceNumber: e.target.value })} /><Input label="Note" value={form.note || ''} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div><Button className="mt" disabled={!form.status || !form.location} onClick={() => act(`/api/admin/shipments/${data.id}/event`, form, 'Tracking updated')}>Add event</Button></div>}
        {mod.key === 'refunds' && mod.write && data.status === 'INITIATED' && <div className="row"><Button onClick={() => act(`/api/admin/refunds/${data.id}/process`, { status: 'PROCESSED' }, 'Marked processed (demo)')}>Mark processed (demo)</Button><Button variant="danger" onClick={() => act(`/api/admin/refunds/${data.id}/process`, { status: 'FAILED' }, 'Marked failed')}>Mark failed</Button></div>}
        {mod.key === 'businesses' && mod.write && <Button variant="outline" onClick={async () => { try { const r = await api(`/api/admin/businesses/${data.id}/reset-password`, { method: 'POST' }); window.prompt('Temporary password (demo) — copy and share securely:', r.temporaryPassword); } catch (e) { toast(e.message, 'error'); } }}><I.LuKeyRound size={15} /> Reset password</Button>}
        {(mod.virtual === true || mod.key === 'trips' || mod.key === 'timetable') && data.stops ? (
          <><p className="small muted">{data.origin} → {data.destination} · {data.typeLabel} · {data.stopCount} stops · ~{data.distanceKm} km · {data.route?.desc}</p><table className="table"><thead><tr><th>#</th><th>Stop</th><th>Time</th><th>Typical delay</th></tr></thead><tbody>{data.stops.map((s) => <tr key={s.seq}><td>{s.seq + 1}</td><td>{s.name}</td><td className="mono">{s.time}</td><td>{s.typicalDelayMin ?? '—'}</td></tr>)}</tbody></table></>
        ) : <RecordView data={data} />}
      </div>}
    </Modal>
  );
}
function RecordView({ data }) {
  const skip = new Set(['id', 'quote', 'fare', 'legs', 'passengers', 'events', 'notes', 'history', 'payments', 'cancellations', 'refunds']);
  return (
    <div className="stack">
      <dl className="kv">{Object.entries(data).filter(([k, v]) => !skip.has(k) && typeof v !== 'object').map(([k, v]) => <React.Fragment key={k}><dt>{humanize(k.replace(/([A-Z])/g, ' $1'))}</dt><dd style={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{String(v)}</dd></React.Fragment>)}</dl>
      {data.legs && <div><h4>Journeys</h4>{data.legs.map((L) => <div key={L.role} className="small">{L.role}: {L.date} {L.board.time} {L.board.name} → {L.alight.name} · {L.typeLabel} #{L.serviceNumber} · seats {L.seats.join(', ')}</div>)}</div>}
      {data.passengers && <div><h4>Passengers</h4>{data.passengers.map((p) => <div key={p.id} className="small">{p.name} ({p.age}, {p.gender}) — {humanize(p.status)}</div>)}</div>}
      {data.fare?.lines && <div><h4>Fare</h4>{data.fare.lines.map((l, i) => <div key={i} className="small row between"><span>{l.label}</span><span>{money(l.amount)}</span></div>)}<div className="bold row between"><span>Total</span><span>{money(data.fare.total)}</span></div></div>}
      {data.events && <div><h4>Tracking events</h4><div className="vtl">{data.events.map((e, i) => <div key={i} className="ev done"><b>{humanize(e.status)}</b> · {e.location}<div className="xs muted">{fmtDateTime(e.at)} {e.by ? '· ' + e.by : ''}</div></div>)}</div></div>}
      {data.sender && <div className="grid g2"><div><h4>Sender</h4><div className="small">{data.sender.name} · {data.sender.mobile}<br />{data.sender.address}</div></div><div><h4>Receiver</h4><div className="small">{data.receiver.name} · {data.receiver.mobile}<br />{data.receiver.address}</div></div></div>}
      {data.payments?.length > 0 && <div><h4>Payments</h4>{data.payments.map((p) => <div key={p.id} className="small">{p.id} · {p.method} · {money(p.amount)} · {p.status}</div>)}</div>}
      {data.refunds?.length > 0 && <div><h4>Refunds</h4>{data.refunds.map((r) => <div key={r.id} className="small">{r.id} · {money(r.amount)} · {r.status}</div>)}</div>}
      {data.keywords && <div><h4>Keywords</h4><div className="small">{data.keywords.join(', ')}</div>{['te', 'hi'].map((l) => data[l] && <div key={l} className="small mt"><b>{l.toUpperCase()}:</b> {data[l]}</div>)}</div>}
    </div>
  );
}
function EditModal({ mod, row, onClose, onSaved }) {
  const toast = useToast();
  const isNew = !row.id;
  const [v, setV] = useState(() => Object.fromEntries((mod.fields || []).map((f) => [f.key, f.type === 'list' ? (row[f.key] || []).join('\n') : f.type === 'bool' ? row[f.key] ?? true : row[f.key] ?? ''])));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await api(`/api/admin/r/${mod.key}${isNew ? '' : '/' + row.id}`, { method: isNew ? 'POST' : 'PUT', body: v }); toast(isNew ? 'Created' : 'Saved', 'ok'); onSaved(); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={(isNew ? 'New ' : 'Edit ') + mod.label.replace(/s( \(.*\))?$/, '')} wide footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
      <div className="form-grid">
        {(mod.fields || []).map((f) => f.type === 'bool' ? <label key={f.key} className="check full"><input type="checkbox" checked={!!v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.checked })} /> {f.label}</label>
          : f.type === 'select' ? <Select key={f.key} label={f.label} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} placeholder="Select" options={f.options} />
          : <Input key={f.key} label={f.label + (f.required ? ' *' : '')} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'password' ? 'password' : 'text'} textarea={f.type === 'textarea' || f.type === 'list'} fieldClass={f.type === 'textarea' || f.type === 'list' ? 'full' : ''} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} autoComplete={f.type === 'password' ? 'new-password' : undefined} hint={f.hint} placeholder={f.placeholder} rows={f.type === 'list' ? 5 : undefined} />)}
      </div>
    </Modal>
  );
}
function UploadModal({ onClose, onDone }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [v, setV] = useState({ title: '', category: 'APSRTC buses', credit: '' });
  const [busy, setBusy] = useState(false);
  const up = async () => {
    if (!file) return;
    if (file.size > 2_000_000) return toast('Image must be 2 MB or smaller', 'error');
    setBusy(true);
    const dataUrl = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
    try { await api('/api/admin/gallery/upload', { method: 'POST', body: { ...v, dataUrl } }); toast('Uploaded', 'ok'); onDone(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Upload gallery image" footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!file || !v.title} onClick={up}>Upload</Button></>}>
      <div className="stack">
        <Notice tone="warn">Upload only photographs that are authorised or appropriately licensed. Do not upload images that misrepresent actual APSRTC operations.</Notice>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files[0])} aria-label="Image file" />
        <Input label="Caption" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
        <Select label="Category" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} options={['APSRTC buses', 'Bus stations', 'New bus services', 'Events', 'Awards and achievements', 'Passenger facilities', 'Tourism and special services']} />
        <Input label="Credit / licence" value={v.credit} onChange={(e) => setV({ ...v, credit: e.target.value })} placeholder="e.g. Photo: APSRTC (authorised)" />
      </div>
    </Modal>
  );
}
function AwbModal({ meta, onClose, onDone }) {
  const toast = useToast();
  const { data: biz } = useApi('/api/admin/r/businesses?pageSize=100');
  const { data: s } = useApi('/api/settings/public');
  const [v, setV] = useState({ businessId: '', origin: 'Vijayawada', destination: 'Visakhapatnam', category: 'General parcel', quantity: 1, weightKg: 5, receiverName: '', receiverMobile: '' });
  const [done, setDone] = useState(null);
  return (
    <Modal open onClose={onClose} title="Counter booking — generate AWB" footer={done ? <Button onClick={onDone}>Close</Button> : <><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={async () => { try { setDone(await api('/api/admin/shipments', { method: 'POST', body: { ...v, quantity: +v.quantity, weightKg: +v.weightKg } })); } catch (e) { toast(e.message, 'error'); } }}>Generate AWB</Button></>}>
      {done ? <div className="center"><I.LuCircleCheck size={40} color="var(--green)" /><div className="mono bold" style={{ fontSize: 26 }}>{done.awb}</div><p className="muted">{done.origin} → {done.destination} · {money(done.quote.total)} (sample rate)</p></div> : (
        <div className="form-grid">
          <Select label="Business account" value={v.businessId} onChange={(e) => setV({ ...v, businessId: e.target.value })} placeholder="Select" options={(biz?.items || []).map((b) => ({ value: b.id, label: b.name }))} fieldClass="full" />
          <Input label="Origin" value={v.origin} onChange={(e) => setV({ ...v, origin: e.target.value })} /><Input label="Destination" value={v.destination} onChange={(e) => setV({ ...v, destination: e.target.value })} />
          <Select label="Category" value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} options={s?.cargoCategories || []} /><Input label="Quantity" type="number" value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} />
          <Input label="Weight (kg)" type="number" value={v.weightKg} onChange={(e) => setV({ ...v, weightKg: e.target.value })} /><Input label="Receiver name" value={v.receiverName} onChange={(e) => setV({ ...v, receiverName: e.target.value })} />
          <Input label="Receiver mobile" value={v.receiverMobile} maxLength={10} onChange={(e) => setV({ ...v, receiverMobile: e.target.value })} />
        </div>)}
    </Modal>
  );
}
function BroadcastModal({ onClose }) {
  const toast = useToast();
  const [v, setV] = useState({ title: '', body: '' });
  return (
    <Modal open onClose={onClose} title="Send notification to all passengers" footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={!v.title || !v.body} onClick={async () => { try { const r = await api('/api/admin/notifications/broadcast', { method: 'POST', body: v }); toast(`Sent to ${r.sent} accounts (in-app, demo)`, 'ok'); onClose(); } catch (e) { toast(e.message, 'error'); } }}>Send</Button></>}>
      <div className="stack"><Input label="Title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} maxLength={100} /><Input textarea label="Message" value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} maxLength={400} /><Notice>In-app notifications only; SMS/email would require an authorised gateway.</Notice></div>
    </Modal>
  );
}

// ---------- page editors ----------
function PageEditor({ mod }) {
  const toast = useToast();
  const { data, setData } = useApi('/api/admin/pages/' + mod.page);
  if (!data) return <Spinner />;
  const save = async () => { try { setData(await api('/api/admin/pages/' + mod.page, { method: 'PUT', body: data })); toast('Saved — live on the passenger site', 'ok'); } catch (e) { toast(e.message, 'error'); } };
  const upd = (k, v) => setData({ ...data, [k]: v });
  return (
    <div className="stack">
      {mod.page === 'women' && <Notice tone="warn" title="Fixed by the project brief">The five categories (Pallevelugu, Ultra Pallevelugu, City Ordinary, Metro Express, Express) cannot be changed here. This page must remain information-only: no free-fare booking, Aadhaar collection or benefit administration.</Notice>}
      {mod.page === 'buspass' && <Notice tone="warn">Keep content limited to verified official information. The prototype must not collect SADAREM IDs or connect to government identity systems.</Notice>}
      <div className="card card-pad-lg stack">
        <Input label="Title" value={data.title || ''} onChange={(e) => upd('title', e.target.value)} />
        {'summary' in data && <Input textarea label="Summary" value={data.summary} onChange={(e) => upd('summary', e.target.value)} />}
        {'subtitle' in data && <Input label="Subtitle" value={data.subtitle} onChange={(e) => upd('subtitle', e.target.value)} />}
        {'advisory' in data && <Input textarea label="Advisory" value={data.advisory} onChange={(e) => upd('advisory', e.target.value)} />}
        {data.sections && <div><h4>Sections</h4>{data.sections.map((s, i) => <div key={i} className="grid" style={{ gridTemplateColumns: '220px 1fr', gap: 10, marginBottom: 10 }}><input className="input" value={s.h} onChange={(e) => { const n = [...data.sections]; n[i] = { ...s, h: e.target.value }; upd('sections', n); }} aria-label="Section heading" /><textarea className="textarea" style={{ minHeight: 70 }} value={s.p} onChange={(e) => { const n = [...data.sections]; n[i] = { ...s, p: e.target.value }; upd('sections', n); }} aria-label="Section text" /></div>)}</div>}
        {data.categories && <div><h4>Categories (read-only)</h4><div className="chip-row">{data.categories.map((c) => <span key={c.name} className="chip">{c.name}</span>)}</div></div>}
        <div><h4>FAQs</h4>{data.faqs.map((f, i) => <div key={i} className="grid" style={{ gridTemplateColumns: '1fr 1fr 40px', gap: 10, marginBottom: 10 }}><input className="input" value={f.q} onChange={(e) => { const n = [...data.faqs]; n[i] = { ...f, q: e.target.value }; upd('faqs', n); }} aria-label="Question" /><textarea className="textarea" style={{ minHeight: 44 }} value={f.a} onChange={(e) => { const n = [...data.faqs]; n[i] = { ...f, a: e.target.value }; upd('faqs', n); }} aria-label="Answer" /><button className="icon-btn" onClick={() => upd('faqs', data.faqs.filter((_, j) => j !== i))} aria-label="Remove"><I.LuTrash2 size={14} /></button></div>)}<Button size="sm" variant="outline" onClick={() => upd('faqs', [...data.faqs, { q: '', a: '' }])}><I.LuPlus size={14} /> Add FAQ</Button></div>
        <div><Button onClick={save}>Save changes</Button> <Link to={mod.page === 'women' ? '/women' : '/bus-pass'} className="small" target="_blank">View page ↗</Link></div>
      </div>
    </div>
  );
}

// ---------- settings ----------
function Settings() {
  const toast = useToast();
  const { data, setData } = useApi('/api/admin/settings');
  if (!data) return <Spinner />;
  const save = async () => { try { setData(await api('/api/admin/settings', { method: 'PUT', body: data })); toast('Settings saved', 'ok'); } catch (e) { toast(e.message, 'error'); } };
  const set = (path, val) => { const n = structuredClone(data); const ks = path.split('.'); let o = n; ks.slice(0, -1).forEach((k) => (o = o[k])); o[ks.at(-1)] = val; setData(n); };
  return (
    <div className="stack">
      <Notice>All values below are demonstration business rules. Changes take effect immediately and are audit-logged.</Notice>
      <div className="grid g2">
        <div className="card card-pad-lg stack"><h3>Return-journey discount</h3><label className="check"><input type="checkbox" checked={data.returnDiscount.enabled} onChange={(e) => set('returnDiscount.enabled', e.target.checked)} /> Enabled</label><Input label="Discount % (return base fare)" type="number" value={data.returnDiscount.pct} onChange={(e) => set('returnDiscount.pct', +e.target.value)} /><Input textarea label="Conditions shown to passengers" value={data.returnDiscount.conditions} onChange={(e) => set('returnDiscount.conditions', e.target.value)} /></div>
        <div className="card card-pad-lg stack"><h3>Reservation</h3><Input label="Advance reservation (days)" type="number" value={data.advanceReservationDays} onChange={(e) => set('advanceReservationDays', +e.target.value)} /><Input label="Seat hold (minutes)" type="number" value={data.holdMinutes} onChange={(e) => set('holdMinutes', +e.target.value)} /><Input label="Max seats per booking" type="number" value={data.maxSeatsPerBooking} onChange={(e) => set('maxSeatsPerBooking', +e.target.value)} /><Input label="Reservation fee per seat (₹, demo)" type="number" value={data.fares.reservationFeePerSeat} onChange={(e) => set('fares.reservationFeePerSeat', +e.target.value)} /><Input label="Service charge per booking (₹, demo)" type="number" value={data.fares.serviceChargePerBooking} onChange={(e) => set('fares.serviceChargePerBooking', +e.target.value)} /></div>
        <div className="card card-pad-lg stack"><h3>e-Wallet</h3><Input label="Cashback % (wallet-paid bookings)" type="number" value={data.wallet.cashbackPct} onChange={(e) => set('wallet.cashbackPct', +e.target.value)} /><Input label="Cashback label" value={data.wallet.cashbackLabel} onChange={(e) => set('wallet.cashbackLabel', e.target.value)} /><Input label="Maximum balance (₹)" type="number" value={data.wallet.maxBalance} onChange={(e) => set('wallet.maxBalance', +e.target.value)} /></div>
        <div className="card card-pad-lg stack"><h3>Ladies seats, senior citizens & child fares</h3>
          <label className="check"><input type="checkbox" checked={!!data.ladiesSeats.enabled} onChange={(e) => set('ladiesSeats.enabled', e.target.checked)} /> Reserve seats for women</label>
          <Input label="Ladies seats on 2+2 buses (seat numbers)" value={Array.isArray(data.ladiesSeats.seats2x2) ? data.ladiesSeats.seats2x2.join(', ') : data.ladiesSeats.seats2x2} onChange={(e) => set('ladiesSeats.seats2x2', e.target.value)} hint="Comma separated, 1-40 — e.g. 1, 2, 3, 4" />
          <Input label="Ladies seats on 2+3 buses (seat numbers)" value={Array.isArray(data.ladiesSeats.seats2x3) ? data.ladiesSeats.seats2x3.join(', ') : data.ladiesSeats.seats2x3} onChange={(e) => set('ladiesSeats.seats2x3', e.target.value)} hint="Comma separated, 1-50" />
          <Input label="Senior citizen from age" type="number" value={data.seniorCitizen.minAge} onChange={(e) => set('seniorCitizen.minAge', +e.target.value)} />
          <hr className="divider" />
          <label className="check"><input type="checkbox" checked={!!data.childFare.enabled} onChange={(e) => set('childFare.enabled', e.target.checked)} /> Child fares</label>
          <div className="grid g3" style={{ gap: 10 }}>
            <Input label="Free below age" type="number" value={data.childFare.freeBelowAge} onChange={(e) => set('childFare.freeBelowAge', +e.target.value)} />
            <Input label="Child fare up to age" type="number" value={data.childFare.halfUpToAge} onChange={(e) => set('childFare.halfUpToAge', +e.target.value)} />
            <Input label="Child fare %" type="number" value={data.childFare.pct} onChange={(e) => set('childFare.pct', +e.target.value)} />
          </div>
          <p className="xs muted mb0">Demonstration rules — confirm the official ladies-seat allocation and senior-citizen rules with APSRTC.</p>
        </div>
        <div className="card card-pad-lg stack"><h3>Promotions (homepage)</h3>{data.promotions.map((p, i) => <div key={p.id} className="stack" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 10 }}><label className="check"><input type="checkbox" checked={p.active} onChange={(e) => { const n = [...data.promotions]; n[i] = { ...p, active: e.target.checked }; set('promotions', n); }} /> Active</label><Input label="Title" value={p.title} onChange={(e) => { const n = [...data.promotions]; n[i] = { ...p, title: e.target.value }; set('promotions', n); }} /><Input label="Text" value={p.text} onChange={(e) => { const n = [...data.promotions]; n[i] = { ...p, text: e.target.value }; set('promotions', n); }} /></div>)}</div>
        <div className="card card-pad-lg"><h3>Demo fare rates (₹ per km)</h3><div className="grid g2" style={{ gap: 10 }}>{Object.entries(data.fares.perKm).map(([k, val]) => <Input key={k} label={humanize(k)} type="number" step="0.05" value={val} onChange={(e) => set('fares.perKm', { ...data.fares.perKm, [k]: +e.target.value })} />)}</div></div>
        <div className="card card-pad-lg"><h3>Cancellation slabs</h3><table className="table"><tbody>{data.cancellation.slabs.map((s, i) => <tr key={i}><td className="small">{s.label}</td><td style={{ width: 90 }}><input className="input" type="number" value={s.pct} onChange={(e) => { const n = [...data.cancellation.slabs]; n[i] = { ...s, pct: +e.target.value }; set('cancellation.slabs', n); }} aria-label={'Deduction % ' + s.label} /></td></tr>)}</tbody></table><p className="xs muted">{data.cancellation.source}</p></div>
      </div>
      <div className="row"><Button onClick={save}>Save settings</Button><Button variant="outline" onClick={async () => { if (window.confirm('Reset all settings to defaults?')) { setData(await api('/api/admin/settings/reset', { method: 'POST' })); toast('Defaults restored', 'ok'); } }}>Reset to defaults</Button></div>
    </div>
  );
}
