import React from 'react';
import { I } from './ui.jsx';
import { useLang } from '../lib/i18n.jsx';

// ---------- seat layout ----------
// Seater buses: one grid. Sleeper buses (layout.decks): lower and upper deck side by side, 2+1 berths.
export function SeatMap({ layout, booked = [], selected = [], onToggle, max = 6, ladies = [] }) {
  const { t } = useLang();
  // use the translation when there is one, otherwise the English fallback
  const tr = (key, fallback) => { const v = t(key); return v && v !== key ? v : fallback; };
  const b = new Set(booked);
  const lady = new Set(ladies);
  const berth = !!layout.berth;
  const word = berth ? tr('berth', 'Berth') : tr('seatCol', 'Seat');

  const seatBtn = (n, c) => n == null ? <span key={c} className="seat aisle" /> : (
    <button key={c} type="button"
      className={'seat' + (berth ? ' berth' : '') + (selected.includes(n) ? ' sel' : '') + (lady.has(n) ? ' ladies' : '')}
      disabled={b.has(n)}
      title={lady.has(n) ? `${word} ${n} · ${tr('ladiesSeat', 'reserved for women')}` : `${word} ${n}`}
      aria-label={`${word} ${n}${lady.has(n) ? ' ' + tr('ladiesSeat', 'reserved for women') : ''}${b.has(n) ? ' ' + tr('booked', 'booked') : selected.includes(n) ? ' ' + tr('selected', 'selected') : ' ' + tr('available', 'available')}`}
      onClick={() => { if (selected.includes(n) || selected.length < max) onToggle(n); }}>{n}</button>
  );
  const rowsOf = (rows) => rows.map((row, r) => <div className="seat-row" key={r}>{row.map(seatBtn)}</div>);

  return (
    <div>
      {layout.decks ? (
        <div className="decks">
          {layout.decks.map((d, i) => (
            <div key={d.name} className="deck">
              <div className="deck-name">
                {i === 0 ? tr('lowerDeck', 'Lower deck') : tr('upperDeck', 'Upper deck')} <span className="muted">· {d.from}–{d.to}</span>
              </div>
              <div className="bus-shell">
                <div className="front">
                  {i === 0 ? <><I.LuArmchair size={14} /> {tr('driver', 'Driver')}</> : <>{tr('front', 'Front')}</>}
                </div>
                {rowsOf(d.rows)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bus-shell">
          <div className="front"><I.LuArmchair size={14} /> {tr('driver', 'Driver')}</div>
          {rowsOf(layout.rows)}
        </div>
      )}
      <div className="legend mt">
        <span><i /> {tr('available', 'Available')}</span>
        {ladies.length > 0 && <span><i className="lady" /> {berth ? tr('ladiesBerth', 'Ladies berth') : tr('ladiesSeat', 'Ladies seat')}</span>}
        <span><i className="sel" /> {tr('selected', 'Selected')}</span>
        <span><i className="bk" /> {tr('booked', 'Booked')}</span>
      </div>
    </div>
  );
}

export default SeatMap;
