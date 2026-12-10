import React, { useEffect, useState } from 'react';
import { api } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';

export function DemoSamples({ onPick }) {
  const { t, tx } = useLang();
  const [s, setS] = useState(null);
  useEffect(() => { api('/api/demo/showcase').then(setS).catch(() => {}); }, []);
  if (!s) return null;
  return (
    <div className="xs muted">
      <div className="bold" style={{ marginBottom: 4 }}>{t('demoSamplesMobile', { m: s.mobile })}</div>
      <div className="chip-row">{[['confirmed', 'Confirmed'], ['waitlist', 'Waitlist'], ['cancelled', 'Cancelled'], ['partial', 'Partially cancelled'], ['failed', 'Failed']].filter(([k]) => s[k]).map(([k, l]) => <button key={k} type="button" className="chip" style={{ cursor: 'pointer' }} onClick={() => onPick({ pnr: s[k], mobile: s.mobile })}>{tx(l)}</button>)}</div>
    </div>
  );
}
