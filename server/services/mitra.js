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

const SERVICE_LABELS = {
  'ordinary': ['సాధారణ బస్సు', 'साधारण बस'],
  'express': ['ఎక్స్‌ప్రెస్', 'एक्सप्रेस'],
  'super luxury': ['సూపర్ లగ్జరీ', 'सुपर लग्जरी'],
  'deluxe': ['డీలక్స్', 'डीलक्स'],
  'ultra deluxe': ['అల్ట్రా డీలక్స్', 'अल्ट्रा डीलक्स'],
  'garuda': ['గరుడ', 'गरुड़'],
  'garuda plus': ['గరుడ ప్లస్', 'गरुड़ प्लस'],
  'amaravathi': ['అమరావతి', 'अमरावती'],
  'amaravati': ['అమరావతి', 'अमरावती'],
  'indra': ['ఇంద్ర', 'इंद्र'],
  'pallevelugu': ['పల్లె వెలుగు', 'पल्ले वेलुगु'],
  'palle velugu': ['పల్లె వెలుగు', 'पल्ले वेलुगु'],
  'sapthagiri': ['సప్తగిరి', 'सप्तगिरि'],
  'metro express': ['మెట్రో ఎక్స్‌ప్రెస్', 'मेट्रो एक्सप्रेस'],
  'night rider': ['నైట్ రైడర్', 'नाइट राइडर'],
  'ac sleeper': ['ఏసీ స్లీపర్', 'एसी स्लीपर'],
  'non ac sleeper': ['నాన్ ఏసీ స్లీపర్', 'नॉन एसी स्लीपर'],
};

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
    en: (f, t, n, list) =>
      `I found ${n} service(s) a day from ${f} to ${t} in the dataset. Next departures: ${list}. Timings are from a community dataset (unofficial) - please confirm with APSRTC. Fares are not quoted here.`,

    te: (f, t, n, list) =>
      `డేటాసెట్ ప్రకారం ${f} నుండి ${t} వరకు రోజుకు ${n} బస్సు సర్వీసులు ఉన్నాయి. తదుపరి బస్సులు: ${list}. ఇవి అనధికారిక డేటాసెట్‌లోని సమయాలు. దయచేసి ఏపీఎస్‌ఆర్టీసీ వద్ద నిర్ధారించుకోండి. ఇక్కడ ఛార్జీలు ఇవ్వడం లేదు.`,

    hi: (f, t, n, list) =>
      `डेटासेट के अनुसार ${f} से ${t} तक रोज़ ${n} बस सेवाएँ हैं। अगली बसें: ${list}। ये समय अनौपचारिक डेटासेट से लिए गए हैं। कृपया एपीएसआरटीसी से पुष्टि करें। यहाँ किराया नहीं बताया गया है।`,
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

    hi: 'मुझे इसके बारे में निश्चित जानकारी नहीं है। मैं बुकिंग, टिकट स्थिति, रद्दीकरण, रिफंड, वॉलेट, समय-सारणी, ट्रैकिंग, कार्गो, शिकायत, बस पास, महिला यात्रा जानकारी और पर्यटन में मदद कर सकता हूँ। अन्य बातों के लिए एपीएसआरटीसी 149 पर कॉल करें।',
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
      return {
        text: T.routeNone[lang](fromName, toName),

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
      }))
      .sort(
        (a, b) =>
          ((a.dep - now + 1440) % 1440) -
          ((b.dep - now + 1440) % 1440)
      );

    const top = sorted.slice(0, 4).map(
      (r) =>
        `${hhmm(r.dep)} ${
          localLabel(
            net.svcSummary(r.s).typeLabel,
            lang,
            SERVICE_LABELS
          )
        } #${r.s.num}`
    );

    return {
      text: T.routeFound[lang](
        fromName,
        toName,
        rows.length,
        top.join('; ')
      ),

      link:
        `/search?from=${encodeURIComponent(fp.name)}` +
        `&to=${encodeURIComponent(tp.name)}`,

      // Preserve existing frontend card structure.

      cards: sorted.slice(0, 4).map((r) => ({
        number: r.s.num,

        type: net.svcSummary(r.s).typeLabel,

        depart: hhmm(r.dep),

        arrive: hhmm(r.s.times[r.j]),

        board: net.stopPub(r.s.stops[r.i]).name,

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

    const system = `You are APSRTC Mitra, the assistant of APSRTC 2.0 - a student-developed PROTOTYPE proposed to APSRTC (not official). Reply in ${instruction} Use at most 90 words. The requested language is authoritative even if history or context is in another language.
Rules: Use ONLY the facts in CONTEXT. Never invent fares, schedules, rules, refund amounts, timelines or live bus locations. If the context does not answer, say so and suggest APSRTC customer support 149 / 0866-2570005. Mention that bookings, payments, wallet and tracking here are demonstrations when relevant.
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
        link: kb[0].link,
        source: 'faq',
        topic: kb[0].topic,
        related: kb.slice(1).map((k) => k.topic),
      });
    }

    return respond({
      reply: T.fallback[lang],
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