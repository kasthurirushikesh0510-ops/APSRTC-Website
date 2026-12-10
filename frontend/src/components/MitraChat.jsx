import React, { useEffect, useRef, useState } from 'react';
import { api, Link, useRouter } from '../lib/core.jsx';
import { useLang, LANGS } from '../lib/i18n.jsx';
import { I } from './ui.jsx';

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

const PH = {
  en: 'Type your question…',
  te: 'మీ ప్రశ్న టైప్ చేయండి…',
  hi: 'अपना प्रश्न लिखें…'
};

// Detect the language of each chatbot response.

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
  useEffect(() => { setLang(siteLang); }, [siteLang]);

  const [msgs, setMsgs] = useState(() => [{
    role: 'bot',
    text: GREET[siteLang],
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

  // Stop existing browser or cloud speech.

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
    window.speechSynthesis?.getVoices();

    return () => {
      stopSpeaking();
    };
  }, []);

  // Switch chatbot language.

  const switchLang = (l) => {
    stopSpeaking();
    setVoiceError('');
    setLang(l);

    setMsgs((m) => [
      ...m,
      {
        role: 'bot',
        text: GREET[l],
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

    const voice =
      voices.find(
        (v) =>
          v.lang.toLowerCase() === locale.toLowerCase()
      ) ||
      voices.find(
        (v) =>
          v.lang.toLowerCase().split('-')[0] === replyLang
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

    // Use a matching browser voice.
    // Never fall back to an incorrect English voice.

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

    // Cloud speech fallback.
    // Requires the backend TTS endpoint.

    // Avoid sending sensitive ticket and tracking
    // responses to an external speech provider.

    if (
      link?.startsWith('/ticket-status') ||
      link?.startsWith('/logistics/track?')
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
  throw new Error('Speech service returned no audio');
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

      // Get the response language from the backend.

      const replyLang = getReplyLanguage(
        r.reply,
        r.locale || r.lang
      );

      setMsgs((l) => [
        ...l,
        {
          role: 'bot',
          text: r.reply,
          link: r.link,
          cards: r.cards,
          source: r.source,
          lang: replyLang
        }
      ]);

      if (speakOnRef.current) {
        speak(r.reply, replyLang, r.link);
      }

    } catch (e) {
      setMsgs((l) => [
        ...l,
        {
          role: 'bot',
          text: e.message,
          lang: getReplyLanguage(e.message)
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
      onKeyDown={!embedded && onClose ? (e) => { if (e.key === 'Escape') onClose(); } : undefined}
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

      <div className="mitra-head">

        <div className="av">
          <I.LuBot size={22} />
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

      <div
        className="mitra-lang"
        role="group"
        aria-label={tr('assistantLangAria')}
      >
        {LANGS.map((l) => (
          <button
            key={l.code}
            className={lang === l.code ? 'on' : ''}
            onClick={() => switchLang(l.code)}
          >
            {l.label}
          </button>
        ))}
      </div>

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
                      <b>{c.depart}</b>
                      {' '}{tx(c.type)} #{c.number}
                    </span>

                    <span>
                      {tp(c.board)} →
                    </span>
                  </Link>
                ))}

              </div>
            )}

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
                        speak(m.text, m.lang, m.link)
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

        {busy && (
          <div
            className="msg bot typing"
            aria-label={tr('mitraTypingAria')}
          >
            <i /><i /><i />
          </div>
        )}

      </div>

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
