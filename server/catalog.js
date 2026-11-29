// The problems Heli Saaku understands, mapped to Bengaluru's real Sahaaya
// categories (data/sahaaya_taxonomy.json). Keywords cover English, Kannada,
// Hindi and Tamil, in their own scripts and in Latin letters, because people
// speak mixed languages.

// Each problem type:
//   category, subcategory  Sahaaya's own names (the form needs them exactly)
//   keywords               what people say, any language or script
//   details                the follow-up questions worth asking, in order
//   label, phrase, ask     how the assistant names it and writes it out
//   hazard                 true for danger to life: filed URGENT, "call 112"
export const ISSUES = {
  pothole: {
    category: 'Road Maintenance(Engg)', subcategory: 'Potholes',
    keywords: ['pothole', 'potholes', 'pot hole', 'gundi', 'gundi', 'ಗುಂಡಿ', 'ಹೊಂಡ', 'honda', 'gaddha', 'gadda', 'गड्ढा', 'गड्ढे', 'kuzhi', 'kuli', 'குழி', 'road broken', 'road damaged', 'ರಸ್ತೆ ಹಾಳು', 'sadak tooti', 'सड़क टूटी'],
    details: ['size', 'since', 'harm'],
    label: { en: 'pothole', kn: 'ರಸ್ತೆ ಗುಂಡಿ', hi: 'सड़क का गड्ढा', ta: 'சாலைக் குழி' },
    phrase: { en: 'pothole on the road', kn: 'ಗುಂಡಿ ಇದೆ', hi: 'गड्ढा है', ta: 'குழி உள்ளது' },
    ask: { en: 'Please repair it.', kn: 'ದಯವಿಟ್ಟು ಸರಿಪಡಿಸಿ.', hi: 'कृपया इसकी मरम्मत करें।', ta: 'தயவுசெய்து சரிசெய்யவும்.' },
  },
  garbage: {
    category: 'Solid Waste (Garbage) Related', subcategory: 'Garbage dump',
    keywords: ['garbage', 'trash', 'waste', 'rubbish', 'dump', 'kasa', 'kasha', 'ಕಸ', 'kachra', 'kachara', 'कचरा', 'कूड़ा', 'kooda', 'kuppai', 'குப்பை'],
    notCollected: ['not collected', 'not picked', 'vehicle', 'not come', 'nahi aa', 'nahi utha', 'eduthilla', 'tegedilla', 'ತೆಗೆದಿಲ್ಲ', 'ಬಂದಿಲ್ಲ', 'नहीं उठा', 'नहीं आया', 'எடுக்கவில்லை', 'வரவில்லை', 'edukkavillai', 'barthilla', 'bandilla'],
    details: ['since'],
    label: { en: 'garbage', kn: 'ಕಸ', hi: 'कचरा', ta: 'குப்பை' },
    phrase: { en: 'garbage has not been cleared', kn: 'ಕಸ ತೆಗೆದುಕೊಂಡು ಹೋಗಿಲ್ಲ', hi: 'कचरा नहीं उठाया गया है', ta: 'குப்பை எடுக்கப்படவில்லை' },
    ask: { en: 'Please clear it.', kn: 'ದಯವಿಟ್ಟು ತೆರವುಗೊಳಿಸಿ.', hi: 'कृपया इसे साफ़ करें।', ta: 'தயவுசெய்து அகற்றவும்.' },
  },
  streetlight: {
    category: 'Electrical', subcategory: 'Street Light Not Working',
    keywords: ['street light', 'streetlight', 'street lamp', 'light not', 'lights not', 'no light', 'beedi deepa', 'deepa', 'ದೀಪ', 'ಲೈಟ್', 'batti', 'बत्ती', 'स्ट्रीट लाइट', 'light band', 'vilakku', 'விளக்கு', 'லைட்'],
    details: ['since'],
    label: { en: 'streetlight', kn: 'ಬೀದಿ ದೀಪ', hi: 'स्ट्रीट लाइट', ta: 'தெரு விளக்கு' },
    phrase: { en: 'streetlight is not working', kn: 'ಬೀದಿ ದೀಪ ಉರಿಯುತ್ತಿಲ್ಲ', hi: 'स्ट्रीट लाइट बंद है', ta: 'தெரு விளக்கு எரியவில்லை' },
    ask: { en: 'Please fix it.', kn: 'ದಯವಿಟ್ಟು ಸರಿಪಡಿಸಿ.', hi: 'कृपया ठीक करें।', ta: 'தயவுசெய்து சரிசெய்யவும்.' },
  },
  drain: {
    category: 'Storm  Water Drain(SWD)', subcategory: 'Maintenance of SWD',
    keywords: ['drain', 'drainage', 'sewage', 'gutter', 'overflow', 'charandi', 'ಚರಂಡಿ', 'ಒಳಚರಂಡಿ', 'nali', 'naali', 'नाली', 'गटर', 'sakkadai', 'சாக்கடை', 'கழிவுநீர்'],
    details: ['since'],
    label: { en: 'drain', kn: 'ಚರಂಡಿ', hi: 'नाली', ta: 'சாக்கடை' },
    phrase: { en: 'drain is blocked and overflowing', kn: 'ಚರಂಡಿ ಕಟ್ಟಿಕೊಂಡಿದೆ', hi: 'नाली जाम है', ta: 'சாக்கடை அடைத்துள்ளது' },
    ask: { en: 'Please clean it.', kn: 'ದಯವಿಟ್ಟು ಸ್ವಚ್ಛಗೊಳಿಸಿ.', hi: 'कृपया साफ़ करें।', ta: 'தயவுசெய்து சுத்தம் செய்யவும்.' },
  },
  water: {
    category: 'Water Crisis', subcategory: 'Water related issue',
    keywords: ['no water', 'water supply', 'water not', 'neeru', 'ನೀರು', 'paani', 'pani', 'पानी', 'thanni', 'tanni', 'தண்ணீர்', 'தண்ணி'],
    details: ['since'],
    label: { en: 'water supply', kn: 'ನೀರು', hi: 'पानी', ta: 'தண்ணீர்' },
    phrase: { en: 'there is no water supply', kn: 'ನೀರು ಬರುತ್ತಿಲ್ಲ', hi: 'पानी नहीं आ रहा है', ta: 'தண்ணீர் வரவில்லை' },
    ask: { en: 'Please restore the supply.', kn: 'ದಯವಿಟ್ಟು ನೀರು ಬಿಡಿ.', hi: 'कृपया पानी की आपूर्ति शुरू करें।', ta: 'தயவுசெய்து தண்ணீர் விநியோகத்தைச் சரிசெய்யவும்.' },
  },
  tree: {
    category: 'Forest', subcategory: 'Removal of dead/fallen trees',
    keywords: ['tree', 'branch', 'mara', 'ಮರ', 'ಕೊಂಬೆ', 'ped', 'पेड़', 'पेड', 'डाली', 'maram', 'மரம்', 'கிளை'],
    details: ['since', 'harm'],
    label: { en: 'fallen tree', kn: 'ಮರ', hi: 'पेड़', ta: 'மரம்' },
    phrase: { en: 'tree or branch has fallen', kn: 'ಮರ ಬಿದ್ದಿದೆ', hi: 'पेड़ गिरा है', ta: 'மரம் விழுந்துள்ளது' },
    ask: { en: 'Please remove it.', kn: 'ದಯವಿಟ್ಟು ತೆರವುಗೊಳಿಸಿ.', hi: 'कृपया इसे हटाएँ।', ta: 'தயவுசெய்து அகற்றவும்.' },
  },
  dog: {
    category: 'veterinary', subcategory: 'Stray dog related complaints',
    keywords: ['dog', 'dogs', 'nayi', 'naayi', 'ನಾಯಿ', 'kutta', 'kutte', 'कुत्ता', 'कुत्ते', 'naai', 'நாய்'],
    bite: ['bite', 'bitten', 'kachchi', 'kaatu', 'ಕಚ್ಚ', 'kaat', 'काट', 'kadi', 'கடி'],
    details: ['since', 'harm'],
    label: { en: 'stray dogs', kn: 'ಬೀದಿ ನಾಯಿ', hi: 'आवारा कुत्ते', ta: 'தெரு நாய்கள்' },
    phrase: { en: 'stray dogs are troubling people', kn: 'ಬೀದಿ ನಾಯಿಗಳ ತೊಂದರೆ ಇದೆ', hi: 'आवारा कुत्तों की समस्या है', ta: 'தெரு நாய்கள் தொல்லை உள்ளது' },
    ask: { en: 'Please take action.', kn: 'ದಯವಿಟ್ಟು ಕ್ರಮ ತೆಗೆದುಕೊಳ್ಳಿ.', hi: 'कृपया कार्रवाई करें।', ta: 'தயவுசெய்து நடவடிக்கை எடுக்கவும்.' },
  },
  wire: {
    category: 'Electrical', subcategory: 'Earthing Issue relate to Electric Poles/Panel Boards',
    hazard: true,
    keywords: [],
    details: [],
    label: { en: 'live electric wire', kn: 'ವಿದ್ಯುತ್ ತಂತಿ', hi: 'बिजली का तार', ta: 'மின் கம்பி' },
    phrase: { en: 'live electric wire has fallen on the road', kn: 'ವಿದ್ಯುತ್ ತಂತಿ ರಸ್ತೆಗೆ ಬಿದ್ದಿದೆ', hi: 'बिजली का तार सड़क पर गिरा है', ta: 'மின் கம்பி சாலையில் விழுந்துள்ளது' },
    ask: { en: 'This is dangerous. Please act immediately.', kn: 'ಇದು ಅಪಾಯಕಾರಿ. ತಕ್ಷಣ ಕ್ರಮ ತೆಗೆದುಕೊಳ್ಳಿ.', hi: 'यह खतरनाक है। कृपया तुरंत कार्रवाई करें।', ta: 'இது ஆபத்தானது. உடனடியாக நடவடிக்கை எடுக்கவும்.' },
  },
  manhole: {
    category: 'Storm  Water Drain(SWD)', subcategory: 'Maintenance of SWD',
    hazard: true,
    keywords: [],
    details: [],
    label: { en: 'open manhole', kn: 'ತೆರೆದ ಮ್ಯಾನ್‌ಹೋಲ್', hi: 'खुला मैनहोल', ta: 'திறந்த மேன்ஹோல்' },
    phrase: { en: 'manhole is open on the road', kn: 'ಮ್ಯಾನ್‌ಹೋಲ್ ತೆರೆದಿದೆ', hi: 'मैनहोल खुला है', ta: 'மேன்ஹோல் திறந்துள்ளது' },
    ask: { en: 'This is dangerous. Please cover it immediately.', kn: 'ಇದು ಅಪಾಯಕಾರಿ. ತಕ್ಷಣ ಮುಚ್ಚಿ.', hi: 'यह खतरनाक है। कृपया तुरंत ढकें।', ta: 'இது ஆபத்தானது. உடனடியாக மூடவும்.' },
  },
  other: {
    category: 'Others', subcategory: 'Others',
    keywords: [],
    details: ['since'],
    label: { en: 'civic problem', kn: 'ಸಮಸ್ಯೆ', hi: 'समस्या', ta: 'பிரச்சனை' },
    phrase: { en: 'there is a civic problem', kn: 'ಸಮಸ್ಯೆ ಇದೆ', hi: 'समस्या है', ta: 'பிரச்சனை உள்ளது' },
    ask: { en: 'Please look into it.', kn: 'ದಯವಿಟ್ಟು ಗಮನಿಸಿ.', hi: 'कृपया ध्यान दें।', ta: 'தயவுசெய்து கவனிக்கவும்.' },
  },
};

// Tap-fallback choices, in the order shown.
export const PICKABLE = ['pothole', 'garbage', 'streetlight', 'water', 'drain', 'tree', 'dog'];
