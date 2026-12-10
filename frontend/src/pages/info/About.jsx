import React from 'react';
import { useApi, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { Badge, PageHero } from '../../components/ui.jsx';

export function AboutPage() {
  const { t, tx } = useLang();
  useTitle(t('aboutApsrtc'));
  const { data: cats } = useApi('/api/content/list/categories');
  const { data: home } = useApi('/api/content/home');
  const net = home?.network;
  return (
    <>
      <PageHero title={t('aboutApsrtc')} subtitle={t('aboutSub')} crumbs={[{ label: t('aboutApsrtc') }]} />
      <div className="container page-body stack-lg">
        <div className="grid g2">
          <div className="card card-pad-lg"><h2>{t('apsrtcOverview')}</h2><p>{t('apsrtcOverviewText')}</p>
            <dl className="kv"><dt>{t('founded')}</dt><dd>{t('foundedDate')}</dd><dt>{t('fleet')}</dt><dd>{t('fleetVal')}</dd><dt>{t('depots')}</dt><dd>{t('depotsVal')}</dd><dt>{t('busStations')}</dt><dd>{t('busStationsVal')}</dd></dl>
            <p className="xs muted mt">{t('publicRecRef')}</p></div>
          <div className="card card-pad-lg"><h2>{t('networkConn')}</h2><p>{t('networkConnDesc')}</p>
            {net && <div className="grid g2" style={{ gap: 12 }}>{[[t('dailyServices'), net.services], [t('statStops'), net.stops], [t('corridorsRoutes'), net.routes], [t('cityServices'), net.cityServices]].map(([l, v]) => <div key={l} className="card stat" style={{ background: 'var(--bg)' }}><div className="v">{v.toLocaleString('en-IN')}</div><div className="l">{l}</div></div>)}</div>}
            <p className="xs muted mt">{t('heroSource')}</p></div>
        </div>
        <div>
          <div className="section-head"><div><span className="kicker">{t('busCategories')}</span><h2>{t('serviceCategories')}</h2><p>{t('serviceCatDesc')}</p></div></div>
          <div className="grid g3">{(cats || []).map((c) => (
            <div key={c.id} className="card cat-card">
              <div className="row between"><h3 className="mb0">{tx(c.name)}</h3><Badge tone={c.ac ? 'blue' : 'gray'}>{c.ac ? tx('AC') : tx('Non-AC')}</Badge></div>
              <div className="xs muted">{tx(c.tier)} · {tx(c.layout)}</div>
              <p className="small muted mb0">{tx(c.description)}</p>
              <div className="xs">{c.datasetServices ? <Badge tone="green">{t('servicesPerDay', { n: c.datasetServices.toLocaleString('en-IN') })}</Badge> : <Badge tone="gray">{t('notInDataset')}</Badge>}{c.fromDataset && <> <Badge tone="gold">{t('fromDataset')}</Badge></>}</div>
            </div>
          ))}</div>
        </div>
        <div className="card card-pad-lg"><h2>{t('aboutPortalTitle')}</h2>
          <p>{t('aboutPortalDesc')}</p>
          <div className="grid g4 mt">{[[t('services'), t('moreDescWallet'), 'blue'], [t('mitra'), t('moreDescTourism'), 'green'], [t('cargoKicker'), t('cargoParcelSub'), 'amber'], [t('contactSupportTitle'), t('moreDescContact'), 'red']].map(([h, p, tone]) => <div key={h} className="card card-pad" style={{ background: 'var(--bg)' }}><Badge tone={tone}>{h}</Badge><p className="small muted mt mb0">{p}</p></div>)}</div>
        </div>
      </div>
    </>
  );
}

export default AboutPage;
