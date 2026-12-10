import React, { useEffect, useRef, useState } from 'react';
import { api, useDebounced, useOutside } from '../lib/core.jsx';
import { I } from './ui.jsx';

// ---------- place autocomplete ----------

export function PlaceInput({
  label,
  value,
  onChange,
  placeholder = 'City or bus stop',
  icon = 'from',
  error
}) {
  const [q, setQ] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [list, setList] = useState([]);
  const [hi, setHi] = useState(0);

  const deb = useDebounced(q, 160);
  const ref = useRef(null);

  useOutside(ref, () => setOpen(false));

  useEffect(() => setQ(value || ''), [value]);

  useEffect(() => {
    if (!open) return;

    api('/api/places?limit=8&q=' + encodeURIComponent(deb))
      .then(setList)
      .catch(() => setList([]));
  }, [deb, open]);

  const choose = (p) => {
    onChange(p.name);
    setQ(p.name);
    setOpen(false);
  };

  return (
    <div className="field" ref={ref}>
      {label && <label>{label}</label>}

      <div className="place-input">
        <span className="icon">
          {icon === 'to'
            ? <I.LuMapPin size={17} />
            : <I.LuCircleDot size={17} />}
        </span>

        <input
          className={'input' + (error ? ' invalid' : '')}
          value={q}
          placeholder={placeholder}
          aria-label={label}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            onChange(e.target.value);
            setOpen(true);
            setHi(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHi((h) => Math.min(h + 1, list.length - 1));
            }

            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHi((h) => Math.max(h - 1, 0));
            }

            if (e.key === 'Enter' && open && list[hi]) {
              e.preventDefault();
              choose(list[hi]);
            }

            if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
        />

        {open && list.length > 0 && (
          <div className="suggest" role="listbox">
            {list.map((p, i) => (
              <button
                type="button"
                key={p.name}
                className={i === hi ? 'hi' : ''}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(p);
                }}
              >
                <span className="n">{p.name}</span>

                <span className="c">
                  {p.services.toLocaleString('en-IN')} services/day
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <span className="field-error">{error}</span>
      )}
    </div>
  );
}

// ---------- Route line component ----------

export const RouteLine = ({ from, to }) => (
  <div className="route-line">
    <span>{from}</span>
    <span className="dot" />
    <span className="line" />
    <span className="dot end" />
    <span>{to}</span>
  </div>
);
