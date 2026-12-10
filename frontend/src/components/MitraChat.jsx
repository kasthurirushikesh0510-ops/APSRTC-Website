import React, { useEffect, useRef, useState } from 'react';
import { api, Link, useRouter } from '../lib/core.jsx';
import { useLang, LANGS } from '../lib/i18n.jsx';
<<<<<<< HEAD:frontend/src/components/widgets.jsx
import { qrSvgPath } from '../lib/qr.js';
import { I, Badge, StatusBadge } from './ui.jsx';
import { BrandMark } from './Art.jsx';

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

// ---------- seat layout ----------
export function SeatMap({ layout, booked = [], selected = [], onToggle, max = 6, ladies = [] }) {
  const b = new Set(booked);
  const lady = new Set(ladies);
  const word = layout.berth ? 'Berth' : 'Seat';
  const seatBtn = (n, c) => n == null ? <span key={c} className="seat aisle" /> : (
    <button key={c} type="button" className={'seat' + (layout.berth ? ' berth' : '') + (selected.includes(n) ? ' sel' : '') + (lady.has(n) ? ' ladies' : '')} disabled={b.has(n)}
      title={lady.has(n) ? `${word} ${n} · reserved for women` : `${word} ${n}`}
      aria-label={`${word} ${n}${lady.has(n) ? ' reserved for women' : ''}${b.has(n) ? ' booked' : selected.includes(n) ? ' selected' : ' available'}`}
      onClick={() => { if (selected.includes(n) || selected.length < max) onToggle(n); }}>{n}</button>
  );
  const rowsOf = (rows) => rows.map((row, r) => <div className="seat-row" key={r}>{row.map(seatBtn)}</div>);
  return (
    <div>
      {layout.decks ? (
        <div className="decks">
          {layout.decks.map((d, i) => (
            <div key={d.name} className="deck">
              <div className="deck-name">{d.name} <span className="muted">· {d.from}–{d.to}</span></div>
              <div className="bus-shell">
                <div className="front">{i === 0 ? <><I.LuArmchair size={14} /> Driver</> : <>Front</>}</div>
                {rowsOf(d.rows)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bus-shell">
          <div className="front"><I.LuArmchair size={14} /> Driver</div>
          {rowsOf(layout.rows)}
        </div>
      )}
      <div className="legend mt"><span><i /> Available</span>{ladies.length > 0 && <span><i className="lady" /> Ladies {word.toLowerCase()}</span>}<span><i className="sel" /> Selected</span><span><i className="bk" /> Booked</span></div>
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
  const payload =
    `APSRTC-ETICKET|PNR:${b.pnr}|TKT:${b.ticket?.number || '-'}|` +
    b.legs.map((L) =>
      `${L.serviceNumber}@${L.date} ${L.board.time} ${L.board.name}>${L.alight.name} S:${L.seats.join(',')}`
    ).join('|');

  const active = b.passengers.filter(
    (p) => p.status !== 'CANCELLED'
  );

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

      <div className="ticket-demo">
        DEMO ONLY – NOT VALID FOR TRAVEL
      </div>

      <div className="ticket-body">
        <div className="ticket-main">

          <div className="row between wrap mb">
            <StatusBadge status={b.status} />

            <span className="small muted">
              Ticket no.{' '}
              <b className="mono">
                {b.ticket?.number || '—'}
              </b>
            </span>
          </div>

          {b.legs.map((L) => (
            <div className="leg-block" key={L.role}>

              <div className="row between wrap">
                <span className="badge">
                  {L.role === 'return'
                    ? 'Return journey'
                    : 'Onward journey'}
                </span>

                <span className="small muted">
                  {fmtDate(L.date, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                </span>
              </div>

              <div className="timeline mt">
                <div>
                  <div className="t">{L.board.time}</div>
                  <div className="p">{L.board.name}</div>
                </div>

                <div className="mid">
                  {L.typeLabel}
                  <div className="bar" />
                  Service {L.serviceNumber}
                </div>

                <div className="right">
                  <div className="t">{L.alight.time}</div>
                  <div className="p">{L.alight.name}</div>
                </div>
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
          <div className="qr">
            <QR text={payload} />
          </div>

          <div className="xs muted mt">
            QR encodes demo booking data only
          </div>

          <hr className="divider" />

          <div className="xs muted">
            Amount paid (demo)
          </div>

          <div className="price">
            {money(b.fare.total)}
          </div>

          <div className="xs muted">
            {b.payment?.method
              ? `via ${b.payment.method}`
              : ''}

            {b.fare.discountApplied
              ? ' · return discount applied'
              : ''}
          </div>

          <div className="xs muted mt">
            {active.length} active passenger(s)
          </div>

          <div
            className="xs mt"
            style={{ color: 'var(--red)', fontWeight: 700 }}
          >
            Not valid for travel
          </div>
        </div>
      </div>
    </div>
  );
}
=======
import { I } from './ui.jsx';
>>>>>>> e26480fb49b646cd03bdcf5f146efb60b5cb981b:frontend/src/components/MitraChat.jsx

// ---------- APSRTC Mitra assistant ----------

const SPEECH = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN'
};

const GREET = {
  en: 'Namaskaram! I am APSRTC Mitra. Ask me about buses between towns, tickets, cancellations, cargo, bus passes or tourism. (Prototype assistant)',

  te: 'నమస్కారం! నేను APSRTC మిత్ర. పట్టణాల మధ్య బస్సులు, టికెట్లు, రద్దు, కార్గో, బస్ పాస్ లేదా పర్యాటకం గురించి అడగండి. (ప్రోటోటైప్ సహాయకుడు)',

  hi: 'नमस्ते! मैं APSRTC मित्र हूँ। शहरों के बीच बसें, टिकट, रद्दीकरण, कार्गो, बस पास या पर्यटन के बारे में पूछें। (प्रोटोटाइप सहायक)',
};

const GREET_SPEECH = {
  en: 'Namaskaram! I am APSRTC Mitra. Ask me about buses between towns, tickets, cancellations, cargo, bus passes or tourism.',

  te: 'నమస్కారం! నేను ఏపీఎస్‌ఆర్టీసీ మిత్రను. పట్టణాల మధ్య బస్సులు, టికెట్లు, రద్దు, కార్గో, బస్ పాస్ లేదా పర్యాటకం గురించి అడగండి.',

  hi: 'नमस्ते! मैं एपीएसआरटीसी मित्र हूँ। शहरों के बीच बसें, टिकट, रद्दीकरण, कार्गो, बस पास या पर्यटन के बारे में पूछें।',
};

const PH = {
  en: 'Type your question…',
  te: 'మీ ప్రశ్న టైప్ చేయండి…',
  hi: 'अपना प्रश्न लिखें…'
};

const MALE_VOICE_RE = /\b(male|ravi|prabhat|mohan|madhur|hemant|rishi|david|mark|george|daniel|guy|ryan|andrew|brian|christopher|eric|roger|steffan|thomas|oliver|james|alex|fred|aaron|arthur|gordon|liam|martin|nathan|peter|sanjay|valluvar)\b/i;

const FEMALE_VOICE_RE = /\b(female|woman|neerja|heera|swara|kalpana|shruti|chitra|veena|lekha|vani|geeta|priya|neha|kavya|kavitha|ishita|ritu|pooja|simran|shreya|roopa|tanya|suhani|rupali|niharika|ananya|zira|hazel|susan|samantha|karen|moira|tessa|victoria|kate|serena|aria|jenny|ava|emma|sonia|libby|natasha|clara|catherine|martha)\b|google\s*us\s*english|google\s*हिन्दी|google\s*తెలుగు/i;

// ---------- Female voice selection ----------

function pickFemaleVoice(voices, replyLang, locale) {
  if (!Array.isArray(voices) || !voices.length) return null;

  const nonMale = voices.filter(
    (v) => !MALE_VOICE_RE.test(v.name || '')
  );

  const exact = nonMale.filter(
    (v) => (v.lang || '').toLowerCase() === locale.toLowerCase()
  );

  const prefix = nonMale.filter(
    (v) => (v.lang || '').toLowerCase().split(/[-_]/)[0] === replyLang
  );

  return (
    exact.find((v) => FEMALE_VOICE_RE.test(v.name || '')) ||
    prefix.find((v) => FEMALE_VOICE_RE.test(v.name || '')) ||
    null
  );
}

// ---------- Speech text cleaning ----------

function cleanSpeechFallback(rawText, lang = 'en') {
  let s = String(rawText ?? '').trim();

  if (!s) return '';

  s = s.replace(/https?:\/\/\S+|www\.\S+/gi, '');
  s = s.replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, '');

  s = s.replace(
    /\b(?:category not specified|not available|undefined|null|n\/a)\b/gi,
    ''
  );

  s = s.replace(
    /\b(?:from timetable dataset|source timetable dataset|in the dataset|community dataset\s*\(unofficial\))\b/gi,
    ''
  );

  s = s.replace(
    /\((?:unofficial|demo|simulated tracking|prototype[^)]*)\)/gi,
    ''
  );

  s = s.replace(/#\s*(\d+)/g, '$1');

  s = s.replace(
    /→/g,
    {
      en: ' to ',
      te: ' నుండి ',
      hi: ' से '
    }[lang] || ' to '
  );

  s = s.replace(/[•·*_~|"“”]/g, ' ');
  s = s.replace(/;\s*/g, ', ');
  s = s.replace(/\s+[-–—]\s+/g, ', ');
  s = s.replace(/\s*,\s*,+/g, ',');
  s = s.replace(/\s+/g, ' ').trim();

  return s.replace(/^[,.\s]+/, '');
}

// ---------- Detect chatbot response language ----------

function getReplyLanguage(text, preferred) {
  const code = String(preferred || '')
    .toLowerCase()
    .split(/[-_]/)[0];

  if (['en', 'te', 'hi'].includes(code)) {
    return code;
  }

  if (/[\u0C00-\u0C7F]/.test(text)) {
    return 'te';
  }

  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi';
  }

  return 'en';
}

// ---------- Main chatbot component ----------

export function MitraChat({ embedded, onClose, onReady }) {

  const { lang: siteLang, t: tr, tx, tp } = useLang();

  const [lang, setLang] = useState(siteLang);

  useEffect(() => {
    setLang(siteLang);
  }, [siteLang]);

  const [msgs, setMsgs] = useState(() => [{
    role: 'bot',
    text: GREET[siteLang],
    speechText: GREET_SPEECH[siteLang],
    lang: siteLang
  }]);

  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sugg, setSugg] = useState([]);
  const [listening, setListening] = useState(false);
  const [speakOn, setSpeakOn] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  const body = useRef(null);
  const rec = useRef(null);
  const speechJob = useRef(null);
  const speakOnRef = useRef(false);

  const { navigate } = useRouter();

  const SR =
    typeof window !== 'undefined' &&
    (
      window.SpeechRecognition ||
      window.webkitSpeechRecognition
    );

  const canSpeak =
    typeof window !== 'undefined' &&
    (
      'speechSynthesis' in window ||
      'Audio' in window
    );

  useEffect(() => {
    onReady?.();
  }, []);

  useEffect(() => {
    api('/api/mitra/suggestions?lang=' + lang)
      .then(setSugg)
      .catch(() => {});
  }, [lang]);

  useEffect(() => {
    body.current?.scrollTo({
      top: body.current.scrollHeight,
      behavior: 'smooth'
    });
  }, [msgs, busy]);

  // ---------- Stop existing speech ----------

  const stopSpeaking = () => {
    const job = speechJob.current;

    speechJob.current = null;

    if (typeof window !== 'undefined') {
      window.speechSynthesis?.cancel();
    }

    if (job) {
      job.controller?.abort();

      if (job.audio) {
        job.audio.pause();
        job.audio.currentTime = 0;
      }

      if (job.url) {
        URL.revokeObjectURL(job.url);
      }
    }
  };

  useEffect(() => {
    const synth =
      typeof window !== 'undefined'
        ? window.speechSynthesis
        : null;

    if (synth) {
      synth.getVoices();

      const onVoices = () => synth.getVoices();

      synth.addEventListener?.(
        'voiceschanged',
        onVoices
      );

      return () => {
        synth.removeEventListener?.(
          'voiceschanged',
          onVoices
        );

        stopSpeaking();
      };
    }

    return () => {
      stopSpeaking();
    };

  }, []);

  // ---------- Switch chatbot language ----------

  const switchLang = (l) => {
    stopSpeaking();
    setVoiceError('');
    setLang(l);

    setMsgs((m) => [
      ...m,
      {
        role: 'bot',
        text: GREET[l],
        speechText: GREET_SPEECH[l],
        lang: l
      }
    ]);
  };

  // ---------- Multilingual text-to-speech ----------

  const speak = async (t, messageLang, link) => {

    if (!canSpeak || !t) return;

    stopSpeaking();
    setVoiceError('');

    const replyLang = getReplyLanguage(
      t,
      messageLang
    );

    const locale = SPEECH[replyLang];

    const synth = window.speechSynthesis;

    const voices = synth?.getVoices() || [];

    const voice = pickFemaleVoice(
      voices,
      replyLang,
      locale
    );

    const job = {
      controller: null,
      audio: null,
      url: null,
      utterance: null
    };

    speechJob.current = job;

    const errors = {
      en: 'Voice playback is unavailable. Please try again.',

      te: 'వాయిస్ సేవ ప్రస్తుతం అందుబాటులో లేదు. దయచేసి మళ్ళీ ప్రయత్నించండి.',

      hi: 'वॉइस सेवा अभी उपलब्ध नहीं है। कृपया पुनः प्रयास करें।'
    };

    // Use a matching female browser voice when available.
    // Otherwise, use the female cloud voice.

    if (voice && synth) {

      const u = new SpeechSynthesisUtterance(t);

      u.lang = locale;
      u.voice = voice;
      u.rate = 0.95;
      u.pitch = 1;
      u.volume = 1;

      job.utterance = u;

      u.onerror = () => {
        if (speechJob.current === job) {
          setVoiceError(errors[replyLang]);
          speechJob.current = null;
        }
      };

      u.onend = () => {
        if (speechJob.current === job) {
          speechJob.current = null;
        }
      };

      synth.speak(u);

      return;
    }

    // ---------- Cloud speech fallback ----------

    // Avoid sending sensitive booking and tracking
    // information to external speech providers.

    if (
      link?.startsWith('/ticket-status') ||
      link?.startsWith('/logistics/track?') ||
      /\bDM\d{8}\b/i.test(t) ||
      /\p{Nd}{10,}/u.test(t)
    ) {
      setVoiceError(errors[replyLang]);
      speechJob.current = null;
      return;
    }

    const controller = new AbortController();

    job.controller = controller;

    try {

      const result = await api('/api/mitra/tts', {
        method: 'POST',

        body: {
          text: t,
          lang: replyLang
        },

        signal: controller.signal
      });

      if (!result?.audio) {
        throw new Error(
          'Speech service returned no audio'
        );
      }

      const audioBytes = Uint8Array.from(
        atob(result.audio),
        (character) => character.charCodeAt(0)
      );

      const blob = new Blob(
        [audioBytes],
        { type: 'audio/mpeg' }
      );

      if (speechJob.current !== job) return;

      const audioUrl = URL.createObjectURL(blob);

      job.url = audioUrl;

      const audio = new Audio(audioUrl);

      job.audio = audio;

      audio.onended = () => {
        if (speechJob.current === job) {
          URL.revokeObjectURL(audioUrl);
          speechJob.current = null;
        }
      };

      audio.onerror = () => {
        if (speechJob.current === job) {
          stopSpeaking();
          setVoiceError(errors[replyLang]);
        }
      };

      await audio.play();

    } catch (e) {

      if (
        e.name !== 'AbortError' &&
        speechJob.current === job
      ) {

        stopSpeaking();

        setVoiceError(errors[replyLang]);

        console.error(
          'Mitra speech error:',
          e.message
        );
      }
    }
  };

  // ---------- Speaker toggle ----------

  const toggleSpeaker = () => {

    const next = !speakOnRef.current;

    speakOnRef.current = next;

    setSpeakOn(next);

    if (!next) {
      stopSpeaking();
      setVoiceError('');
    }
  };

  // ---------- Send chatbot message ----------

  const send = async (q) => {

    const m = (q ?? text).trim();

    if (!m || busy) return;

    setText('');

    const history = msgs.slice(-6).map((x) => ({
      role: x.role === 'user' ? 'user' : 'assistant',
      text: x.text
    }));

    setMsgs((l) => [
      ...l,
      {
        role: 'user',
        text: m,
        lang
      }
    ]);

    setBusy(true);

    try {

      const r = await api('/api/mitra/chat', {
        method: 'POST',

        body: {
          message: m,
          lang,
          history
        }
      });

      const replyLang = getReplyLanguage(
        r.reply,
        r.locale || r.lang
      );

      const speechText =
        typeof r.speechText === 'string' &&
        r.speechText.trim()
          ? r.speechText.trim()
          : cleanSpeechFallback(r.reply, replyLang);

      setMsgs((l) => [
        ...l,
        {
          role: 'bot',
          text: r.reply,
          speechText,
          link: r.link,
          cards: r.cards,
          source: r.source,
          lang: replyLang
        }
      ]);

      if (speakOnRef.current) {
        speak(
          speechText,
          replyLang,
          r.link
        );
      }

    } catch (e) {

      const errLang = getReplyLanguage(e.message);

      setMsgs((l) => [
        ...l,
        {
          role: 'bot',
          text: e.message,
          speechText: cleanSpeechFallback(
            e.message,
            errLang
          ),
          lang: errLang
        }
      ]);

    } finally {
      setBusy(false);
    }
  };

  // ---------- Microphone functionality ----------

  const toggleMic = () => {

    if (!SR) return;

    if (listening) {
      rec.current?.stop();
      return;
    }

    const r = new SR();

    rec.current = r;

    r.lang = SPEECH[lang];
    r.interimResults = true;
    r.maxAlternatives = 1;

    r.onresult = (e) => {

      const t = Array.from(e.results)
        .map((x) => x[0].transcript)
        .join('');

      setText(t);

      if (
        e.results[e.results.length - 1].isFinal
      ) {
        r.stop();
        send(t);
      }
    };

    r.onend = () => setListening(false);

    r.onerror = () => setListening(false);

    setListening(true);

    try {
      r.start();
    } catch (e) {
      setListening(false);
      console.error(e);
    }
  };

  // ---------- Translated source labels ----------

  const srcLabel = {
    data: tr('srcTimetable'),
    faq: tr('srcFaq'),
    ai: tr('srcAi'),
    fallback: ''
  };

  // ---------- Chatbot user interface ----------

  return (
    <div
      className={embedded ? 'card' : 'mitra-panel'}

      onKeyDown={
        !embedded && onClose
          ? (e) => {
              if (e.key === 'Escape') onClose();
            }
          : undefined
      }

      style={
        embedded
          ? {
              display: 'flex',
              flexDirection: 'column',
              height: 640,
              overflow: 'hidden'
            }
          : undefined
      }
    >

      {/* Chatbot header */}

      <div className="mitra-head">

        <div className="av">
          <img src="/mitra-logo.webp" alt="" width={42} height={42} className="mitra-avatar" />
        </div>

        <div className="grow">

          <div className="t">
            {tr('mitra')}
          </div>

          <div className="s">
            {tr('mitraSubtitle')}
          </div>

        </div>

        {canSpeak && (

          <button
            className="icon-btn"

            style={{
              background: 'transparent',
              color: '#fff',
              borderColor: 'rgba(255,255,255,.3)'
            }}

            onClick={toggleSpeaker}

            aria-label={
              speakOn
                ? tr('voiceRepliesOnAria')
                : tr('voiceRepliesOffAria')
            }

            aria-pressed={speakOn}

            title={tr('readRepliesTitle')}
          >

            {speakOn
              ? <I.LuVolume2 size={18} />
              : <I.LuVolumeX size={18} />}

          </button>

        )}

        {onClose && (

          <button
            className="icon-btn"

            style={{
              background: 'transparent',
              color: '#fff',
              borderColor: 'rgba(255,255,255,.3)'
            }}

            onClick={onClose}

            aria-label={tr('closeAssistantAria')}
          >

            <I.LuX size={18} />

          </button>

        )}

      </div>

      {/* Language selector */}

      <div
        className="mitra-lang"
        role="group"
        aria-label={tr('assistantLangAria')}
      >

        {LANGS.map((l) => (

          <button
            key={l.code}

            className={
              lang === l.code ? 'on' : ''
            }

            onClick={() => switchLang(l.code)}
          >

            {l.label}

          </button>

        ))}

      </div>

      {/* Voice error message */}

      {voiceError && (

        <div
          role="status"

          style={{
            padding: '8px 12px',
            fontSize: 13,
            color: 'var(--red, #b91c1c)'
          }}
        >

          {voiceError}

        </div>

      )}

      {/* Chat messages */}

      <div
        className="mitra-body"
        ref={body}
        aria-live="polite"
      >

        {msgs.map((m, i) => (

          <div
            key={i}

            className={'msg ' + m.role}

            lang={SPEECH[m.lang]}
          >

            {m.text}

            {/* Bus service cards */}

            {m.cards?.length > 0 && (

              <div className="cards">

                {m.cards.map((c) => (

                  <Link
                    key={c.serviceId}

                    to={`/track?service=${encodeURIComponent(c.serviceId)}`}

                    onClick={() =>
                      !embedded && onClose?.()
                    }
                  >

                    <span>

                      <b>
                        {c.depart}
                        {c.arrive
                          ? `–${c.arrive}`
                          : ''}
                      </b>

                      {c.type
                        ? ` · ${tx(c.type)}`
                        : ''}

                      {' '}#{c.number}

                    </span>

                    <span>

                      {tp(c.board)}

                      {c.alight
                        ? ` → ${tp(c.alight)}`
                        : ' →'}

                    </span>

                  </Link>

                ))}

              </div>

            )}

            {/* Bot message actions */}

            {m.role === 'bot' && (

              <div className="meta">

                {m.source && srcLabel[m.source] && (

                  <span>
                    {srcLabel[m.source]}
                  </span>

                )}

                {m.link && (

                  <button
                    onClick={() => {

                      navigate(m.link);

                      if (!embedded) {
                        onClose?.();
                      }

                    }}
                  >

                    {tr('openPage')}

                    <I.LuArrowRight size={12} />

                  </button>

                )}

                {canSpeak && (

                  <button

                    onClick={() =>
                      speak(
                        m.speechText ||
                          cleanSpeechFallback(
                            m.text,
                            m.lang
                          ),

                        m.lang,

                        m.link
                      )
                    }

                    aria-label={tr('readAloud')}

                    title={tr('readAloud')}
                  >

                    <I.LuVolume2 size={13} />

                  </button>

                )}

              </div>

            )}

          </div>

        ))}

        {/* Typing indicator */}

        {busy && (

          <div
            className="msg bot typing"

            aria-label={tr('mitraTypingAria')}
          >

            <i />
            <i />
            <i />

          </div>

        )}

      </div>

      {/* Suggested questions */}

      <div className="mitra-sugg">

        {sugg.map((s) => (

          <button
            key={s}
            onClick={() => send(s)}
          >

            {s}

          </button>

        ))}

      </div>

      {/* Chat input */}

      <form
        className="mitra-input"

        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >

        {SR ? (

          <button
            type="button"

            className={
              'mic' + (listening ? ' on' : '')
            }

            onClick={toggleMic}

            aria-label={
              listening
                ? tr('stopListeningAria')
                : tr('speakQuestionAria')
            }

            title={`${tr('voiceInputLabel')} (${SPEECH[lang]})`}
          >

            {listening
              ? <I.LuMicOff size={18} />
              : <I.LuMic size={18} />}

          </button>

        ) : null}

        <input
          className="input"

          value={text}

          onChange={(e) => setText(e.target.value)}

          placeholder={
            listening ? '…' : PH[lang]
          }

          aria-label={tr('messageLabel')}

          maxLength={500}
        />

        <button
          className="send"

          aria-label={tr('send')}

          disabled={busy}
        >

          <I.LuSend size={18} />

        </button>

      </form>

    </div>
  );
}

export default MitraChat;