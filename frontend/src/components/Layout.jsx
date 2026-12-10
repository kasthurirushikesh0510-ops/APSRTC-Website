import React, { useEffect, useRef, useState } from 'react';
import { Link, useRouter, useSession, useOutside } from '../lib/core.jsx';
import { useLang, LANGS } from '../lib/i18n.jsx';
import { I } from './ui.jsx';
import { BrandMark } from './Art.jsx';
import { MitraFab } from './MitraFab.jsx';
import { prefetchHandlers } from '../lib/prefetch.js';
import { loaderFor } from '../routes/loaders.js';

export const MORE = [
  { to: '/wallet', k: 'wallet', dk: 'moreDescWallet', icon: I.LuWallet },
  { to: '/gallery', k: 'gallery', dk: 'moreDescGallery', icon: I.LuImage },
  { to: '/grievance', k: 'grievance', dk: 'moreDescGrievance', icon: I.LuMessageSquare },
  { to: '/women', k: 'women', dk: 'moreDescWomen', icon: I.LuHeart },
  { to: '/bus-pass', k: 'buspass', dk: 'moreDescBuspass', icon: I.LuAccessibility },
  { to: '/tourism', k: 'tourism', dk: 'moreDescTourism', icon: I.LuMountain },
  { to: '/mitra', k: 'mitra', dk: 'moreDescMitra', img: '/mitra-logo.webp' },
  { to: '/help', k: 'help', dk: 'moreDescHelp', icon: I.LuLifeBuoy },
  { to: '/contact', k: 'contact', dk: 'moreDescContact', icon: I.LuPhone },
  { to: '/about', k: 'aboutCat', dk: 'moreDescAbout', icon: I.LuInfo },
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
        <Link className="hide-sm" to="/admin" {...prefetchHandlers(loaderFor('/admin'))}>{t('admin')}</Link>
        <label className="row" style={{ gap: 6 }}><I.LuLanguages size={14} aria-hidden="true" /><span className="sr-only">{t('language')}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('language')}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select>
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
        <Link to="/" className="brand" aria-label={t('home')}>
          <BrandMark size={46} />
        </Link>
        <nav className="nav" aria-label={t('mainNavAria')}>
          {PRIMARY.map((n) => <Link key={n.to} to={n.to} {...prefetchHandlers(loaderFor(n.to))}>{t(n.k)}</Link>)}
          <Link to="/logistics" {...prefetchHandlers(loaderFor('/logistics'))}>{t('logistics')}</Link>
          <div className="dropdown" ref={ref}>
            <button className="nav-link" aria-expanded={more} aria-haspopup="true" onClick={() => setMore(!more)}>{t('more')} <I.LuChevronDown size={15} /></button>
            {more && (
              <div className="dropdown-menu">
                {MORE.map((m) => (
                  <Link key={m.to} to={m.to} {...prefetchHandlers(loaderFor(m.to))}><span className="ico">{m.img ? <img src={m.img} alt="" className="ico-avatar" width={34} height={34} /> : <m.icon size={17} />}</span><span><div className="t">{t(m.k)}</div><div className="d">{t(m.dk)}</div></span></Link>
                ))}
              </div>
            )}
          </div>
          <Link to="/account" className="btn btn-navy btn-sm" style={{ marginLeft: 6, color: '#fff' }} {...prefetchHandlers(loaderFor('/account'))}><I.LuUser size={15} /> {user ? user.name.split(' ')[0] : t('account')}</Link>
        </nav>
        <button className="icon-btn burger" onClick={() => setDrawer(true)} aria-label={t('openMenu')}><I.LuMenu size={20} /></button>
      </div>
      {drawer && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawer(false)} />
          <aside className="drawer" aria-label={t('menuAria')}>
            <div className="row between"><Link to="/" className="brand" aria-label={t('home')}><BrandMark size={36} /></Link><button className="icon-btn" onClick={() => setDrawer(false)} aria-label={t('closeMenu')}><I.LuX size={18} /></button></div>
            <div className="group-title">{t('passengerGroup')}</div>
            {PRIMARY.map((n) => <Link key={n.to} to={n.to}>{t(n.k)}</Link>)}
            <Link to="/account">{t('account')}</Link>
            <div className="group-title">{t('servicesInfoGroup')}</div>
            {MORE.map((m) => <Link key={m.to} to={m.to}>{m.img ? <img src={m.img} alt="" className="ico-avatar" width={20} height={20} style={{ width: 20, height: 20 }} /> : <m.icon size={17} />} {t(m.k)}</Link>)}
            <div className="group-title">{t('otherPortalsGroup')}</div>
            <Link to="/logistics"><I.LuPackage size={17} /> {t('logistics')}</Link>
            <Link to="/admin"><I.LuShield size={17} /> {t('administration')}</Link>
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
            <p className="small mt" style={{ maxWidth: 360 }}>{t('footerDesc')} <a href="https://www.apsrtconline.in/eticket/" target="_blank" rel="noopener noreferrer" style={{ display: 'inline' }}>apsrtconline.in</a>.</p>
          </div>
          <div><h4>{t('passengerGroup')}</h4>{[['/search', 'book'], ['/ticket-status', 'status'], ['/cancel', 'cancel'], ['/track', 'track'], ['/timetable', 'timetable'], ['/wallet', 'wallet']].map(([to, k]) => <Link key={to} to={to}>{t(k)}</Link>)}</div>
          <div><h4>{t('infoCol')}</h4>{[['/women', 'women'], ['/bus-pass', 'buspass'], ['/tourism', 'tourism'], ['/gallery', 'gallery'], ['/about', 'aboutApsrtc'], ['/help', 'help']].map(([to, k]) => <Link key={to} to={to}>{t(k)}</Link>)}</div>
          <div><h4>{t('supportLegalCol')}</h4><Link to="/contact">{t('contact')}</Link><Link to="/grievance">{t('grievance')}</Link><Link to="/logistics">{t('logistics')}</Link><Link to="/privacy">{t('privacyPolicy')}</Link><Link to="/terms">{t('termsCond')}</Link><Link to="/admin">{t('administration')}</Link></div>
        </div>
        <div className="legal">
          <span>{t('footerLegalLeft')}</span>
          <span>{t('footerLegalRight')}</span>
        </div>
      </div>
    </footer>
  );
}

export function PassengerLayout({ children }) {
  const { t } = useLang();
  return (
    <>
      <a href="#main" className="sr-only">{t('skipToContent')}</a>
      <UtilityBar />
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <MitraFab />
    </>
  );
}

const LG_NAV = [['/logistics', 'lgHome'], ['/logistics/book', 'lgBook'], ['/logistics/track', 'lgTrack'], ['/logistics/business', 'lgBusiness'], ['/logistics/enquiry', 'lgEnquiry'], ['/logistics/help', 'help']];
export function LogisticsLayout({ children }) {
  const { lang, setLang, t } = useLang();
  const { business } = useSession();
  const [drawer, setDrawer] = useState(false);
  const { path } = useRouter();
  useEffect(() => setDrawer(false), [path]);
  return (
    <>
      <div className="utility"><div className="container"><span className="proto"><I.LuPackage size={14} /> {t('lgProtoBar')}</span><span className="grow" /><Link className="hide-sm" to="/">{t('backToPassenger')}</Link><label className="row" style={{ gap: 6 }}><I.LuLanguages size={14} aria-hidden="true" /><span className="sr-only">{t('language')}</span><select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('language')}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}</select></label></div></div>
      <header className="lg-header">
        <div className="container">
          <Link to="/logistics" className="brand"><BrandMark size={34} onDark /><div><div className="brand-name" style={{ color: '#fff' }}><b style={{ color: 'var(--gold)' }}>{t('logistics')}</b></div><div className="brand-tag">{t('cargoParcelSub')}</div></div></Link>
          <nav className="lg-nav" aria-label={t('logisticsNavAria')}>
            {LG_NAV.map(([to, k]) => <Link key={to} to={to} className={path === to ? 'active' : ''}>{t(k)}</Link>)}
            {business ? <Link to="/logistics/business" className="btn btn-gold btn-sm" style={{ color: 'var(--navy-900)' }}><I.LuBriefcase size={15} /> {business.loginId}</Link> : <Link to="/logistics/login" className="btn btn-gold btn-sm" style={{ color: 'var(--navy-900)' }}>{t('lgBizLogin')}</Link>}
          </nav>
          <button className="icon-btn lg-burger" onClick={() => setDrawer(true)} aria-label={t('openMenu')}><I.LuMenu size={20} /></button>
        </div>
      </header>
      {drawer && <><div className="drawer-backdrop" onClick={() => setDrawer(false)} /><aside className="drawer">{LG_NAV.map(([to, k]) => <Link key={to} to={to}>{t(k)}</Link>)}<Link to="/logistics/login">{t('lgBizLogin')}</Link><Link to="/logistics/forgot">{t('forgotPassword')}</Link><Link to="/">{t('backToPassenger')}</Link></aside></>}
      <main id="main">{children}</main>
      <footer className="footer" style={{ paddingTop: 32 }}><div className="container"><div className="legal" style={{ marginTop: 0, borderTop: 0, paddingTop: 0 }}><span>{t('logistics')} — {t('cargoParcelSub')}. {t('officialPortal')} <a href="https://logistics-new.apsrtconline.in/" target="_blank" rel="noopener noreferrer" style={{ display: 'inline' }}>logistics-new.apsrtconline.in</a></span><Link to="/" style={{ display: 'inline' }}>{t('backToPassenger')}</Link></div></div></footer>
    </>
  );
}
