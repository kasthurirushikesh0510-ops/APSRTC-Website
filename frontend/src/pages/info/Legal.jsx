import React from 'react';
import { useTitle } from '../../lib/core.jsx';
import { PageHero } from '../../components/ui.jsx';

export function LegalPage({ kind }) {
  useTitle(kind === 'privacy' ? 'Privacy policy' : 'Terms');
  const privacy = [
    ['Information collected', 'Passenger names, ages, genders and a mobile number/email for ticket bookings; account details when you register; grievance and cargo enquiry text you submit.'],
    ['Sensitive data protection', 'Card CVVs, banking passwords, UPI PINs, Aadhaar numbers or images, SADAREM IDs, disability certificates or medical information are never collected.'],
    ['Data security', 'Passwords are hashed with scrypt; sessions use signed, HTTP-only cookies; administrators see masked mobile numbers unless their role requires full details, and every admin action is written to an audit log.'],
    ['AI assistant privacy', 'If an AI provider is configured for APSRTC Mitra, only the chat message and public knowledge-base context are sent to answer your query.'],
    ['Retention', 'Account, booking and grievance records are retained in accordance with portal operational settings.'],
    ['Contact', 'For questions about privacy or data handling, contact the support desk (see Contact Us).'],
  ];
  const terms = [
    ['Portal terms', 'These terms govern passenger ticket reservations, e-Wallet usage, service tracking, and cargo bookings on the APSRTC Digital Portal.'],
    ['Tickets & boarding', 'Carry a copy of your e-Ticket (SMS/PDF/QR) along with a valid government-issued photo ID during travel.'],
    ['Fares and schedules', 'Fares and service schedules are displayed at the time of booking and are subject to APSRTC operating rules.'],
    ['Payments, wallet and refunds', 'Cancellation refunds follow APSRTC published cancellation slabs. Reservation fees and service charges are non-refundable.'],
    ['Tracking and cargo', 'Service tracking and cargo AWB events reflect scheduled transit and station counter updates.'],
    ['Acceptable use', 'Do not misuse booking, enquiry, or grievance services or submit unlawful content.'],
  ];
  const list = kind === 'privacy' ? privacy : terms;
  return (
    <>
      <PageHero title={kind === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions'} subtitle={kind === 'privacy' ? 'How the APSRTC Digital Portal handles and protects passenger information.' : 'Terms governing online ticket booking, wallet, and logistics services.'} crumbs={[{ label: kind === 'privacy' ? 'Privacy' : 'Terms' }]} />
      <div className="container page-body" style={{ maxWidth: 860 }}>
        <div className="card card-pad-lg stack">{list.map(([h, p]) => <div key={h}><h3>{h}</h3><p className="muted mb0">{p}</p></div>)}<p className="xs muted">Last updated December 2026.</p></div>
      </div>
    </>
  );
}

export default LegalPage;
