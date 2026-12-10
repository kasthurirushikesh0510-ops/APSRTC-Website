import React from 'react';
import { useTitle } from '../../lib/core.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { PageHero } from '../../components/ui.jsx';

const PRIVACY = {
  en: [
    ['Information collected', 'Passenger names, ages, genders and a mobile number/email for ticket bookings; account details when you register; grievance and cargo enquiry text you submit.'],
    ['Sensitive data protection', 'Card CVVs, banking passwords, UPI PINs, Aadhaar numbers or images, SADAREM IDs, disability certificates or medical information are never collected.'],
    ['Data security', 'Passwords are hashed with scrypt; sessions use signed, HTTP-only cookies; administrators see masked mobile numbers unless their role requires full details, and every admin action is written to an audit log.'],
    ['AI assistant privacy', 'If an AI provider is configured for APSRTC Mitra, only the chat message and public knowledge-base context are sent to answer your query.'],
    ['Retention', 'Account, booking and grievance records are retained in accordance with portal operational settings.'],
    ['Contact', 'For questions about privacy or data handling, contact the support desk (see Contact Us).'],
  ],
  te: [
    ['సేకరించే సమాచారం', 'టికెట్ బుకింగ్‌ల కోసం ప్రయాణికుల పేర్లు, వయస్సు, లింగం మరియు మొబైల్ నంబర్/ఇమెయిల్; నమోదు చేసినప్పుడు ఖాతా వివరాలు; మీరు సమర్పించే ఫిర్యాదు మరియు కార్గో విచారణ వివరాలు.'],
    ['సున్నితమైన డేటా రక్షణ', 'కార్డు CVVలు, బ్యాంకింగ్ పాస్‌వర్డ్‌లు, UPI పిన్‌లు, ఆధార్ నంబర్లు లేదా చిత్రాలు, సదరం IDలు, వైకల్య ధృవపత్రాలు లేదా వైద్య సమాచారం ఎప్పుడూ సేకరించబడవు.'],
    ['డేటా భద్రత', 'పాస్‌వర్డ్‌లు scrypt తో హ్యాష్ చేయబడతాయి; సెషన్‌లు సంతకం చేసిన HTTP-only కుకీలను ఉపయోగిస్తాయి; ప్రతి అడ్మిన్ చర్య ఆడిట్ లాగ్‌లో నమోదు చేయబడుతుంది.'],
    ['AI సహాయకుని గోప్యత', 'APSRTC మిత్ర కోసం AI ప్రొవైడర్ కాన్ఫిగర్ చేయబడితే, మీ ప్రశ్నకు సమాధానం ఇవ్వడానికి చాట్ సందేశం మరియు పబ్లిక్ సమాచార నిధి మాత్రమే పంపబడతాయి.'],
    ['నిల్వ కాలం', 'ఖాతా, బుకింగ్ మరియు ఫిర్యాదు రికార్డులు పోర్టల్ కార్యాచరణ నియమాల ప్రకారం నిల్వ చేయబడతాయి.'],
    ['సంప్రదించండి', 'గోప్యత లేదా డేటా నిర్వహణ గురించి సందేహాలకు సపోర్ట్ డెస్క్‌ను సంప్రదించండి (సంప్రదించండి చూడండి).'],
  ],
  hi: [
    ['एकत्र की गई जानकारी', 'टिकट बुकिंग के लिए यात्रियों के नाम, आयु, लिंग और मोबाइल नंबर/ईमेल; पंजीकरण करने पर खाता विवरण; तथा आपके द्वारा दर्ज की गई शिकायत और कार्गो पूछताछ विवरण।'],
    ['संवेदनशील डेटा सुरक्षा', 'कार्ड CVV, बैंकिंग पासवर्ड, UPI PIN, आधार नंबर या चित्र, सदरम ID, दिव्यांगता प्रमाणपत्र या चिकित्सा जानकारी कभी एकत्र नहीं की जाती।'],
    ['डेटा सुरक्षा', 'पासवर्ड scrypt से हैश किए जाते हैं; सत्र हस्ताक्षरित HTTP-only कुकीज़ का उपयोग करते हैं; और प्रत्येक एडमिन कार्रवाई ऑडिट लॉग में दर्ज होती है।'],
    ['AI सहायक गोपनीयता', 'यदि APSRTC मित्र के लिए AI प्रदाता कॉन्फ़िगर है, तो उत्तर देने के लिए केवल चैट संदेश और सार्वजनिक ज्ञान-आधार संदर्भ भेजा जाता है।'],
    ['डेटा अवधि', 'खाता, बुकिंग और शिकायत रिकॉर्ड पोर्टल की संचालन सेटिंग्स के अनुसार रखे जाते हैं।'],
    ['संपर्क', 'गोपनीयता या डेटा सुरक्षा से जुड़े प्रश्नों के लिए सहायता डेस्क से संपर्क करें (संपर्क करें देखें)।'],
  ],
};

const TERMS = {
  en: [
    ['Portal terms', 'These terms govern passenger ticket reservations, e-Wallet usage, service tracking, and cargo bookings on the APSRTC Digital Portal.'],
    ['Tickets & boarding', 'Carry a copy of your e-Ticket (SMS/PDF/QR) along with a valid government-issued photo ID during travel.'],
    ['Fares and schedules', 'Fares and service schedules are displayed at the time of booking and are subject to APSRTC operating rules.'],
    ['Payments, wallet and refunds', 'Cancellation refunds follow APSRTC published cancellation slabs. Reservation fees and service charges are non-refundable.'],
    ['Tracking and cargo', 'Service tracking and cargo AWB events reflect scheduled transit and station counter updates.'],
    ['Acceptable use', 'Do not misuse booking, enquiry, or grievance services or submit unlawful content.'],
  ],
  te: [
    ['పోర్టల్ నిబంధనలు', 'ఈ నిబంధనలు APSRTC డిజిటల్ పోర్టల్‌లో ప్రయాణికుల టికెట్ రిజర్వేషన్, ఇ-వాలెట్ వినియోగం, సర్వీస్ ట్రాకింగ్ మరియు కార్గో బుకింగ్‌లకు వర్తిస్తాయి.'],
    ['టికెట్లు & బోర్డింగ్', 'ప్రయాణ సమయంలో మీ ఇ-టికెట్ (SMS/PDF/QR) తో పాటు చెల్లుబాటు అయ్యే ప్రభుత్వ ఫోటో గుర్తింపు కార్డును తీసుకెళ్లండి.'],
    ['ఛార్జీలు & సమయాలు', 'బుకింగ్ సమయంలో చూపిన ఛార్జీలు మరియు సర్వీస్ సమయాలు APSRTC నిబంధనలకు లోబడి ఉంటాయి.'],
    ['చెల్లింపులు, వాలెట్ & రీఫండ్లు', 'రద్దు రీఫండ్లు APSRTC ప్రచురించిన నిబంధనలను అనుసరిస్తాయి. రిజర్వేషన్ ఫీజు మరియు సర్వీస్ ఛార్జీలు తిరిగి ఇవ్వబడవు.'],
    ['ట్రాకింగ్ & కార్గో', 'సర్వీస్ ట్రాకింగ్ మరియు కార్గో AWB వివరాలు షెడ్యూల్డ్ ప్రయాణం మరియు స్టేషన్ కౌంటర్ అప్‌డేట్లను చూపుతాయి.'],
    ['సరైన వినియోగం', 'బుకింగ్, విచారణ లేదా ఫిర్యాదు సేవలను దుర్వినియోగం చేయవద్దు మరియు చట్టవిరుద్ధ కంటెంట్ సమర్పించవద్దు.'],
  ],
  hi: [
    ['पोर्टल की शर्तें', 'ये शर्तें APSRTC डिजिटल पोर्टल पर यात्री टिकट आरक्षण, ई-वॉलेट उपयोग, सेवा ट्रैकिंग और कार्गो बुकिंग पर लागू होती हैं।'],
    ['टिकट और बोर्डिंग', 'यात्रा के दौरान अपने ई-टिकट (SMS/PDF/QR) की प्रति और एक वैध सरकारी फोटो पहचान पत्र साथ रखें।'],
    ['किराया और समय-सारणी', 'बुकिंग के समय दिखाए गए किराए और सेवा समय APSRTC संचालन नियमों के अधीन हैं।'],
    ['भुगतान, वॉलेट और रिफंड', 'रद्दीकरण रिफंड APSRTC के प्रकाशित स्लैब के अनुसार होते हैं। आरक्षण शुल्क और सेवा शुल्क वापस नहीं किए जाते।'],
    ['ट्रैकिंग और कार्गो', 'सेवा ट्रैकिंग और कार्गो AWB अपडेट निर्धारित यात्रा और स्टेशन काउंटर विवरण को दर्शाते हैं।'],
    ['स्वीकार्य उपयोग', 'बुकिंग, पूछताछ या शिकायत सेवाओं का दुरुपयोग न करें और अवैध सामग्री सबमिट न करें।'],
  ],
};

export function LegalPage({ kind }) {
  const { lang, t } = useLang();
  useTitle(kind === 'privacy' ? t('privacyTitle') : t('termsTitle'));
  const list = (kind === 'privacy' ? PRIVACY[lang] : TERMS[lang]) || (kind === 'privacy' ? PRIVACY.en : TERMS.en);
  return (
    <>
      <PageHero title={kind === 'privacy' ? t('privacyTitle') : t('termsTitle')} subtitle={kind === 'privacy' ? t('privacySub') : t('termsSub')} crumbs={[{ label: kind === 'privacy' ? t('privacyPolicy') : t('termsCond') }]} />
      <div className="container page-body" style={{ maxWidth: 860 }}>
        <div className="card card-pad-lg stack">{list.map(([h, p]) => <div key={h}><h3>{h}</h3><p className="muted mb0">{p}</p></div>)}<p className="xs muted">{t('lastUpdatedDec')}</p></div>
      </div>
    </>
  );
}

export default LegalPage;
