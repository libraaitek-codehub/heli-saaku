// Everything the assistant says, in the four pilot languages.
// The code owns the flow; these strings are the only words it speaks.

// The pilot languages. `speech` is the BCP-47 code the phone's own speech
// recogniser and voice use (en-IN, not en-US, for Indian accents and names).
export const LANGS = {
  en: { name: 'English', speech: 'en-IN' },
  kn: { name: 'ಕನ್ನಡ', speech: 'kn-IN' },
  hi: { name: 'हिन्दी', speech: 'hi-IN' },
  ta: { name: 'தமிழ்', speech: 'ta-IN' },
};

// Every sentence, keyed by name; each has en, kn, hi, ta. {name} is filled in
// by say(). Written short and spoken-style: they are read aloud.
const T = {
  greet: {
    en: 'Namaskara! What is the problem? Just say it.',
    kn: 'ನಮಸ್ಕಾರ! ಏನು ಸಮಸ್ಯೆ? ಹೇಳಿ ಸಾಕು.',
    hi: 'नमस्ते! क्या समस्या है? बस बोलिए।',
    ta: 'வணக்கம்! என்ன பிரச்சனை? சொன்னால் போதும்.',
  },
  vague: {
    en: 'Tell me a little more: is it a road, garbage, streetlight, water, drain, tree or dog problem?',
    kn: 'ಸ್ವಲ್ಪ ಹೆಚ್ಚು ಹೇಳಿ: ರಸ್ತೆ, ಕಸ, ಬೀದಿ ದೀಪ, ನೀರು, ಚರಂಡಿ, ಮರ ಅಥವಾ ನಾಯಿ ಸಮಸ್ಯೆಯೇ?',
    hi: 'थोड़ा और बताइए: सड़क, कचरा, स्ट्रीट लाइट, पानी, नाली, पेड़ या कुत्ते की समस्या है?',
    ta: 'இன்னும் கொஞ்சம் சொல்லுங்கள்: சாலை, குப்பை, தெரு விளக்கு, தண்ணீர், சாக்கடை, மரம் அல்லது நாய் பிரச்சனையா?',
  },
  pickOne: {
    en: 'Please tap the picture that matches.',
    kn: 'ಹೊಂದುವ ಚಿತ್ರವನ್ನು ಒತ್ತಿ.',
    hi: 'जो मिलता है उस चित्र को दबाइए।',
    ta: 'பொருந்தும் படத்தைத் தட்டுங்கள்.',
  },
  askWhere: {
    en: 'Got it: {summary}. Where is it? Tell me a landmark nearby.',
    kn: 'ಸರಿ: {summary}. ಇದು ಎಲ್ಲಿದೆ? ಹತ್ತಿರದ ಗುರುತು ಹೇಳಿ.',
    hi: 'ठीक है: {summary}। यह कहाँ है? पास का कोई निशान बताइए।',
    ta: 'சரி: {summary}. இது எங்கே? அருகில் உள்ள அடையாளம் சொல்லுங்கள்.',
  },
  disambig: {
    en: 'There are {n} places called {name} nearby. {options}. Which one?',
    kn: 'ಹತ್ತಿರ {n} {name} ಇವೆ. {options}. ಯಾವುದು?',
    hi: 'पास में {n} {name} हैं। {options}। कौन सा?',
    ta: 'அருகில் {n} {name} உள்ளன. {options}. எது?',
  },
  locUnclear: {
    en: "I couldn't find that place. Tell me the area and the cross or main road, like '5th Cross, Malleshwaram'.",
    kn: "ಆ ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ಏರಿಯಾ ಮತ್ತು ಕ್ರಾಸ್ ಅಥವಾ ಮೇನ್ ಹೇಳಿ, ಉದಾ: '5ನೇ ಕ್ರಾಸ್, ಮಲ್ಲೇಶ್ವರಂ'.",
    hi: "वह जगह नहीं मिली। इलाका और क्रॉस या मेन रोड बताइए, जैसे '5th क्रॉस, मल्लेश्वरम'।",
    ta: "அந்த இடம் கிடைக்கவில்லை. பகுதி மற்றும் கிராஸ் அல்லது மெயின் சாலையைச் சொல்லுங்கள், உதா: '5வது கிராஸ், மல்லேஸ்வரம்'.",
  },
  locGiveUp: {
    en: "No problem. I'll keep your words and the officer will check the exact place.",
    kn: 'ಪರವಾಗಿಲ್ಲ. ನಿಮ್ಮ ಮಾತುಗಳನ್ನು ಇಟ್ಟುಕೊಳ್ಳುತ್ತೇನೆ, ಅಧಿಕಾರಿ ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ.',
    hi: 'कोई बात नहीं। आपके शब्द रख लेती हूँ, अधिकारी सही जगह जाँच लेंगे।',
    ta: 'பரவாயில்லை. உங்கள் வார்த்தைகளை வைத்துக்கொள்கிறேன், அதிகாரி சரியான இடத்தைச் சரிபார்ப்பார்.',
  },
  locOk: {
    en: 'Near {place}, {ward}.',
    kn: '{place} ಹತ್ತಿರ, {ward}.',
    hi: '{place} के पास, {ward}।',
    ta: '{place} அருகில், {ward}.',
  },
  locNoted: {
    en: 'Noted: {place}.',
    kn: 'ಗುರುತಿಸಿಕೊಂಡೆ: {place}.',
    hi: 'नोट कर लिया: {place}।',
    ta: 'குறித்துக்கொண்டேன்: {place}.',
  },
  since: {
    en: 'Since when is it like this?',
    kn: 'ಎಷ್ಟು ದಿನದಿಂದ ಹೀಗಿದೆ?',
    hi: 'कब से ऐसा है?',
    ta: 'எவ்வளவு நாளாக இப்படி இருக்கிறது?',
  },
  harm: {
    en: 'Has anyone been hurt, or any accidents?',
    kn: 'ಯಾರಿಗಾದರೂ ಪೆಟ್ಟಾಗಿದೆಯೇ, ಅಪಘಾತ ಆಗಿದೆಯೇ?',
    hi: 'क्या किसी को चोट लगी है या कोई दुर्घटना हुई है?',
    ta: 'யாருக்காவது காயம் அல்லது விபத்து ஏற்பட்டதா?',
  },
  size: {
    en: 'How big is it: small, big or very big?',
    kn: 'ಎಷ್ಟು ದೊಡ್ಡದು: ಚಿಕ್ಕದು, ದೊಡ್ಡದು, ತುಂಬಾ ದೊಡ್ಡದು?',
    hi: 'कितना बड़ा है: छोटा, बड़ा या बहुत बड़ा?',
    ta: 'எவ்வளவு பெரியது: சிறியது, பெரியது, மிகப் பெரியது?',
  },
  // Asked once more when the first answer did not say it (the forms need it).
  sinceAgain: {
    en: 'Sorry, I did not catch how long. Is it since today, a few days, a week, or a month? Tap one, or say it.',
    kn: 'ಕ್ಷಮಿಸಿ, ಎಷ್ಟು ದಿನದಿಂದ ಅಂತ ತಿಳಿಯಲಿಲ್ಲ. ಇವತ್ತಿನಿಂದನಾ, ಕೆಲವು ದಿನ, ಒಂದು ವಾರ, ಒಂದು ತಿಂಗಳು? ಒಂದನ್ನು ಒತ್ತಿ, ಅಥವಾ ಹೇಳಿ.',
    hi: 'माफ़ कीजिए, समझ नहीं पाया कि कब से है। आज से, कुछ दिन, एक हफ़्ता, या एक महीना? एक चुनिए, या बोलिए।',
    ta: 'மன்னிக்கவும், எவ்வளவு நாளாக என்று புரியவில்லை. இன்று முதலா, சில நாட்கள், ஒரு வாரம், ஒரு மாதம்? ஒன்றைத் தொடுங்கள், அல்லது சொல்லுங்கள்.',
  },
  harmAgain: {
    en: 'Sorry, I did not catch that. Has anyone been hurt, or had an accident there? Yes or no?',
    kn: 'ಕ್ಷಮಿಸಿ, ತಿಳಿಯಲಿಲ್ಲ. ಅಲ್ಲಿ ಯಾರಿಗಾದರೂ ಪೆಟ್ಟಾಗಿದೆಯೇ, ಅಪಘಾತ ಆಗಿದೆಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ?',
    hi: 'माफ़ कीजिए, समझ नहीं पाया। क्या वहाँ किसी को चोट लगी या कोई दुर्घटना हुई? हाँ या नहीं?',
    ta: 'மன்னிக்கவும், புரியவில்லை. அங்கே யாருக்காவது காயம் அல்லது விபத்து ஏற்பட்டதா? ஆம் அல்லது இல்லை?',
  },
  sizeAgain: {
    en: 'Sorry, I did not catch that. Is it small, big or very big?',
    kn: 'ಕ್ಷಮಿಸಿ, ತಿಳಿಯಲಿಲ್ಲ. ಅದು ಚಿಕ್ಕದಾ, ದೊಡ್ಡದಾ, ತುಂಬಾ ದೊಡ್ಡದಾ?',
    hi: 'माफ़ कीजिए, समझ नहीं पाया। छोटा है, बड़ा है, या बहुत बड़ा?',
    ta: 'மன்னிக்கவும், புரியவில்லை. சிறியதா, பெரியதா, மிகப் பெரியதா?',
  },
  askPhoto: {
    en: "Can you add a photo? Tap the camera, or say 'skip'.",
    kn: "ಫೋಟೋ ಸೇರಿಸಬಹುದೇ? ಕ್ಯಾಮೆರಾ ಒತ್ತಿ, ಇಲ್ಲವೇ 'ಬೇಡ' ಎನ್ನಿ.",
    hi: "क्या फ़ोटो जोड़ सकते हैं? कैमरा दबाइए, या 'छोड़ो' कहिए।",
    ta: "புகைப்படம் சேர்க்க முடியுமா? கேமராவைத் தட்டுங்கள், அல்லது 'வேண்டாம்' என்று சொல்லுங்கள்.",
  },
  // The first question: who is complaining (the state form requires it; the
  // assistant just asks, it does not talk about forms).
  greetPerson: {
    en: 'Namaskara! I am Heli Saaku. May I know your name, and are you male or female?',
    kn: 'ನಮಸ್ಕಾರ! ನಾನು ಹೇಳಿ ಸಾಕು. ನಿಮ್ಮ ಹೆಸರೇನು, ನೀವು ಪುರುಷರೇ ಅಥವಾ ಮಹಿಳೆಯೇ?',
    hi: 'नमस्ते! मैं हेळि साकु हूँ। आपका नाम क्या है, और आप पुरुष हैं या महिला?',
    ta: 'வணக்கம்! நான் ஹேளி சாகு. உங்கள் பெயர் என்ன, நீங்கள் ஆணா பெண்ணா?',
  },
  startIssue: {
    en: 'Thank you, {name}. Now, what is the problem? Just say it.',
    kn: 'ಧನ್ಯವಾದ, {name}. ಈಗ ಹೇಳಿ, ಏನು ಸಮಸ್ಯೆ?',
    hi: 'धन्यवाद, {name}। अब बताइए, क्या समस्या है?',
    ta: 'நன்றி, {name}. இப்போது சொல்லுங்கள், என்ன பிரச்சனை?',
  },
  // Said again when a required detail is missing.
  needName: {
    en: 'Please tell me your name.',
    kn: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರು ಹೇಳಿ.',
    hi: 'कृपया अपना नाम बताइए।',
    ta: 'தயவுசெய்து உங்கள் பெயரைச் சொல்லுங்கள்.',
  },
  needGender: {
    en: 'Please tell me: are you male, female or other?',
    kn: 'ದಯವಿಟ್ಟು ಹೇಳಿ: ನೀವು ಪುರುಷ, ಮಹಿಳೆ ಅಥವಾ ಇತರೆ?',
    hi: 'कृपया बताइए: आप पुरुष हैं, महिला या अन्य?',
    ta: 'தயவுசெய்து சொல்லுங்கள்: நீங்கள் ஆண், பெண் அல்லது மற்றவை?',
  },
  needRelative: {
    en: 'Please tell me your father\'s or husband\'s name.',
    kn: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ತಂದೆ ಅಥವಾ ಪತಿಯ ಹೆಸರು ಹೇಳಿ.',
    hi: 'कृपया अपने पिता या पति का नाम बताइए।',
    ta: 'தயவுசெய்து உங்கள் தந்தை அல்லது கணவர் பெயரைச் சொல்லுங்கள்.',
  },
  // Name and gender: the state and central forms need both.
  askPerson: {
    en: 'May I know your name, and are you male or female?',
    kn: 'ನಿಮ್ಮ ಹೆಸರೇನು, ನೀವು ಪುರುಷರೇ ಅಥವಾ ಮಹಿಳೆಯೇ?',
    hi: 'आपका नाम क्या है, और आप पुरुष हैं या महिला?',
    ta: 'உங்கள் பெயர் என்ன, நீங்கள் ஆணா பெண்ணா?',
  },
  askName: {
    en: 'What is your name?',
    kn: 'ನಿಮ್ಮ ಹೆಸರೇನು?',
    hi: 'आपका नाम क्या है?',
    ta: 'உங்கள் பெயர் என்ன?',
  },
  askGender: {
    en: 'Thank you, {name}. Are you male, female or other?',
    kn: 'ಧನ್ಯವಾದ, {name}. ನೀವು ಪುರುಷ, ಮಹಿಳೆ ಅಥವಾ ಇತರೆ?',
    hi: 'धन्यवाद, {name}। आप पुरुष हैं, महिला या अन्य?',
    ta: 'நன்றி, {name}. நீங்கள் ஆண், பெண் அல்லது மற்றவை?',
  },
  askGenderOnly: {
    en: 'Are you male, female or other?',
    kn: 'ನೀವು ಪುರುಷ, ಮಹಿಳೆ ಅಥವಾ ಇತರೆ?',
    hi: 'आप पुरुष हैं, महिला या अन्य?',
    ta: 'நீங்கள் ஆண், பெண் அல்லது மற்றவை?',
  },
  askRelative: {
    en: 'What is your father\'s or husband\'s name?',
    kn: 'ನಿಮ್ಮ ತಂದೆ ಅಥವಾ ಪತಿಯ ಹೆಸರೇನು?',
    hi: 'आपके पिता या पति का नाम क्या है?',
    ta: 'உங்கள் தந்தை அல்லது கணவர் பெயர் என்ன?',
  },
  askSenior: {
    en: 'Are you 60 years or older?',
    kn: 'ನಿಮಗೆ 60 ವರ್ಷ ಅಥವಾ ಹೆಚ್ಚು ವಯಸ್ಸಾಗಿದೆಯೇ?',
    hi: 'क्या आपकी उम्र 60 साल या उससे ज़्यादा है?',
    ta: 'உங்களுக்கு 60 வயது அல்லது அதற்கு மேல் ஆகிறதா?',
  },
  askExService: {
    en: 'Have you served in the armed forces?',
    kn: 'ನೀವು ಸೇನೆಯಲ್ಲಿ ಸೇವೆ ಸಲ್ಲಿಸಿದ್ದೀರಾ?',
    hi: 'क्या आपने सेना में सेवा की है?',
    ta: 'நீங்கள் ராணுவத்தில் பணியாற்றியிருக்கிறீர்களா?',
  },
  askPhone: {
    en: 'Your mobile number, so you get updates on this complaint? It is used only for that and never shown publicly. Or say skip.',
    kn: 'ಈ ದೂರಿನ ಮಾಹಿತಿ ಪಡೆಯಲು ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ? ಅದನ್ನು ಅದಕ್ಕೆ ಮಾತ್ರ ಬಳಸುತ್ತೇವೆ, ಯಾರಿಗೂ ತೋರಿಸುವುದಿಲ್ಲ. ಬೇಡವಾದರೆ ಬೇಡ ಎನ್ನಿ.',
    hi: 'इस शिकायत की जानकारी पाने के लिए आपका मोबाइल नंबर? यह सिर्फ़ इसी के लिए है और कहीं दिखाया नहीं जाता। चाहें तो छोड़ो कहिए।',
    ta: 'இந்தப் புகார் பற்றிய தகவல் பெற உங்கள் கைபேசி எண்? அதற்கு மட்டுமே பயன்படும், யாருக்கும் காட்டப்படாது. வேண்டாம் என்றால் வேண்டாம் என்று சொல்லுங்கள்.',
  },
  // Where the citizen lives: CPGRAMS writes to this address. "Same area" is enough.
  askHome: {
    en: "Where do you live? If it is near this problem, say 'same area'; otherwise tell me your address. Or say skip.",
    kn: "ನೀವು ಎಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ? ಈ ಸಮಸ್ಯೆಯ ಹತ್ತಿರವೇ ಆದರೆ 'ಅದೇ ಏರಿಯಾ' ಎನ್ನಿ; ಇಲ್ಲವಾದರೆ ನಿಮ್ಮ ವಿಳಾಸ ಹೇಳಿ. ಬೇಡವಾದರೆ ಬೇಡ ಎನ್ನಿ.",
    hi: "आप कहाँ रहते हैं? अगर इसी समस्या के पास, तो 'वही इलाका' कहिए; नहीं तो अपना पता बताइए। चाहें तो छोड़ो कहिए।",
    ta: "நீங்கள் எங்கே வசிக்கிறீர்கள்? இந்தப் பிரச்சனை அருகிலேயே என்றால் 'அதே பகுதி' என்று சொல்லுங்கள்; இல்லையென்றால் உங்கள் முகவரியைச் சொல்லுங்கள். வேண்டாம் என்றால் வேண்டாம் என்று சொல்லுங்கள்.",
  },
  // A repeat complaint: the officer sees it was ignored before.
  askEarlier: {
    en: 'Have you complained about this problem before? If yes, tell me the complaint number if you have it.',
    kn: 'ಈ ಸಮಸ್ಯೆಯ ಬಗ್ಗೆ ಮೊದಲು ದೂರು ಕೊಟ್ಟಿದ್ದೀರಾ? ಹೌದಾದರೆ, ದೂರಿನ ಸಂಖ್ಯೆ ಇದ್ದರೆ ಹೇಳಿ.',
    hi: 'क्या आपने इस समस्या की शिकायत पहले भी की है? अगर हाँ, तो शिकायत नंबर हो तो बताइए।',
    ta: 'இந்தப் பிரச்சனை பற்றி முன்பே புகார் கொடுத்திருக்கிறீர்களா? ஆம் என்றால், புகார் எண் இருந்தால் சொல்லுங்கள்.',
  },
  askPin: {
    en: 'What is the PIN code of that place? Or say skip.',
    kn: 'ಆ ಸ್ಥಳದ ಪಿನ್ ಕೋಡ್ ಏನು? ಬೇಡವಾದರೆ ಬೇಡ ಎನ್ನಿ.',
    hi: 'उस जगह का पिन कोड क्या है? चाहें तो छोड़ो कहिए।',
    ta: 'அந்த இடத்தின் பின் கோடு என்ன? வேண்டாம் என்றால் வேண்டாம் என்று சொல்லுங்கள்.',
  },
  personThanks: {
    en: 'Thank you, {name}.',
    kn: 'ಧನ್ಯವಾದ, {name}.',
    hi: 'धन्यवाद, {name}।',
    ta: 'நன்றி, {name}.',
  },
  // The last question before the review.
  askExtra: {
    en: 'Is there anything else you would like to add? Or say no.',
    kn: 'ಇನ್ನೇನಾದರೂ ಸೇರಿಸಬೇಕೇ? ಇಲ್ಲದಿದ್ದರೆ ಇಲ್ಲ ಎನ್ನಿ.',
    hi: 'क्या आप कुछ और जोड़ना चाहेंगे? नहीं तो नहीं कहिए।',
    ta: 'வேறு ஏதாவது சேர்க்க விரும்புகிறீர்களா? இல்லையென்றால் இல்லை என்று சொல்லுங்கள்.',
  },
  extraNoted: {
    en: 'Added.',
    kn: 'ಸೇರಿಸಿದೆ.',
    hi: 'जोड़ दिया।',
    ta: 'சேர்த்துவிட்டேன்.',
  },
  review: {
    en: 'Here is your complaint. {description} Shall I file it? You can change anything first.',
    kn: 'ನಿಮ್ಮ ದೂರು ಇಲ್ಲಿದೆ. {description} ದಾಖಲಿಸಲೇ? ಮೊದಲು ಏನನ್ನಾದರೂ ಬದಲಾಯಿಸಬಹುದು.',
    hi: 'यह रही आपकी शिकायत। {description} दर्ज कर दूँ? पहले कुछ भी बदल सकते हैं।',
    ta: 'இதோ உங்கள் புகார். {description} பதிவு செய்யட்டுமா? முதலில் எதையும் மாற்றலாம்.',
  },
  duplicate: {
    en: '{n} people have already reported this. Your voice will be added.',
    kn: 'ಇದನ್ನು ಈಗಾಗಲೇ {n} ಜನ ದೂರಿದ್ದಾರೆ. ನಿಮ್ಮ ಧ್ವನಿಯನ್ನೂ ಸೇರಿಸುತ್ತೇವೆ.',
    hi: '{n} लोग पहले ही यह शिकायत कर चुके हैं। आपकी आवाज़ भी जोड़ दी जाएगी।',
    ta: 'இதை ஏற்கனவே {n} பேர் புகார் செய்துள்ளனர். உங்கள் குரலும் சேர்க்கப்படும்.',
  },
  changed: {
    en: 'Changed. {description} Shall I file it now?',
    kn: 'ಬದಲಾಯಿಸಿದೆ. {description} ಈಗ ದಾಖಲಿಸಲೇ?',
    hi: 'बदल दिया। {description} अब दर्ज कर दूँ?',
    ta: 'மாற்றிவிட்டேன். {description} இப்போது பதிவு செய்யட்டுமா?',
  },
  reviewHelp: {
    en: "Say 'haan, file it', or tell me what to change.",
    kn: "'ಹೌದು, ದಾಖಲಿಸಿ' ಎನ್ನಿ, ಅಥವಾ ಏನು ಬದಲಾಯಿಸಬೇಕು ಹೇಳಿ.",
    hi: "'हाँ, दर्ज करो' कहिए, या बताइए क्या बदलना है।",
    ta: "'ஆம், பதிவு செய்' என்று சொல்லுங்கள், அல்லது என்ன மாற்ற வேண்டும் என்று சொல்லுங்கள்.",
  },
  filed: {
    en: 'Filed. Your complaint number is {id}. It has gone to the {ward} ward engineer. I will tell you when it changes.',
    kn: 'ದಾಖಲಾಗಿದೆ. ನಿಮ್ಮ ದೂರು ಸಂಖ್ಯೆ {id}. ಇದು {ward} ವಾರ್ಡ್ ಎಂಜಿನಿಯರ್‌ಗೆ ಹೋಗಿದೆ. ಬದಲಾದಾಗ ತಿಳಿಸುತ್ತೇನೆ.',
    hi: 'दर्ज हो गई। आपकी शिकायत संख्या {id} है। यह {ward} वार्ड इंजीनियर को गई है। बदलाव होने पर बताऊँगी।',
    ta: 'பதிவாகிவிட்டது. உங்கள் புகார் எண் {id}. இது {ward} வார்டு பொறியாளருக்குச் சென்றுள்ளது. மாற்றம் வந்தால் சொல்கிறேன்.',
  },
  merged: {
    en: 'Added your voice to complaint {id}. {n} people have now reported it, so it moves up the list.',
    kn: 'ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ದೂರು {id}ಗೆ ಸೇರಿಸಿದೆ. ಈಗ {n} ಜನ ದೂರಿದ್ದಾರೆ, ಆದ್ದರಿಂದ ಇದು ಮುಂದೆ ಬರುತ್ತದೆ.',
    hi: 'आपकी आवाज़ शिकायत {id} में जोड़ दी। अब {n} लोगों ने यह बताया है, इसलिए यह सूची में ऊपर जाएगी।',
    ta: 'உங்கள் குரல் புகார் {id}-இல் சேர்க்கப்பட்டது. இப்போது {n} பேர் புகார் செய்துள்ளனர், எனவே இது பட்டியலில் மேலே செல்லும்.',
  },
  nextIssue: {
    en: 'You also mentioned {issue}. Shall we report that too?',
    kn: 'ನೀವು {issue} ಬಗ್ಗೆಯೂ ಹೇಳಿದಿರಿ. ಅದನ್ನೂ ದಾಖಲಿಸೋಣವೇ?',
    hi: 'आपने {issue} के बारे में भी बताया। उसे भी दर्ज करें?',
    ta: 'நீங்கள் {issue} பற்றியும் சொன்னீர்கள். அதையும் பதிவு செய்யலாமா?',
  },
  bye: {
    en: 'Thank you. Your voice reached the city.',
    kn: 'ಧನ್ಯವಾದ. ನಿಮ್ಮ ಧ್ವನಿ ನಗರಕ್ಕೆ ತಲುಪಿದೆ.',
    hi: 'धन्यवाद। आपकी आवाज़ शहर तक पहुँच गई।',
    ta: 'நன்றி. உங்கள் குரல் நகரத்தை அடைந்தது.',
  },
  hazard: {
    en: 'This sounds dangerous. Please stay away from it and call 112 now. I am marking this URGENT.',
    kn: 'ಇದು ಅಪಾಯಕಾರಿ. ದಯವಿಟ್ಟು ದೂರ ಇರಿ, ಈಗಲೇ 112ಕ್ಕೆ ಕರೆ ಮಾಡಿ. ಇದನ್ನು ತುರ್ತು ಎಂದು ಗುರುತಿಸುತ್ತಿದ್ದೇನೆ.',
    hi: 'यह खतरनाक है। कृपया इससे दूर रहिए और अभी 112 पर कॉल कीजिए। मैं इसे अर्जेंट मार्क कर रही हूँ।',
    ta: 'இது ஆபத்தானது. தயவுசெய்து விலகி இருங்கள், இப்போதே 112-ஐ அழையுங்கள். இதை அவசரம் என்று குறிக்கிறேன்.',
  },
  statusUpdate: {
    en: 'Update on complaint {id}: {status}.',
    kn: 'ದೂರು {id} ಬಗ್ಗೆ ಮಾಹಿತಿ: {status}.',
    hi: 'शिकायत {id} पर अपडेट: {status}।',
    ta: 'புகார் {id} பற்றிய தகவல்: {status}.',
  },
};

// Status names as the citizen hears them ("work has started"), used when a
// status change is spoken on their phone.
export const STATUS_WORDS = {
  Registered: { en: 'registered', kn: 'ದಾಖಲಾಗಿದೆ', hi: 'दर्ज है', ta: 'பதிவாகியுள்ளது' },
  'In Progress': { en: 'work has started', kn: 'ಕೆಲಸ ಶುರುವಾಗಿದೆ', hi: 'काम शुरू हो गया है', ta: 'வேலை தொடங்கியது' },
  Resolved: { en: 'it has been fixed', kn: 'ಸರಿಪಡಿಸಲಾಗಿದೆ', hi: 'ठीक कर दिया गया है', ta: 'சரிசெய்யப்பட்டது' },
  Closed: { en: 'closed', kn: 'ಮುಚ್ಚಲಾಗಿದೆ', hi: 'बंद', ta: 'மூடப்பட்டது' },
};

// The sentence `key` in `lang`, with {placeholders} filled from `vars`.
// Falls back to English when a language is missing; an unknown key is a bug
// and throws, so tests catch it.
export function say(key, lang = 'en', vars = {}) {
  const entry = T[key];
  if (!entry) throw new Error(`No text for ${key}`);
  const text = entry[lang] || entry.en;
  return text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

// One language out of a { en, kn, hi, ta } object (or a plain string as is).
export function pick(obj, lang) {
  if (!obj || typeof obj === 'string') return obj || '';
  return obj[lang] || obj.en || '';
}
