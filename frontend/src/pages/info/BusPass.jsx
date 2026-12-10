import React from 'react';
import { useApi, Link, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Badge, Notice, Spinner, PageHero, Accordion } from '../../components/ui.jsx';
import { QR } from '../../components/TicketQR.jsx';

export function BusPassPage() {
  const { t, tx } = useLang();
  useTitle(t('buspass'));
  const { data } = useApi('/api/content/page/buspass');
  if (!data) return <Spinner />;
  return (
    <>
      <PageHero title={tx(data.title)} subtitle={tx(data.subtitle)} crumbs={[{ label: t('buspass') }]} tag={<Badge tone="gold">{t('infoOnlyTag')}</Badge>} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <div className="stack">
          {data.sections.map((s, i) => (
            <div key={i} className="card card-pad-lg row top" style={{ gap: 16 }}>
              <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico">{[I.LuInfo, I.LuIdCard, I.LuQrCode, I.LuBus, I.LuUsers, I.LuCreditCard, I.LuCalendarDays, I.LuSmartphone][i] ? React.createElement([I.LuInfo, I.LuIdCard, I.LuQrCode, I.LuBus, I.LuUsers, I.LuCreditCard, I.LuCalendarDays, I.LuSmartphone][i], { size: 19 }) : null}</span></span>
              <div><h3>{tx(s.h)}</h3><p className="mb0 muted">{tx(s.p)}</p></div>
            </div>
          ))}
          <div className="card card-pad-lg"><h3>{t('faq')}</h3><Accordion items={data.faqs} /></div>
          <p className="xs muted">{t('sourceLabel')} {tx(data.source)}</p>
        </div>
        <aside className="stack summary-box">
          <div className="card card-pad-lg center">
            <div className="kicker">{t('qrConceptTitle')}</div>
            <div style={{ position: 'relative', display: 'inline-block' }}><QR text="APSRTC - DIGITAL PWD BUS PASS - DIVYANGA SHAKTHI" size={150} /></div>
            <div className="demo-tag mt" style={{ marginTop: 10 }}>{t('nonOpIllus')}</div>
            <p className="small muted mt">{tx(data.qrConcept)}</p>
          </div>
          <Notice tone="warn" title={t('officialChannelsTitle')}>{t('officialChannelsNote')}</Notice>
          <div className="card card-pad-lg"><h4>{t('applyOfficially')}</h4><p className="small">{t('applyOfficiallyText')} <a href="https://wa.me/919552300009" target="_blank" rel="noopener noreferrer"><b>9552300009</b></a>.</p><Link to="/women" className="small">{t('lookingForWomen')}</Link></div>
        </aside>
      </div>
    </>
  );
}

export default BusPassPage;
