import React from 'react';
import { I } from './ui.jsx';

// ---------- seat layout ----------
export function SeatMap({ layout, booked = [], selected = [], onToggle, max = 6, ladies = [] }) {
  const b = new Set(booked);
  const lady = new Set(ladies);
  return (
    <div>
      <div className="bus-shell">
        <div className="front">
          <I.LuArmchair size={14} /> Driver
        </div>

        {layout.rows.map((row, r) => (
          <div className="seat-row" key={r}>
            {row.map((n, c) => n == null ? <span key={c} className="seat aisle" /> : (
              <button key={c} type="button" className={'seat' + (selected.includes(n) ? ' sel' : '') + (lady.has(n) ? ' ladies' : '')} disabled={b.has(n)}
                title={lady.has(n) ? `Seat ${n} · reserved for women` : `Seat ${n}`}
                aria-label={`Seat ${n}${lady.has(n) ? ' reserved for women' : ''}${b.has(n) ? ' booked' : selected.includes(n) ? ' selected' : ' available'}`}
                onClick={() => { if (selected.includes(n) || selected.length < max) onToggle(n); }}>{n}</button>
            ))}
          </div>
        ))}
      </div>
      <div className="legend mt"><span><i /> Available</span>{ladies.length > 0 && <span><i className="lady" /> Ladies seat</span>}<span><i className="sel" /> Selected</span><span><i className="bk" /> Booked</span></div>
    </div>
  );
}
