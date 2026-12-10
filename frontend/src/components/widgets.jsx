import React, { useEffect, useRef, useState } from 'react';
import { api, useDebounced, useOutside, money, fmtDate, Link, useRouter } from '../lib/core.jsx';
import { useLang, LANGS } from '../lib/i18n.jsx';
import { qrSvgPath } from '../lib/qr.js';
import { I, Badge, StatusBadge } from './ui.jsx';
import { BrandMark } from './Art.jsx';

// ---------- place autocomplete (dataset places) ----------
export function PlaceInput({ label, value, onChange, placeholder = 'City or bus stop', icon = 'from', error }) {
  const [q, setQ] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [list, setList] = useState([]);
  const [hi, setHi] = useState(0);
  const deb = useDebounced(q, 160);
  const ref = useRef(null);
  useOutside(ref, () => setOpen(false));
  useEffect(() => setQ(value || ''), [value]);
  useEffect(() => { if (!open) return; api('/api/places?limit=8&q=' + encodeURIComponent(deb)).then(setList).catch(() => setList([])); }, [deb, open]);
  const choose = (p) => { onChange(p.name); setQ(p.name); setOpen(false); };
  return (
    <div className="field" ref={ref}>
      {label && <label>{label}</label>}
      <div className="place-input">
        <span className="icon">{icon === 'to' ? <I.LuMapPin size={17} /> : <I.LuCircleDot size={17} />}</span>
        <input className={'input' + (error ? ' invalid' : '')} value={q} placeholder={placeholder} aria-label={label} autoComplete="off" role="combobox" aria-expanded={open}
          onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); onChange(e.target.value); setOpen(true); setHi(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, list.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
            if (e.key === 'Enter' && open && list[hi]) { e.preventDefault(); choose(list[hi]); }
            if (e.key === 'Escape') setOpen(false);
          }} />
        {open && list.length > 0 && (
          <div className="suggest" role="listbox">
            {list.map((p, i) => (
              <button type="button" key={p.name} className={i === hi ? 'hi' : ''} onMouseDown={(e) => { e.preventDefault(); choose(p); }}>
                <span className="n">{p.name}</span><span className="c">{p.services.toLocaleString('en-IN')} services/day</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}

// ---------- seat layout ----------
export function SeatMap({ layout, booked = [], selected = [], onToggle, max = 6, ladies = [] }) {
  const b = new Set(booked);
  const lady = new Set(ladies);
  return (
    <div>
      <div className="bus-shell">
        <div className="front"><I.LuArmchair size={14} /> Driver</div>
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

// ---------- QR ----------
export function QR({ text, size = 168 }) {
  const { d, view } = qrSvgPath(text);
  return <svg width={size} height={size} viewBox={`0 0 ${view} ${view}`} role="img" aria-label="QR code" shapeRendering="crispEdges" style={{ background: '#fff' }}><path d={d} fill="#4A1C07" /></svg>;
}

// ---------- ticket ----------
export function Ticket({ b }) {
  const payload = `APSRTC-ETICKET|PNR:${b.pnr}|TKT:${b.ticket?.number || '-'}|` + b.legs.map((L) => `${L.serviceNumber}@${L.date} ${L.board.time} ${L.board.name}>${L.alight.name} S:${L.seats.join(',')}`).join('|');
  const active = b.passengers.filter((p) => p.status !== 'CANCELLED');
  return (
    <div className="ticket">
      <div className="watermark">DEMO</div>
      <div className="ticket-head">
        <div className="row" style={{ gap: 12 }}>
          <BrandMark size={36} onDark />
          <div><h2>APSRTC e-Ticket</h2><div className="small" style={{ color: '#FFE0C2' }}>Electronic Reservation · {b.tripType === 'ROUND_TRIP' ? 'Round trip' : 'One way'}</div></div>
        </div>
        <div className="right"><div className="xs" style={{ color: '#FFE0C2' }}>PNR / Booking reference</div><div className="mono bold" style={{ fontSize: 22 }}>{b.pnr}</div></div>
      </div>
      <div className="ticket-demo">DEMO ONLY – NOT VALID FOR TRAVEL</div>
      <div className="ticket-body">
        <div className="ticket-main">
          <div className="row between wrap mb"><StatusBadge status={b.status} /><span className="small muted">Ticket no. <b className="mono">{b.ticket?.number || '—'}</b></span></div>
          {b.legs.map((L) => (
            <div className="leg-block" key={L.role}>
              <div className="row between wrap"><span className="badge">{L.role === 'return' ? 'Return journey' : 'Onward journey'}</span><span className="small muted">{fmtDate(L.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
              <div className="timeline mt">
                <div><div className="t">{L.board.time}</div><div className="p">{L.board.name}</div></div>
                <div className="mid">{L.typeLabel}<div className="bar" />Service {L.serviceNumber}</div>
                <div className="right"><div className="t">{L.alight.time}</div><div className="p">{L.alight.name}</div></div>
              </div>
              <div className="row wrap small mt" style={{ gap: 18 }}>
                <span><span className="muted">Seats</span> <b>{L.seats.map((s, i) => b.passengers[i]?.status === 'CANCELLED' ? null : s + ((L.ladiesSeats || []).includes(s) ? ' ♀' : '')).filter(Boolean).join(', ') || '—'}</b>{(L.ladiesSeats || []).length > 0 && <span className="xs muted"> (♀ ladies seat)</span>}</span>
                <span><span className="muted">Route</span> <b>{L.origin} → {L.destination}</b></span>
                <span><span className="muted">Distance</span> <b>~{L.distanceKm} km</b></span>
              </div>
            </div>
          ))}
          <table className="table" style={{ fontSize: 13.5 }}>
            <thead><tr><th>Passenger</th><th>Age</th><th>Gender</th><th>Seat</th><th>Status</th></tr></thead>
            <tbody>{b.passengers.map((p, i) => <tr key={p.id}><td className="bold">{p.name}{(p.senior ?? p.age >= 60) && <> <Badge tone="gold">Senior citizen</Badge></>}{p.fareType === 'CHILD' && <> <Badge tone="blue">Child fare</Badge></>}</td><td>{p.age}</td><td>{{ F: 'Female', M: 'Male', O: 'Other' }[p.gender]}</td><td className="mono">{b.legs.map((L) => L.seats[i] ? L.seats[i] + ((L.ladiesSeats || []).includes(L.seats[i]) ? ' ♀' : '') : '—').join(' / ')}</td><td><StatusBadge status={p.status} /></td></tr>)}</tbody>
          </table>
          {b.infants?.length > 0 && <div className="small mt"><b>Children under 5 (free, no seat):</b> {b.infants.map((c) => `${c.name} (${c.age})`).join(', ')}</div>}
        </div>
        <div className="ticket-side">
          <div className="qr"><QR text={payload} /></div>
          <div className="xs muted mt">QR encodes demo booking data only</div>
          <hr className="divider" />
          <div className="xs muted">Amount paid (demo)</div>
          <div className="price">{money(b.fare.total)}</div>
          <div className="xs muted">{b.payment?.method ? `via ${b.payment.method}` : ''}{b.fare.discountApplied ? ' · return discount applied' : ''}</div>
          <div className="xs muted mt">{active.length} active passenger(s)</div>
          <div className="xs mt" style={{ color: 'var(--red)', fontWeight: 700 }}>Not valid for travel</div>
        </div>
      </div>
    </div>
  );
}

// ---------- APSRTC Mitra assistant ----------
const SPEECH = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };
const GREET = {
  en: 'Namaskaram! I am APSRTC Mitra. Ask me about buses between towns, tickets, cancellations, cargo, bus passes or tourism. (Prototype assistant)',
  te: 'నమస్కారం! నేను APSRTC మిత్ర. పట్టణాల మధ్య బస్సులు, టికెట్లు, రద్దు, కార్గో, బస్ పాస్ లేదా పర్యాటకం గురించి అడగండి. (ప్రోటోటైప్ సహాయకుడు)',
  hi: 'नमस्ते! मैं APSRTC मित्र हूँ। शहरों के बीच बसें, टिकट, रद्दीकरण, कार्गो, बस पास या पर्यटन के बारे में पूछें। (प्रोटोटाइप सहायक)',
};
const PH = { en: 'Type your question…', te: 'మీ ప్రశ్న టైప్ చేయండి…', hi: 'अपना प्रश्न लिखें…' };

export function MitraChat({ embedded, onClose }) {
  const { lang: siteLang } = useLang();
  const [lang, setLang] = useState(siteLang);
  const [msgs, setMsgs] = useState(() => [{ role: 'bot', text: GREET[siteLang] }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sugg, setSugg] = useState([]);
  const [listening, setListening] = useState(false);
  const [speakOn, setSpeakOn] = useState(false);
  const body = useRef(null), rec = useRef(null);
  const { navigate } = useRouter();
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => { api('/api/mitra/suggestions?lang=' + lang).then(setSugg).catch(() => {}); }, [lang]);
  useEffect(() => { body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy]);
  const switchLang = (l) => { setLang(l); setMsgs((m) => [...m, { role: 'bot', text: GREET[l] }]); };

  const speak = (t) => {
    if (!canSpeak) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = SPEECH[lang];
    const v = speechSynthesis.getVoices().find((x) => x.lang === SPEECH[lang]) || speechSynthesis.getVoices().find((x) => x.lang?.startsWith(lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  };
  const send = async (q) => {
    const m = (q ?? text).trim();
    if (!m || busy) return;
    setText('');
    const history = msgs.slice(-6).map((x) => ({ role: x.role === 'user' ? 'user' : 'assistant', text: x.text }));
    setMsgs((l) => [...l, { role: 'user', text: m }]);
    setBusy(true);
    try {
      const r = await api('/api/mitra/chat', { method: 'POST', body: { message: m, lang, history } });
      setMsgs((l) => [...l, { role: 'bot', text: r.reply, link: r.link, cards: r.cards, source: r.source }]);
      if (speakOn) speak(r.reply);
    } catch (e) {
      setMsgs((l) => [...l, { role: 'bot', text: e.message }]);
    } finally { setBusy(false); }
  };
  const toggleMic = () => {
    if (!SR) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new SR(); rec.current = r;
    r.lang = SPEECH[lang]; r.interimResults = true; r.maxAlternatives = 1;
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(''); setText(t); if (e.results[e.results.length - 1].isFinal) { r.stop(); send(t); } };
    r.onend = () => setListening(false); r.onerror = () => setListening(false);
    setListening(true); r.start();
  };
  const srcLabel = { data: 'From timetable dataset', faq: 'From knowledge base', ai: 'AI provider (grounded)', fallback: '' };

  return (
    <div className={embedded ? 'card' : 'mitra-panel'} style={embedded ? { display: 'flex', flexDirection: 'column', height: 640, overflow: 'hidden' } : undefined}>
      <div className="mitra-head">
        <div className="av"><I.LuBot size={22} /></div>
        <div className="grow"><div className="t">APSRTC Mitra</div><div className="s">Multilingual assistant · prototype</div></div>
        {canSpeak && <button className="icon-btn" style={{ background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,.3)' }} onClick={() => { setSpeakOn(!speakOn); if (speakOn) speechSynthesis.cancel(); }} aria-label={speakOn ? 'Turn off voice replies' : 'Turn on voice replies'} title="Read replies aloud">{speakOn ? <I.LuVolume2 size={18} /> : <I.LuVolumeX size={18} />}</button>}
        {onClose && <button className="icon-btn" style={{ background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,.3)' }} onClick={onClose} aria-label="Close assistant"><I.LuX size={18} /></button>}
      </div>
      <div className="mitra-lang" role="group" aria-label="Assistant language">
        {LANGS.map((l) => <button key={l.code} className={lang === l.code ? 'on' : ''} onClick={() => switchLang(l.code)}>{l.label}</button>)}
      </div>
      <div className="mitra-body" ref={body} aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={'msg ' + m.role}>
            {m.text}
            {m.cards?.length > 0 && <div className="cards">{m.cards.map((c) => <Link key={c.serviceId} to={`/track?service=${encodeURIComponent(c.serviceId)}`} onClick={() => !embedded && onClose?.()}><span><b>{c.depart}</b> {c.type} #{c.number}</span><span>{c.board} →</span></Link>)}</div>}
            {m.role === 'bot' && i > 0 && (
              <div className="meta">
                {m.source && srcLabel[m.source] && <span>{srcLabel[m.source]}</span>}
                {m.link && <button onClick={() => { navigate(m.link); if (!embedded) onClose?.(); }}>Open page <I.LuArrowRight size={12} /></button>}
                {canSpeak && <button onClick={() => speak(m.text)} aria-label="Read aloud"><I.LuVolume2 size={13} /></button>}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="msg bot typing" aria-label="Mitra is typing"><i /><i /><i /></div>}
      </div>
      <div className="mitra-sugg">{sugg.map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}</div>
      <form className="mitra-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {SR ? <button type="button" className={'mic' + (listening ? ' on' : '')} onClick={toggleMic} aria-label={listening ? 'Stop listening' : 'Speak your question'} title={`Voice input (${SPEECH[lang]})`}>{listening ? <I.LuMicOff size={18} /> : <I.LuMic size={18} />}</button> : null}
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={listening ? '…' : PH[lang]} aria-label="Message" maxLength={500} />
        <button className="send" aria-label="Send" disabled={busy}><I.LuSend size={18} /></button>
      </form>
    </div>
  );
}

export function MitraFab() {
  const [open, setOpen] = useState(false);
  const { t } = useLang();
  const { path } = useRouter();
  return (
    <>
      {open && <MitraChat onClose={() => setOpen(false)} />}
      <button className="mitra-fab" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Open APSRTC Mitra assistant">
        <span className="av">{open ? <I.LuX size={20} /> : <I.LuBot size={22} />}</span>{path === '/' && <span className="lbl">{t('askMitra')}</span>}
      </button>
    </>
  );
}

export const RouteLine = ({ from, to }) => (
  <div className="route-line"><span>{from}</span><span className="dot" /><span className="line" /><span className="dot end" /><span>{to}</span></div>
);
export { Badge };
