import React from 'react';
import { I } from './ui.jsx';
import { useLang } from '../lib/i18n.jsx';

// ---------- seat layout ----------
export function SeatMap({ layout, booked = [], selected = [], onToggle, max = 6, ladies = [] }) {
  const { t } = useLang();
  const b = new Set(booked);
  const lady = new Set(ladies);
  return (
    <div>
      <div className="bus-shell">
        <div className="front">
          <I.LuArmchair size={14} /> {t('driver')}
        </div>

        {layout.rows.map((row, r) => (
          <div className="seat-row" key={r}>
            {row.map((n, c) => n == null ? <span key={c} className="seat aisle" /> : (
              <button key={c} type="button" className={'seat' + (selected.includes(n) ? ' sel' : '') + (lady.has(n) ? ' ladies' : '')} disabled={b.has(n)}
                title={lady.has(n) ? `${t('seatCol')} ${n} · ${t('ladiesSeat')}` : `${t('seatCol')} ${n}`}
                aria-label={`${t('seatCol')} ${n}${lady.has(n) ? ' ' + t('ladiesSeat') : ''}${b.has(n) ? ' ' + t('booked') : selected.includes(n) ? ' ' + t('selected') : ' ' + t('available')}`}
                onClick={() => { if (selected.includes(n) || selected.length < max) onToggle(n); }}>{n}</button>
            ))}
          </div>
        ))}
      </div>
      <div className="legend mt"><span><i /> {t('available')}</span>{ladies.length > 0 && <span><i className="lady" /> {t('ladiesSeat')}</span>}<span><i className="sel" /> {t('selected')}</span><span><i className="bk" /> {t('booked')}</span></div>
    </div>
  );
}
