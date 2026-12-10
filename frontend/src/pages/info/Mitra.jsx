import React, { Suspense, lazy } from 'react';
import { useTitle } from '../../lib/core.jsx';
import { Notice, PageHero, Spinner, ChunkErrorBoundary } from '../../components/ui.jsx';

const LazyMitraChat = lazy(() => import('../../components/MitraChat.jsx'));

export function MitraPage() {
  useTitle('APSRTC Mitra');
  return (
    <>
      <PageHero title="APSRTC Mitra" subtitle="A multilingual assistant for passenger, cargo and information services — in English, Telugu and Hindi, with voice input where your browser supports it." crumbs={[{ label: 'APSRTC Mitra' }]} />
      <div className="container page-body grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'start' }}>
        <ChunkErrorBoundary>
          <Suspense fallback={<div className="card" style={{ height: 640, display: 'grid', placeItems: 'center' }}><Spinner /></div>}>
            <LazyMitraChat embedded />
          </Suspense>
        </ChunkErrorBoundary>
        <aside className="stack">
          <div className="card card-pad-lg"><h4>How Mitra answers</h4><ul className="small muted" style={{ paddingLeft: 18, margin: 0 }}><li>Bus routes and timings from the timetable dataset ("buses from Guntur to Tirupati").</li><li>Ticket status with PNR + mobile, AWB tracking with the AWB number.</li><li>An editable knowledge base in three languages (admin dashboard).</li><li>An optional AI provider, configured by environment variable and grounded in the same facts.</li></ul></div>
          <Notice tone="warn" title="Guard-rails">Mitra does not invent fares, schedules, official rules, refund amounts or live bus locations. For anything it cannot answer it points to APSRTC customer support (149).</Notice>
          <div className="card card-pad-lg"><h4>Voice</h4><p className="small muted mb0">Tap the microphone to speak (en-IN, te-IN, hi-IN via the browser's speech recognition) and the speaker icon to have replies read aloud.</p></div>
        </aside>
      </div>
    </>
  );
}

export default MitraPage;
