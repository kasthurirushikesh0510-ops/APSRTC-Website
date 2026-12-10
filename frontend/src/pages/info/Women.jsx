import React from 'react';
import { useApi, Link, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Badge, Notice, Spinner, PageHero, Accordion } from '../../components/ui.jsx';

export function WomenPage() {
  const { data } = useApi('/api/content/page/women');
  const { t, tx } = useLang();
  useTitle(t('women'));
  if (!data) return <Spinner />;
  return (
    <>
      <PageHero title={tx(data.title)} subtitle={tx(data.summary)} crumbs={[{ label: t('women') }]} tag={<Badge tone="gold">{t('infoOnlyTag')}</Badge>} />
      <div className="container page-body stack-lg">
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          {data.categories.map((c, i) => (
            <div key={c.name} className="card cat-card hover-lift">
              <span className="tile" style={{ padding: 0, border: 0 }}><span className="ico"><I.LuBus size={20} /></span></span>
              <div className="xs muted">{t('categoryN', { n: i + 1 })}</div>
              <h3 className="mb0">{tx(c.name)}</h3>
              <div className="small" style={{ color: 'var(--navy)' }}>{c.te} · {c.hi}</div>
              <div className="small muted">{tx(c.note)}</div>
            </div>
          ))}
        </div>
        <div className="grid g2">
          <div className="card card-pad-lg">
            <h3><I.LuIdCard size={18} /> {t('whatToShow')}</h3>
            <p>{t('whatToShowDesc')}</p>
            <p className="small muted">{tx(data.schemeNote)}</p>
            <Notice tone="warn" title={t('confirmBeforeTravel')}>{tx(data.advisory)}</Notice>
          </div>
          <div className="card card-pad-lg">
            <h3>{t('faq')}</h3>
            <Accordion items={data.faqs} />
            <p className="small mt">{t('askInThreeLangs')} <Link to="/mitra">{t('mitra')}</Link></p>
          </div>
        </div>
        <Notice>{t('womenPrivacyNotice')} <Link to="/bus-pass">{t('buspass')}</Link>.</Notice>
      </div>
    </>
  );
}

export default WomenPage;
