import React from 'react';
import { useApi, Link, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Badge, Notice, Spinner, PageHero, Accordion } from '../../components/ui.jsx';

export function WomenPage() {
  useTitle("Women's travel information");
  const { data } = useApi('/api/content/page/women');
  const { lang } = useLang();
  if (!data) return <Spinner />;
  return (
    <>
      <PageHero title={data.title} subtitle={data.summary} crumbs={[{ label: "Women's Travel Information" }]} tag={<Badge tone="gold">Information only</Badge>} />
      <div className="container page-body stack-lg">
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          {data.categories.map((c, i) => (
            <div key={c.name} className="card cat-card hover-lift">
              <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico"><I.LuBus size={20} /></span></span>
              <div className="xs muted">Category {i + 1}</div>
              <h3 className="mb0">{c.name}</h3>
              <div className="small" style={{ color: 'var(--navy)' }}>{c.te} · {c.hi}</div>
              <div className="small muted">{c.note}</div>
            </div>
          ))}
        </div>
        <div className="grid g2">
          <div className="card card-pad-lg">
            <h3><I.LuIdCard size={18} /> What to show</h3>
            <p>Show your <b>Aadhaar card</b> to the conductor when boarding one of the five categories above, subject to official conditions.</p>
            <p className="small muted">{data.schemeNote}</p>
            <Notice tone="warn" title="Please confirm before travel">{data.advisory}</Notice>
          </div>
          <div className="card card-pad-lg">
            <h3>Frequently asked questions</h3>
            <Accordion items={data.faqs} />
            <p className="small mt">Ask in English, Telugu or Hindi: <Link to="/mitra">APSRTC Mitra</Link></p>
          </div>
        </div>
        <Notice><b>Privacy:</b> this website never asks for Aadhaar numbers or images, performs no Aadhaar OTP verification and does not book free-fare tickets. Looking for the Digital PwD Bus Pass? See <Link to="/bus-pass">Digital Bus Pass Information</Link>.</Notice>
      </div>
    </>
  );
}

export default WomenPage;
