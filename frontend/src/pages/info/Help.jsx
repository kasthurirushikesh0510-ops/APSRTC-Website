import React, { useState } from 'react';
import { useApi, useTitle } from '../../lib/core.jsx';
import { I, ButtonLink, Spinner, PageHero, Accordion } from '../../components/ui.jsx';

export function HelpPage() {
  useTitle('Help and support');
  const { data } = useApi('/api/content/list/faqs');
  const [cat, setCat] = useState('All');
  const cats = ['All', ...new Set((data || []).map((f) => f.cat))];
  return (
    <>
      <PageHero title="Help and Support" subtitle="Answers to common questions about booking, payments, cancellations, passes, cargo and more." crumbs={[{ label: 'Help and Support' }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <div className="card card-pad-lg">
          <div className="chip-row mb">{cats.map((c) => <button key={c} className="chip" style={{ cursor: 'pointer', ...(c === cat ? { background: 'var(--navy)', color: '#fff' } : {}) }} onClick={() => setCat(c)}>{c}</button>)}</div>
          {!data ? <Spinner /> : <Accordion items={data.filter((f) => cat === 'All' || f.cat === cat)} />}
        </div>
        <aside className="stack">
          <div className="card card-pad-lg"><h4><I.LuSmartphone size={16} /> Mobile applications</h4><p className="small muted">The official APSRTC app is available on Google Play and the App Store (per the APSRTC FAQ). Search "APSRTC Official" in your app store. Direct links will be added once verified.</p></div>
          <div className="card card-pad-lg"><h4><I.LuHeadset size={16} /> Still need help?</h4><p className="small">24x7: <a href="tel:149">149</a> / <a href="tel:08662570005">0866-2570005</a></p><ButtonLink to="/mitra" size="sm" variant="outline">Ask APSRTC Mitra</ButtonLink> <ButtonLink to="/grievance" size="sm" variant="ghost">Raise a grievance</ButtonLink></div>
        </aside>
      </div>
    </>
  );
}

export default HelpPage;
