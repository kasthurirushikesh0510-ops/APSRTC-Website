// Original illustrations (no third-party artwork). Swap in authorised photographs via the admin gallery.
import React from 'react';

export const BrandMark = ({ size = 42 }) => (
  <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#B71C2C" />
    <circle cx="32" cy="32" r="17" fill="none" stroke="#fff" strokeWidth="5" />
    <circle cx="32" cy="32" r="5" fill="#F2B705" />
    <path d="M32 15v8M32 41v8M15 32h8M41 32h8" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

export function BusArt({ body = '#FFFFFF', stripe = '#B71C2C', roof = '#183153', glass = '#1F3B5F', label = 'APSRTC 2.0', className, style }) {
  return (
    <svg viewBox="0 0 640 230" className={className} style={style} role="img" aria-label="Illustration of an intercity coach">
      <ellipse cx="320" cy="214" rx="300" ry="10" fill="rgba(0,0,0,.18)" />
      <path d="M38 52 Q40 28 70 26 L560 26 Q600 26 608 60 L618 150 Q620 186 590 188 L56 188 Q30 188 30 160 Z" fill={body} stroke="#D3DAE4" strokeWidth="2" />
      <path d="M40 40 Q46 26 70 26 L560 26 Q590 26 600 44 Z" fill={roof} />
      <rect x="44" y="134" width="568" height="22" fill={stripe} />
      <path d="M44 160 L612 160" stroke={stripe} strokeWidth="5" opacity=".55" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={64 + i * 66} y="54" width="58" height="62" rx="7" fill={glass} />)}
      <path d="M538 54 L586 54 Q600 56 604 72 L610 116 L538 116 Z" fill={glass} />
      <rect x="528" y="60" width="4" height="120" fill="#D3DAE4" />
      <rect x="500" y="122" width="24" height="60" rx="4" fill="none" stroke="#C7D0DC" strokeWidth="2" />
      <rect x="600" y="168" width="16" height="10" rx="3" fill="#F2B705" />
      <text x="80" y="150" fill="#fff" fontFamily="Archivo, sans-serif" fontWeight="800" fontSize="15" letterSpacing="2">{label}</text>
      {[150, 470].map((cx) => (
        <g key={cx}><circle cx={cx} cy="188" r="30" fill="#1B2533" /><circle cx={cx} cy="188" r="15" fill="#9AA6B6" /><circle cx={cx} cy="188" r="5" fill="#1B2533" /></g>
      ))}
    </svg>
  );
}

const PAL = {
  hills: { sky: ['#BFE3F2', '#EAF6FB'], layers: ['#7FB77E', '#4E9A5B', '#2F7D49', '#1F5E37'] },
  cave: { sky: ['#1A1630', '#2A2350'], layers: ['#3A3366', '#2C2752', '#1F1B3D', '#14112A'] },
  canyon: { sky: ['#F6B26B', '#FCE5C8'], layers: ['#D98C4A', '#B9652F', '#8E4A22', '#6D3818'] },
  backwater: { sky: ['#A7DCEB', '#E7F6F9'], layers: ['#5FAF7A', '#3E8F5E', '#2D7A64', '#1E6A73'] },
  temple: { sky: ['#F7C873', '#FFF1D6'], layers: ['#9C7A4D', '#7A5C35', '#5B4426', '#3F2F1A'] },
  coast: { sky: ['#8ECDE8', '#E5F4FB'], layers: ['#6EA97A', '#4C8D63', '#2E89B8', '#1D6E9A'] },
  mist: { sky: ['#D7E3EC', '#F3F7FA'], layers: ['#B9CCD6', '#9DB6C2', '#7E9DAD', '#5F8496'] },
  dam: { sky: ['#9FD3E6', '#EAF6FB'], layers: ['#6FA27C', '#4F8A61', '#3B7552', '#2D5F43'] },
};
const ridge = (y, amp, seed, w = 400) => {
  let d = `M0 ${y}`;
  for (let x = 0; x <= w; x += 25) d += ` L${x} ${y - amp * (0.5 + 0.5 * Math.sin(x / 37 + seed) * Math.cos(x / 23 + seed * 2))}`;
  return d + ` L${w} 250 L0 250 Z`;
};

export function Scene({ type = 'hills', className, style }) {
  const p = PAL[type] || PAL.hills;
  const id = 'sky-' + type;
  return (
    <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className={className} style={style} role="img" aria-label={`Illustration: ${type}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.sky[0]} /><stop offset="1" stopColor={p.sky[1]} /></linearGradient></defs>
      <rect width="400" height="250" fill={`url(#${id})`} />
      {type !== 'cave' && <circle cx="310" cy="62" r="26" fill={type === 'canyon' || type === 'temple' ? '#FFE2A8' : '#FFF6D8'} opacity=".95" />}
      {type === 'cave' ? (
        <g>
          <path d="M0 0 H400 V250 H0 Z" fill="#14112A" />
          <path d="M40 250 Q60 70 200 60 Q340 70 360 250 Z" fill="#2C2752" />
          <path d="M80 250 Q100 110 200 100 Q300 110 320 250 Z" fill="#433C7A" />
          <ellipse cx="160" cy="170" rx="70" ry="50" fill="#2FB88F" opacity=".35" />
          <ellipse cx="250" cy="150" rx="70" ry="55" fill="#5B7BFF" opacity=".35" />
          {[90, 120, 150, 185, 215, 245, 280, 305].map((x, i) => <path key={x} d={`M${x} ${62 + (i % 3) * 8} l8 ${28 + (i % 4) * 10} l8 -${28 + (i % 4) * 10} Z`} fill="#1F1B3D" />)}
          {[130, 200, 270].map((x, i) => <path key={x} d={`M${x - 10} 250 l10 -${40 + i * 12} l10 ${40 + i * 12} Z`} fill="#1F1B3D" />)}
          <g fill="#0B0A18">{[170, 186, 202].map((x) => <rect key={x} x={x} y="212" width="7" height="22" rx="3" />)}</g>
        </g>
      ) : (
        <g>
          <path d={ridge(120, 40, 1)} fill={p.layers[0]} opacity=".75" />
          <path d={ridge(150, 34, 2.4)} fill={p.layers[1]} opacity=".9" />
          {type === 'temple' && (
            <g fill="#5B4426">
              <path d="M170 150 L176 92 L196 92 L202 150 Z" /><path d="M174 104 h24 M176 116 h20 M178 128 h16" stroke="#3F2F1A" strokeWidth="3" />
              <rect x="181" y="80" width="10" height="12" /><circle cx="186" cy="76" r="5" fill="#F2B705" />
              <path d="M140 150 L150 120 L160 150 Z" /><path d="M212 150 L222 120 L232 150 Z" />
            </g>
          )}
          {type === 'canyon' && <path d="M150 250 Q180 180 200 150 Q230 190 250 250 Z" fill="#3E7FA0" />}
          {type === 'dam' && <g><rect x="0" y="150" width="400" height="22" fill="#C9D3DC" /><path d="M0 150 L400 150" stroke="#9AA9B7" strokeWidth="3" />{[40, 100, 160, 220, 280, 340].map((x) => <rect key={x} x={x} y="172" width="22" height="40" fill="#EAF2F8" opacity=".9" />)}</g>}
          <path d={ridge(type === 'dam' ? 215 : 185, 26, 4.2)} fill={p.layers[2]} />
          {(type === 'backwater' || type === 'coast') && <rect x="0" y="195" width="400" height="55" fill={p.layers[3]} />}
          {type === 'coast' && <g><path d="M0 195 Q120 185 220 200 L400 195 L400 205 L0 210 Z" fill="#F1DDB1" /><path d="M20 226 q20 -6 40 0 t40 0 M160 236 q20 -6 40 0 t40 0" stroke="#BFE3F2" strokeWidth="2" fill="none" /></g>}
          {type === 'backwater' && <g>
            {[30, 70, 330, 370].map((x, i) => <g key={x}><path d={`M${x} 200 q${i % 2 ? 6 : -6} -40 0 -78`} stroke="#5C4A2E" strokeWidth="4" fill="none" /><g fill="#2F7D49">{[-30, -10, 10, 30].map((a) => <path key={a} d={`M${x} 122 q${a} -10 ${a * 1.4} 10`} stroke="#2F7D49" strokeWidth="6" fill="none" strokeLinecap="round" />)}</g></g>)}
            <path d="M150 214 h90 l-12 14 h-66 z" fill="#8C5A2B" /><path d="M165 214 q30 -26 60 0" fill="#E9D9B6" />
          </g>}
          {type === 'mist' && <g fill="#fff" opacity=".55"><rect x="0" y="150" width="400" height="16" rx="8" /><rect x="40" y="180" width="320" height="12" rx="6" /></g>}
          {type !== 'backwater' && type !== 'coast' && <path d={ridge(225, 18, 6.1)} fill={p.layers[3]} />}
          {type === 'hills' && <g stroke="#245C35" strokeWidth="2" opacity=".5">{[0, 1, 2, 3].map((i) => <path key={i} d={`M${60 + i * 12} ${200 + i * 8} q70 -18 140 0`} fill="none" />)}</g>}
          {(type === 'hills' || type === 'mist' || type === 'dam') && <g transform="translate(250 222) scale(.13)"><BusShape /></g>}
        </g>
      )}
    </svg>
  );
}
const BusShape = () => (
  <g>
    <rect x="0" y="0" width="300" height="100" rx="18" fill="#fff" />
    <rect x="0" y="62" width="300" height="14" fill="#B71C2C" />
    {[0, 1, 2, 3].map((i) => <rect key={i} x={18 + i * 62} y="14" width="50" height="38" rx="5" fill="#1F3B5F" />)}
    <circle cx="66" cy="100" r="20" fill="#1B2533" /><circle cx="236" cy="100" r="20" fill="#1B2533" />
  </g>
);

export function GalleryArt({ kind }) {
  if (kind?.startsWith('scene-')) return <Scene type={kind.slice(6)} />;
  if (kind === 'bus-red') return <div style={{ background: '#EAF2F8', padding: '28px 18px' }}><BusArt /></div>;
  if (kind === 'bus-green') return <div style={{ background: '#E9F6EE', padding: '28px 18px' }}><BusArt stripe="#15803D" roof="#0F5132" label="GREEN AC · EV" /></div>;
  if (kind === 'bus-navy') return <div style={{ background: '#11243F', padding: '28px 18px' }}><BusArt body="#183153" stripe="#F2B705" roof="#0B1A2E" glass="#3B5A85" label="AC SLEEPER" /></div>;
  const icon = { station: '🚏', facility: '🪑', award: '🏆', event: '🎉' }[kind] || '🚌';
  const bg = { station: '#EEF2F8', facility: '#FDF1F2', award: '#FEF8E1', event: '#ECFDF3' }[kind] || '#EEF2F8';
  return (
    <svg viewBox="0 0 400 240" role="img" aria-label={kind} style={{ background: bg }}>
      <text x="200" y="135" fontSize="80" textAnchor="middle">{icon}</text>
      <text x="200" y="200" fontSize="13" textAnchor="middle" fill="#64748B" fontFamily="Noto Sans, sans-serif">Illustration — replace with an authorised APSRTC photograph</text>
    </svg>
  );
}
