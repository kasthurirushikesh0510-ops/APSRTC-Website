// APSRTC Mitra - multilingual assistant.
// 1) Structured intents answered from real data (dataset timetables, booking/AWB lookups)
// 2) Knowledge-base retrieval in English / Telugu / Hindi (always available, offline)
// 3) Optional LLM provider (configured through environment variables) that is grounded
//    in the same knowledge + tool results and told never to invent fares or schedules.
import { nowIST, hhmm, log } from '../lib/util.js';
import { statusLabel } from './cargo.js';

const LOCAL_NAMES = {
  'విజయవాడ': 'Vijayawada', 'బెజవాడ': 'Vijayawada', 'తిరుపతి': 'Tirupati', 'విశాఖపట్నం': 'Visakhapatnam', 'విశాఖ': 'Visakhapatnam', 'వైజాగ్': 'Visakhapatnam',
  'గుంటూరు': 'Guntur', 'నెల్లూరు': 'Nellore', 'కర్నూలు': 'Kurnool', 'కడప': 'Kadapa', 'అనంతపురం': 'Anantapur', 'రాజమహేంద్రవరం': 'Rajamahendravaram',
  'రాజమండ్రి': 'Rajamahendravaram', 'కాకినాడ': 'Kakinada', 'ఒంగోలు': 'Ongole', 'ఏలూరు': 'Eluru', 'శ్రీకాకుళం': 'Srikakulam', 'విజయనగరం': 'Vizianagaram',
  'చిత్తూరు': 'Chittoor', 'హైదరాబాద్': 'Hyderabad', 'బెంగళూరు': 'Bengaluru', 'చెన్నై': 'Chennai', 'అరకు': 'Araku Valley', 'శ్రీశైలం': 'Srisailam',
  'అమలాపురం': 'Amalapuram', 'మచిలీపట్నం': 'Machilipatnam', 'భీమవరం': 'Bhimavaram', 'నంద్యాల': 'Nandyal', 'మదనపల్లె': 'Madanapally',
  'विजयवाड़ा': 'Vijayawada', 'तिरुपति': 'Tirupati', 'विशाखापत्तनम': 'Visakhapatnam', 'विशाखापट्टनम': 'Visakhapatnam', 'वाइज़ैग': 'Visakhapatnam', 'गुंटूर': 'Guntur',
  'नेल्लोर': 'Nellore', 'कुरनूल': 'Kurnool', 'कडपा': 'Kadapa', 'अनंतपुर': 'Anantapur', 'राजमुंदरी': 'Rajamahendravaram', 'राजमहेंद्रवरम': 'Rajamahendravaram',
  'काकीनाडा': 'Kakinada', 'ओंगोल': 'Ongole', 'एलुरु': 'Eluru', 'श्रीकाकुलम': 'Srikakulam', 'विजयनगरम': 'Vizianagaram', 'चित्तूर': 'Chittoor',
  'हैदराबाद': 'Hyderabad', 'बेंगलुरु': 'Bengaluru', 'बैंगलोर': 'Bengaluru', 'चेन्नई': 'Chennai', 'अराकू': 'Araku Valley', 'श्रीशैलम': 'Srisailam',
  'vizag': 'Visakhapatnam', 'tirupathi': 'Tirupati', 'rajahmundry': 'Rajamahendravaram', 'bangalore': 'Bengaluru', 'araku': 'Araku Valley', 'bezawada': 'Vijayawada',
};

const T = {
  routeFound: {
    en: (f, t, n, list) => `I found ${n} service(s) a day from ${f} to ${t} in the dataset. Next departures: ${list}. Timings are from a community dataset (unofficial) - please confirm with APSRTC. Fares are not quoted here.`,
    te: (f, t, n, list) => `డేటాసెట్‌లో ${f} నుండి ${t} కు రోజుకు ${n} సర్వీసులు ఉన్నాయి. తదుపరి బయలుదేరేవి: ${list}. సమయాలు కమ్యూనిటీ డేటాసెట్ నుండి (అనధికారికం) - APSRTC వద్ద నిర్ధారించుకోండి.`,
    hi: (f, t, n, list) => `डेटासेट में ${f} से ${t} तक प्रतिदिन ${n} सेवाएँ हैं। अगली रवानगी: ${list}। समय सामुदायिक डेटासेट से हैं (अनौपचारिक) - कृपया APSRTC से पुष्टि करें।`,
  },
  routeNone: {
    en: (f, t) => `I could not find a direct service from ${f} to ${t} in the dataset. Try a nearby major town, or check the TimeTable page.`,
    te: (f, t) => `డేటాసెట్‌లో ${f} నుండి ${t} కు నేరుగా సర్వీస్ కనబడలేదు. దగ్గరలోని ప్రధాన పట్టణం ప్రయత్నించండి లేదా టైమ్‌టేబుల్ పేజీ చూడండి.`,
    hi: (f, t) => `डेटासेट में ${f} से ${t} तक सीधी सेवा नहीं मिली। पास का कोई बड़ा शहर आज़माएँ या समय-सारणी पेज देखें।`,
  },
  pnrNeedMobile: {
    en: (p) => `To protect your privacy, please send ticket ${p} together with the registered mobile number, or use the Ticket Status page.`,
    te: (p) => `మీ గోప్యత కోసం, టికెట్ ${p} తో పాటు రిజిస్టర్డ్ మొబైల్ నంబర్ పంపండి, లేదా టికెట్ స్థితి పేజీ ఉపయోగించండి.`,
    hi: (p) => `आपकी गोपनीयता के लिए, टिकट ${p} के साथ पंजीकृत मोबाइल नंबर भेजें, या टिकट स्थिति पेज का उपयोग करें।`,
  },
  pnrStatus: {
    en: (p, s, j) => `Ticket ${p} (demo): ${s}. Journey: ${j}.`,
    te: (p, s, j) => `టికెట్ ${p} (డెమో): ${s}. ప్రయాణం: ${j}.`,
    hi: (p, s, j) => `टिकट ${p} (डेमो): ${s}। यात्रा: ${j}।`,
  },
  pnrNone: {
    en: () => 'No ticket matches that number and mobile. Please check and try again.',
    te: () => 'ఆ నంబర్ మరియు మొబైల్‌తో టికెట్ కనబడలేదు. దయచేసి తనిఖీ చేసి మళ్ళీ ప్రయత్నించండి.',
    hi: () => 'उस नंबर और मोबाइल से कोई टिकट नहीं मिला। कृपया जाँचकर पुनः प्रयास करें।',
  },
  awb: {
    en: (a, s, o, d) => `Consignment ${a} (simulated tracking): ${s}. ${o} to ${d}.`,
    te: (a, s, o, d) => `కన్సైన్‌మెంట్ ${a} (అనుకరణ ట్రాకింగ్): ${s}. ${o} నుండి ${d}.`,
    hi: (a, s, o, d) => `कंसाइनमेंट ${a} (अनुकरण ट्रैकिंग): ${s}। ${o} से ${d}।`,
  },
  awbNone: {
    en: () => 'No consignment found with that AWB number.',
    te: () => 'ఆ AWB నంబర్‌తో కన్సైన్‌మెంట్ కనబడలేదు.',
    hi: () => 'उस AWB नंबर से कोई कंसाइनमेंट नहीं मिला।',
  },
  fallback: {
    en: 'I am not sure about that. I can help with booking, ticket status, cancellation, refunds, wallet, timetables, tracking, cargo, grievances, bus passes, women\'s travel information and tourism. For anything else, call APSRTC on 149.',
    te: 'దాని గురించి నాకు ఖచ్చితంగా తెలియదు. బుకింగ్, టికెట్ స్థితి, రద్దు, రీఫండ్, వాలెట్, టైమ్‌టేబుల్, ట్రాకింగ్, కార్గో, ఫిర్యాదులు, బస్ పాస్, మహిళల ప్రయాణ సమాచారం, పర్యాటకం గురించి సహాయం చేయగలను. ఇతర విషయాలకు APSRTC 149 కు కాల్ చేయండి.',
    hi: 'मुझे इसके बारे में निश्चित जानकारी नहीं है। मैं बुकिंग, टिकट स्थिति, रद्दीकरण, रिफंड, वॉलेट, समय-सारणी, ट्रैकिंग, कार्गो, शिकायत, बस पास, महिला यात्रा जानकारी और पर्यटन में मदद कर सकता हूँ। अन्य बातों के लिए APSRTC 149 पर कॉल करें।',
  },
};

const STATUS_WORDS = {
  CONFIRMED: { en: 'Confirmed', te: 'నిర్ధారించబడింది', hi: 'पुष्ट' }, CANCELLED: { en: 'Cancelled', te: 'రద్దు చేయబడింది', hi: 'रद्द' },
  PARTIALLY_CANCELLED: { en: 'Partially cancelled', te: 'పాక్షికంగా రద్దు', hi: 'आंशिक रूप से रद्द' }, WAITLIST: { en: 'Waiting list', te: 'వెయిటింగ్ లిస్ట్', hi: 'प्रतीक्षा सूची' },
  PAYMENT_FAILED: { en: 'Transaction failed', te: 'లావాదేవీ విఫలమైంది', hi: 'लेन-देन विफल' }, PENDING_PAYMENT: { en: 'Payment pending', te: 'చెల్లింపు పెండింగ్', hi: 'भुगतान लंबित' },
  EXPIRED: { en: 'Expired', te: 'గడువు ముగిసింది', hi: 'समाप्त' },
};

export function makeMitra({ db, net }) {
  // candidate place names (English dataset names + local scripts)
  const candidates = [];
  net.places.slice(0, 1200).forEach((p) => {
    candidates.push([p.key, p.name]);
    p.names.forEach((n) => candidates.push([n.toLowerCase(), p.name]));
  });
  Object.entries(LOCAL_NAMES).forEach(([k, v]) => candidates.push([k.toLowerCase(), v]));
  candidates.sort((a, b) => b[0].length - a[0].length);

  function findPlaces(text) {
    const lower = ' ' + text.toLowerCase().replace(/[?!.,]/g, ' ') + ' ';
    const hits = [];
    const used = [];
    for (const [k, name] of candidates) {
      if (k.length < 4) continue;
      let at = lower.indexOf(k);
      while (at >= 0) {
        const isAscii = /^[a-z .()-]+$/.test(k);
        const okB = !isAscii || (!/[a-z]/.test(lower[at - 1]) && !/[a-z]/.test(lower[at + k.length]));
        const overlap = used.some(([s, e]) => at < e && at + k.length > s);
        if (okB && !overlap) { hits.push([at, name]); used.push([at, at + k.length]); break; }
        at = lower.indexOf(k, at + 1);
      }
      if (hits.length >= 3) break;
    }
    hits.sort((a, b) => a[0] - b[0]);
    const out = [];
    hits.forEach(([, n]) => { if (!out.includes(n)) out.push(n); });
    return out;
  }

  function kbSearch(text, lang) {
    const lower = text.toLowerCase();
    const scored = db.all('knowledge').filter((k) => k.active !== false).map((k) => {
      let score = 0;
      for (const w of k.keywords || []) if (lower.includes(String(w).toLowerCase())) score += String(w).length > 5 ? 3 : 2;
      return { k, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((x) => ({ topic: x.k.topic, text: x.k[lang] || x.k.en, link: x.k.link, score: x.score }));
  }

  function routeIntent(text, lang) {
    const places = findPlaces(text);
    if (places.length < 2) return null;
    const [f, t] = places;
    const fp = net.resolvePlace(f), tp = net.resolvePlace(t);
    if (!fp || !tp || fp === tp) return null;
    const rows = net.between(fp, tp).filter((x) => !['PARKING'].includes(x.s.type));
    if (!rows.length) return { text: T.routeNone[lang](fp.name, tp.name), link: `/timetable?from=${encodeURIComponent(fp.name)}&to=${encodeURIComponent(tp.name)}` };
    const now = nowIST().minutes;
    const sorted = rows.map((r) => ({ ...r, dep: r.s.times[r.i] % 1440 })).sort((a, b) => ((a.dep - now + 1440) % 1440) - ((b.dep - now + 1440) % 1440));
    const top = sorted.slice(0, 4).map((r) => `${hhmm(r.dep)} ${net.svcSummary(r.s).typeLabel} #${r.s.num}`);
    return {
      text: T.routeFound[lang](fp.name, tp.name, rows.length, top.join('; ')),
      link: `/search?from=${encodeURIComponent(fp.name)}&to=${encodeURIComponent(tp.name)}`,
      cards: sorted.slice(0, 4).map((r) => ({ number: r.s.num, type: net.svcSummary(r.s).typeLabel, depart: hhmm(r.dep), arrive: hhmm(r.s.times[r.j]), board: net.stopPub(r.s.stops[r.i]).name, serviceId: r.s.id })),
      intent: 'route',
    };
  }

  function pnrIntent(text, lang) {
    const p = text.match(/\bDM\d{8}\b/i);
    if (!p) return null;
    const pnr = p[0].toUpperCase();
    const m = text.match(/\b[6-9]\d{9}\b/);
    if (!m) return { text: T.pnrNeedMobile[lang](pnr), link: '/ticket-status', intent: 'pnr' };
    const b = db.findOne('bookings', (x) => x.pnr === pnr && x.contact?.mobile === m[0]);
    if (!b) return { text: T.pnrNone[lang](), link: '/ticket-status', intent: 'pnr' };
    const L = b.legs[0];
    return { text: T.pnrStatus[lang](pnr, STATUS_WORDS[b.status]?.[lang] || b.status, `${L.board.name} → ${L.alight.name}, ${L.date} ${L.board.time}`), link: '/ticket-status', intent: 'pnr' };
  }

  function awbIntent(text, lang) {
    const a = text.match(/\b9\d{11}\b/);
    if (!a) return null;
    const s = db.findOne('shipments', (x) => x.awb === a[0]);
    if (!s) return { text: T.awbNone[lang](), link: '/logistics/track', intent: 'awb' };
    return { text: T.awb[lang](s.awb, statusLabel(s.status), s.origin, s.destination), link: `/logistics/track?awb=${s.awb}`, intent: 'awb' };
  }

  async function callProvider({ message, lang, history, context }) {
    const provider = (process.env.MITRA_PROVIDER || 'none').toLowerCase();
    const key = process.env.MITRA_API_KEY;
    if (provider === 'none' || !key) return null;
    const langName = { en: 'English', te: 'Telugu', hi: 'Hindi' }[lang];
    const system = `You are APSRTC Mitra, the assistant of APSRTC 2.0 - a student-developed PROTOTYPE proposed to APSRTC (not official). Reply in ${langName}, in at most 90 words.
Rules: Use ONLY the facts in CONTEXT. Never invent fares, schedules, rules, refund amounts, timelines or live bus locations. If the context does not answer, say so and suggest APSRTC customer support 149 / 0866-2570005. Mention that bookings, payments, wallet and tracking here are demonstrations when relevant.
CONTEXT:
${context}`;
    const msgs = [...(history || []).slice(-6).map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', content: String(h.text).slice(0, 800) })), { role: 'user', content: message }];
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    try {
      if (provider === 'anthropic') {
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST', signal: ctrl.signal,
          headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model: process.env.MITRA_MODEL || 'claude-haiku-5-5', max_tokens: 400, system, messages: msgs }),
        });
        if (!r.ok) throw new Error('provider ' + r.status);
        const j = await r.json();
        return j.content?.map((c) => c.text).join('').trim() || null;
      }
      // OpenAI-compatible chat completions endpoint
      const base = process.env.MITRA_BASE_URL || 'https://api.openai.com/v1';
      const r = await fetch(base.replace(/\/$/, '') + '/chat/completions', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: process.env.MITRA_MODEL || 'gpt-4o-mini', max_tokens: 400, messages: [{ role: 'system', content: system }, ...msgs] }),
      });
      if (!r.ok) throw new Error('provider ' + r.status);
      const j = await r.json();
      return j.choices?.[0]?.message?.content?.trim() || null;
    } catch (e) {
      log.warn('Mitra provider failed, using knowledge base:', e.message);
      return null;
    } finally { clearTimeout(timer); }
  }

  async function chat({ message, lang = 'en', history = [] }) {
    if (!['en', 'te', 'hi'].includes(lang)) lang = 'en';
    const text = String(message || '').slice(0, 500);
    const tool = pnrIntent(text, lang) || awbIntent(text, lang) || routeIntent(text, lang);
    const kb = kbSearch(text, lang);
    const providerOn = (process.env.MITRA_PROVIDER || 'none') !== 'none' && !!process.env.MITRA_API_KEY;
    if (tool && !providerOn) return { reply: tool.text, link: tool.link, cards: tool.cards, source: 'data', intent: tool.intent };
    if (providerOn) {
      const context = [tool ? 'TOOL RESULT: ' + tool.text : '', ...kb.map((k) => 'KB: ' + (db.all('knowledge').find((x) => x.topic === k.topic)?.en || ''))].filter(Boolean).join('\n') || 'No matching knowledge.';
      const ai = await callProvider({ message: text, lang, history, context });
      if (ai) return { reply: ai, link: tool?.link || kb[0]?.link, cards: tool?.cards, source: 'ai' };
      if (tool) return { reply: tool.text, link: tool.link, cards: tool.cards, source: 'data', intent: tool.intent };
    }
    if (kb.length) return { reply: kb[0].text, link: kb[0].link, source: 'faq', topic: kb[0].topic, related: kb.slice(1).map((k) => k.topic) };
    return { reply: T.fallback[lang], source: 'fallback' };
  }

  return { chat, findPlaces, providerName: () => ((process.env.MITRA_PROVIDER && process.env.MITRA_API_KEY) ? process.env.MITRA_PROVIDER : 'Knowledge base (offline)') };
}
