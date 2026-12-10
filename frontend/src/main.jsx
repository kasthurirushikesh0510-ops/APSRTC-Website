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
import { LangProvider } from './lib/i18n.jsx';
import { PassengerLayout, LogisticsLayout } from './components/Layout.jsx';
import { Spinner, Notice, ButtonLink } from './components/ui.jsx';
import Home from './pages/passenger/Home.jsx';

const Booking = () => import('./pages/passenger/Booking.jsx');
const Services = () => import('./pages/passenger/Services.jsx');
const Info = () => import('./pages/passenger/Info.jsx');
const named = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));
const P = {
  Search: named(Booking, 'SearchPage'), Passengers: named(Booking, 'PassengersPage'), Pay: named(Booking, 'PayPage'), Ticket: named(Booking, 'TicketPage'),
  Status: named(Services, 'TicketStatusPage'), Cancel: named(Services, 'CancelPage'), Track: named(Services, 'TrackPage'), Timetable: named(Services, 'TimetablePage'),
  Gallery: named(Info, 'GalleryPage'), Wallet: named(Info, 'WalletPage'), Grievance: named(Info, 'GrievancePage'), Women: named(Info, 'WomenPage'), BusPass: named(Info, 'BusPassPage'),
  Tourism: named(Info, 'TourismPage'), TourismDetail: named(Info, 'TourismDetail'), Mitra: named(Info, 'MitraPage'), Help: named(Info, 'HelpPage'), Contact: named(Info, 'ContactPage'),
  About: named(Info, 'AboutPage'), Legal: named(Info, 'LegalPage'),
  Account: lazy(() => import('./pages/passenger/Account.jsx')),
};
const LG = () => import('./pages/logistics/Logistics.jsx');
const L = { Home: named(LG, 'LgHome'), Login: named(LG, 'LgLogin'), Forgot: named(LG, 'LgForgot'), Book: named(LG, 'LgBook'), Track: named(LG, 'LgTrack'), Business: named(LG, 'LgBusiness'), Enquiry: named(LG, 'LgEnquiry'), Help: named(LG, 'LgHelp') };
const Admin = lazy(() => import('./pages/admin/Admin.jsx'));

const routes = [
  ['/', () => <Home />], ['/search', () => <P.Search />], ['/book/passengers', () => <P.Passengers />], ['/book/pay/:pnr', (p) => <P.Pay pnr={p.pnr} />],
  ['/ticket/:pnr', (p) => <P.Ticket pnr={p.pnr} />], ['/ticket-status', () => <P.Status />], ['/cancel', () => <P.Cancel />], ['/track', () => <P.Track />],
  ['/timetable', () => <P.Timetable />], ['/gallery', () => <P.Gallery />], ['/wallet', () => <P.Wallet />], ['/grievance', () => <P.Grievance />],
  ['/women', () => <P.Women />], ['/bus-pass', () => <P.BusPass />], ['/tourism', () => <P.Tourism />], ['/tourism/:id', (p) => <P.TourismDetail id={p.id} key={p.id} />],
  ['/mitra', () => <P.Mitra />], ['/help', () => <P.Help />], ['/contact', () => <P.Contact />], ['/about', () => <P.About />],
  ['/privacy', () => <P.Legal kind="privacy" />], ['/terms', () => <P.Legal kind="terms" />], ['/account', () => <P.Account />],
];
const lgRoutes = [['/logistics', L.Home], ['/logistics/login', L.Login], ['/logistics/forgot', L.Forgot], ['/logistics/book', L.Book], ['/logistics/track', L.Track], ['/logistics/business', L.Business], ['/logistics/enquiry', L.Enquiry], ['/logistics/help', L.Help]];

class Boundary extends Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(e) { console.error(e); }
  render() { return this.state.err ? <div className="container page-body"><Notice tone="error" title="This page failed to load">{String(this.state.err.message || this.state.err)} <ButtonLink to="/" size="sm" variant="outline">Home</ButtonLink></Notice></div> : this.props.children; }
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
const NotFound = () => <div className="container page-body center"><h1>Page not found</h1><p className="muted">The page you requested could not be found.</p><ButtonLink to="/">Go home</ButtonLink></div>;

createRoot(document.getElementById('root')).render(
  <LangProvider><RouterProvider><SessionProvider><ToastProvider><App /></ToastProvider></SessionProvider></RouterProvider></LangProvider>
);
