import React from 'react';
import { useApi, Link, useTitle } from '../../lib/core.jsx';
import { I, Badge, Notice, Spinner, PageHero, Accordion, DemoTag } from '../../components/ui.jsx';
import { QR } from '../../components/TicketQR.jsx';

export function BusPassPage() {
  useTitle('Digital bus pass information');
  const { data } = useApi('/api/content/page/buspass');
  if (!data) return <Spinner />;
  return (
    <>
      <PageHero title={data.title} subtitle={data.subtitle} crumbs={[{ label: 'Digital Bus Pass Information' }]} tag={<Badge tone="gold">Information only</Badge>} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <div className="stack">
          {data.sections.map((s, i) => (
            <div key={i} className="card card-pad-lg row top" style={{ gap: 16 }}>
              <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico">{[I.LuInfo, I.LuIdCard, I.LuQrCode, I.LuBus, I.LuUsers, I.LuCreditCard, I.LuCalendarDays, I.LuSmartphone][i] ? React.createElement([I.LuInfo, I.LuIdCard, I.LuQrCode, I.LuBus, I.LuUsers, I.LuCreditCard, I.LuCalendarDays, I.LuSmartphone][i], { size: 19 }) : null}</span></span>
              <div><h3>{s.h}</h3><p className="mb0 muted">{s.p}</p></div>
            </div>
          ))}
          <div className="card card-pad-lg"><h3>Frequently asked questions</h3><Accordion items={data.faqs} /></div>
          <p className="xs muted">Source: {data.source}</p>
        </div>
        <aside className="stack summary-box">
          <div className="card card-pad-lg center">
            <div className="kicker">QR verification concept</div>
            <div style={{ position: 'relative', display: 'inline-block' }}><QR text="APSRTC - DIGITAL PWD BUS PASS - DIVYANGA SHAKTHI" size={150} /></div>
            <div className="demo-tag mt" style={{ marginTop: 10 }}>Non-operational illustration</div>
            <p className="small muted mt">{data.qrConcept}</p>
          </div>
          <Notice tone="warn" title="Official application channels">This portal provides scheme information only and does not collect SADAREM IDs, Aadhaar details, certificates, photographs or medical information.</Notice>
          <div className="card card-pad-lg"><h4>Apply officially</h4><p className="small">APSRTC Official Mobile App, or WhatsApp "Mana Mitra" <a href="https://wa.me/919552300009" target="_blank" rel="noopener noreferrer"><b>9552300009</b></a>.</p><Link to="/women" className="small">Looking for women's travel information? →</Link></div>
        </aside>
      </div>
    </>
  );
}

export default BusPassPage;
