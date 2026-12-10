// Place and bus-stop name localization [Telugu, Hindi] with phrase/phonetic fallback
// so autocomplete stops, popular routes, and stop lists localize cleanly while preserving
// the canonical English place names for API search queries.

export const PLACE_EXACT = {
  'vijayawada': ['విజయవాడ', 'विजयवाड़ा'],
  'tirupati': ['తిరుపతి', 'तिरुपति'],
  'tirupathi': ['తిరుపతి', 'तिरुपति'],
  'guntur': ['గుంటూరు', 'गुंटूर'],
  'rtc complex vsp': ['ఆర్టీసీ కాంప్లెక్స్ విశాఖపట్నం', 'आरटीसी कॉम्प्लेक्स विशाखापत्तनम'],
  'kr market': ['కె.ఆర్. మార్కెట్', 'के.आर. मार्केट'],
  'ongole': ['ఒంగోలు', 'ओंगोल'],
  'old gajuwaka': ['పాత గాజువాక', 'ओल्ड गाजुवाका'],
  'rajamahendravaram': ['రాజమహేంద్రవరం', 'राजमहेंद्रवरम'],
  'rajahmundry': ['రాజమహేంద్రవరం', 'राजमहेंद्रवरम'],
  'nad x road': ['ఎన్‌ఏడీ ఎక్స్ రోడ్', 'एनएडी एक्स रोड'],
  'benz circle': ['బెంజ్ సర్కిల్', 'बेंज सर्किल'],
  'nellore': ['నెల్లూరు', 'नेल्लोर'],
  'kurnool': ['కర్నూలు', 'कर्नूल'],
  'vizianagaram': ['విజయనగరం', 'विजयनगरम'],
  'visakhapatnam': ['విశాఖపట్నం', 'विशाखापत्तनम'],
  'vizag': ['విశాఖపట్నం', 'विशाखापत्तनम'],
  'chittoor': ['చిత్తూరు', 'चित्तूर'],
  'narasaraopet': ['నరసరావుపేట', 'नरसारावपेट'],
  'tirumala': ['తిరుమల', 'तिरुमला'],
  'srikakulam': ['శ్రీకాకుళం', 'श्रीकाकुलम'],
  'kadapa': ['కడప', 'कडपा'],
  'anantapur': ['అనంతపురం', 'अनंतपुर'],
  'kakinada': ['కాకినాడ', 'काकीनाडा'],
  'ibrahimpatnam': ['ఇబ్రహీంపట్నం', 'इब्राहीमपट्टनम'],
  'kancharapalem': ['కంచరపాలెం', 'कंचरपालेम'],
  'venkojipalem': ['వెంకోజీపాలెం', 'वेंकोजीपालेम'],
  'maddilapalem': ['మద్దిలపాలెం', 'मद्दिलपालेम'],
  'sri kala hasthi': ['శ్రీకాళహస్తి', 'श्रीकालहस्ती'],
  'srikalahasti': ['శ్రీకాళహస్తి', 'श्रीकालहस्ती'],
  'eluru': ['ఏలూరు', 'एलूरु'],
  'nandyal': ['నంద్యాల', 'नंद्याल'],
  'chilakaluripet': ['చిలకలూరిపేట', 'चिलकलुरिपेट'],
  'renigunta': ['రేణిగుంట', 'रेणिगुंटा'],
  'veternary hospital': ['వెటర్నరీ ఆసుపత్రి', 'वेटरनरी अस्पताल'],
  'veterinary hospital': ['వెటర్నరీ ఆసుపత్రి', 'वेटरनरी अस्पताल'],
  'anandapuram': ['ఆనందపురం', 'आनंदपुरम'],
  'madanapally': ['మదనపల్లె', 'मदनपल्ली'],
  'madanapalle': ['మదనపల్లె', 'मदनपल्ली'],
  'gopalapatnam': ['గోపాలపట్నం', 'गोपालपट्टनम'],
  'carshed-vsp': ['కార్‌షెడ్ విశాఖపట్నం', 'कारशेड विशाखापत्तनम'],
  'autonagar bus station': ['ఆటోనగర్ బస్ స్టేషన్', 'ऑटोनगर बस स्टेशन'],
  'ravulapalem': ['రావులపాలెం', 'रावुलपालेम'],
  'new gajuwaka': ['కొత్త గాజువాక', 'न्यू गाजुवाका'],
  'kankipadu': ['కంకిపాడు', 'कंकिपाडु'],
  'jagadamba': ['జగదాంబ', 'जगदंबा'],
  'annavaram': ['అన్నవరం', 'अन्नवरम'],
  'hanuman junction': ['హనుమాన్ జంక్షన్', 'हनुमान जंक्शन'],
  'vccbank': ['వీసీసీ బ్యాంక్', 'वीसीसी बैंक'],
  'gudur': ['గూడూరు', 'गूडूर'],
  'madhurawada': ['మధురవాడ', 'मधुरवाड़ा'],
  'gannavaram': ['గన్నవరం', 'गन्नवरम'],
  'mydukur': ['మైదుకూరు', 'मायदुकुर'],
  'marikavalasa': ['మారికవలస', 'मारिकावलसा'],
  'anakapalli': ['అనకాపల్లి', 'अनकापल्ली'],
  'anakapalle': ['అనకాపల్లి', 'अनकापल्ली'],
  'tenali': ['తెనాలి', 'तेनाली'],
  'bhimavaram': ['భీమవరం', 'भीमवरम'],
  'gudivada': ['గుడివాడ', 'गुडिवाड़ा'],
  'gurudwara jn': ['గురుద్వారా జంక్షన్', 'गुरुद्वारा जंक्शन'],
  'kavali': ['కావలి', 'कावली'],
  'narakoduru': ['నరకోడూరు', 'नरकोडुरु'],
  'darga': ['దర్గా', 'दरगाह'],
  'boyapalem': ['బోయపాలెం', 'बोयापालेम'],
  'guntupalle': ['గుంటుపల్లె', 'गुंटुपल्ली'],
  'ramachandrapuram': ['రామచంద్రాపురం', 'रामचंद्रपुरम'],
  'zoopark': ['జూపార్క్', 'ज़ू पार्क'],
  'jonnada': ['జొన్నాడ', 'जोन्नाडा'],
  'gollapudi': ['గొల్లపూడి', 'गोल्लापुडी'],
  'scindia': ['సింధియా', 'सिंधिया'],
  'proddutur': ['ప్రొద్దుటూరు', 'प्रोद्दुतुर'],
  'proddatur': ['ప్రొద్దుటూరు', 'प्रोद्दुतुर'],
  'alipiri-garuda circle': ['అలిపిరి-గరుడ సర్కిల్', 'अलिपिरी-गरुड़ सर्किल'],
  'pendurthi': ['పెందుర్తి', 'पेंदुर्ती'],
  'poranki': ['పోరంకి', 'पोरंकी'],
  'naidupet': ['నాయుడుపేట', 'नायडूपेट'],
  'sriharipuram-cg': ['శ్రీహరిపురం-సీజీ', 'श्रीहरिपुरम-सीजी'],
  'sheelanagar': ['శీలానగర్', 'शीलानगर'],
  'city terminal': ['సిటీ టెర్మినల్', 'सिटी टर्मिनल'],
  'convent': ['కాన్వెంట్', 'कॉन्वेंट'],
  'challapallibunglaw': ['చల్లపల్లి బంగ్లా', 'चल्लापल्ली बंगला'],
  'puttur': ['పుత్తూరు', 'पुत्तूर'],
  'marripalem': ['మర్రిపాలెం', 'मर्रिपालेम'],
  'penamaluru x road': ['పెనమలూరు ఎక్స్ రోడ్', 'पेनमलूरु एक्स रोड'],
  'tagarapu valasa citybus stop': ['తగరపువలస సిటీ బస్ స్టాప్', 'तगरपुवलसा सिटी बस स्टॉप'],
  'malkapuram-vsp': ['మల్కాపురం విశాఖపట్నం', 'मलकापुरम विशाखापत्तनम'],
  'vinukonda': ['వినుకొండ', 'विनुकोंडा'],
  'palamaneru': ['పలమనేరు', 'पलमनेर'],
  'palamaner': ['పలమనేరు', 'पलमनेर'],
  'simhachalam': ['సింహాచలం', 'सिंहाचलम'],
  'simhachalam hill': ['సింహాచలం కొండ', 'सिंहाचलम पहाड़ी'],
  'srinivasanagar': ['శ్రీనివాసనగర్', 'श्रीनिवासनगर'],
  'amalapuram': ['అమలాపురం', 'अमलापुरम'],
  'piduguralla': ['పిడుగురాళ్ళ', 'पिडुगुराल्ला'],
  'hyderabad': ['హైదరాబాద్', 'हैदराबाद'],
  'kadiri': ['కదిరి', 'कदिरी'],
  'perecherla': ['పేరేచర్ల', 'पेरेचेरला'],
  'putalapattu': ['పూతలపట్టు', 'पुतलपट्टु'],
  'machilipatnam': ['మచిలీపట్నం', 'मछलीपट्टनम'],
  'railway station vsp': ['రైల్వే స్టేషన్ విశాఖపట్నం', 'रेलवे स्टेशन विशाखापत्तनम'],
  'vijayaspinning mill': ['విజయ స్పిన్నింగ్ మిల్', 'विजय स्पिनिंग मिल'],
  'gajapathinagaram': ['గజపతినగరం', 'गजपतिनगरम'],
  'podili': ['పొదిలి', 'पोदिली'],
  'piler': ['పీలేరు', 'पीलेरु'],
  'kummaripalem': ['కుమ్మరిపాలెం', 'कुम्मरिपालेम'],
  'vuyyuru': ['ఉయ్యూరు', 'उय्यूरु'],
  'industrial estate': ['ఇండస్ట్రియల్ ఎస్టేట్', 'इंडस्ट्रियल एस्टेट'],
  'budampadu': ['బుడంపాడు', 'बुडंपाडु'],
  'parvathipuram': ['పార్వతీపురం', 'पार्वतीपुरम'],
  'rayachoti': ['రాయచోటి', 'रायचोटी'],
  'srinagar': ['శ్రీనగర్', 'श्रीनगर'],
  'vepagunta': ['వేపగుంట', 'वेपगुंटा'],
  'medarametla': ['మేదరమెట్ల', 'मेदरमेटला'],
  'old head post office': ['పాత హెడ్ పోస్ట్ ఆఫీస్', 'पुराना हेड पोस्ट ऑफिस'],
  'sattenapally': ['సత్తెనపల్లి', 'सत्तेनपल्ली'],
  'sattenapalle': ['సత్తెనపల్లి', 'सत्तेनपल्ली'],
  'purnamarket-vsp': ['పూర్ణమార్కెట్ విశాఖపట్నం', 'पूर्णामार्केट विशाखापत्तनम'],
  'ponnur': ['పొన్నూరు', 'पोन्नूर'],
  'narsipatnam': ['నర్సీపట్నం', 'नरसीपट्टनम'],
  'markapur': ['మార్కాపురం', 'मार्कापुरम'],
  'allagadda': ['ఆళ్ళగడ్డ', 'अल्लागड्डा'],
  'nandikotkur': ['నందికొట్కూరు', 'नंदिकोटकुर'],
  'dharmavaram': ['ధర్మవరం', 'धर्मवरम'],
  'yendada': ['ఎండాడ', 'येंडाडा'],
  'nendragunta': ['నేండ్రగుంట', 'नेंद्रगुंटा'],
  'nagarjuna university': ['నాగార్జున విశ్వవిద్యాలయం', 'नागार्जुन विश्वविद्यालय'],
  'chodavaram': ['చోడవరం', 'चोडवरम'],
  'tadipatri': ['తాడిపత్రి', 'ताडिपत्री'],
  'rajam': ['రాజాం', 'राजम'],
  'rayanapadu x road': ['రాయనపాడు ఎక్స్ రోడ్', 'रायनपाडु एक्स रोड'],
  'chinamushidivada': ['చినముషిడివాడ', 'चिनमुशिदिवाड़ा'],
  'palakollu': ['పాలకొల్లు', 'पालकोल्लु'],
  'vemagiri': ['వేమగిరి', 'वेमगिरि'],
  'bobbili': ['బొబ్బిలి', 'बोब्बिली'],
  'ramabadrapuram': ['రామభద్రాపురం', 'रामभद्रापुरम'],
  'tuni': ['తుని', 'तुनी'],
  'autonagar': ['ఆటోనగర్', 'ऑटोनगर'],
  'tummalapalem x roa': ['తుమ్మలపాలెం ఎక్స్ రోడ్', 'तुम्मलपालेम एक्स रोड'],
  'kurmannapalem-vsp': ['కూర్మన్నపాలెం విశాఖపట్నం', 'कुर्मन्नापालेम विशाखापत्तनम'],
  'chebrolu-gnt': ['చేబ్రోలు-గుంటూరు', 'चेब्रोलु-गुंटूर'],
  'iltd junction': ['ఐఎల్‌టీడీ జంక్షన్', 'आईएलटीडी जंक्शन'],
  'rajupalem': ['రాజుపాలెం', 'राजुपालेम'],
  'samarlakota': ['సామర్లకోట', 'सामरलकोटा'],
  'samalkot': ['సామర్లకోట', 'सामरलकोटा'],
  'chirala': ['చీరాల', 'चिराला'],
  'badvel': ['బద్వేల్', 'बदवेल'],
  'y junction': ['వై జంక్షన్', 'वाई जंक्शन'],
  'macherla': ['మాచర్ల', 'माचरला'],
  'peddapadu': ['పెద్దపాడు', 'पेद्दापाडु'],
  'mangalagiri': ['మంగళగిరి', 'मंगलगिरि'],
  'nandigama': ['నందిగామ', 'नंदीगामा'],
  'sub station gwk': ['సబ్ స్టేషన్ గాజువాక', 'सब स्टेशन गाजुवाका'],
  'chennai': ['చెన్నై', 'चेन्नई'],
  'bengaluru': ['బెంగళూరు', 'बेंगलुरु'],
  'bangalore': ['బెంగళూరు', 'बेंगलुरु'],
  'srisailam': ['శ్రీశైలం', 'श्रीशैलम'],
  'araku': ['అరకు', 'अराकू'],
  'arakuvalley': ['అరకు లోయ', 'अराकू घाटी'],
  'borra caves - ananthagiri': ['బొర్రా గుహలు - అనంతగిరి', 'बोर्रा गुफाएँ - अनंतगिरि'],
  'borra junction': ['బొర్రా జంక్షన్', 'बोर्रा जंक्शन'],
  'gandikota': ['గండికోట', 'गंडिकोटा'],
  'jammalamadugu': ['జమ్మలమడుగు', 'जम्मलमडुगु'],
  'antarvedi': ['అంతర్వేది', 'अंतरवेदी'],
  'dindi': ['దిండి', 'डिंडी'],
  'kailasagiri': ['కైలాసగిరి', 'कैलासगिरि'],
  'rushikonda': ['రుషికొండ', 'ऋषिकोंडा'],
  'lambasingi': ['లంబసింగి', 'लंबसिंगी'],
  'lambasingi junction': ['లంబసింగి జంక్షన్', 'लंबसिंगी जंक्शन'],
  'chintapalle': ['చింతపల్లి', 'चिंतपल्ली'],
  'bapatla': ['బాపట్ల', 'बापटला'],
  'kandukur': ['కందుకూరు', 'कंदुकूर'],
  'tadepalligudem': ['తాడేపల్లిగూడెం', 'ताडेपल्लीगुडेम'],
  'tanuku': ['తణుకు', 'तनुकु'],
  'nuzvid': ['నూజివీడు', 'नूज़िवीडु'],
  'repalle': ['రేపల్లె', 'रेपल्ले'],
  'sullurpeta': ['సూళ్లూరుపేట', 'सूलूरपेट'],
  'puttaparthi': ['పుట్టపర్తి', 'पुट्टपर्थी'],
  'hindupur': ['హిందూపురం', 'हिंदूपुर'],
  'adoni': ['ఆదోని', 'आदोनी'],
  'guntakal': ['గుంతకల్', 'गुंतकल'],
  'yemmiganur': ['యెమ్మిగనూరు', 'येम्मिगनूर'],
  'mantralayam': ['మంత్రాలయం', 'मंत्रालयम'],
  'pulivendula': ['పులివెందుల', 'पुलिवेंदुला'],
  'dhone': ['ధోన్', 'धोन'],
  'pithapuram': ['పిఠాపురం', 'पिठापुरम'],
  'peddapuram': ['పెద్దాపురం', 'पेद्दापुरम'],
  'mandapeta': ['మండపేట', 'मंडपेटा'],
  'kovvur': ['కొవ్వూరు', 'कोव्वूर'],
  'nidadavole': ['నిడదవోలు', 'निददवोलु'],
  'jangareddygudem': ['జంగారెడ్డిగూడెం', 'जंगारेड्डीगुडेम'],
  'tiruvuru': ['తిరువూరు', 'तिरुवूरु'],
  'jaggayyapeta': ['జగ్గయ్యపేట', 'जग्गय्यापेट'],
  'kuppam': ['కుప్పం', 'कुप्पम'],
  'pandit nehru bus station': ['పండిట్ నెహ్రూ బస్ స్టేషన్', 'पंडित नेहरू बस स्टेशन'],
  'pnbs': ['పీఎన్‌బీఎస్', 'पीएनबीएस'],
  'mgbs': ['ఎంజీబీఎస్', 'एमजीबीएस'],
  'jbs': ['జేబీఎస్', 'जेबीएस'],
};

const TOKEN_T = {
  'rtc': ['ఆర్టీసీ', 'आरटीसी'],
  'complex': ['కాంప్లెక్స్', 'कॉम्प्लेक्स'],
  'vsp': ['విశాఖపట్నం', 'विशाखापत्तनम'],
  'gnt': ['గుంటూరు', 'गुंटूर'],
  'vja': ['విజయవాడ', 'विजयवाड़ा'],
  'tpt': ['తిరుపతి', 'तिरुपति'],
  'rjy': ['రాజమహేంద్రవరం', 'राजमहेंद्रवरम'],
  'gwk': ['గాజువాక', 'गाजुवाका'],
  'bus': ['బస్', 'बस'],
  'stand': ['స్టాండ్', 'स्टैंड'],
  'station': ['స్టేషన్', 'स्टेशन'],
  'stop': ['స్టాప్', 'स्टॉप'],
  'citybus': ['సిటీబస్', 'सिटीबस'],
  'city': ['సిటీ', 'सिटी'],
  'railway': ['రైల్వే', 'रेलवे'],
  'jn': ['జంక్షన్', 'जंक्शन'],
  'junction': ['జంక్షన్', 'जंक्शन'],
  'circle': ['సర్కిల్', 'सर्किल'],
  'cross': ['క్రాస్', 'क्रॉस'],
  'x': ['ఎక్స్', 'एक्स'],
  'road': ['రోడ్', 'रोड'],
  'roa': ['రోడ్', 'रोड'],
  'main': ['మెయిన్', 'मेन'],
  'bypass': ['బైపాస్', 'बाईपास'],
  'highway': ['హైవే', 'हाईवे'],
  'market': ['మార్కెట్', 'मार्केट'],
  'hospital': ['ఆసుపత్రి', 'अस्पताल'],
  'college': ['కళాశాల', 'कॉलेज'],
  'school': ['పాఠశాల', 'स्कूल'],
  'university': ['విశ్వవిద్యాలయం', 'विश्वविद्यालय'],
  'temple': ['దేవాలయం', 'मंदिर'],
  'church': ['చర్చి', 'चर्च'],
  'masjid': ['మసీదు', 'मस्जिद'],
  'colony': ['కాలనీ', 'कॉलोनी'],
  'nagar': ['నగర్', 'नगर'],
  'palem': ['పాలెం', 'पालेम'],
  'puram': ['పురం', 'पुरम'],
  'palli': ['పల్లి', 'पल्ली'],
  'pally': ['పల్లి', 'पल्ली'],
  'pet': ['పేట', 'पेट'],
  'peta': ['పేట', 'पेट'],
  'centre': ['సెంటర్', 'सेंटर'],
  'center': ['సెంటర్', 'सेंटर'],
  'gate': ['గేట్', 'गेट'],
  'bridge': ['బ్రిడ్జ్', 'ब्रिज'],
  'park': ['పార్క్', 'पार्क'],
  'bank': ['బ్యాంక్', 'बैंक'],
  'post': ['పోస్ట్', 'पोस्ट'],
  'office': ['ఆఫీస్', 'ऑफिस'],
  'head': ['హెడ్', 'हेड'],
  'old': ['పాత', 'पुराना'],
  'new': ['కొత్త', 'नया'],
  'east': ['తూర్పు', 'पूर्व'],
  'west': ['పడమర', 'पश्चिम'],
  'north': ['ఉత్తరం', 'उत्तर'],
  'south': ['దక్షిణం', 'दक्षिण'],
  'hill': ['కొండ', 'पहाड़ी'],
  'hills': ['కొండలు', 'पहाड़ियाँ'],
  'sub': ['సబ్', 'सब'],
  'terminal': ['టెర్మినల్', 'टर्मिनल'],
  'depot': ['డిపో', 'डिपो'],
  'industrial': ['ఇండస్ట్రియల్', 'इंडस्ट्रियल'],
  'estate': ['ఎస్టేట్', 'एस्टेट'],
  'statue': ['విగ్రహం', 'मूर्ति'],
  'village': ['గ్రామం', 'गाँव'],
  'fort': ['కోట', 'किला'],
  'beach': ['బీచ్', 'बीच'],
  'dam': ['ఆనకట్ట', 'बांध'],
  'caves': ['గుహలు', 'गुफाएँ'],
};

// Lightweight phonetic Latin -> Telugu / Devanagari transliteration for arbitrary GTFS stop names
const TE_VOWEL_IND = { aa: 'ఆ', ee: 'ఈ', oo: 'ఊ', ai: 'ఐ', au: 'ఔ', ou: 'ఔ', a: 'అ', e: 'ఎ', i: 'ఇ', o: 'ఒ', u: 'ఉ' };
const TE_VOWEL_MATRA = { aa: 'ా', ee: 'ీ', oo: 'ూ', ai: 'ై', au: 'ౌ', ou: 'ౌ', a: '', e: 'ె', i: 'ి', o: 'ొ', u: 'ు' };
const TE_CONS = {
  ksh: 'క్ష', kh: 'ఖ', gh: 'ఘ', chh: 'ఛ', ch: 'చ', jh: 'ఝ', th: 'థ', dh: 'ధ', ph: 'ఫ', bh: 'భ', sh: 'శ',
  ng: 'ంగ', nk: 'ంక', nd: 'ంద', nt: 'ంత', mp: 'ంప', mb: 'ంబ',
  k: 'క', g: 'గ', c: 'క', j: 'జ', t: 'ట', d: 'డ', n: 'న', p: 'ప', f: 'ఫ', b: 'బ', m: 'మ',
  y: 'య', r: 'ర', l: 'ల', v: 'వ', w: 'వ', s: 'స', h: 'హ', z: 'జ', q: 'క్వ', x: 'క్స్',
};
const HI_VOWEL_IND = { aa: 'आ', ee: 'ई', oo: 'ऊ', ai: 'ऐ', au: 'औ', ou: 'औ', a: 'अ', e: 'ए', i: 'इ', o: 'ओ', u: 'उ' };
const HI_VOWEL_MATRA = { aa: 'ा', ee: 'ी', oo: 'ू', ai: 'ै', au: 'ौ', ou: 'ौ', a: '', e: 'े', i: 'ि', o: 'ो', u: 'ु' };
const HI_CONS = {
  ksh: 'क्ष', kh: 'ख', gh: 'घ', chh: 'छ', ch: 'च', jh: 'झ', th: 'थ', dh: 'ध', ph: 'फ', bh: 'भ', sh: 'श',
  ng: 'ंग', nk: 'ंक', nd: 'ंद', nt: 'ंत', mp: 'ंप', mb: 'ंब',
  k: 'क', g: 'ग', c: 'क', j: 'ज', t: 'ट', d: 'ड', n: 'न', p: 'प', f: 'फ', b: 'ब', m: 'म',
  y: 'य', r: 'र', l: 'ल', v: 'व', w: 'व', s: 'स', h: 'ह', z: 'ज़', q: 'क्व', x: 'क्स',
};

const CONS_KEYS = Object.keys(TE_CONS).sort((a, b) => b.length - a.length);
const VOW_KEYS = Object.keys(TE_VOWEL_IND).sort((a, b) => b.length - a.length);

function translitWord(word, lang) {
  const s = word.toLowerCase();
  const V_IND = lang === 'te' ? TE_VOWEL_IND : HI_VOWEL_IND;
  const V_MAT = lang === 'te' ? TE_VOWEL_MATRA : HI_VOWEL_MATRA;
  const CONS = lang === 'te' ? TE_CONS : HI_CONS;
  const VIRAMA = lang === 'te' ? '్' : '्';

  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (!/[a-z]/.test(ch)) {
      out += word[i];
      i++;
      continue;
    }
    const ck = CONS_KEYS.find((k) => s.startsWith(k, i));
    if (ck) {
      let cGlyph = CONS[ck];
      i += ck.length;
      // Handle doubled consonant (e.g., "ll", "pp", "tt")
      if (ck.length === 1 && s[i] === ck && ck !== 'x') {
        cGlyph = CONS[ck] + VIRAMA + CONS[ck];
        i++;
      }
      const vk = VOW_KEYS.find((k) => s.startsWith(k, i));
      if (vk) {
        out += cGlyph + V_MAT[vk];
        i += vk.length;
      } else if (i < s.length && /[a-z]/.test(s[i])) {
        out += cGlyph + VIRAMA;
      } else {
        out += cGlyph + (ck.length === 1 && 'kgtpbd'.includes(ck) && lang === 'te' ? '్' : '');
      }
      continue;
    }
    const vk = VOW_KEYS.find((k) => s.startsWith(k, i));
    if (vk) {
      out += V_IND[vk];
      i += vk.length;
      continue;
    }
    i++;
  }
  return out || word;
}

export function translatePlace(name, lang) {
  if (!name || lang === 'en') return name;
  const idx = lang === 'te' ? 0 : lang === 'hi' ? 1 : -1;
  if (idx < 0) return name;

  const trimmed = String(name).trim();
  const key = trimmed.toLowerCase();
  if (PLACE_EXACT[key]) return PLACE_EXACT[key][idx];

  // Tokenize preserving separators (-, /, spaces, parentheses)
  return trimmed.replace(/[A-Za-z]+/g, (word) => {
    const lw = word.toLowerCase();
    if (PLACE_EXACT[lw]) return PLACE_EXACT[lw][idx];
    if (TOKEN_T[lw]) return TOKEN_T[lw][idx];
    return translitWord(word, lang);
  });
}

// Map typed Telugu/Hindi place query back to English prefix for /api/places search
let REV_MAP = null;
function getRevMap() {
  if (REV_MAP) return REV_MAP;
  REV_MAP = [];
  for (const [en, [te, hi]] of Object.entries(PLACE_EXACT)) {
    REV_MAP.push([te, en], [hi, en]);
  }
  for (const [en, [te, hi]] of Object.entries(TOKEN_T)) {
    REV_MAP.push([te, en], [hi, en]);
  }
  return REV_MAP;
}

export function toSearchQuery(input) {
  const q = String(input || '').trim();
  if (!q || !/[\u0C00-\u0C7F\u0900-\u097F]/.test(q)) return q;
  const exact = getRevMap().find(([loc]) => loc === q);
  if (exact) return exact[1];
  const prefix = getRevMap().find(([loc]) => loc.startsWith(q));
  if (prefix) return prefix[1];
  const contains = getRevMap().find(([loc]) => loc.includes(q));
  return contains ? contains[1] : q;
}
