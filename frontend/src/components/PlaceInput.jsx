import React, { useEffect, useRef, useState } from 'react';
import { api, useDebounced, useOutside } from '../lib/core.jsx';
import { useLang } from '../lib/i18n.jsx';
import { I } from './ui.jsx';

// ---------- place autocomplete ----------

export function PlaceInput({
  label,
  value,
  onChange,
  placeholder,
  icon = 'from',
  error
}) {
  const { lang, t, tp, toSearchQuery } = useLang();
  const resolvedPh = placeholder || t('placePlaceholder');
  const [q, setQ] = useState(() => (value ? tp(value) : ''));
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState([]);
  const [hi, setHi] = useState(0);

  const deb = useDebounced(q, 160);
  const ref = useRef(null);

  useOutside(ref, () => {
    setOpen(false);
    setFocused(false);
  });

  useEffect(() => {
    if (!focused) setQ(value ? tp(value) : '');
  }, [value, lang, focused]);

  useEffect(() => {
    if (!open) return;

    const apiQuery = toSearchQuery(deb);
    api('/api/places?limit=8&q=' + encodeURIComponent(apiQuery))
      .then(setList)
      .catch(() => setList([]));
  }, [deb, open, toSearchQuery]);

  const choose = (p) => {
    onChange(p.name);
    setQ(tp(p.name));
    setOpen(false);
    setFocused(false);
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
          placeholder={resolvedPh}
          aria-label={label}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          onFocus={() => {
            setFocused(true);
            setOpen(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          onChange={(e) => {
            const v = e.target.value;
            setQ(v);
            onChange(toSearchQuery(v));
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
                <span className="n">{tp(p.name)}</span>

                <span className="c">
                  {t('servicesPerDay', { n: p.services.toLocaleString('en-IN') })}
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

export const RouteLine = ({ from, to }) => {
  const { tp } = useLang();
  return (
    <div className="route-line">
      <span>{tp(from)}</span>
      <span className="dot" />
      <span className="line" />
      <span className="dot end" />
      <span>{tp(to)}</span>
    </div>
  );
};
