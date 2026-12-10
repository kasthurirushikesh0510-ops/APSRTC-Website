import React from 'react';
import { useApi, useTitle } from '../../lib/core.jsx';
import { Badge, PageHero } from '../../components/ui.jsx';

export function AboutPage() {
  useTitle('About');
  const { data: cats } = useApi('/api/content/list/categories');
  const { data: home } = useApi('/api/content/home');
  const net = home?.network;
  return (
    <>
      <PageHero title="About APSRTC" subtitle="The Andhra Pradesh State Road Transport Corporation — passenger, cargo and digital transport services." crumbs={[{ label: 'About' }]} />
      <div className="container page-body stack-lg">
        <div className="grid g2">
          <div className="card card-pad-lg"><h2>APSRTC overview</h2><p>APSRTC is the state road transport undertaking of Andhra Pradesh, headquartered at RTC House, Pandit Nehru Bus Station, Vijayawada. It operates rural, intercity, interstate and city bus services, a cargo and logistics service, and online reservation through apsrtconline.in.</p>
            <dl className="kv"><dt>Founded</dt><dd>11 January 1958</dd><dt>Fleet</dt><dd>11,495 buses (March 2025)</dd><dt>Depots</dt><dd>129 (March 2025)</dd><dt>Bus stations</dt><dd>423 (March 2025)</dd></dl>
            <p className="xs muted mt">Figures as published in public records (Wikipedia, citing APSRTC, March 2025). For reference only.</p></div>
          <div className="card card-pad-lg"><h2>Network connectivity</h2><p>The APSRTC service network overview maps:</p>
            {net && <div className="grid g2" style={{ gap: 12 }}>{[['Daily services', net.services], ['Bus stops', net.stops], ['Corridors / routes', net.routes], ['City services', net.cityServices]].map(([l, v]) => <div key={l} className="card stat" style={{ background: 'var(--bg)' }}><div className="v">{v.toLocaleString('en-IN')}</div><div className="l">{l}</div></div>)}</div>}
            <p className="xs muted mt">{net?.source}</p></div>
        </div>
        <div>
          <div className="section-head"><div><span className="kicker">Bus categories</span><h2>Service categories</h2><p>Categories documented in APSRTC reference material, plus categories found in the timetable dataset. Dataset counts are services per day.</p></div></div>
          <div className="grid g3">{(cats || []).map((c) => (
            <div key={c.id} className="card cat-card">
              <div className="row between"><h3 className="mb0">{c.name}</h3><Badge tone={c.ac ? 'blue' : 'gray'}>{c.ac ? 'AC' : 'Non-AC'}</Badge></div>
              <div className="xs muted">{c.tier} · {c.layout}</div>
              <p className="small muted mb0">{c.description}</p>
              <div className="xs">{c.datasetServices ? <Badge tone="green">{c.datasetServices.toLocaleString('en-IN')} services/day in dataset</Badge> : <Badge tone="gray">Not in imported dataset</Badge>}{c.fromDataset && <> <Badge tone="gold">From dataset</Badge></>}</div>
            </div>
          ))}</div>
        </div>
        <div className="card card-pad-lg"><h2>About APSRTC Digital Portal</h2>
          <p>The APSRTC Digital Portal unifies passenger ticket booking, live service tracking, cargo &amp; parcel logistics, commuter support, and operations administration in a single modern platform.</p>
          <div className="grid g4 mt">{[['Passenger services', 'Booking, ticket status, cancellation, timetable, tracking, wallet, gallery, grievance, passes', 'blue'], ['Smart travel tools', 'Round-trip planner, multilingual APSRTC Mitra, tourism explorer, punctuality insights', 'green'], ['Cargo & logistics', 'Business parcel booking, AWB consignment tracking, shipment reports and cargo enquiries', 'amber'], ['Operations & support', '24x7 helpline (149 / 0866-2570005), role-based depot administration and content management', 'red']].map(([h, p, tone]) => <div key={h} className="card card-pad" style={{ background: 'var(--bg)' }}><Badge tone={tone}>{h}</Badge><p className="small muted mt mb0">{p}</p></div>)}</div>
        </div>
      </div>
    </>
  );
}

export default AboutPage;
