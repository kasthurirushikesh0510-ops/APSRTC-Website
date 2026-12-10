import React, { Suspense, lazy, Component } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import '@fontsource/archivo/latin-700.css';
import '@fontsource/archivo/latin-800.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-500.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/latin-700.css';
import '@fontsource/noto-sans-telugu/telugu-400.css';
import '@fontsource/noto-sans-telugu/telugu-600.css';
import '@fontsource/noto-sans-telugu/telugu-700.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-600.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import 'leaflet/dist/leaflet.css';
import './styles.css';
import { RouterProvider, SessionProvider, ToastProvider, useRouter, match } from './lib/core.jsx';
import { LangProvider, useLang } from './lib/i18n.jsx';
import { PassengerLayout, LogisticsLayout } from './components/Layout.jsx';
import { Spinner, Notice, ButtonLink } from './components/ui.jsx';
import Home from './pages/passenger/Home.jsx';
import {
  loadBooking, loadAccount, loadLogistics, loadAdmin,
  loadTicketStatus, loadCancel, loadTrack, loadTimetable,
  loadGallery, loadWallet, loadGrievance, loadWomen, loadBusPass,
  loadTourism, loadMitra, loadHelp, loadContact, loadAbout, loadLegal,
} from './routes/loaders.js';

const named = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const P = {
  Search: named(loadBooking, 'SearchPage'), Passengers: named(loadBooking, 'PassengersPage'), Pay: named(loadBooking, 'PayPage'), Ticket: named(loadBooking, 'TicketPage'),
  Status: lazy(loadTicketStatus), Cancel: lazy(loadCancel), Track: lazy(loadTrack), Timetable: lazy(loadTimetable),
  Gallery: lazy(loadGallery), Wallet: lazy(loadWallet), Grievance: lazy(loadGrievance), Women: lazy(loadWomen), BusPass: lazy(loadBusPass),
  Tourism: named(loadTourism, 'TourismPage'), TourismDetail: named(loadTourism, 'TourismDetail'), Mitra: lazy(loadMitra), Help: lazy(loadHelp), Contact: lazy(loadContact),
  About: lazy(loadAbout), Legal: lazy(loadLegal),
  Account: lazy(loadAccount),
};
const L = { Home: named(loadLogistics, 'LgHome'), Login: named(loadLogistics, 'LgLogin'), Forgot: named(loadLogistics, 'LgForgot'), Book: named(loadLogistics, 'LgBook'), Track: named(loadLogistics, 'LgTrack'), Business: named(loadLogistics, 'LgBusiness'), Enquiry: named(loadLogistics, 'LgEnquiry'), Help: named(loadLogistics, 'LgHelp') };
const Admin = lazy(loadAdmin);

const routes = [
  ['/', () => <Home />], ['/search', () => <P.Search />], ['/book/passengers', () => <P.Passengers />], ['/book/pay/:pnr', (p) => <P.Pay pnr={p.pnr} />],
  ['/ticket/:pnr', (p) => <P.Ticket pnr={p.pnr} />], ['/ticket-status', () => <P.Status />], ['/cancel', () => <P.Cancel />], ['/track', () => <P.Track />],
  ['/timetable', () => <P.Timetable />], ['/gallery', () => <P.Gallery />], ['/wallet', () => <P.Wallet />], ['/grievance', () => <P.Grievance />],
  ['/women', () => <P.Women />], ['/bus-pass', () => <P.BusPass />], ['/tourism', () => <P.Tourism />], ['/tourism/:id', (p) => <P.TourismDetail id={p.id} key={p.id} />],
  ['/mitra', () => <P.Mitra />], ['/help', () => <P.Help />], ['/contact', () => <P.Contact />], ['/about', () => <P.About />],
  ['/privacy', () => <P.Legal kind="privacy" />], ['/terms', () => <P.Legal kind="terms" />], ['/account', () => <P.Account />],
];
const lgRoutes = [['/logistics', L.Home], ['/logistics/login', L.Login], ['/logistics/forgot', L.Forgot], ['/logistics/book', L.Book], ['/logistics/track', L.Track], ['/logistics/business', L.Business], ['/logistics/enquiry', L.Enquiry], ['/logistics/help', L.Help]];

function BoundaryFallback({ err }) {
  const { t } = useLang();
  return <div className="container page-body"><Notice tone="error" title={t('failedLoadPage')}>{String(err.message || err)} <ButtonLink to="/" size="sm" variant="outline">{t('home')}</ButtonLink></Notice></div>;
}

class Boundary extends Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(e) { console.error(e); }
  render() { return this.state.err ? <BoundaryFallback err={this.state.err} /> : this.props.children; }
}

function App() {
  const { path } = useRouter();
  if (path === '/admin' || path.startsWith('/admin/')) return <Boundary key={path}><Suspense fallback={<Spinner />}><Admin /></Suspense></Boundary>;
  if (path === '/logistics' || path.startsWith('/logistics/')) {
    const r = lgRoutes.find(([p]) => p === path);
    const C = r?.[1];
    return <LogisticsLayout><Boundary key={path}><Suspense fallback={<Spinner />}>{C ? <C /> : <NotFound />}</Suspense></Boundary></LogisticsLayout>;
  }
  let el = null;
  for (const [pat, render] of routes) { const m = match(pat, path); if (m) { el = render(m); break; } }
  return <PassengerLayout><Boundary key={path}><Suspense fallback={<Spinner />}>{el || <NotFound />}</Suspense></Boundary></PassengerLayout>;
}
const NotFound = () => {
  const { t } = useLang();
  return <div className="container page-body center"><h1>{t('notFoundTitle')}</h1><p className="muted">{t('notFoundText')}</p><ButtonLink to="/">{t('goHome')}</ButtonLink></div>;
};

createRoot(document.getElementById('root')).render(
  <LangProvider><RouterProvider><SessionProvider><ToastProvider><App /></ToastProvider></SessionProvider></RouterProvider></LangProvider>
);
