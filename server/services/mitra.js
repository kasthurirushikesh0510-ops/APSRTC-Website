// APSRTC Mitra - multilingual assistant.
// Structured data, offline multilingual knowledge retrieval,
// optional grounded LLM.

import { nowIST, hhmm, log } from '../lib/util.js';
import { statusLabel } from './cargo.js';

const LOCAL_NAMES = {
  'విజయవాడ': 'Vijayawada',
  'బెజవాడ': 'Vijayawada',
  'తిరుపతి': 'Tirupati',
  'విశాఖపట్నం': 'Visakhapatnam',
  'విశాఖ': 'Visakhapatnam',
  'వైజాగ్': 'Visakhapatnam',
  'గుంటూరు': 'Guntur',
  'నెల్లూరు': 'Nellore',
  'కర్నూలు': 'Kurnool',
  'కడప': 'Kadapa',
  'అనంతపురం': 'Anantapur',
  'రాజమహేంద్రవరం': 'Rajamahendravaram',
  'రాజమండ్రి': 'Rajamahendravaram',
  'కాకినాడ': 'Kakinada',
  'ఒంగోలు': 'Ongole',
  'ఏలూరు': 'Eluru',
  'శ్రీకాకుళం': 'Srikakulam',
  'విజయనగరం': 'Vizianagaram',
  'చిత్తూరు': 'Chittoor',
  'హైదరాబాద్': 'Hyderabad',
  'బెంగళూరు': 'Bengaluru',
  'చెన్నై': 'Chennai',
  'అరకు': 'Araku Valley',
  'అరకులోయ': 'Araku Valley',
  'శ్రీశైలం': 'Srisailam',
  'అమలాపురం': 'Amalapuram',
  'మచిలీపట్నం': 'Machilipatnam',
  'భీమవరం': 'Bhimavaram',
  'నంద్యాల': 'Nandyal',
  'మదనపల్లె': 'Madanapally',

  'विजयवाड़ा': 'Vijayawada',
  'तिरुपति': 'Tirupati',
  'विशाखापत्तनम': 'Visakhapatnam',
  'विशाखापट्टनम': 'Visakhapatnam',
  'वाइज़ैग': 'Visakhapatnam',
  'गुंटूर': 'Guntur',
  'नेल्लोर': 'Nellore',
  'कुरनूल': 'Kurnool',
  'कडपा': 'Kadapa',
  'अनंतपुर': 'Anantapur',
  'राजमुंदरी': 'Rajamahendravaram',
  'राजमहेंद्रवरम': 'Rajamahendravaram',
  'काकीनाडा': 'Kakinada',
  'ओंगोल': 'Ongole',
  'एलुरु': 'Eluru',
  'श्रीकाकुलम': 'Srikakulam',
  'विजयनगरम': 'Vizianagaram',
  'चित्तूर': 'Chittoor',
  'हैदराबाद': 'Hyderabad',
  'बेंगलुरु': 'Bengaluru',
  'बैंगलोर': 'Bengaluru',
  'चेन्नई': 'Chennai',
  'अराकू': 'Araku Valley',
  'श्रीशैलम': 'Srisailam',
  'अमलापुरम': 'Amalapuram',
  'मछलीपट्टनम': 'Machilipatnam',
  'भीमवरम': 'Bhimavaram',
  'नंद्याल': 'Nandyal',
  'मदनपल्ले': 'Madanapally',

  'vizag': 'Visakhapatnam',
  'tirupathi': 'Tirupati',
  'rajahmundry': 'Rajamahendravaram',
  'bangalore': 'Bengaluru',
  'araku': 'Araku Valley',
  'bezawada': 'Vijayawada',
};

// CHANGE 1: Normalize language codes and detect native scripts.

const LOCALES = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

const SCRIPTS = {
  te: /\p{Script=Telugu}/u,
  hi: /\p{Script=Devanagari}/u,
};

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g, '');
}

function resolveLanguage(message, requested) {
  const raw = normalizeText(requested).trim();

  const aliases = {
    english: 'en',
    telugu: 'te',
    hindi: 'hi',
    'తెలుగు': 'te',
    'हिंदी': 'hi',
    'हिन्दी': 'hi',
  };

  const code = aliases[raw] || raw.split(/[-_]/)[0];

  const selected = Object.hasOwn(LOCALES, code)
    ? code
    : 'en';

  let te = 0;
  let hi = 0;

  for (const c of String(message ?? '').normalize('NFC')) {
    if (!/\p{Letter}/u.test(c)) continue;

    if (SCRIPTS.te.test(c)) te++;
    if (SCRIPTS.hi.test(c)) hi++;
  }

  // Native-script questions take priority.
  // Romanized text uses the selected language.

  if (te > hi) return 'te';
  if (hi > te) return 'hi';

  return selected;
}

function normalizeDigits(text) {
  return String(text).replace(
    /[\u0966-\u096f\u0c66-\u0c6f]/g,
    (c) =>
      String(
        c.charCodeAt(0) -
        (c.charCodeAt(0) >= 0x0c66 ? 0x0c66 : 0x0966)
      )
  );
}

function searchText(value) {
  return normalizeText(value)
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

function hasTerm(haystack, term) {
  const needle = searchText(term);

  if (!needle) return false;

  return /^[a-z0-9 ]+$/.test(needle)
    ? (` ${haystack} `).includes(` ${needle} `)
    : haystack.includes(needle);
}

// CHANGE 2: Localized place names and display labels.

const DISPLAY_NAMES = {
  te: new Map(),
  hi: new Map(),
};

for (const [local, canonical] of Object.entries(LOCAL_NAMES)) {
  for (const lang of ['te', 'hi']) {
    if (
      SCRIPTS[lang].test(local) &&
      !DISPLAY_NAMES[lang].has(normalizeText(canonical))
    ) {
      DISPLAY_NAMES[lang].set(
        normalizeText(canonical),
        local
      );
    }
  }
}

const PLACE_ALIASES = new Map(
  Object.entries(LOCAL_NAMES).map(
    ([k, v]) => [normalizeText(k), v]
  )
);

function localPlace(name, lang) {
  if (lang === 'en' || !name) return name;

  const canonical =
    PLACE_ALIASES.get(normalizeText(name)) || name;

  return (
    DISPLAY_NAMES[lang]?.get(
      normalizeText(canonical)
    ) || name
  );
}

// Natural category labels for dataset service types and route descriptors.
const CATEGORY_MAP = {
  'PALLEVELUGU': {
    en: 'Pallevelugu',
    speechEn: 'Palle Velugu',
    te: 'పల్లెవెలుగు',
    speechTe: 'పల్లె వెలుగు',
    hi: 'पल्लेवेलुगु',
    speechHi: 'पल्ले वेलुगु',
  },
  'PALLE VELUGU': {
    en: 'Pallevelugu',
    speechEn: 'Palle Velugu',
    te: 'పల్లెవెలుగు',
    speechTe: 'పల్లె వెలుగు',
    hi: 'पल्लेवेलुगु',
    speechHi: 'पल्ले वेलुगु',
  },
  'ULTRA PALLEVELUGU': {
    en: 'Ultra Pallevelugu',
    speechEn: 'Ultra Palle Velugu',
    te: 'అల్ట్రా పల్లెవెలుగు',
    speechTe: 'అల్ట్రా పల్లె వెలుగు',
    hi: 'अल्ट्रा पल्लेवेलुगु',
    speechHi: 'अल्ट्रा पल्ले वेलुगु',
  },
  'CITY ORDINARY': {
    en: 'City Ordinary',
    speechEn: 'City Ordinary',
    te: 'సిటీ ఆర్డినరీ',
    speechTe: 'సిటీ ఆర్డినరీ',
    hi: 'सिटी ऑर्डिनरी',
    speechHi: 'सिटी ऑर्डिनरी',
  },
  'ORDINARY': {
    en: 'Ordinary',
    speechEn: 'Ordinary',
    te: 'సాధారణ బస్సు',
    speechTe: 'సాధారణ బస్సు',
    hi: 'साधारण बस',
    speechHi: 'साधारण बस',
  },
  'EXPRESS': {
    en: 'Express',
    speechEn: 'Express',
    te: 'ఎక్స్‌ప్రెస్',
    speechTe: 'ఎక్స్‌ప్రెస్',
    hi: 'एक्सप्रेस',
    speechHi: 'एक्सप्रेस',
  },
  'METRO EXPRESS': {
    en: 'Metro Express',
    speechEn: 'Metro Express',
    te: 'మెట్రో ఎక్స్‌ప్రెస్',
    speechTe: 'మెట్రో ఎక్స్‌ప్రెస్',
    hi: 'मेट्रो एक्सप्रेस',
    speechHi: 'मेट्रो एक्सप्रेस',
  },
  'SAPTAGIRI EXPRESS': {
    en: 'Sapthagiri Express',
    speechEn: 'Sapthagiri Express',
    te: 'సప్తగిరి ఎక్స్‌ప్రెస్',
    speechTe: 'సప్తగిరి ఎక్స్‌ప్రెస్',
    hi: 'सप्तगिरि एक्सप्रेस',
    speechHi: 'सप्तगिरि एक्सप्रेस',
  },
  'SAPTHAGIRI EXPRESS': {
    en: 'Sapthagiri Express',
    speechEn: 'Sapthagiri Express',
    te: 'సప్తగిరి ఎక్స్‌ప్రెస్',
    speechTe: 'సప్తగిరి ఎక్స్‌ప్రెస్',
    hi: 'सप्तगिरि एक्सप्रेस',
    speechHi: 'सप्तगिरि एक्सप्रेस',
  },
  'SAPTHAGIRI': {
    en: 'Sapthagiri Express',
    speechEn: 'Sapthagiri Express',
    te: 'సప్తగిరి ఎక్స్‌ప్రెస్',
    speechTe: 'సప్తగిరి ఎక్స్‌ప్రెస్',
    hi: 'सप्तगिरि एक्सप्रेस',
    speechHi: 'सप्तगिरि एक्सप्रेस',
  },
  'SAPTAGIRI': {
    en: 'Sapthagiri Express',
    speechEn: 'Sapthagiri Express',
    te: 'సప్తగిరి ఎక్స్‌ప్రెస్',
    speechTe: 'సప్తగిరి ఎక్స్‌ప్రెస్',
    hi: 'सप्तगिरि एक्सप्रेस',
    speechHi: 'सप्तगिरि एक्सप्रेस',
  },
  'DELUXE': {
    en: 'Deluxe',
    speechEn: 'Deluxe',
    te: 'డీలక్స్',
    speechTe: 'డీలక్స్',
    hi: 'डीलक्स',
    speechHi: 'डीलक्स',
  },
  'ULTRA DELUXE': {
    en: 'Ultra Deluxe',
    speechEn: 'Ultra Deluxe',
    te: 'అల్ట్రా డీలక్స్',
    speechTe: 'అల్ట్రా డీలక్స్',
    hi: 'अल्ट्रा डीलक्स',
    speechHi: 'अल्ट्रा डीलक्स',
  },
  'ULTRA DELUXE-TEN': {
    en: 'Ultra Deluxe',
    speechEn: 'Ultra Deluxe',
    te: 'అల్ట్రా డీలక్స్',
    speechTe: 'అల్ట్రా డీలక్స్',
    hi: 'अल्ट्रा डीलक्स',
    speechHi: 'अल्ट्रा डीलक्स',
  },
  'SUPER LUXURY': {
    en: 'Super Luxury',
    speechEn: 'Super Luxury',
    te: 'సూపర్ లగ్జరీ',
    speechTe: 'సూపర్ లగ్జరీ',
    hi: 'सुपर लग्जरी',
    speechHi: 'सुपर लग्जरी',
  },
  'INDRA AC': {
    en: 'Indra AC',
    speechEn: 'Indra A C',
    te: 'ఇంద్ర ఏసీ',
    speechTe: 'ఇంద్ర ఏసీ',
    hi: 'इंद्र एसी',
    speechHi: 'इंद्र एसी',
  },
  'INDRA': {
    en: 'Indra',
    speechEn: 'Indra',
    te: 'ఇంద్ర',
    speechTe: 'ఇంద్ర',
    hi: 'इंद्र',
    speechHi: 'इंद्र',
  },
  'GARUDA': {
    en: 'Garuda',
    speechEn: 'Garuda',
    te: 'గరుడ',
    speechTe: 'గరుడ',
    hi: 'गरुड़',
    speechHi: 'गरुड़',
  },
  'GARUDA PLUS': {
    en: 'Garuda Plus',
    speechEn: 'Garuda Plus',
    te: 'గరుడ ప్లస్',
    speechTe: 'గరుడ ప్లస్',
    hi: 'गरुड़ प्लस',
    speechHi: 'गरुड़ प्लस',
  },
  'AMARAVATHI MULTIAXLE AC': {
    en: 'Amaravathi Multi-axle AC',
    speechEn: 'Amaravathi Multi-axle A C',
    te: 'అమరావతి మల్టీయాక్సిల్ ఏసీ',
    speechTe: 'అమరావతి మల్టీయాక్సిల్ ఏసీ',
    hi: 'अमरावती मल्टीएक्सल एसी',
    speechHi: 'अमरावती मल्टीएक्सल एसी',
  },
  'AMARAVATHI': {
    en: 'Amaravathi',
    speechEn: 'Amaravathi',
    te: 'అమరావతి',
    speechTe: 'అమరావతి',
    hi: 'अमरावती',
    speechHi: 'अमरावती',
  },
  'AMARAVATI': {
    en: 'Amaravati',
    speechEn: 'Amaravati',
    te: 'అమరావతి',
    speechTe: 'అమరావతి',
    hi: 'अमरावती',
    speechHi: 'अमरावती',
  },
  'METRO LUXURY A/C': {
    en: 'Metro Luxury AC',
    speechEn: 'Metro Luxury A C',
    te: 'మెట్రో లగ్జరీ ఏసీ',
    speechTe: 'మెట్రో లగ్జరీ ఏసీ',
    hi: 'मेट्रो लग्ज़री एसी',
    speechHi: 'मेट्रो लग्ज़री एसी',
  },
  'METRO LUXURY AC': {
    en: 'Metro Luxury AC',
    speechEn: 'Metro Luxury A C',
    te: 'మెట్రో లగ్జరీ ఏసీ',
    speechTe: 'మెట్రో లగ్జరీ ఏసీ',
    hi: 'मेट्रो लग्ज़री एसी',
    speechHi: 'मेट्रो लग्ज़री एसी',
  },
  'AERO EXPRESS': {
    en: 'Aero Express',
    speechEn: 'Aero Express',
    te: 'ఏరో ఎక్స్‌ప్రెస్',
    speechTe: 'ఏరో ఎక్స్‌ప్రెస్',
    hi: 'एरो एक्सप्रेस',
    speechHi: 'एरो एक्सप्रेस',
  },
  'GREEN SAPTAGIRI(2+2 AC EV)': {
    en: 'Green Sapthagiri AC (EV)',
    speechEn: 'Green Sapthagiri A C electric',
    te: 'గ్రీన్ సప్తగిరి ఏసీ ఈవీ',
    speechTe: 'గ్రీన్ సప్తగిరి ఏసీ ఎలక్ట్రిక్',
    hi: 'ग्रीन सप्तगिरि एसी ईवी',
    speechHi: 'ग्रीन सप्तगिरि एसी इलेक्ट्रिक',
  },
  'GREEN SAPTAGIRI(2+2 AC GHAT EV)': {
    en: 'Green Sapthagiri AC (Ghat, EV)',
    speechEn: 'Green Sapthagiri A C Ghat electric',
    te: 'గ్రీన్ సప్తగిరి ఏసీ ఘాట్ ఈవీ',
    speechTe: 'గ్రీన్ సప్తగిరి ఏసీ ఘాట్ ఎలక్ట్రిక్',
    hi: 'ग्रीन सप्तगिरि एसी घाट ईवी',
    speechHi: 'ग्रीन सप्तगिरि एसी घाट इलेक्ट्रिक',
  },
  'NIGHT RIDER': {
    en: 'Night Rider',
    speechEn: 'Night Rider',
    te: 'నైట్ రైడర్',
    speechTe: 'నైట్ రైడర్',
    hi: 'नाइट राइडर',
    speechHi: 'नाइट राइडर',
  },
  'AC SLEEPER': {
    en: 'AC Sleeper',
    speechEn: 'A C Sleeper',
    te: 'ఏసీ స్లీపర్',
    speechTe: 'ఏసీ స్లీపర్',
    hi: 'एसी स्लीपर',
    speechHi: 'एसी स्लीपर',
  },
  'NON AC SLEEPER': {
    en: 'Non-AC Sleeper',
    speechEn: 'Non A C Sleeper',
    te: 'నాన్ ఏసీ స్లీపర్',
    speechTe: 'నాన్ ఏసీ స్లీపర్',
    hi: 'नॉन एसी स्लीपर',
    speechHi: 'नॉन एसी स्लीपर',
  },
  'INTERCITY': {
    en: 'Intercity',
    speechEn: 'Intercity',
    te: 'ఇంటర్‌సిటీ',
    speechTe: 'ఇంటర్‌సిటీ',
    hi: 'इंटरसिटी',
    speechHi: 'इंटरसिटी',
  },
};

export function resolveServiceCategory(service, net) {
  const raw = String(service?.type || '').trim().toUpperCase();

  if (raw && raw !== 'OTHER' && raw !== 'PARKING') {
    if (CATEGORY_MAP[raw]) return CATEGORY_MAP[raw];
    const fallback = net?.svcSummary ? net.svcSummary(service).typeLabel : raw;
    if (fallback && !/^(other|category not specified|parking)$/i.test(fallback)) {
      return {
        en: fallback,
        speechEn: fallback,
        te: fallback,
        speechTe: fallback,
        hi: fallback,
        speechHi: fallback,
      };
    }
    return null;
  }

  // Services marked OTHER may carry a specific tier in the 2nd segment of route.desc
  // (e.g. "Intercity · Express · 8 trips/day") or a corridor category ("Intercity") in the 1st.
  const routeDesc = net?.routeOf ? net.routeOf(service)?.desc : '';
  if (routeDesc) {
    const parts = routeDesc.split('·').map((x) => x.trim().toUpperCase());
    const mid = parts[1] || '';
    if (mid && mid !== 'OTHER' && mid !== 'PARKING' && mid !== 'CATEGORY NOT SPECIFIED') {
      if (CATEGORY_MAP[mid]) return CATEGORY_MAP[mid];
    }
    const corridor = parts[0] || '';
    if (corridor === 'INTERCITY') {
      return CATEGORY_MAP.INTERCITY;
    }
  }

  return null;
}

function categoryText(cat, lang, forSpeech = false) {
  if (!cat) return '';
  if (forSpeech) {
    return lang === 'te' ? cat.speechTe : lang === 'hi' ? cat.speechHi : cat.speechEn;
  }
  return cat[lang] || cat.en;
}

const TE_UNITS = [
  'సున్నా', 'ఒకటి', 'రెండు', 'మూడు', 'నాలుగు', 'ఐదు', 'ఆరు', 'ఏడు', 'ఎనిమిది', 'తొమ్మిది',
  'పది', 'పదకొండు', 'పన్నెండు', 'పదమూడు', 'పద్నాలుగు', 'పదిహేను', 'పదహారు', 'పదిహేడు', 'పద్దెనిమిది', 'పందొమ్మిది',
];
const TE_TENS = { 20: 'ఇరవై', 30: 'ముప్పై', 40: 'నలభై', 50: 'యాభై' };
const TE_HOURS = ['', 'ఒంటి', 'రెండు', 'మూడు', 'నాలుగు', 'ఐదు', 'ఆరు', 'ఏడు', 'ఎనిమిది', 'తొమ్మిది', 'పది', 'పదకొండు', 'పన్నెండు'];

function teNumberWord(n) {
  const v = Math.max(0, Math.min(59, Math.round(n)));
  if (v < 20) return TE_UNITS[v];
  const ten = Math.floor(v / 10) * 10;
  const unit = v % 10;
  return unit ? `${TE_TENS[ten]} ${TE_UNITS[unit]}` : TE_TENS[ten];
}

const HI_NUMS = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस',
  'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस',
  'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस',
  'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस',
  'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
  'इक्यावन', 'बावन', 'तिरपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
];

function parseMinutes(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return ((Math.round(value) % 1440) + 1440) % 1440;
  }
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(value || '').trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function speakTime(value, lang = 'en', { withAt = false } = {}) {
  const totalMin = parseMinutes(value);
  if (totalMin == null) return String(value || '');

  const h24 = Math.floor(totalMin / 60) % 24;
  const m = totalMin % 60;
  const h12 = h24 % 12 || 12;

  if (lang === 'te') {
    const period =
      h24 >= 4 && h24 < 12 ? 'ఉదయం'
        : h24 >= 12 && h24 < 16 ? 'మధ్యాహ్నం'
          : h24 >= 16 && h24 < 20 ? 'సాయంత్రం'
            : 'రాత్రి';
    if (m === 0) {
      if (h12 === 1) return `${period} ఒంటి ${withAt ? 'గంటకు' : 'గంట'}`;
      return `${period} ${TE_HOURS[h12]} ${withAt ? 'గంటలకు' : 'గంటలు'}`;
    }
    const hourPart = h12 === 1 ? 'ఒంటి గంట' : `${TE_HOURS[h12]} గంటల`;
    return `${period} ${hourPart} ${teNumberWord(m)} ${withAt ? 'నిమిషాలకు' : 'నిమిషాలు'}`;
  }

  if (lang === 'hi') {
    const period =
      h24 >= 4 && h24 < 12 ? 'सुबह'
        : h24 >= 12 && h24 < 16 ? 'दोपहर'
          : h24 >= 16 && h24 < 20 ? 'शाम'
            : 'रात';
    if (m === 0) return `${period} ${HI_NUMS[h12]} बजे`;
    if (m === 15) return `${period} सवा ${HI_NUMS[h12]} बजे`;
    if (m === 30) {
      if (h12 === 1) return `${period} डेढ़ बजे`;
      if (h12 === 2) return `${period} ढाई बजे`;
      return `${period} साढ़े ${HI_NUMS[h12]} बजे`;
    }
    if (m === 45) {
      const nextH = (h12 % 12) + 1;
      return `${period} पौने ${HI_NUMS[nextH]} बजे`;
    }
    return `${period} ${HI_NUMS[h12]} बजकर ${HI_NUMS[m]} मिनट${withAt ? ' पर' : ''}`;
  }

  if (h24 === 12 && m === 0) return '12 noon';
  if (h24 === 0 && m === 0) return '12 midnight';
  const period =
    h24 >= 4 && h24 < 12 ? 'in the morning'
      : h24 >= 12 && h24 < 17 ? 'in the afternoon'
        : h24 >= 17 && h24 < 21 ? 'in the evening'
          : 'at night';
  if (m === 0) return `${h12} o'clock ${period}`;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

function indefiniteArticle(word) {
  return /^[aeiou]/i.test(String(word || '').trim()) ? 'an' : 'a';
}

export function cleanSpeechText(rawText, lang = 'en') {
  let s = String(rawText ?? '').trim();
  if (!s) return '';

  // Strip raw URLs, email addresses, and technical/demo noise.
  s = s.replace(/https?:\/\/\S+|www\.\S+/gi, '');
  s = s.replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, {
    en: 'APSRTC online support email',
    te: 'ఏపీఎస్‌ఆర్టీసీ ఆన్‌లైన్ సపోర్ట్ ఇమెయిల్',
    hi: 'एपीएसआरटीसी ऑनलाइन सहायता ईमेल',
  }[lang]);
  s = s.replace(/\b(?:logistics-new\.)?apsrtconline\.in\b/gi, {
    en: 'the official APSRTC website',
    te: 'అధికారిక ఏపీఎస్‌ఆర్టీసీ వెబ్‌సైట్',
    hi: 'आधिकारिक एपीएसआरटीसी वेबसाइट',
  }[lang]);

  // Remove example PNR + mobile snippets from static FAQ text so TTS never hits sensitive-ID filters.
  s = s.replace(/(?:,\s*for example|,\s*ఉదా:|,\s*जैसे)\s*["“]?DM\d{8}\s+\d{10}["”]?/gi, '');
  s = s.replace(/\b9552300009\b/g, '95523 00009');

  // Remove unhelpful placeholders and dataset/prototype disclaimers.
  s = s.replace(/\b(?:category not specified|not available|undefined|null|n\/a)\b/gi, '');
  s = s.replace(/\b(?:from timetable dataset|source timetable dataset|in the dataset|from our dataset|community GTFS dataset[^.]*|community dataset\s*\(unofficial\)|DEMO TRACKING\s*[-–]\s*SIMULATED LOCATION)\b/gi, '');
  s = s.replace(/\((?:unofficial|demo|simulated tracking|prototype[^)]*)\)/gi, '');

  // Format times, percentages, currency, and duration abbreviations naturally.
  s = s.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (t) => speakTime(t, lang));
  s = s.replace(/(\d+(?:\.\d+)?)\s*%/g, {
    en: '$1 percent',
    te: '$1 శాతం',
    hi: '$1 प्रतिशत',
  }[lang]);
  s = s.replace(/(?:₹|Rs\.?|రూ\.)\s*(\d[\d,]*)/gi, {
    en: '$1 rupees',
    te: '$1 రూపాయలు',
    hi: '$1 रुपये',
  }[lang]);
  s = s.replace(/(\d+)\s*[-–]\s*(\d+)\s*h\b/gi, {
    en: '$1 to $2 hours',
    te: '$1 నుండి $2 గంటలు',
    hi: '$1 से $2 घंटे',
  }[lang]);
  s = s.replace(/\b1\s*h\b/gi, {
    en: '1 hour',
    te: '1 గంట',
    hi: '1 घंटे',
  }[lang]);
  s = s.replace(/(\d+)\s*h\b/gi, {
    en: '$1 hours',
    te: '$1 గంటలు',
    hi: '$1 घंटे',
  }[lang]);
  s = s.replace(/\b24x7\b/gi, {
    en: '24 by 7',
    te: '24 గంటలు',
    hi: 'चौबीसों घंटे',
  }[lang]);

  // Expand abbreviations cleanly per language.
  if (lang === 'te') {
    s = s
      .replace(/\bAPSRTC(?:\s*2\.0)?\b/gi, 'ఏపీఎస్‌ఆర్టీసీ')
      .replace(/\bA\/C\b|\bAC\b/g, 'ఏసీ')
      .replace(/\bGPS\b/g, 'జీపీఎస్')
      .replace(/\bUPI\b/g, 'యూపీఐ')
      .replace(/\bQR\b/g, 'క్యూఆర్')
      .replace(/\bAWB\b/g, 'ఏడబ్ల్యూబీ')
      .replace(/\bPNR\b/g, 'పీఎన్ఆర్')
      .replace(/\bPwD\b/g, 'దివ్యాంగుల')
      .replace(/\bCVV\b/g, 'సీవీవీ')
      .replace(/\bPIN\b/g, 'పిన్')
      .replace(/\bOTP\b/g, 'ఓటీపీ')
      .replace(/\bSADAREM\s*ID\b/gi, 'సదరం ఐడీ')
      .replace(/\bID\b/g, 'ఐడీ');
  } else if (lang === 'hi') {
    s = s
      .replace(/\bAPSRTC(?:\s*2\.0)?\b/gi, 'एपीएसआरटीसी')
      .replace(/\bA\/C\b|\bAC\b/g, 'एसी')
      .replace(/\bGPS\b/g, 'जीपीएस')
      .replace(/\bUPI\b/g, 'यूपीआई')
      .replace(/\bQR\b/g, 'क्यूआर')
      .replace(/\bAWB\b/g, 'एडब्ल्यूबी')
      .replace(/\bPNR\b/g, 'पीएनआर')
      .replace(/\bPwD\b/g, 'दिव्यांग')
      .replace(/\bCVV\b/g, 'सीवीवी')
      .replace(/\bPIN\b/g, 'पिन')
      .replace(/\bOTP\b/g, 'ओटीपी')
      .replace(/\bSADAREM\s*ID\b/gi, 'सदरम आईडी')
      .replace(/\bID\b/g, 'आईडी');
  } else {
    s = s
      .replace(/\bAPSRTC\s*2\.0\b/gi, 'APSRTC')
      .replace(/\bA\/C\b|\bAC\b/g, 'A C')
      .replace(/\bPwD\b/g, 'persons with disabilities')
      .replace(/\bGPS\b/g, 'G P S')
      .replace(/\bUPI\b/g, 'U P I')
      .replace(/\bQR\b/g, 'Q R')
      .replace(/\bAWB\b/g, 'A W B')
      .replace(/\bPNR\b/g, 'P N R');
  }

  // Clean remaining symbols and punctuation noise.
  s = s.replace(/#\s*(\d+)/g, '$1');
  s = s.replace(/→/g, { en: ' to ', te: ' నుండి ', hi: ' से ' }[lang]);
  s = s.replace(/\s*>\s*/g, ', ');
  s = s.replace(/(\p{L})\/(\p{L})/gu, {
    en: '$1 or $2',
    te: '$1 లేదా $2',
    hi: '$1 या $2',
  }[lang]);
  s = s.replace(/\s*\/\s*/g, {
    en: ' or ',
    te: ' లేదా ',
    hi: ' या ',
  }[lang]);
  s = s.replace(/[•·*_~|"“”]/g, ' ');
  s = s.replace(/;\s*/g, ', ');
  s = s.replace(/\s+[-–—]\s+/g, ', ');
  s = s.replace(/\(\s*\)/g, '');
  s = s.replace(/\s*,\s*,+/g, ',');
  s = s.replace(/\s+([,.;!?।])/g, '$1');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/^[,.\s]+/, '');

  return s;
}

const CARGO_LABELS = {
  booked: ['బుక్ చేయబడింది', 'बुक किया गया'],
  pending: ['పెండింగ్‌లో ఉంది', 'लंबित'],
  accepted: ['స్వీకరించబడింది', 'स्वीकार किया गया'],
  received: ['స్వీకరించబడింది', 'प्राप्त हुआ'],
  'in transit': ['రవాణాలో ఉంది', 'रास्ते में है'],
  dispatched: ['పంపబడింది', 'भेजा गया'],
  arrived: ['చేరుకుంది', 'पहुँच गया'],
  'out for delivery': [
    'డెలివరీకి బయలుదేరింది',
    'डिलीवरी के लिए निकला'
  ],
  delivered: ['డెలివరీ అయింది', 'पहुंचा दिया गया'],
  cancelled: ['రద్దు చేయబడింది', 'रद्द किया गया'],
  'ready for pickup': [
    'తీసుకోవడానికి సిద్ధంగా ఉంది',
    'ले जाने के लिए तैयार'
  ],
  'ready for collection': [
    'తీసుకోవడానికి సిద్ధంగా ఉంది',
    'ले जाने के लिए तैयार'
  ],
  'at destination': [
    'గమ్యస్థానానికి చేరుకుంది',
    'गंतव्य पर पहुँचा'
  ],
};

function localLabel(value, lang, dictionary) {
  if (lang === 'en' || !value) return value;

  return (
    dictionary[searchText(value)]?.[
      lang === 'te' ? 0 : 1
    ] || value
  );
}

const T = {
  routeFound: {
    en: (f, t, n, list, cats) =>
      `I found ${n} bus ${n === 1 ? 'service' : 'services'} from ${f} to ${t}${cats ? ` (${cats})` : ''}. Next departures: ${list}. Timings are from the timetable dataset — please confirm with APSRTC before travel.`,

    te: (f, t, n, list, cats) =>
      `${f} నుండి ${t} వరకు రోజుకు ${n} బస్సు సర్వీసులు ఉన్నాయి${cats ? ` (${cats})` : ''}. తదుపరి బస్సులు: ${list}. ఇవి టైమ్‌టేబుల్ డేటాసెట్ సమయాలు — ప్రయాణానికి ముందు APSRTC వద్ద నిర్ధారించుకోండి.`,

    hi: (f, t, n, list, cats) =>
      `${f} से ${t} तक रोज़ ${n} बस सेवाएँ हैं${cats ? ` (${cats})` : ''}। अगली बसें: ${list}। ये समय-सारणी डेटासेट के समय हैं — यात्रा से पहले APSRTC से पुष्टि करें।`,
  },

  routeNone: {
    en: (f, t) =>
      `I could not find a direct service from ${f} to ${t} in the dataset. Try a nearby major town, or check the TimeTable page.`,

    te: (f, t) =>
      `డేటాసెట్‌లో ${f} నుండి ${t} వరకు నేరుగా బస్సు సర్వీస్ కనబడలేదు. దగ్గరలోని ప్రధాన పట్టణాన్ని ప్రయత్నించండి లేదా బస్సుల సమయాల పేజీ చూడండి.`,

    hi: (f, t) =>
      `डेटासेट में ${f} से ${t} तक सीधी बस सेवा नहीं मिली। पास का कोई बड़ा शहर आज़माएँ या समय-सारणी पेज देखें।`,
  },

  pnrNeedMobile: {
    en: (p) =>
      `To protect your privacy, please send ticket ${p} together with the registered mobile number, or use the Ticket Status page.`,

    te: (p) =>
      `మీ గోప్యత కోసం, టికెట్ ${p} తో పాటు రిజిస్టర్డ్ మొబైల్ నంబర్ పంపండి, లేదా టికెట్ స్థితి పేజీ ఉపయోగించండి.`,

    hi: (p) =>
      `आपकी गोपनीयता के लिए, टिकट ${p} के साथ पंजीकृत मोबाइल नंबर भेजें, या टिकट स्थिति पेज का उपयोग करें।`,
  },

  pnrStatus: {
    en: (p, s, j) =>
      `Ticket ${p} (demo): ${s}. Journey: ${j}.`,

    te: (p, s, j) =>
      `టికెట్ ${p} (డెమో): ${s}. ప్రయాణం: ${j}.`,

    hi: (p, s, j) =>
      `टिकट ${p} (डेमो): ${s}। यात्रा: ${j}।`,
  },

  pnrNone: {
    en: () =>
      'No ticket matches that number and mobile. Please check and try again.',

    te: () =>
      'ఆ నంబర్ మరియు మొబైల్‌తో టికెట్ కనబడలేదు. దయచేసి తనిఖీ చేసి మళ్ళీ ప్రయత్నించండి.',

    hi: () =>
      'उस नंबर और मोबाइल से कोई टिकट नहीं मिला। कृपया जाँचकर पुनः प्रयास करें।',
  },

  awb: {
    en: (a, s, o, d) =>
      `Consignment ${a} (simulated tracking): ${s}. ${o} to ${d}.`,

    te: (a, s, o, d) =>
      `పార్శిల్ ${a} (అనుకరణ ట్రాకింగ్): ${s}. ${o} నుండి ${d} వరకు.`,

    hi: (a, s, o, d) =>
      `पार्सल ${a} (अनुकरण ट्रैकिंग): ${s}। ${o} से ${d} तक।`,
  },

  awbNone: {
    en: () =>
      'No consignment found with that AWB number.',

    te: () =>
      'ఆ ఏడబ్ల్యూబీ నంబర్‌తో పార్శిల్ కనబడలేదు.',

    hi: () =>
      'उस एडब्ल्यूबी नंबर से कोई पार्सल नहीं मिला।',
  },

  fallback: {
    en: "I am not sure about that. I can help with booking, ticket status, cancellation, refunds, wallet, timetables, tracking, cargo, grievances, bus passes, women's travel information and tourism. For anything else, call APSRTC on 149.",

    te: 'దాని గురించి నాకు ఖచ్చితంగా తెలియదు. బుకింగ్, టికెట్ స్థితి, రద్దు, రీఫండ్, వాలెట్, టైమ్‌టేబుల్, ట్రాకింగ్, కార్గో, ఫిర్యాదులు, బస్ పాస్, మహిళల ప్రయాణ సమాచారం, పర్యాటకం గురించి సహాయం చేయగలను. ఇతర విషయాలకు ఏపీఎస్‌ఆర్టీసీ 149 కు కాల్ చేయండి.',

    hi: 'मुझे इसके बारे में निश्चित जानकारी नहीं है। मैं बुकिंग, टिकट स्थिति, रद्दीकरण, रिफंड, वॉलेट, समय-सारणी, ट्रैकिंग, कार्गो, शिकायत, बस पास, महिला यात्रा जानकारी और पर्यटन में मदद कर सकती हूँ। अन्य बातों के लिए एपीएसआरटीसी 149 पर कॉल करें।',
  },
};

const STATUS_WORDS = {
  CONFIRMED: {
    en: 'Confirmed',
    te: 'నిర్ధారించబడింది',
    hi: 'पुष्ट',
  },

  CANCELLED: {
    en: 'Cancelled',
    te: 'రద్దు చేయబడింది',
    hi: 'रद्द',
  },

  PARTIALLY_CANCELLED: {
    en: 'Partially cancelled',
    te: 'పాక్షికంగా రద్దు',
    hi: 'आंशिक रूप से रद्द',
  },

  WAITLIST: {
    en: 'Waiting list',
    te: 'వెయిటింగ్ లిస్ట్',
    hi: 'प्रतीक्षा सूची',
  },

  PAYMENT_FAILED: {
    en: 'Transaction failed',
    te: 'లావాదేవీ విఫలమైంది',
    hi: 'लेन-देन विफल',
  },

  PENDING_PAYMENT: {
    en: 'Payment pending',
    te: 'చెల్లింపు పెండింగ్',
    hi: 'भुगतान लंबित',
  },

  EXPIRED: {
    en: 'Expired',
    te: 'గడువు ముగిసింది',
    hi: 'समाप्त',
  },
};

// CHANGE 3: Multilingual knowledge-base keyword matching.
// Answers continue to come from actual knowledge records.

const TOPIC_TERMS = [
  {
    en: [
      'booking', 'book', 'reservation', 'reserve',
      'book ticket', 'seat booking', 'how to book'
    ],
    te: [
      'బుక్', 'బుకింగ్', 'రిజర్వేషన్',
      'టికెట్ తీసుకోవ', 'టికెట్ కొన', 'టికెట్ ఎలా'
    ],
    hi: [
      'बुक', 'बुकिंग', 'आरक्षण', 'रिजर्वेशन',
      'टिकट कैसे लें', 'टिकट खरीद'
    ],
    roman: [
      'ticket ela book',
      'ticket kaise book',
      'ticket kaise le'
    ],
  },

  {
    en: [
      'ticket status', 'pnr', 'booking status',
      'ticket confirmation', 'waitlist'
    ],
    te: [
      'టికెట్ స్థితి', 'టికెట్ స్టేటస్',
      'పీఎన్ఆర్', 'టికెట్ కన్ఫర్మ్',
      'వెయిటింగ్ లిస్ట్'
    ],
    hi: [
      'टिकट की स्थिति', 'टिकट स्थिति',
      'पीएनआर', 'टिकट स्टेटस',
      'टिकट कन्फर्म', 'प्रतीक्षा सूची'
    ],
    roman: ['ticket status'],
  },

  {
    en: [
      'cancel', 'cancellation',
      'cancel ticket', 'cancellations'
    ],
    te: [
      'రద్దు', 'క్యాన్సిల్', 'క్యాన్సలేషన్'
    ],
    hi: [
      'रद्द', 'कैंसल', 'कैंसिल',
      'कैंसलेशन', 'निरस्त'
    ],
    roman: ['raddu', 'radd'],
  },

  {
    en: [
      'refund', 'refunds',
      'money back', 'refund status'
    ],
    te: [
      'రీఫండ్', 'రిఫండ్', 'డబ్బు తిరిగి',
      'డబ్బులు తిరిగి', 'నగదు తిరిగి'
    ],
    hi: [
      'रिफंड', 'रीफंड', 'पैसे वापस',
      'पैसा वापस', 'धनवापसी', 'धन वापसी'
    ],
    roman: ['dabbu tirigi', 'paise wapas'],
  },

  {
    en: ['wallet', 'recharge', 'wallet balance'],
    te: ['వాలెట్', 'రీచార్జ్'],
    hi: ['वॉलेट', 'वालेट', 'रिचार्ज'],
    roman: [],
  },

  {
    en: [
      'timetable', 'time table', 'schedule',
      'timings', 'bus timings', 'departure',
      'bus time'
    ],
    te: [
      'టైమ్‌టేబుల్', 'టైమ్ టేబుల్',
      'సమయాలు', 'సమయం', 'బస్సు ఎప్పుడు',
      'బస్సులు ఎప్పుడు', 'బస్సు టైమింగ్'
    ],
    hi: [
      'समय सारणी', 'समयसारणी', 'टाइम टेबल',
      'बस का समय', 'बस कब',
      'बस कितने बजे', 'बसों का समय'
    ],
    roman: ['bus eppudu', 'bus kab'],
  },

  {
    en: [
      'bus tracking', 'live tracking',
      'track bus', 'bus location', 'tracking'
    ],
    te: [
      'బస్సు ఎక్కడ', 'బస్ ఎక్కడ',
      'బస్సు ట్రాకింగ్', 'లైవ్ ట్రాకింగ్'
    ],
    hi: [
      'बस कहाँ', 'बस कहां', 'बस ट्रैक',
      'लाइव ट्रैकिंग', 'बस की लोकेशन'
    ],
    roman: ['bus ekkada', 'bus kahan'],
  },

  {
    en: [
      'cargo', 'parcel', 'parcels', 'awb',
      'consignment', 'shipment', 'logistics'
    ],
    te: [
      'కార్గో', 'పార్శిల్', 'పార్సిల్',
      'పార్సెల్', 'సరుకు', 'కన్సైన్‌మెంట్'
    ],
    hi: [
      'कार्गो', 'पार्सल', 'सामान भेज',
      'कंसाइनमेंट', 'माल भेज'
    ],
    roman: [],
  },

  {
    en: [
      'grievance', 'grievances',
      'complaint', 'complaints',
      'customer support', 'helpline', 'contact'
    ],
    te: [
      'ఫిర్యాదు', 'ఫిర్యాదులు', 'సహాయం',
      'హెల్ప్‌లైన్', 'కస్టమర్ కేర్'
    ],
    hi: [
      'शिकायत', 'हेल्पलाइन',
      'ग्राहक सेवा', 'संपर्क'
    ],
    roman: ['firyadu', 'shikayat'],
  },

  {
    en: [
      'bus pass', 'bus passes',
      'student pass', 'concession'
    ],
    te: [
      'బస్ పాస్', 'బస్సు పాస్',
      'విద్యార్థి పాస్', 'బస్‌పాస్'
    ],
    hi: [
      'बस पास', 'छात्र पास', 'विद्यार्थी पास'
    ],
    roman: [],
  },

  {
    en: [
      'women', 'women s travel', 'women travel',
      'free bus', 'free travel',
      'stree shakti', 'stri shakti'
    ],
    te: [
      'మహిళ', 'మహిళలు', 'ఉచిత బస్సు',
      'ఉచిత ప్రయాణం', 'స్త్రీ శక్తి'
    ],
    hi: [
      'महिला', 'महिलाओं', 'मुफ्त बस',
      'मुफ़्त बस', 'निःशुल्क यात्रा', 'स्त्री शक्ति'
    ],
    roman: ['mahila', 'free bus'],
  },

  {
    en: [
      'tourism', 'tourist',
      'tour package', 'pilgrimage'
    ],
    te: [
      'పర్యాటక', 'టూరిజం',
      'టూర్ ప్యాకేజ్', 'తీర్థయాత్ర'
    ],
    hi: [
      'पर्यटन', 'टूर पैकेज', 'तीर्थयात्रा'
    ],
    roman: [],
  },

  {
    en: [
      'payment', 'payments', 'payment failed',
      'transaction', 'upi'
    ],
    te: [
      'చెల్లింపు', 'పేమెంట్',
      'లావాదేవీ', 'యూపీఐ'
    ],
    hi: [
      'भुगतान', 'पेमेंट', 'लेन देन', 'यूपीआई'
    ],
    roman: [],
  },

  {
    en: [
      'fare', 'fares', 'ticket price',
      'ticket cost', 'bus fare'
    ],
    te: [
      'ఛార్జీ', 'ఛార్జీలు', 'టికెట్ ధర',
      'టికెట్ ఎంత', 'టికెట్ రేటు'
    ],
    hi: [
      'किराया', 'टिकट की कीमत',
      'टिकट का दाम', 'टिकट कितने'
    ],
    roman: ['ticket entha', 'kitna kiraya'],
  },
];

function allTerms(group) {
  return [
    ...group.en,
    ...group.te,
    ...group.hi,
    ...group.roman
  ];
}

function recordKeywords(record) {
  const raw = record.keywords;

  if (Array.isArray(raw)) {
    return raw.flatMap(
      (v) => typeof v === 'string' ? [v] : []
    );
  }

  if (raw && typeof raw === 'object') {
    return Object.values(raw)
      .flatMap((v) => Array.isArray(v) ? v : [v])
      .filter((v) => typeof v === 'string');
  }

  return typeof raw === 'string' ? [raw] : [];
}

function localizedText(record, lang) {
  const value =
    typeof record[lang] === 'string'
      ? record[lang].trim()
      : '';

  return value &&
    (lang === 'en' || SCRIPTS[lang].test(value))
      ? value
      : '';
}

function matchGroups(text) {
  return TOPIC_TERMS.map(
    (g) =>
      Math.max(
        0,
        ...allTerms(g)
          .filter((w) => hasTerm(text, w))
          .map(
            (w) =>
              searchText(w).split(' ').length > 1
                ? 7
                : 4
          )
      )
  );
}

function scoreRecord(record, query, groups) {
  const keywords = [
    ...new Set(
      recordKeywords(record)
        .map(searchText)
        .filter(Boolean)
    )
  ];

  const topic = searchText(record.topic);
  const labels = [topic, ...keywords];

  // Use strongest direct match.

  const direct = Math.max(
    0,
    ...keywords
      .filter((w) => hasTerm(query, w))
      .map((w) => w.includes(' ') ? 8 : 4)
  );

  let cross = 0;

  for (let i = 0; i < TOPIC_TERMS.length; i++) {
    if (!groups[i]) continue;

    const terms = allTerms(TOPIC_TERMS[i]);

    if (terms.some((w) => hasTerm(topic, w))) {
      cross = Math.max(cross, groups[i] + 5);
    } else if (
      labels.some(
        (label) =>
          terms.some((w) => hasTerm(label, w))
      )
    ) {
      cross = Math.max(cross, groups[i] + 2);
    }
  }

  return Math.max(direct, cross);
}

export function makeMitra({ db, net }) {

  const candidates = [];

  net.places.slice(0, 1200).forEach((p) => {
    candidates.push([
      normalizeText(p.key),
      p.name
    ]);

    (p.names || []).forEach((n) => {
      candidates.push([
        normalizeText(n),
        p.name
      ]);
    });
  });

  Object.entries(LOCAL_NAMES).forEach(
    ([k, v]) => {
      candidates.push([normalizeText(k), v]);
    }
  );

  candidates.sort(
    (a, b) => b[0].length - a[0].length
  );

  function findPlaces(text) {
    const lower =
      ' ' +
      normalizeText(text).replace(/[?!.,।]/g, ' ') +
      ' ';

    const hits = [];
    const used = [];

    for (const [k, name] of candidates) {

      if (
        !k ||
        (/^[a-z .()-]+$/.test(k) && k.length < 4)
      ) {
        continue;
      }

      let at = lower.indexOf(k);

      while (at >= 0) {

        const isAscii = /^[a-z .()-]+$/.test(k);

        const okB =
          !isAscii ||
          (
            !/[a-z]/.test(lower[at - 1]) &&
            !/[a-z]/.test(lower[at + k.length])
          );

        const overlap = used.some(
          ([s, e]) =>
            at < e && at + k.length > s
        );

        if (okB && !overlap) {
          hits.push([at, name]);
          used.push([at, at + k.length]);
          break;
        }

        at = lower.indexOf(k, at + 1);
      }

      if (hits.length >= 3) break;
    }

    hits.sort((a, b) => a[0] - b[0]);

    const out = [];

    hits.forEach(([, n]) => {
      if (!out.includes(n)) out.push(n);
    });

    return out;
  }

  function kbSearch(text, lang) {

    const query = searchText(text);
    const groups = matchGroups(query);

    return db.all('knowledge')
      .filter((k) => k.active !== false)
      .map((k) => ({
        k,
        score: scoreRecord(k, query, groups)
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ k, score }) => ({
        topic: k.topic,

        text: localizedText(k, lang),

        context:
          localizedText(k, lang) ||
          localizedText(k, 'en'),

        link: k.link,
        score,
      }));
  }

  function buildRouteSpeech({ fromName, toName, sorted, lang }) {
    const count = sorted.length;
    const first = sorted[0];
    const second = sorted[1];

    const firstCat = categoryText(first.category, lang, true);
    const secondCat = second ? categoryText(second.category, lang, true) : '';

    if (lang === 'te') {
      const dep0 = speakTime(first.dep, 'te', { withAt: true });
      const arr0 = speakTime(first.arr, 'te', { withAt: true });
      const cat0 = firstCat ? `${firstCat} ` : '';

      if (count === 1) {
        return `${fromName} నుండి ${toName}కి ${dep0} ${cat0}బస్సు ఉంది, ఇది ${arr0} చేరుకుంటుంది. ప్రయాణానికి ముందు ఏపీఎస్‌ఆర్టీసీ వద్ద సమయాలను నిర్ధారించుకోండి.`;
      }

      const dep1 = speakTime(second.dep, 'te', { withAt: true });
      const cat1 = secondCat ? `${secondCat} ` : '';
      return `${fromName} నుండి ${toName}కి రోజుకు ${count} బస్సులు ఉన్నాయి. తదుపరి ${cat0}బస్సు ${dep0} బయలుదేరి ${arr0} చేరుకుంటుంది. ఆ తర్వాత ${dep1} ${cat1}బస్సు ఉంది. మిగిలిన బస్సుల వివరాలను మీరు స్క్రీన్‌పై చూడవచ్చు.`;
    }

    if (lang === 'hi') {
      const dep0 = speakTime(first.dep, 'hi', { withAt: true });
      const arr0 = speakTime(first.arr, 'hi', { withAt: true });
      const cat0 = firstCat ? `${firstCat} ` : '';

      if (count === 1) {
        return `${fromName} से ${toName} के लिए ${dep0} ${cat0}बस उपलब्ध है, जो ${arr0} पहुँचेगी। कृपया यात्रा से पहले एपीएसआरटीसी से समय की पुष्टि कर लें।`;
      }

      const dep1 = speakTime(second.dep, 'hi', { withAt: true });
      const cat1 = secondCat ? `${secondCat} ` : '';
      return `${fromName} से ${toName} के लिए रोज़ ${count} बसें उपलब्ध हैं। अगली ${cat0}बस ${dep0} रवाना होकर ${arr0} पहुँचेगी, और उसके बाद ${dep1} ${cat1}बस है। आप स्क्रीन पर बाकी बसों का विवरण देख सकते हैं।`;
    }

    const dep0 = speakTime(first.dep, 'en');
    const arr0 = speakTime(first.arr, 'en');
    const bus1 = firstCat
      ? `${indefiniteArticle(firstCat)} ${firstCat} bus`
      : 'a bus';

    if (count === 1) {
      return `There is ${bus1} from ${fromName} to ${toName} departing at ${dep0} and arriving at ${arr0}. Please confirm the timings with APSRTC before travel.`;
    }

    const dep1 = speakTime(second.dep, 'en');
    const bus2 = secondCat
      ? `${indefiniteArticle(secondCat)} ${secondCat} bus at ${dep1}`
      : `another bus at ${dep1}`;

    if (count === 2) {
      return `I found 2 buses from ${fromName} to ${toName}. The next departure is ${bus1} at ${dep0} arriving at ${arr0}, followed by ${bus2}. Please confirm the timings with APSRTC before travel.`;
    }

    return `There are ${count} daily buses from ${fromName} to ${toName}. The next departure is ${bus1} at ${dep0} arriving at ${arr0}, followed by ${bus2}. You can check the other bus timings on your screen.`;
  }

  function routeIntent(text, lang) {

    const places = findPlaces(text);

    if (places.length < 2) return null;

    const [f, t] = places;

    const fp = net.resolvePlace(f);
    const tp = net.resolvePlace(t);

    if (!fp || !tp || fp === tp) return null;

    const fromName = localPlace(fp.name, lang);
    const toName = localPlace(tp.name, lang);

    const rows = net.between(fp, tp)
      .filter(
        (x) => !['PARKING'].includes(x.s.type)
      );

    if (!rows.length) {
      const noRouteSpeech = {
        en: `I could not find a direct bus from ${fromName} to ${toName}. Please try a nearby major town or check the timetable section.`,
        te: `${fromName} నుండి ${toName}కి నేరుగా బస్సు కనబడలేదు. దయచేసి దగ్గరలోని ప్రధాన పట్టణం నుండి వెతకండి లేదా టైమ్‌టేబుల్ విభాగాన్ని చూడండి.`,
        hi: `${fromName} से ${toName} के लिए सीधी बस नहीं मिली। कृपया पास के किसी बड़े शहर से खोजें या समय-सारणी देखें।`,
      }[lang];

      return {
        text: T.routeNone[lang](fromName, toName),

        speechText: noRouteSpeech,

        link:
          `/timetable?from=${encodeURIComponent(fp.name)}` +
          `&to=${encodeURIComponent(tp.name)}`,

        intent: 'route',
      };
    }

    const now = nowIST().minutes;

    const sorted = rows
      .map((r) => ({
        ...r,
        dep: r.s.times[r.i] % 1440,
        arr: r.s.times[r.j] % 1440,
        category: resolveServiceCategory(r.s, net),
      }))
      .sort(
        (a, b) =>
          ((a.dep - now + 1440) % 1440) -
          ((b.dep - now + 1440) % 1440)
      );

    const availableCats = [
      ...new Set(
        sorted
          .map((r) => categoryText(r.category, lang, false))
          .filter(Boolean)
      ),
    ];

    const top = sorted.slice(0, 6).map((r) => {
      const cat = categoryText(r.category, lang, false);
      return cat
        ? `${hhmm(r.dep)} ${cat} #${r.s.num}`
        : `${hhmm(r.dep)} #${r.s.num}`;
    });

    return {
      text: T.routeFound[lang](
        fromName,
        toName,
        rows.length,
        top.slice(0, 4).join('; '),
        availableCats.join(', ')
      ),

      speechText: buildRouteSpeech({
        fromName,
        toName,
        sorted,
        lang,
      }),

      link:
        `/search?from=${encodeURIComponent(fp.name)}` +
        `&to=${encodeURIComponent(tp.name)}`,

      // Preserve existing frontend card structure without exposing "Category not specified".

      cards: sorted.slice(0, 6).map((r) => ({
        number: r.s.num,

        type: categoryText(r.category, lang, false),

        depart: hhmm(r.dep),

        arrive: hhmm(r.s.times[r.j]),

        board: net.stopPub(r.s.stops[r.i]).name,

        alight: net.stopPub(r.s.stops[r.j]).name,

        serviceId: r.s.id,
      })),

      intent: 'route',
    };
  }

  function pnrIntent(text, lang) {

    const p = text.match(/\bDM\d{8}\b/i);

    if (!p) return null;

    const pnr = p[0].toUpperCase();

    const m = text.match(/\b[6-9]\d{9}\b/);

    if (!m) {
      return {
        text: T.pnrNeedMobile[lang](pnr),
        link: '/ticket-status',
        intent: 'pnr',
      };
    }

    const b = db.findOne(
      'bookings',
      (x) =>
        x.pnr === pnr &&
        x.contact?.mobile === m[0]
    );

    if (!b) {
      return {
        text: T.pnrNone[lang](),
        link: '/ticket-status',
        intent: 'pnr',
      };
    }

    const L = b.legs[0];

    const from = localPlace(L.board.name, lang);
    const to = localPlace(L.alight.name, lang);

    const connector = {
      en: '→',
      te: 'నుండి',
      hi: 'से',
    }[lang];

    const ending = {
      en: '',
      te: ' వరకు',
      hi: ' तक',
    }[lang];

    return {
      text: T.pnrStatus[lang](
        pnr,
        STATUS_WORDS[b.status]?.[lang] || b.status,
        `${from} ${connector} ${to}${ending}, ${L.date} ${L.board.time}`
      ),

      link: '/ticket-status',

      intent: 'pnr',
    };
  }

  function awbIntent(text, lang) {

    const a = text.match(/\b9\d{11}\b/);

    if (!a) return null;

    const s = db.findOne(
      'shipments',
      (x) => x.awb === a[0]
    );

    if (!s) {
      return {
        text: T.awbNone[lang](),
        link: '/logistics/track',
        intent: 'awb',
      };
    }

    return {
      text: T.awb[lang](
        s.awb,
        localLabel(
          statusLabel(s.status),
          lang,
          CARGO_LABELS
        ),
        localPlace(s.origin, lang),
        localPlace(s.destination, lang)
      ),

      link: `/logistics/track?awb=${s.awb}`,

      intent: 'awb',
    };
  }

  // CHANGE 4: Improved AI language instructions
  // and consistent provider configuration.

  function providerConfig() {

    const provider = String(
      process.env.MITRA_PROVIDER || 'none'
    ).trim().toLowerCase();

    return {
      provider,
      key: process.env.MITRA_API_KEY,
    };
  }

  async function callProvider({
    message,
    lang,
    history,
    context
  }) {

    const { provider, key } = providerConfig();

    if (provider === 'none' || !key) return null;

    const instruction = {
      en: 'English. Answer in English.',

      te: 'Telugu. Write natural Telugu in Telugu script, not Romanized Telugu. Translate English context into Telugu while preserving identifiers and numbers.',

      hi: 'Hindi. Write natural Hindi in Devanagari, not Romanized Hindi. Translate English context into Hindi while preserving identifiers and numbers.',
    }[lang];

    const system = `You are APSRTC Mitra, a friendly female passenger assistance representative for APSRTC 2.0 - a student-developed PROTOTYPE proposed to APSRTC (not official). Reply in ${instruction} Use at most 90 words. The requested language is authoritative even if history or context is in another language.
Rules: Use ONLY the facts in CONTEXT. Never invent fares, schedules, rules, refund amounts, timelines or live bus locations. Never output phrases like "Category not specified", "Not available", "undefined", or "null". If the context does not answer, say so and suggest APSRTC customer support 149 / 0866-2570005. Mention that bookings, payments, wallet and tracking here are demonstrations when relevant.
CONTEXT:
${context}`;

    const msgs = [
      ...(Array.isArray(history) ? history : [])
        .slice(-6)
        .map((h) => ({
          role:
            h.role === 'user'
              ? 'user'
              : 'assistant',

          content: String(h.text).slice(0, 800),
        })),

      {
        role: 'user',
        content: message,
      },
    ];

    const ctrl = new AbortController();

    const timer = setTimeout(
      () => ctrl.abort(),
      12000
    );

    try {

      if (provider === 'anthropic') {

        const r = await fetch(
          'https://api.anthropic.com/v1/messages',
          {
            method: 'POST',

            signal: ctrl.signal,

            headers: {
              'content-type': 'application/json',
              'x-api-key': key,
              'anthropic-version': '2023-06-01',
            },

            body: JSON.stringify({
              model:
                process.env.MITRA_MODEL ||
                'claude-haiku-5-5',

              max_tokens: 800,

              system,

              messages: msgs,
            }),
          }
        );

        if (!r.ok) {
          throw new Error('provider ' + r.status);
        }

        const j = await r.json();

        return (
          j.content
            ?.map((c) => c.text)
            .join('')
            .trim() || null
        );
      }

      // OpenAI-compatible chat completions endpoint.

      const base =
        process.env.MITRA_BASE_URL ||
        'https://api.openai.com/v1';

      const r = await fetch(
        base.replace(/\/$/, '') + '/chat/completions',
        {
          method: 'POST',

          signal: ctrl.signal,

          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${key}`,
          },

          body: JSON.stringify({
            model:
              process.env.MITRA_MODEL ||
              'gpt-4o-mini',

            max_tokens: 800,

            messages: [
              {
                role: 'system',
                content: system,
              },
              ...msgs,
            ],
          }),
        }
      );

      if (!r.ok) {
        throw new Error('provider ' + r.status);
      }

      const j = await r.json();

      return (
        j.choices?.[0]?.message?.content?.trim() ||
        null
      );

    } catch (e) {

      log.warn(
        'Mitra provider failed, using knowledge base:',
        e.message
      );

      return null;

    } finally {

      clearTimeout(timer);

    }
  }

  // CHANGE 5: Reject incorrect-language AI responses.

  function correctScript(reply, lang) {

    if (!reply) return false;

    if (lang === 'en') return true;

    const letters = [...reply].filter(
      (c) => /\p{Letter}/u.test(c)
    );

    const native = letters.filter(
      (c) => SCRIPTS[lang].test(c)
    ).length;

    return (
      native > 0 &&
      native / letters.length >= 0.5
    );
  }

  // CHANGE 6: Improved chat response handling.
  // Return language metadata for frontend speech synthesis.

  async function chat({
    message,
    lang = 'en',
    history = []
  }) {

    const text = String(message || '')
      .normalize('NFC')
      .slice(0, 500);

    lang = resolveLanguage(text, lang);

    const respond = (result) => ({
      ...result,
      lang,
      locale: LOCALES[lang],
    });

    const lookupText = normalizeDigits(text);

    const tool =
      pnrIntent(lookupText, lang) ||
      awbIntent(lookupText, lang) ||
      routeIntent(lookupText, lang);

    const kb = kbSearch(text, lang);

    const { provider, key } = providerConfig();

    const providerOn =
      provider !== 'none' && !!key;

    const toolReply = () =>
      respond({
        reply: tool.text,
        speechText:
          tool.speechText ?? cleanSpeechText(tool.text, lang),
        link: tool.link,
        cards: tool.cards,
        source: 'data',
        intent: tool.intent,
      });

    if (tool && !providerOn) {
      return toolReply();
    }

    if (providerOn) {

      const context = [
        tool ? 'TOOL RESULT: ' + tool.text : '',

        ...kb
          .filter((k) => k.context)
          .map((k) => 'KB: ' + k.context),
      ]
        .filter(Boolean)
        .join('\n') || 'No matching knowledge.';

      const ai = await callProvider({
        message: text,
        lang,
        history,
        context,
      });

      if (correctScript(ai, lang)) {
        return respond({
          reply: ai,
          speechText: cleanSpeechText(ai, lang),
          link: tool?.link || kb[0]?.link,
          cards: tool?.cards,
          source: 'ai',
        });
      }

      if (tool) return toolReply();
    }

    // Do not silently return an English answer
    // when Telugu or Hindi is requested.

    if (kb[0]?.text) {
      return respond({
        reply: kb[0].text,
        speechText: cleanSpeechText(kb[0].text, lang),
        link: kb[0].link,
        source: 'faq',
        topic: kb[0].topic,
        related: kb.slice(1).map((k) => k.topic),
      });
    }

    return respond({
      reply: T.fallback[lang],
      speechText: cleanSpeechText(T.fallback[lang], lang),
      source: 'fallback',

      ...(kb[0]?.link
        ? { link: kb[0].link }
        : {}),
    });
  }

  return {
    chat,

    findPlaces,

    providerName: () => {

      const { provider, key } = providerConfig();

      return provider !== 'none' && key
        ? provider
        : 'Knowledge base (offline)';
    },
  };
}