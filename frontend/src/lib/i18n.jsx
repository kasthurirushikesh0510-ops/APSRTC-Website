import React, { createContext, useContext, useEffect, useState } from 'react';

const S = {
  home: ['Home', 'హోమ్', 'होम'],
  book: ['Book Tickets', 'టికెట్ బుకింగ్', 'टिकट बुक करें'],
  status: ['Ticket Status', 'టికెట్ స్థితి', 'टिकट स्थिति'],
  cancel: ['Cancel Ticket', 'టికెట్ రద్దు', 'टिकट रद्द करें'],
  track: ['Track Service', 'బస్సు ట్రాకింగ్', 'बस ट्रैक करें'],
  timetable: ['TimeTable', 'టైమ్‌టేబుల్', 'समय-सारणी'],
  gallery: ['Gallery', 'గ్యాలరీ', 'गैलरी'],
  wallet: ['Wallet', 'వాలెట్', 'वॉलेट'],
  grievance: ['Grievance', 'ఫిర్యాదు', 'शिकायत'],
  logistics: ['Logistics', 'లాజిస్టిక్స్', 'लॉजिस्टिक्स'],
  women: ["Women's Travel Information", 'మహిళల ప్రయాణ సమాచారం', 'महिला यात्रा जानकारी'],
  buspass: ['Digital Bus Pass Information', 'డిజిటల్ బస్ పాస్ సమాచారం', 'डिजिटल बस पास जानकारी'],
  tourism: ['Tourism Explorer', 'పర్యాటక దర్శిని', 'पर्यटन एक्सप्लोरर'],
  mitra: ['APSRTC Mitra', 'APSRTC మిత్ర', 'APSRTC मित्र'],
  account: ['My Account', 'నా ఖాతా', 'मेरा खाता'],
  help: ['Help and Support', 'సహాయం', 'सहायता'],
  contact: ['Contact Us', 'సంప్రదించండి', 'संपर्क करें'],
  more: ['Services', 'సేవలు', 'सेवाएँ'],
  login: ['Login / Register', 'లాగిన్ / నమోదు', 'लॉगिन / रजिस्टर'],
  proto: ['Andhra Pradesh State Road Transport Corporation — Digital Services', 'ఆంధ్రప్రదేశ్ రాష్ట్ర రోడ్డు రవాణా సంస్థ — డిజిటల్ సేవలు', 'आंध्र प्रदेश राज्य सड़क परिवहन निगम — डिजिटल सेवाएँ'],
  helpline: ['24x7 helpline', '24x7 హెల్ప్‌లైన్', '24x7 हेल्पलाइन'],
  heroTitle: ['Travel Across Andhra Pradesh with Confidence', 'నమ్మకంతో ఆంధ్రప్రదేశ్ అంతటా ప్రయాణించండి', 'भरोसे के साथ पूरे आंध्र प्रदेश में यात्रा करें'],
  heroText: ['Book your journey, explore destinations, track buses and access passenger services in one place.', 'మీ ప్రయాణాన్ని బుక్ చేయండి, ప్రదేశాలను అన్వేషించండి, బస్సులను ట్రాక్ చేయండి — అన్ని ప్రయాణికుల సేవలు ఒకే చోట.', 'अपनी यात्रा बुक करें, गंतव्य खोजें, बसें ट्रैक करें और सभी यात्री सेवाएँ एक ही जगह पाएँ।'],
  from: ['From', 'బయలుదేరే ఊరు', 'कहाँ से'],
  to: ['To', 'చేరే ఊరు', 'कहाँ तक'],
  date: ['Journey date', 'ప్రయాణ తేదీ', 'यात्रा तिथि'],
  returnDate: ['Return date', 'తిరుగు తేదీ', 'वापसी तिथि'],
  passengers: ['Passengers', 'ప్రయాణికులు', 'यात्री'],
  search: ['Search buses', 'బస్సులు వెతకండి', 'बसें खोजें'],
  oneWay: ['One way', 'ఒక వైపు', 'एक तरफ़'],
  roundTrip: ['Round trip', 'రౌండ్ ట్రిప్', 'राउंड ट्रिप'],
  popular: ['Popular routes', 'ప్రముఖ మార్గాలు', 'लोकप्रिय मार्ग'],
  announcements: ['Important announcements', 'ముఖ్య ప్రకటనలు', 'महत्वपूर्ण घोषणाएँ'],
  services: ['Passenger services', 'ప్రయాణికుల సేవలు', 'यात्री सेवाएँ'],
  faq: ['Frequently asked questions', 'తరచుగా అడిగే ప్రశ్నలు', 'अक्सर पूछे जाने वाले प्रश्न'],
  tagline: ['Your Journey. Our Responsibility.', 'మీ ప్రయాణం. మా బాధ్యత.', 'आपकी यात्रा. हमारी ज़िम्मेदारी.'],
  askMitra: ['Ask APSRTC Mitra', 'APSRTC మిత్రను అడగండి', 'APSRTC मित्र से पूछें'],
};
const IDX = { en: 0, te: 1, hi: 2 };
const LangCtx = createContext({ lang: 'en', t: (k) => S[k]?.[0] || k, setLang: () => {} });

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => { try { return localStorage.getItem('lang') || 'en'; } catch { return 'en'; } });
  const setLang = (l) => { setLangState(l); try { localStorage.setItem('lang', l); } catch {} };
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const t = (k) => S[k]?.[IDX[lang]] || S[k]?.[0] || k;
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>;
}
export const useLang = () => useContext(LangCtx);
export const LANGS = [{ code: 'en', label: 'English' }, { code: 'te', label: 'తెలుగు' }, { code: 'hi', label: 'हिन्दी' }];
