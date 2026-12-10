import React, { Suspense, lazy } from 'react';
import { useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { Notice, PageHero, Spinner, ChunkErrorBoundary } from '../../components/ui.jsx';

const LazyMitraChat = lazy(() => import('../../components/MitraChat.jsx'));

const HOW_IT_ANSWERS = {
  en: [
    'Bus routes and timings from the timetable dataset ("buses from Guntur to Tirupati").',
    'Ticket status with PNR + mobile, AWB tracking with the AWB number.',
    'An editable knowledge base in three languages (admin dashboard).',
    'An optional AI provider, configured by environment variable and grounded in the same facts.',
  ],
  te: [
    'టైమ్‌టేబుల్ డేటాసెట్ నుండి బస్సు మార్గాలు మరియు సమయాలు ("గుంటూరు నుండి తిరుపతి బస్సులు").',
    'PNR + మొబైల్ నంబర్‌తో టికెట్ స్థితి, AWB నంబర్‌తో కార్గో ట్రాకింగ్.',
    'మూడు భాషలలో మార్చగల సమాచార నిధి (అడ్మిన్ డ్యాష్‌బోర్డ్).',
    'అదే వాస్తవాల ఆధారంగా పనిచేసే ఐచ్ఛిక AI ప్రొవైడర్.',
  ],
  hi: [
    'समय-सारणी डेटासेट से बस मार्ग और समय ("गुंटूर से तिरुपति बसें")।',
    'PNR + मोबाइल से टिकट स्थिति, और AWB नंबर से पार्सल ट्रैकिंग।',
    'तीन भाषाओं में संपादन योग्य ज्ञान-आधार (एडमिन डैशबोर्ड)।',
    'उन्हीं तथ्यों पर आधारित वैकल्पिक AI प्रदाता।',
  ],
};

export function MitraPage() {
  const { lang, t } = useLang();
  useTitle(t('mitra'));
  const bullets = HOW_IT_ANSWERS[lang] || HOW_IT_ANSWERS.en;
  return (
    <>
      <PageHero title={t('mitra')} subtitle={t('mitraSub')} crumbs={[{ label: t('mitra') }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <ChunkErrorBoundary>
          <Suspense fallback={<div className="card" style={{ height: 640, display: 'grid', placeItems: 'center' }}><Spinner /></div>}>
            <LazyMitraChat embedded />
          </Suspense>
        </ChunkErrorBoundary>
        <aside className="stack">
          <div className="card card-pad-lg"><h4>{t('howMitraAnswers')}</h4><ul className="small muted" style={{ paddingLeft: 18, margin: 0 }}>{bullets.map((b) => <li key={b}>{b}</li>)}</ul></div>
          <Notice tone="warn" title={t('guardRails')}>{t('guardRailsText')}</Notice>
          <div className="card card-pad-lg"><h4>{t('voiceTitle')}</h4><p className="small muted mb0">{t('voiceText')}</p></div>
        </aside>
      </div>
    </>
  );
}

export default MitraPage;
