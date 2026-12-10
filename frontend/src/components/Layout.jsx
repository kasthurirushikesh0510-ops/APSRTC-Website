import React, { useEffect, useRef, useState } from 'react';
import { Link, useRouter, useSession, useOutside } from '../lib/core.jsx';
import { useLang, LANGS } from '../lib/i18n.jsx';
import { I } from './ui.jsx';
import { BrandMark } from './Art.jsx';
import { MitraFab } from './MitraFab.jsx';
import { prefetchHandlers } from '../lib/prefetch.js';
import { loaderFor } from '../routes/loaders.js';

export const MORE = [
  { to: '/wallet', k: 'wallet', d: 'Prepaid demo balance for bookings', icon: I.LuWallet },
  { to: '/gallery', k: 'gallery', d: 'Buses, stations, network visuals', icon: I.LuImage },
  { to: '/grievance', k: 'grievance', d: 'Raise and track a complaint', icon: I.LuMessageSquare },
  { to: '/women', k: 'women', d: 'Five eligible bus categories', icon: I.LuHeart },
  { to: '/bus-pass', k: 'buspass', d: 'Digital PwD Bus Pass (Divyanga Shakthi)', icon: I.LuAccessibility },
  { to: '/tourism', k: 'tourism', d: 'Explore Andhra Pradesh by bus', icon: I.LuMountain },
  { to: '/mitra', k: 'mitra', d: 'Assistant in English, Telugu, Hindi', icon: I.LuBot },
  { to: '/help', k: 'help', d: 'FAQs and mobile apps', icon: I.LuLifeBuoy },
  { to: '/contact', k: 'contact', d: 'Helplines and support desks', icon: I.LuPhone },
  { to: '/about', k: 'about', d: 'APSRTC overview and bus categories', icon: I.LuInfo, label: 'About & bus categories' },
];
const PRIMARY = [
  { to: '/', k: 'home' }, { to: '/search', k: 'book' }, { to: '/ticket-status', k: 'status' }, { to: '/cancel', k: 'cancel' },
  { to: '/track', k: 'track' }, { to: '/timetable', k: 'timetable' },
];

function UtilityBar() {
  const { lang, setLang, t } = useLang();
  return (
    <div className="utility">
      <div className="container">
        <span className="proto"><I.LuShieldCheck size={14} /> {t('proto')}</span>
        <span className="grow" />
        <a className="hide-sm" href="tel:149"><I.LuPhone size={12} /> {t('helpline')}: 149 / 0866-2570005</a>
        <Link className="hide-sm" to="/logistics" {...prefetchHandlers(loaderFor('/logistics'))}>{t('logistics')}</Link>
        <Link className="hide-sm" to="/admin" {...prefetchHandlers(loaderFor('/admin'))}>Admin</Link>
        <label className="row" style={{ gap: 6 }}><I.LuLanguages size={14} aria-hidden="true" /><span className="sr-only">Language</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language">{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
        </label>
      </div>
    </div>
  );
}

function Header() {
  const { t } = useLang();
  const { user } = useSession();
  const { path } = useRouter();
  const [more, setMore] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const ref = useRef(null);
  useOutside(ref, () => setMore(false));
  useEffect(() => { setMore(false); setDrawer(false); }, [path]);
  return (
    <header className="header">
      <div className="container">
        <Link to="/" className="brand" aria-label="APSRTC home">
          <BrandMark size={46} />
        </Link>
        <nav className="nav" aria-label="Main">
          {PRIMARY.map((n) => <Link key={n.to} to={n.to} {...prefetchHandlers(loaderFor(n.to))}>{t(n.k)}</Link>)}
          <Link to="/logistics" {...prefetchHandlers(loaderFor('/logistics'))}>{t('logistics')}</Link>
          <div className="dropdown" ref={ref}>
            <button className="nav-link" aria-expanded={more} aria-haspopup="true" onClick={() => setMore(!more)}>{t('more')} <I.LuChevronDown size={15} /></button>
            {more && (
              <div className="dropdown-menu">
                {MORE.map((m) => (
                  <Link key={m.to} to={m.to} {...prefetchHandlers(loaderFor(m.to))}><span className="ico">{m.img ? <img src={m.img} alt="" className="ico-avatar" width={34} height={34} /> : <m.icon size={17} />}</span><span><div className="t">{m.label || t(m.k)}</div><div className="d">{m.d}</div></span></Link>
                ))}
              </div>
            )}
          </div>
          <Link to="/account" className="btn btn-navy btn-sm" style={{ marginLeft: 6, color: '#fff' }} {...prefetchHandlers(loaderFor('/account'))}><I.LuUser size={15} /> {user ? user.name.split(' ')[0] : t('account')}</Link>
        </nav>
        <button className="icon-btn burger" onClick={() => setDrawer(true)} aria-label="Open menu"><I.LuMenu size={20} /></button>
      </div>
      {drawer && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
          <aside className="drawer" aria-label="Menu">
            <div className="row between"><Link to="/" className="brand" aria-label="APSRTC home"><BrandMark size={36} /></Link><button className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close menu"><I.LuX size={18} /></button></div>
            <div className="group-title">Passenger</div>
            {PRIMARY.map((n) => <Link key={n.to} to={n.to}>{t(n.k)}</Link>)}
            <Link to="/account">{t('account')}</Link>
            <div className="group-title">Services & information</div>
            {MORE.map((m) => <Link key={m.to} to={m.to}>{m.img ? <img src={m.img} alt="" className="ico-avatar" width={20} height={20} style={{ width: 20, height: 20 }} /> : <m.icon size={17} />} {m.label || t(m.k)}</Link>)}
            <div className="group-title">Other portals</div>
            <Link to="/logistics"><I.LuPackage size={17} /> {t('logistics')}</Link>
            <Link to="/admin"><I.LuShield size={17} /> Administration</Link>
          </aside>
        </>
      )}
    </header>
  );
}

function Footer() {
  const { t } = useLang();
  return (
    <footer className="footer">
      <div className="container">
        <div className="grid">
          <div>
            <div className="brand" style={{ color: '#fff', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}><BrandMark size={38} onDark /><div className="brand-tag" style={{ color: '#F5C29B' }}>{t('tagline')}</div></div>
            <p className="small mt" style={{ maxWidth: 360 }}>Andhra Pradesh State Road Transport Corporation (APSRTC) — Unified digital platform for online bus ticket booking, live service tracking, cargo &amp; logistics, and passenger support. Official website: <a href="https://www.apsrtconline.in/eticket/" target="_blank" rel="noopener noreferrer" style={{ display: 'inline' }}>apsrtconline.in</a>.</p>
          </div>
          <div><h4>Passenger</h4>{[['/search', 'book'], ['/ticket-status', 'status'], ['/cancel', 'cancel'], ['/track', 'track'], ['/timetable', 'timetable'], ['/wallet', 'wallet']].map(([to, k]) => <Link key={to} to={to}>{t(k)}</Link>)}</div>
          <div><h4>Information</h4>{[['/women', 'women'], ['/bus-pass', 'buspass'], ['/tourism', 'tourism'], ['/gallery', 'gallery'], ['/about', null, 'About APSRTC'], ['/help', 'help']].map(([to, k, l]) => <Link key={to} to={to}>{l || t(k)}</Link>)}</div>
          <div><h4>Support & legal</h4><Link to="/contact">{t('contact')}</Link><Link to="/grievance">{t('grievance')}</Link><Link to="/logistics">{t('logistics')}</Link><Link to="/privacy">Privacy policy</Link><Link to="/terms">Terms &amp; conditions</Link><Link to="/admin">Administration</Link></div>
        </div>
        <div className="legal">
          <span>© 2026 Andhra Pradesh State Road Transport Corporation (APSRTC). Schedule data: community GTFS (ODbL 1.0). Map data © OpenStreetMap contributors.</span>
          <span>Your Journey. Our Responsibility. · 24x7 Helpline: 149 / 0866-2570005</span>
        </div>
      </div>
    </footer>
  );
}

export function PassengerLayout({ children }) {
  return (
    <>
      <a href="#main" className="sr-only">Skip to content</a>
      <UtilityBar />
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <MitraFab />
    </>
  );
}

const LG_NAV = [['/logistics', 'Logistics Home'], ['/logistics/book', 'Business Booking'], ['/logistics/track', 'Track AWB'], ['/logistics/business', 'Business Tracking'], ['/logistics/enquiry', 'Cargo Enquiry'], ['/logistics/help', 'Help and Support']];
export function LogisticsLayout({ children }) {
  const { business } = useSession();
  const [drawer, setDrawer] = useState(false);
  const { path } = useRouter();
  useEffect(() => setDrawer(false), [path]);
  return (
    <>
      <div className="utility"><div className="container"><span className="proto"><I.LuPackage size={14} /> APSRTC Cargo &amp; Parcel Services · Business Logistics Portal</span><span className="grow" /><Link className="hide-sm" to="/">← Passenger portal</Link></div></div>
      <header className="lg-header">
        <div className="container">
          <Link to="/logistics" className="brand"><BrandMark size={34} onDark /><div><div className="brand-name" style={{ color: '#fff' }}><b style={{ color: 'var(--gold)' }}>Logistics</b></div><div className="brand-tag">Cargo &amp; parcel services</div></div></Link>
          <nav className="lg-nav" aria-label="Logistics">
            {LG_NAV.map(([to, l]) => <Link key={to} to={to} className={path === to ? 'active' : ''}>{l}</Link>)}
            {business ? <Link to="/logistics/business" className="btn btn-gold btn-sm" style={{ color: 'var(--navy-900)' }}><I.LuBriefcase size={15} /> {business.loginId}</Link> : <Link to="/logistics/login" className="btn btn-gold btn-sm" style={{ color: 'var(--navy-900)' }}>Business Login</Link>}
          </nav>
          <button className="icon-btn lg-burger" onClick={() => setDrawer(true)} aria-label="Open menu"><I.LuMenu size={20} /></button>
        </div>
      </header>
      {drawer && <><div className="drawer-backdrop" onClick={() => setDrawer(false)} /><aside className="drawer">{LG_NAV.map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}<Link to="/logistics/login">Business Login</Link><Link to="/logistics/forgot">Forgot Password</Link><Link to="/">← Passenger portal</Link></aside></>}
      <main id="main">{children}</main>
      <footer className="footer" style={{ paddingTop: 32 }}><div className="container"><div className="legal" style={{ marginTop: 0, borderTop: 0, paddingTop: 0 }}><span>APSRTC Logistics — Cargo &amp; Parcel Services. Official portal: <a href="https://logistics-new.apsrtconline.in/" target="_blank" rel="noopener noreferrer" style={{ display: 'inline' }}>logistics-new.apsrtconline.in</a></span><Link to="/" style={{ display: 'inline' }}>Passenger portal</Link></div></div></footer>
    </>
  );
}
