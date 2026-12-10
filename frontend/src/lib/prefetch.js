export function canPrefetch() {
  if (typeof navigator === 'undefined') return false;
  const c = navigator.connection;
  if (!c) return true;
  if (c.saveData) return false;
  if (c.effectiveType === '2g' || c.effectiveType === 'slow-2g') return false;
  return true;
}

const prefetched = new Set();

export function prefetch(loader) {
  if (!loader || prefetched.has(loader) || !canPrefetch()) return;
  prefetched.add(loader);
  loader().catch(() => { prefetched.delete(loader); });
}

export function prefetchHandlers(loader) {
  const trigger = () => prefetch(loader);
  return { onMouseEnter: trigger, onFocus: trigger, onTouchStart: trigger };
}
