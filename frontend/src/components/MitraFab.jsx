import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from '../lib/core.jsx';
import { useLang } from '../lib/i18n.jsx';
import { prefetchHandlers } from '../lib/prefetch.js';
import { I, Spinner, ChunkErrorBoundary } from './ui.jsx';

const loadMitraChat = () => import('./MitraChat.jsx');
const LazyMitraChat = lazy(loadMitraChat);

// ---------- Floating chatbot button ----------

export function MitraFab() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { t } = useLang();
  const { path } = useRouter();

  const fabRef = useRef(null);
  const hostRef = useRef(null);
  const wasOpen = useRef(false);

  const focusPanel = useCallback(() => {
    const target = hostRef.current?.querySelector('.mitra-panel input, .mitra-panel button');
    target?.focus();
  }, []);

  const closePanel = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (open && !wasOpen.current) {
      focusPanel();
    } else if (!open && wasOpen.current) {
      fabRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open, focusPanel]);

  const toggle = () => {
    if (!mounted) setMounted(true);
    setOpen((o) => !o);
  };

  return (
    <>
      {mounted && (
        <div ref={hostRef} hidden={!open} style={open ? undefined : { display: 'none' }}>
          <ChunkErrorBoundary>
            <Suspense fallback={<div className="mitra-panel"><Spinner /></div>}>
              <LazyMitraChat onClose={closePanel} onReady={focusPanel} />
            </Suspense>
          </ChunkErrorBoundary>
        </div>
      )}

      <button
        ref={fabRef}
        className="mitra-fab"
        onClick={toggle}
        {...prefetchHandlers(loadMitraChat)}
        aria-expanded={open}
        aria-label={t('askMitra')}
      >
        <span className="av">
          {open
            ? <I.LuX size={20} />
            : <img src="/mitra-logo.webp" alt="" width={42} height={42} className="mitra-avatar" />}
        </span>

        {path === '/' && (
          <span className="lbl">
            {t('askMitra')}
          </span>
        )}
      </button>
    </>
  );
}
