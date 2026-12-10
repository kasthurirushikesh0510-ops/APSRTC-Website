export const loadBooking = () => import('../pages/passenger/Booking.jsx');
export const loadAccount = () => import('../pages/passenger/Account.jsx');
export const loadLogistics = () => import('../pages/logistics/Logistics.jsx');
export const loadAdmin = () => import('../pages/admin/Admin.jsx');

export const loadTicketStatus = () => import('../pages/services/TicketStatus.jsx');
export const loadCancel = () => import('../pages/services/Cancel.jsx');
export const loadTrack = () => import('../pages/services/Track.jsx');
export const loadTimetable = () => import('../pages/services/Timetable.jsx');

export const loadGallery = () => import('../pages/info/Gallery.jsx');
export const loadWallet = () => import('../pages/info/Wallet.jsx');
export const loadGrievance = () => import('../pages/info/Grievance.jsx');
export const loadWomen = () => import('../pages/info/Women.jsx');
export const loadBusPass = () => import('../pages/info/BusPass.jsx');
export const loadTourism = () => import('../pages/info/Tourism.jsx');
export const loadMitra = () => import('../pages/info/Mitra.jsx');
export const loadHelp = () => import('../pages/info/Help.jsx');
export const loadContact = () => import('../pages/info/Contact.jsx');
export const loadAbout = () => import('../pages/info/About.jsx');
export const loadLegal = () => import('../pages/info/Legal.jsx');

const ROUTE_LOADERS = {
  '/search': loadBooking,
  '/ticket-status': loadTicketStatus,
  '/cancel': loadCancel,
  '/track': loadTrack,
  '/timetable': loadTimetable,
  '/gallery': loadGallery,
  '/wallet': loadWallet,
  '/grievance': loadGrievance,
  '/women': loadWomen,
  '/bus-pass': loadBusPass,
  '/tourism': loadTourism,
  '/mitra': loadMitra,
  '/help': loadHelp,
  '/contact': loadContact,
  '/about': loadAbout,
  '/privacy': loadLegal,
  '/terms': loadLegal,
  '/account': loadAccount,
  '/logistics': loadLogistics,
  '/admin': loadAdmin,
};

export function loaderFor(to) {
  const path = String(to || '').split('?')[0];
  if (ROUTE_LOADERS[path]) return ROUTE_LOADERS[path];
  if (path.startsWith('/tourism/')) return loadTourism;
  if (path.startsWith('/logistics/')) return loadLogistics;
  if (path.startsWith('/admin/')) return loadAdmin;
  return null;
}
