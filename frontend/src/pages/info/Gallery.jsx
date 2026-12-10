import React, { useState } from 'react';
import { useApi, useTitle } from '../../lib/core.jsx';
import { I, Notice, Spinner, PageHero } from '../../components/ui.jsx';
import { GalleryArt } from '../../components/Art.jsx';

export function GalleryPage() {
  useTitle('Gallery');
  const { data } = useApi('/api/content/list/gallery');
  const [cat, setCat] = useState('All');
  const [open, setOpen] = useState(null);
  const cats = ['All', ...new Set((data || []).map((g) => g.category))];
  const list = (data || []).filter((g) => cat === 'All' || g.category === cat);
  return (
    <>
      <PageHero title="APSRTC Gallery" subtitle="Buses, stations, services and network visualisations." crumbs={[{ label: 'Gallery' }]} />
      <div className="container page-body">
        <Notice className="mb">Network visualisations are from the reclaim.city dataset (ODbL). Other tiles are original illustrations — authorised APSRTC photographs can be uploaded from the admin dashboard.</Notice>
        <div className="chip-row mb">{cats.map((c) => <button key={c} className="chip" style={{ cursor: 'pointer', ...(c === cat ? { background: 'var(--navy)', color: '#fff', borderColor: 'var(--navy)' } : {}) }} onClick={() => setCat(c)}>{c}</button>)}</div>
        {!data ? <Spinner /> : (
          <div className="gallery-grid">
            {list.map((g) => (
              <button key={g.id} className="gallery-item hover-lift" onClick={() => setOpen(g)} aria-label={'Open ' + g.title}>
                {g.src ? <img src={g.src} alt={g.title} loading="lazy" /> : <GalleryArt kind={g.illustration} />}
                <div className="cap"><b style={{ color: 'var(--navy)' }}>{g.title}</b><div className="xs muted">{g.category}{g.credit ? ' · ' + g.credit : g.kind === 'illustration' ? ' · Illustration' : ''}</div></div>
              </button>
            ))}
          </div>
        )}
      </div>
      {open && (
        <div className="lightbox" onClick={() => setOpen(null)} role="dialog" aria-label={open.title}>
          <button className="icon-btn close" onClick={() => setOpen(null)} aria-label="Close"><I.LuX size={18} /></button>
          <div className="inner" onClick={(e) => e.stopPropagation()}>
            {open.src ? <img src={open.src} alt={open.title} /> : <div style={{ background: '#fff', borderRadius: 10, overflow: 'hidden', maxWidth: 800 }}><GalleryArt kind={open.illustration} /></div>}
            <div className="cap"><b>{open.title}</b> · {open.category}{open.credit ? ' · ' + open.credit : ''}</div>
          </div>
        </div>
      )}
    </>
  );
}

export default GalleryPage;
