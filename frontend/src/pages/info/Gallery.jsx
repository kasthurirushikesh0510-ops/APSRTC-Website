import React, { useState } from 'react';
import { useApi, useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { I, Notice, Spinner, PageHero } from '../../components/ui.jsx';
import { GalleryArt } from '../../components/Art.jsx';

export function GalleryPage() {
  const { t, tx } = useLang();
  useTitle(t('gallery'));
  const { data } = useApi('/api/content/list/gallery');
  const [cat, setCat] = useState('All');
  const [open, setOpen] = useState(null);
  const cats = ['All', ...new Set((data || []).map((g) => g.category))];
  const list = (data || []).filter((g) => cat === 'All' || g.category === cat);
  return (
    <>
      <PageHero title={t('galleryTitle')} subtitle={t('gallerySub')} crumbs={[{ label: t('gallery') }]} />
      <div className="container page-body">
        <Notice className="mb">{t('galleryNotice')}</Notice>
        <div className="chip-row mb">{cats.map((c) => <button key={c} className="chip" style={{ cursor: 'pointer', ...(c === cat ? { background: 'var(--navy)', color: '#fff', borderColor: 'var(--navy)' } : {}) }} onClick={() => setCat(c)}>{tx(c)}</button>)}</div>
        {!data ? <Spinner /> : (
          <div className="gallery-grid">
            {list.map((g) => (
              <button key={g.id} className="gallery-item hover-lift" onClick={() => setOpen(g)} aria-label={tx(g.title)}>
                {g.src ? <img src={g.src} alt={tx(g.title)} loading="lazy" /> : <GalleryArt kind={g.illustration} />}
                <div className="cap"><b style={{ color: 'var(--navy)' }}>{tx(g.title)}</b><div className="xs muted">{tx(g.category)}{g.credit ? ' · ' + tx(g.credit) : g.kind === 'illustration' ? ' · ' + t('illustrationWord') : ''}</div></div>
              </button>
            ))}
          </div>
        )}
      </div>
      {open && (
        <div className="lightbox" onClick={() => setOpen(null)} role="dialog" aria-label={tx(open.title)}>
          <button className="icon-btn close" onClick={() => setOpen(null)} aria-label={t('close')}><I.LuX size={18} /></button>
          <div className="inner" onClick={(e) => e.stopPropagation()}>
            {open.src ? <img src={open.src} alt={tx(open.title)} /> : <div style={{ background: '#fff', borderRadius: 10, overflow: 'hidden', maxWidth: 800 }}><GalleryArt kind={open.illustration} /></div>}
            <div className="cap"><b>{tx(open.title)}</b> · {tx(open.category)}{open.credit ? ' · ' + tx(open.credit) : ''}</div>
          </div>
        </div>
      )}
    </>
  );
}

export default GalleryPage;
