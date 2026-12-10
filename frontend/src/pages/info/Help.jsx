import React, { useState } from 'react';
import { useApi, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, ButtonLink, Spinner, PageHero, Accordion } from '../../components/ui.jsx';

export function HelpPage() {
  const { t, tx } = useLang();
  useTitle(t('help'));
  const { data } = useApi('/api/content/list/faqs');
  const [cat, setCat] = useState('All');
  const cats = ['All', ...new Set((data || []).map((f) => f.cat))];
  return (
    <>
      <PageHero title={t('help')} subtitle={t('helpSub')} crumbs={[{ label: t('help') }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <div className="card card-pad-lg">
          <div className="chip-row mb">{cats.map((c) => <button key={c} className="chip" style={{ cursor: 'pointer', ...(c === cat ? { background: 'var(--navy)', color: '#fff' } : {}) }} onClick={() => setCat(c)}>{tx(c)}</button>)}</div>
          {!data ? <Spinner /> : <Accordion items={data.filter((f) => cat === 'All' || f.cat === cat)} />}
        </div>
        <aside className="stack">
          <div className="card card-pad-lg"><h4><I.LuSmartphone size={16} /> {t('mobileAppsTitle')}</h4><p className="small muted">{t('mobileAppDesc')}</p></div>
          <div className="card card-pad-lg"><h4><I.LuHeadset size={16} /> {t('stillNeedHelp')}</h4><p className="small">24x7: <a href="tel:149">149</a> / <a href="tel:08662570005">0866-2570005</a></p><ButtonLink to="/mitra" size="sm" variant="outline">{t('askMitra')}</ButtonLink> <ButtonLink to="/grievance" size="sm" variant="ghost">{t('raiseAGrievance')}</ButtonLink></div>
        </aside>
      </div>
    </>
  );
}

export default HelpPage;
