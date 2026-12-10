import React, { useState } from 'react';

export const PALETTE = ['#C9490C', '#B71C2C', '#F2B705', '#E56817', '#6B8E23', '#8E5BA8', '#5A1E05', '#8C6D58'];
const fmt = (v, money) => (money ? '₹' : '') + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 1 });

export function LineChart({ data, x, series, height = 220, money }) {
  const [hover, setHover] = useState(null);
  if (!data?.length) return <div className="empty small">No data</div>;
  const W = 640, H = height, P = { l: 44, r: 12, t: 12, b: 28 };
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => +d[s.key] || 0)));
  const nice = Math.pow(10, Math.floor(Math.log10(max))); const top = Math.ceil(max / nice) * nice;
  const X = (i) => P.l + (i * (W - P.l - P.r)) / Math.max(1, data.length - 1);
  const Y = (v) => H - P.b - (v / top) * (H - P.t - P.b);
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Line chart" onMouseLeave={() => setHover(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={P.l} x2={W - P.r} y1={Y(top * f)} y2={Y(top * f)} stroke="#E2E8F0" /><text x={P.l - 6} y={Y(top * f) + 4} fontSize="10" fill="#64748B" textAnchor="end">{fmt(top * f, false)}</text></g>)}
        {data.map((d, i) => (i % Math.ceil(data.length / 8) === 0 ? <text key={i} x={X(i)} y={H - 8} fontSize="10" fill="#64748B" textAnchor="middle">{x(d)}</text> : null))}
        {series.map((s, si) => {
          const pts = data.map((d, i) => `${X(i)},${Y(+d[s.key] || 0)}`).join(' ');
          return <g key={s.key}>
            {si === 0 && <polygon points={`${X(0)},${Y(0)} ${pts} ${X(data.length - 1)},${Y(0)}`} fill={s.color || PALETTE[si]} opacity=".08" />}
            <polyline points={pts} fill="none" stroke={s.color || PALETTE[si]} strokeWidth="2.5" strokeLinejoin="round" />
          </g>;
        })}
        {data.map((d, i) => <rect key={i} x={X(i) - (W / data.length) / 2} y={P.t} width={W / data.length} height={H - P.t - P.b} fill="transparent" onMouseEnter={() => setHover(i)} />)}
        {hover != null && <line x1={X(hover)} x2={X(hover)} y1={P.t} y2={H - P.b} stroke="#94A3B8" strokeDasharray="3 3" />}
        {hover != null && series.map((s, si) => <circle key={s.key} cx={X(hover)} cy={Y(+data[hover][s.key] || 0)} r="4" fill={s.color || PALETTE[si]} />)}
      </svg>
      {hover != null && <div className="chart-tip" style={{ left: `${(X(hover) / W) * 100}%`, top: 10 }}>{x(data[hover])}: {series.map((s) => `${s.label} ${fmt(data[hover][s.key], s.money)}`).join(' · ')}</div>}
      {series.length > 1 && <div className="chart-legend mt">{series.map((s, i) => <span key={s.key}><i style={{ background: s.color || PALETTE[i] }} />{s.label}</span>)}</div>}
    </div>
  );
}

export function BarChart({ data, label, value, height = 220, color = '#C9490C', money }) {
  if (!data?.length) return <div className="empty small">No data</div>;
  const W = 640, H = height, P = { l: 40, r: 8, t: 10, b: 30 };
  const max = Math.max(1, ...data.map(value));
  const bw = (W - P.l - P.r) / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Bar chart">
      {[0, 0.5, 1].map((f) => <g key={f}><line x1={P.l} x2={W - P.r} y1={H - P.b - f * (H - P.t - P.b)} y2={H - P.b - f * (H - P.t - P.b)} stroke="#E2E8F0" /><text x={P.l - 6} y={H - P.b - f * (H - P.t - P.b) + 4} fontSize="10" fill="#64748B" textAnchor="end">{fmt(max * f)}</text></g>)}
      {data.map((d, i) => {
        const h = (value(d) / max) * (H - P.t - P.b);
        return <g key={i}><rect x={P.l + i * bw + bw * 0.15} y={H - P.b - h} width={bw * 0.7} height={h} rx="3" fill={color}><title>{label(d)}: {fmt(value(d), money)}</title></rect>
          {(data.length <= 12 || i % Math.ceil(data.length / 12) === 0) && <text x={P.l + i * bw + bw / 2} y={H - 10} fontSize="10" fill="#64748B" textAnchor="middle">{label(d)}</text>}</g>;
      })}
    </svg>
  );
}

export function BarList({ data, color = '#C9490C', money, suffix = '' }) {
  if (!data?.length) return <div className="empty small">No data</div>;
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bar-list">
      {data.map((d, i) => (
        <div className="item" key={i}>
          <span title={d.label} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</span>
          <div className="track"><div className="fill" style={{ width: `${(d.value / max) * 100}%`, background: d.color || color }} /></div>
          <span className="right bold">{fmt(d.value, money)}{suffix}</span>
        </div>
      ))}
    </div>
  );
}

export function Donut({ data, size = 170 }) {
  if (!data?.length) return <div className="empty small">No data</div>;
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  let acc = 0;
  const R = 60, C = 2 * Math.PI * R;
  return (
    <div className="row wrap" style={{ gap: 20 }}>
      <svg width={size} height={size} viewBox="0 0 160 160" role="img" aria-label="Donut chart">
        <circle cx="80" cy="80" r={R} fill="none" stroke="#EEF1F5" strokeWidth="22" />
        {data.map((d, i) => {
          const len = (d.value / total) * C;
          const el = <circle key={i} cx="80" cy="80" r={R} fill="none" stroke={d.color || PALETTE[i % PALETTE.length]} strokeWidth="22" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 80 80)"><title>{d.label}: {d.value}</title></circle>;
          acc += len; return el;
        })}
        <text x="80" y="78" textAnchor="middle" fontSize="22" fontWeight="800" fill="#4A1C07" fontFamily="Archivo, sans-serif">{total.toLocaleString('en-IN')}</text>
        <text x="80" y="96" textAnchor="middle" fontSize="10" fill="#64748B">total</text>
      </svg>
      <div className="chart-legend" style={{ flexDirection: 'column', gap: 6 }}>
        {data.map((d, i) => <span key={i}><i style={{ background: d.color || PALETTE[i % PALETTE.length] }} />{d.label} · <b>{d.value}</b></span>)}
      </div>
    </div>
  );
}
