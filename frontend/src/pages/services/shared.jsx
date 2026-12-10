import React, { useEffect, useState } from 'react';
import { api } from '../../lib/core.jsx';

export function DemoSamples({ onPick }) {
  const [s, setS] = useState(null);
  useEffect(() => { api('/api/demo/showcase').then(setS).catch(() => {}); }, []);
  if (!s) return null;
  return (
    <div className="xs muted">
      <div className="bold" style={{ marginBottom: 4 }}>Demo samples (mobile {s.mobile}):</div>
      <div className="chip-row">{[['confirmed', 'Confirmed'], ['waitlist', 'Waiting list'], ['cancelled', 'Cancelled'], ['partial', 'Partial'], ['failed', 'Failed']].filter(([k]) => s[k]).map(([k, l]) => <button key={k} type="button" className="chip" style={{ cursor: 'pointer' }} onClick={() => onPick({ pnr: s[k], mobile: s.mobile })}>{l}</button>)}</div>
    </div>
  );
}
