import { LanguageCode, RoutePreference } from "../types/api";

export interface UIStrings {
  appName: string;
  tagline: string;
  greetingTitle: string;
  greetingSubtitle: string;
  tapToSpeak: string;
  wisprPromptLabel: string;
  wisprHint: string;
  inputPlaceholder: string;
  askAssistantBtn: string;
  tryExamples: string;
  examples: string[];
  nearbyTitle: string;
  useMyLocation: string;
  locationDeniedHint: string;
  manualStopSearch: string;
  navHome: string;
  navVoice: string;
  navResults: string;
  navGuidance: string;
  navSettings: string;
  listeningTitle: string;
  listeningSubtitle: string;
  startMic: string;
  stopMic: string;
  retryMic: string;
  clearText: string;
  submitTranscript: string;
  editTranscriptLabel: string;
  browserSpeechUnsupported: string;
  confirmTitle: string;
  originLabel: string;
  destinationLabel: string;
  swapLabel: string;
  preferenceLabel: string;
  preferences: Record<RoutePreference, string>;
  findBusRoutesBtn: string;
  selectStopPlaceholder: string;
  resultsTitle: string;
  noRoutesTitle: string;
  transfersLabel: (n: number) => string;
  stopsCountLabel: (n: number) => string;
  walkMetersLabel: (m: number) => string;
  sampleEstimateLabel: (min: number) => string;
  startGuidanceBtn: string;
  backToConfirmBtn: string;
  guidanceTitle: string;
  playAudio: string;
  pauseAudio: string;
  resumeAudio: string;
  repeatAudio: string;
  stopAudio: string;
  settingsTitle: string;
  languageLabel: string;
  voiceModeLabel: string;
  autoSpeakLabel: string;
  speechRateLabel: string;
  ttsVoiceLabel: string;
  testVoiceBtn: string;
  largeTextLabel: string;
  highContrastLabel: string;
  dataIntegrityTitle: string;
  uploadDatasetLabel: string;
  sampleBadge: string;
  verifiedBadge: string;
  loadingText: string;
}

export const TRANSLATIONS: Record<LanguageCode, UIStrings> = {
  "mr-IN": {
    appName: "रास्तासाथी AI",
    tagline: "तुमचा आवाज. तुमची भाषा. तुमचा प्रवास.",
    greetingTitle: "नमस्कार! आज कुठे जायचं आहे?",
    greetingSubtitle: "पुणे PMPML बस मार्ग, जवळचे स्टॉप आणि प्रवास सूचना मराठीत मिळवा.",
    tapToSpeak: "बोलण्यासाठी दाबा",
    wisprPromptLabel: "Wispr Flow किंवा टायपिंगने विचारा",
    wisprHint: "या बॉक्सवर क्लिक करा आणि Wispr Flow ने थेट मराठी/इंग्रजी बोला किंवा टाइप करा.",
    inputPlaceholder: "उदा. मला पुणे स्टेशनवरून स्वारगेटला जायचं आहे",
    askAssistantBtn: "मार्ग शोधा",
    tryExamples: "उदाहरणे वापरून पहा",
    examples: [
      "मला पुणे स्टेशनवरून स्वारगेटला जायचं आहे.",
      "mala shivajinagar varun hinjewadi la jaycha aahe",
      "स्वारगेटवरून कात्रजला जाणारी बस कोणती?",
      "माझ्या जवळचा बस स्टॉप कोणता?",
    ],
    nearbyTitle: "जवळचे बस स्टॉप",
    useMyLocation: "माझे लोकेशन वापरा",
    locationDeniedHint: "लोकेशन परवानगी नसल्यास खाली मॅन्युअल स्टॉप निवडा.",
    manualStopSearch: "पुण्यातील स्टॉप शोधा...",
    navHome: "मुख्यपृष्ठ",
    navVoice: "आवाज",
    navResults: "मार्ग",
    navGuidance: "सूचना",
    navSettings: "सेटिंग्ज",
    listeningTitle: "तुमचा आवाज ऐकत आहे...",
    listeningSubtitle: "मराठी, हिंदी किंवा इंग्रजीत स्पष्ट बोला किंवा खाली दुरुस्त करा.",
    startMic: "मायक्रोफोन सुरू करा",
    stopMic: "थांबवा",
    retryMic: "पुन्हा बोला",
    clearText: "साफ करा",
    submitTranscript: "पुढे जा",
    editTranscriptLabel: "ओळखलेला मजकूर (सबमिट करण्यापूर्वी बदलता येईल)",
    browserSpeechUnsupported: "या ब्राउझरमध्ये थेट स्पीच रेकग्निशन उपलब्ध नाही. कृपया Wispr Flow डिक्टेशन वापरा किंवा खाली टाइप करा.",
    confirmTitle: "प्रवासाची खात्री करा",
    originLabel: "कुठून (प्रारंभिक स्टॉप)",
    destinationLabel: "कुठे (गंतव्य स्टॉप)",
    swapLabel: "अदलाबदल",
    preferenceLabel: "प्रवास प्राधान्य",
    preferences: {
      simplest: "कमी बदल (सोपा)",
      fastest: "जलद मार्ग",
      shorter_walk: "कमी चालणे",
      lowest_verified_fare: "किमान सत्यापित भाडे",
    },
    findBusRoutesBtn: "उपलब्ध बस मार्ग पहा",
    selectStopPlaceholder: "स्टॉप शोधा आणि निवडा...",
    resultsTitle: "उपलब्ध बस मार्ग पर्याय",
    noRoutesTitle: "या स्टॉप दरम्यान मार्ग सापडला नाही",
    transfersLabel: (n) => (n === 0 ? "थेट बस (० बदल)" : `${n} बदल`),
    stopsCountLabel: (n) => `${n} थांबे`,
    walkMetersLabel: (m) => `~${m} मी चालणे`,
    sampleEstimateLabel: (min) => `अंदाजे ${min} मिनिटे (नमुना अंदाज)`,
    startGuidanceBtn: "प्रवास सूचना सुरू करा",
    backToConfirmBtn: "बदल करा",
    guidanceTitle: "टप्प्याटप्प्याने प्रवास सूचना",
    playAudio: "ऐका (मराठी)",
    pauseAudio: "थांबवा",
    resumeAudio: "पुन्हा सुरू करा",
    repeatAudio: "पुन्हा ऐका",
    stopAudio: "बंद करा",
    settingsTitle: "सेटिंग्ज आणि सुलभता",
    languageLabel: "भाषा निवडा",
    voiceModeLabel: "व्हॉइस इनपुट पद्धत",
    autoSpeakLabel: "प्रवास सूचना आपोआप वाचून दाखवा",
    speechRateLabel: "बोलण्याचा वेग",
    ttsVoiceLabel: "ब्राउझर आवाज (TTS Voice)",
    testVoiceBtn: "आवाज तपासा",
    largeTextLabel: "मोठा मजकूर (Large Text)",
    highContrastLabel: "उच्च कॉन्ट्रास्ट (High Contrast)",
    dataIntegrityTitle: "डेटा पारदर्शकता आणि GTFS आयात",
    uploadDatasetLabel: "सत्यापित PMPML डेटा अपलोड करा (GTFS .zip / .geojson / .csv)",
    sampleBadge: "नमुना डेमो डेटा",
    verifiedBadge: "सत्यापित डेटा",
    loadingText: "माहिती तपासत आहे...",
  },
  "hi-IN": {
    appName: "रास्तासाथी AI",
    tagline: "आपकी आवाज़. आपकी भाषा. आपका सफर.",
    greetingTitle: "नमस्ते! आज कहाँ जाना है?",
    greetingSubtitle: "पुणे PMPML बस मार्ग, नजदीकी स्टॉप और यात्रा निर्देश अपनी भाषा में पाएं।",
    tapToSpeak: "बोलने के लिए दबाएं",
    wisprPromptLabel: "Wispr Flow या टाइप करके पूछें",
    wisprHint: "इस बॉक्स पर क्लिक करें और Wispr Flow से बोलें या टाइप करें।",
    inputPlaceholder: "जैसे: मुझे पुणे स्टेशन से स्वारगेट जाना है",
    askAssistantBtn: "मार्ग खोजें",
    tryExamples: "उदाहरण आज़माएं",
    examples: [
      "मुझे पुणे स्टेशन से स्वारगेट जाना है।",
      "मला पुणे स्टेशनवरून स्वारगेटला जायचं आहे.",
      "Bus from Shivajinagar to Hinjewadi",
      "मेरे नजदीकी बस स्टॉप कौन से हैं?",
    ],
    nearbyTitle: "नजदीकी बस स्टॉप",
    useMyLocation: "मेरा स्थान उपयोग करें",
    locationDeniedHint: "लोकेशन अनुमति न होने पर नीचे से स्टॉप चुनें।",
    manualStopSearch: "पुणे बस स्टॉप खोजें...",
    navHome: "होम",
    navVoice: "आवाज़",
    navResults: "मार्ग",
    navGuidance: "निर्देश",
    navSettings: "सेटिंग्स",
    listeningTitle: "आपकी आवाज़ सुन रहे हैं...",
    listeningSubtitle: "मराठी, हिंदी या अंग्रेज़ी में बोलें या नीचे टेक्स्ट संपादित करें।",
    startMic: "माइक शुरू करें",
    stopMic: "रोकें",
    retryMic: "फिर से बोलें",
    clearText: "साफ़ करें",
    submitTranscript: "आगे बढ़ें",
    editTranscriptLabel: "पहचाना गया टेक्स्ट (सबमिट करने से पहले बदलें)",
    browserSpeechUnsupported: "इस ब्राउज़र में लाइव स्पीच रिकग्निशन उपलब्ध नहीं है। Wispr Flow डिक्टेशन या टाइपिंग का उपयोग करें।",
    confirmTitle: "यात्रा की पुष्टि करें",
    originLabel: "कहाँ से (शुरुआती स्टॉप)",
    destinationLabel: "कहाँ तक (गंतव्य स्टॉप)",
    swapLabel: "बदलें",
    preferenceLabel: "यात्रा प्राथमिकता",
    preferences: {
      simplest: "कम बदलाव (आसान)",
      fastest: "सबसे तेज़",
      shorter_walk: "कम पैदल चलना",
      lowest_verified_fare: "न्यूनतम सत्यापित किराया",
    },
    findBusRoutesBtn: "उपलब्ध बस मार्ग देखें",
    selectStopPlaceholder: "स्टॉप खोजें और चुनें...",
    resultsTitle: "उपलब्ध बस मार्ग विकल्प",
    noRoutesTitle: "इन स्टॉप्स के बीच मार्ग नहीं मिला",
    transfersLabel: (n) => (n === 0 ? "सीधी बस (0 बदलाव)" : `${n} बदलाव`),
    stopsCountLabel: (n) => `${n} स्टॉप`,
    walkMetersLabel: (m) => `~${m} मी पैदल`,
    sampleEstimateLabel: (min) => `लगभग ${min} मिनट (नमूना अनुमान)`,
    startGuidanceBtn: "यात्रा निर्देश शुरू करें",
    backToConfirmBtn: "बदलें",
    guidanceTitle: "चरण-दर-चरण यात्रा निर्देश",
    playAudio: "सुनें",
    pauseAudio: "रोकें",
    resumeAudio: "फिर शुरू करें",
    repeatAudio: "दोहराएं",
    stopAudio: "बंद करें",
    settingsTitle: "सेटिंग्स और सुगमता",
    languageLabel: "भाषा चुनें",
    voiceModeLabel: "वॉइस इनपुट विकल्प",
    autoSpeakLabel: "यात्रा निर्देश अपने-आप बोलकर सुनाएं",
    speechRateLabel: "बोलने की गति",
    ttsVoiceLabel: "ब्राउज़र आवाज़ (TTS Voice)",
    testVoiceBtn: "आवाज़ जांचें",
    largeTextLabel: "बड़ा टेक्स्ट (Large Text)",
    highContrastLabel: "हाई कॉन्ट्रास्ट",
    dataIntegrityTitle: "डेटा पारदर्शिता और GTFS आयात",
    uploadDatasetLabel: "सत्यापित PMPML डेटा अपलोड करें (GTFS .zip / .geojson / .csv)",
    sampleBadge: "नमूना डेमो डेटा",
    verifiedBadge: "सत्यापित डेटा",
    loadingText: "जानकारी खोजी जा रही है...",
  },
  "en-IN": {
    appName: "RaastaSathi AI",
    tagline: "Your Voice. Your Language. Your Journey.",
    greetingTitle: "Namaskar! Where would you like to go?",
    greetingSubtitle: "Find Pune PMPML bus routes, nearby stops, and voice-guided instructions.",
    tapToSpeak: "Tap to Speak",
    wisprPromptLabel: "Speak via Wispr Flow or Type",
    wisprHint: "Focus this input box to dictate directly with Wispr Flow in Marathi, Hindi, or English.",
    inputPlaceholder: "e.g., मला पुणे स्टेशनवरून स्वारगेटला जायचं आहे or Pune Station to Swargate",
    askAssistantBtn: "Find Route",
    tryExamples: "Try Sample Queries",
    examples: [
      "मला पुणे स्टेशनवरून स्वारगेटला जायचं आहे.",
      "mala pune station varun swargate la jaycha aahe",
      "From Shivajinagar to Hinjewadi Phase 1",
      "What are the nearest bus stops?",
    ],
    nearbyTitle: "Nearby Bus Stops",
    useMyLocation: "Use My Location",
    locationDeniedHint: "Location permission denied or unavailable. Choose a stop manually below.",
    manualStopSearch: "Search Pune bus stops...",
    navHome: "Home",
    navVoice: "Voice",
    navResults: "Routes",
    navGuidance: "Guidance",
    navSettings: "Settings",
    listeningTitle: "Listening to your voice...",
    listeningSubtitle: "Speak clearly in Marathi, Hindi, or English, or edit the text below.",
    startMic: "Start Microphone",
    stopMic: "Stop",
    retryMic: "Retry",
    clearText: "Clear",
    submitTranscript: "Continue",
    editTranscriptLabel: "Recognized Transcript (Edit before submitting)",
    browserSpeechUnsupported: "Browser speech recognition is unavailable here. Use Wispr Flow dictation in the box below or type.",
    confirmTitle: "Confirm Your Journey",
    originLabel: "Origin Stop",
    destinationLabel: "Destination Stop",
    swapLabel: "Swap",
    preferenceLabel: "Route Preference",
    preferences: {
      simplest: "Fewest Transfers",
      fastest: "Fastest",
      shorter_walk: "Shorter Walk",
      lowest_verified_fare: "Lowest Verified Fare",
    },
    findBusRoutesBtn: "Search Available Bus Routes",
    selectStopPlaceholder: "Search and choose stop...",
    resultsTitle: "Available Bus Route Options",
    noRoutesTitle: "No matching route found",
    transfersLabel: (n) => (n === 0 ? "Direct (0 transfers)" : `${n} transfer`),
    stopsCountLabel: (n) => `${n} stops`,
    walkMetersLabel: (m) => `~${m} m walk`,
    sampleEstimateLabel: (min) => `~${min} min (sample estimate)`,
    startGuidanceBtn: "Start Voice Guidance",
    backToConfirmBtn: "Modify",
    guidanceTitle: "Step-by-Step Journey Guidance",
    playAudio: "Play Audio",
    pauseAudio: "Pause",
    resumeAudio: "Resume",
    repeatAudio: "Repeat",
    stopAudio: "Stop",
    settingsTitle: "Settings & Accessibility",
    languageLabel: "App Language",
    voiceModeLabel: "Voice Input Mode",
    autoSpeakLabel: "Auto-speak guidance steps",
    speechRateLabel: "Speech Rate",
    ttsVoiceLabel: "Browser Speech Voice",
    testVoiceBtn: "Test Voice",
    largeTextLabel: "Extra Large Text",
    highContrastLabel: "High Contrast Mode",
    dataIntegrityTitle: "Data Integrity & Verified Dataset Import",
    uploadDatasetLabel: "Upload Verified PMPML Data (GTFS .zip / .geojson / .csv)",
    sampleBadge: "Sample Demo Data",
    verifiedBadge: "Verified Data",
    loadingText: "Checking routes...",
  },
};
