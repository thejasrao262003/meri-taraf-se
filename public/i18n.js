// Every sentence the assistant says or shows, in Kannada, Hindi and English.
// Shared by the browser (UI and speech) and the server (intake questions, call events).

export const LANGS = {
  kn: { name: "ಕನ್ನಡ", speech: "kn-IN", locale: "kn-IN" },
  hi: { name: "हिन्दी", speech: "hi-IN", locale: "hi-IN" },
  en: { name: "English", speech: "en-IN", locale: "en-IN" },
};

const S = {
  en: {
    chooseLanguage: "Which language shall we speak? Kannada, Hindi, or English?",
    askName: "What should I call you?",
    thanksName: "Thank you, {name}.",
    welcome: "Tell me what went wrong.",
    didNotHear: "I did not hear anything. Please say it again.",
    waitForButton: "I will wait. Press the button when you are ready.",
    sayYesOrNo: "Please say yes or no.",
    askCompany: "Which company is it? A bank, a phone company, or an online shop?",
    askAmount: "How much money was it, in rupees?",
    askDate: "When did this happen? You can say you are not sure.",
    askBranch: "They are asking which branch your account is in.",
    understood: "I understood: {known}.",
    notCaught: "I did not catch that.",
    stillNeed: "I still need {field}.",
    field_company: "the company name",
    field_amount: "the amount",
    known_amount: "{amount} rupees",
    dateSentence: "This happened {date}.",
    readback_double_charge: "{company} charged you {amount} rupees twice. {dateSentence} You want one payment returned. Is that right?",
    readback_refund_pending: "You are waiting for {amount} rupees back from {company}. {dateSentence} You want that money returned. Is that right?",
    readback_wrong_charge: "{company} took {amount} rupees from you that you did not expect. {dateSentence} You want it checked and returned. Is that right?",
    readback_other: "You have a problem with {company} about {amount} rupees. {dateSentence} You want it sorted out. Is that right?",
    whichPartWrong: "Which part is wrong? Tell me only that part.",
    callingNow: "I will call {company} now. You can listen.",
    identity: "They need to check that it is really you. I am connecting you now. Please speak to them.",
    refusedAI: "The company would not talk to me because I am an AI. Shall I connect you to them, try again later, or write a complaint?",
    choiceUnclear: "Please say: connect, later, or complaint.",
    connectedSpeak: "You are connected. Tell them your problem.",
    tryLater: "All right. I have saved your case. Press the button when you want me to try again.",
    refundRefused: "They said no to the refund. Their reason: {reason}. Shall I write a complaint to their grievance officer?",
    reason_return_window: "the order is past its 7-day return window",
    result: "{company} has agreed to return {amount} rupees. Your reference number is {ref}. The money should reach you by {due}.",
    sayAgain: "Shall I say that again?",
    goodbye: "All right. Your family will get a summary too. Press the button if you need me again.",
    caseSaved: "All right. I have saved your case.",
    complaintReady: "I have written a complaint to the {company} grievance officer about the {amount} rupees. Shall I send it?",
    complaintSent: "Sent. I will tell you when they reply.",
    complaintHeld: "All right. I have not sent it.",
    stopped: "I have stopped. Your case is saved.",
    micBlocked: "The microphone is off. Please allow the microphone for this page. For yes or no questions, you can also press the buttons.",
    noVoiceNote: "This device has no English voice.",
    listening: "Listening…",
    speaking: "Speaking…",
    calling: "On the call for you",
    waiting: "Press the button when you are ready",
    speakBtn: "Speak",
    stopBtn: "Stop",
    yes: "Yes",
    no: "No",
    connect: "Connect me",
    later: "Try later",
    complaint: "Write complaint",
    familyLink: "Family view",
    callTitle: "Calling {company} for you",
    agentLabel: "Your assistant",
    elderLabel: "You",
    today: "today",
    yesterday: "yesterday",
    dayBefore: "the day before yesterday",
    lastWeek: "last week",
    onDate: "on {date}",
  },
  hi: {
    askName: "मैं आपको किस नाम से बुलाऊँ?",
    thanksName: "धन्यवाद, {name}।",
    welcome: "बताइए, क्या गड़बड़ हुई?",
    didNotHear: "मुझे कुछ सुनाई नहीं दिया। कृपया फिर से बोलिए।",
    waitForButton: "मैं इंतज़ार करूँगी। जब तैयार हों, बटन दबाइए।",
    sayYesOrNo: "कृपया हाँ या नहीं बोलिए।",
    askCompany: "यह किस कंपनी की बात है? बैंक, फ़ोन कंपनी, या ऑनलाइन दुकान?",
    askAmount: "कितने रुपये थे?",
    askDate: "यह कब हुआ? पता न हो तो कहिए, पता नहीं।",
    askBranch: "वे पूछ रहे हैं कि आपका खाता किस शाखा में है।",
    understood: "मैंने समझा: {known}।",
    notCaught: "मुझे समझ नहीं आया।",
    stillNeed: "मुझे अभी {field} चाहिए।",
    field_company: "कंपनी का नाम",
    field_amount: "रकम",
    known_amount: "{amount} रुपये",
    dateSentence: "यह {date} हुआ।",
    readback_double_charge: "{company} ने आपसे {amount} रुपये दो बार लिए। {dateSentence} आप एक भुगतान वापस चाहते हैं। क्या यह सही है?",
    readback_refund_pending: "आप {company} से {amount} रुपये वापस मिलने का इंतज़ार कर रहे हैं। {dateSentence} आप वह पैसा वापस चाहते हैं। क्या यह सही है?",
    readback_wrong_charge: "{company} ने आपसे {amount} रुपये लिए, जो आपको नहीं देने थे। {dateSentence} आप चाहते हैं कि इसे जाँचकर लौटाया जाए। क्या यह सही है?",
    readback_other: "{company} के साथ {amount} रुपये को लेकर परेशानी है। {dateSentence} आप चाहते हैं कि यह सुलझ जाए। क्या यह सही है?",
    whichPartWrong: "कौन सी बात गलत है? सिर्फ़ वही बताइए।",
    callingNow: "मैं अभी {company} को फ़ोन करती हूँ। आप सुन सकते हैं।",
    identity: "उन्हें पक्का करना है कि आप ही हैं। मैं आपको जोड़ रही हूँ। कृपया उनसे बात कीजिए।",
    refusedAI: "कंपनी ने मुझसे बात नहीं की, क्योंकि मैं एक AI हूँ। क्या मैं आपको सीधे उनसे जोड़ूँ, बाद में फिर कोशिश करूँ, या शिकायत लिखूँ?",
    choiceUnclear: "कृपया कहिए: जोड़ो, बाद में, या शिकायत।",
    connectedSpeak: "आप जुड़ गए हैं। उन्हें अपनी परेशानी बताइए।",
    tryLater: "ठीक है। मैंने आपका मामला सहेज लिया है। जब फिर कोशिश करवानी हो, बटन दबाइए।",
    refundRefused: "उन्होंने पैसे लौटाने से मना कर दिया। उनका कारण: {reason}। क्या मैं उनके शिकायत अधिकारी को शिकायत लिखूँ?",
    reason_return_window: "ऑर्डर की 7 दिन की वापसी की समय सीमा निकल चुकी है",
    result: "{company} {amount} रुपये लौटाने को तैयार हो गई है। आपका संदर्भ नंबर {ref} है। पैसा {due} तक आपके पास पहुँच जाना चाहिए।",
    sayAgain: "क्या मैं फिर से बताऊँ?",
    goodbye: "ठीक है। आपके परिवार को भी इसकी जानकारी मिल जाएगी। फिर ज़रूरत हो तो बटन दबाइए।",
    caseSaved: "ठीक है। मैंने आपका मामला सहेज लिया है।",
    complaintReady: "मैंने {company} के शिकायत अधिकारी के लिए {amount} रुपये के बारे में शिकायत लिखी है। क्या मैं इसे भेज दूँ?",
    complaintSent: "भेज दी। जवाब आने पर मैं आपको बताऊँगी।",
    complaintHeld: "ठीक है। मैंने नहीं भेजी।",
    stopped: "मैंने रोक दिया है। आपका मामला सहेज लिया गया है।",
    micBlocked: "माइक्रोफ़ोन बंद है। कृपया इस पेज के लिए माइक्रोफ़ोन की अनुमति दीजिए। हाँ या नहीं वाले सवालों के लिए आप बटन भी दबा सकते हैं।",
    noVoiceNote: "इस डिवाइस में हिन्दी आवाज़ नहीं है, इसलिए मैं अंग्रेज़ी में बोल रही हूँ।",
    listening: "सुन रही हूँ…",
    speaking: "बोल रही हूँ…",
    calling: "आपके लिए कॉल पर हूँ",
    waiting: "तैयार हों तो बटन दबाइए",
    speakBtn: "बोलिए",
    stopBtn: "रोकिए",
    yes: "हाँ",
    no: "नहीं",
    connect: "मुझे जोड़ो",
    later: "बाद में",
    complaint: "शिकायत लिखो",
    familyLink: "परिवार के लिए",
    callTitle: "आपके लिए {company} को फ़ोन",
    agentLabel: "आपकी सहायक",
    elderLabel: "आप",
    today: "आज",
    yesterday: "कल",
    dayBefore: "परसों",
    lastWeek: "पिछले हफ़्ते",
    onDate: "{date} को",
  },
  kn: {
    askName: "ನಿಮ್ಮನ್ನು ಯಾವ ಹೆಸರಿನಿಂದ ಕರೆಯಲಿ?",
    thanksName: "ಧನ್ಯವಾದಗಳು, {name}.",
    welcome: "ಏನು ತೊಂದರೆ ಆಯಿತು, ಹೇಳಿ.",
    didNotHear: "ನನಗೆ ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.",
    waitForButton: "ನಾನು ಕಾಯುತ್ತೇನೆ. ಸಿದ್ಧರಾದಾಗ ಬಟನ್ ಒತ್ತಿ.",
    sayYesOrNo: "ದಯವಿಟ್ಟು ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.",
    askCompany: "ಇದು ಯಾವ ಕಂಪನಿ? ಬ್ಯಾಂಕ್, ಫೋನ್ ಕಂಪನಿ, ಅಥವಾ ಆನ್‌ಲೈನ್ ಅಂಗಡಿ?",
    askAmount: "ಎಷ್ಟು ರೂಪಾಯಿ?",
    askDate: "ಇದು ಯಾವಾಗ ಆಯಿತು? ಗೊತ್ತಿಲ್ಲದಿದ್ದರೆ ಗೊತ್ತಿಲ್ಲ ಎಂದು ಹೇಳಿ.",
    askBranch: "ನಿಮ್ಮ ಖಾತೆ ಯಾವ ಶಾಖೆಯಲ್ಲಿದೆ ಎಂದು ಅವರು ಕೇಳುತ್ತಿದ್ದಾರೆ.",
    understood: "ನನಗೆ ಅರ್ಥವಾಗಿದ್ದು: {known}.",
    notCaught: "ನನಗೆ ಅರ್ಥವಾಗಲಿಲ್ಲ.",
    stillNeed: "ಇನ್ನೂ {field} ಬೇಕು.",
    field_company: "ಕಂಪನಿಯ ಹೆಸರು",
    field_amount: "ಮೊತ್ತ",
    known_amount: "{amount} ರೂಪಾಯಿ",
    dateSentence: "ಇದು {date} ಆಯಿತು.",
    readback_double_charge: "{company} ನಿಮ್ಮಿಂದ {amount} ರೂಪಾಯಿಯನ್ನು ಎರಡು ಬಾರಿ ತೆಗೆದುಕೊಂಡಿದೆ. {dateSentence} ಒಂದು ಪಾವತಿ ವಾಪಸ್ ಬರಬೇಕು. ಇದು ಸರಿಯೇ?",
    readback_refund_pending: "{company} ನಿಮಗೆ {amount} ರೂಪಾಯಿ ವಾಪಸ್ ಕೊಡಬೇಕಿದೆ. {dateSentence} ಆ ಹಣ ವಾಪಸ್ ಬರಬೇಕು. ಇದು ಸರಿಯೇ?",
    readback_wrong_charge: "{company} ನಿಮ್ಮಿಂದ ಅನಿರೀಕ್ಷಿತವಾಗಿ {amount} ರೂಪಾಯಿ ತೆಗೆದುಕೊಂಡಿದೆ. {dateSentence} ಅದನ್ನು ಪರಿಶೀಲಿಸಿ ವಾಪಸ್ ಕೊಡಬೇಕು. ಇದು ಸರಿಯೇ?",
    readback_other: "{company} ಜೊತೆ {amount} ರೂಪಾಯಿ ಬಗ್ಗೆ ತೊಂದರೆ ಇದೆ. {dateSentence} ಅದು ಬಗೆಹರಿಯಬೇಕು. ಇದು ಸರಿಯೇ?",
    whichPartWrong: "ಯಾವ ಭಾಗ ತಪ್ಪಾಗಿದೆ? ಅದನ್ನು ಮಾತ್ರ ಹೇಳಿ.",
    callingNow: "ನಾನು ಈಗ {company} ಸಹಾಯವಾಣಿಗೆ ಕರೆ ಮಾಡುತ್ತೇನೆ. ನೀವು ಕೇಳಬಹುದು.",
    identity: "ಇದು ನೀವೇ ಎಂದು ಅವರು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಬೇಕು. ನಿಮ್ಮನ್ನು ಈಗ ಜೋಡಿಸುತ್ತಿದ್ದೇನೆ. ದಯವಿಟ್ಟು ಅವರ ಜೊತೆ ಮಾತನಾಡಿ.",
    refusedAI: "ನಾನು AI ಆಗಿರುವುದರಿಂದ ಕಂಪನಿ ನನ್ನ ಜೊತೆ ಮಾತನಾಡಲಿಲ್ಲ. ನಿಮ್ಮನ್ನು ನೇರವಾಗಿ ಅವರಿಗೆ ಜೋಡಿಸಲೇ, ಆಮೇಲೆ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲೇ, ಅಥವಾ ದೂರು ಬರೆಯಲೇ?",
    choiceUnclear: "ದಯವಿಟ್ಟು ಹೇಳಿ: ಜೋಡಿಸಿ, ಆಮೇಲೆ, ಅಥವಾ ದೂರು.",
    connectedSpeak: "ನೀವು ಈಗ ಅವರ ಜೊತೆ ಸಂಪರ್ಕದಲ್ಲಿದ್ದೀರಿ. ನಿಮ್ಮ ತೊಂದರೆಯನ್ನು ಅವರಿಗೆ ಹೇಳಿ.",
    tryLater: "ಸರಿ. ನಿಮ್ಮ ವಿಷಯವನ್ನು ಉಳಿಸಿದ್ದೇನೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಬೇಕಾದಾಗ ಬಟನ್ ಒತ್ತಿ.",
    refundRefused: "ಅವರು ಹಣ ವಾಪಸ್ ಕೊಡಲು ನಿರಾಕರಿಸಿದರು. ಅವರ ಕಾರಣ: {reason}. ಅವರ ದೂರು ಅಧಿಕಾರಿಗೆ ದೂರು ಬರೆಯಲೇ?",
    reason_return_window: "ಆರ್ಡರ್‌ನ 7 ದಿನಗಳ ವಾಪಸಾತಿ ಅವಧಿ ಮುಗಿದಿದೆ",
    result: "{company} {amount} ರೂಪಾಯಿ ವಾಪಸ್ ಕೊಡಲು ಒಪ್ಪಿದೆ. ನಿಮ್ಮ ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ {ref}. ಹಣ {due} ಒಳಗೆ ನಿಮಗೆ ತಲುಪಬೇಕು.",
    sayAgain: "ಮತ್ತೊಮ್ಮೆ ಹೇಳಲೇ?",
    goodbye: "ಸರಿ. ನಿಮ್ಮ ಮನೆಯವರಿಗೂ ಇದರ ಮಾಹಿತಿ ತಲುಪುತ್ತದೆ. ಮತ್ತೆ ಬೇಕಾದರೆ ಬಟನ್ ಒತ್ತಿ.",
    caseSaved: "ಸರಿ. ನಿಮ್ಮ ವಿಷಯವನ್ನು ಉಳಿಸಿದ್ದೇನೆ.",
    complaintReady: "{amount} ರೂಪಾಯಿ ಬಗ್ಗೆ {company} ದೂರು ಅಧಿಕಾರಿಗೆ ದೂರು ಬರೆದಿದ್ದೇನೆ. ಕಳುಹಿಸಲೇ?",
    complaintSent: "ಕಳುಹಿಸಿದ್ದೇನೆ. ಉತ್ತರ ಬಂದಾಗ ನಿಮಗೆ ಹೇಳುತ್ತೇನೆ.",
    complaintHeld: "ಸರಿ. ಕಳುಹಿಸಿಲ್ಲ.",
    stopped: "ನಿಲ್ಲಿಸಿದ್ದೇನೆ. ನಿಮ್ಮ ವಿಷಯ ಉಳಿಸಲಾಗಿದೆ.",
    micBlocked: "ಮೈಕ್ರೊಫೋನ್ ಆಫ್ ಆಗಿದೆ. ದಯವಿಟ್ಟು ಈ ಪುಟಕ್ಕೆ ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಕೊಡಿ. ಹೌದು ಅಥವಾ ಇಲ್ಲ ಪ್ರಶ್ನೆಗಳಿಗೆ ಬಟನ್ ಕೂಡ ಒತ್ತಬಹುದು.",
    noVoiceNote: "ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇಲ್ಲ, ಆದ್ದರಿಂದ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ.",
    listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ…",
    speaking: "ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ…",
    calling: "ನಿಮಗಾಗಿ ಕರೆಯಲ್ಲಿದ್ದೇನೆ",
    waiting: "ಸಿದ್ಧರಾದಾಗ ಬಟನ್ ಒತ್ತಿ",
    speakBtn: "ಮಾತನಾಡಿ",
    stopBtn: "ನಿಲ್ಲಿಸಿ",
    yes: "ಹೌದು",
    no: "ಇಲ್ಲ",
    connect: "ನನ್ನನ್ನು ಜೋಡಿಸಿ",
    later: "ಆಮೇಲೆ",
    complaint: "ದೂರು ಬರೆಯಿರಿ",
    familyLink: "ಮನೆಯವರಿಗೆ",
    callTitle: "ನಿಮಗಾಗಿ {company} ಗೆ ಕರೆ",
    agentLabel: "ನಿಮ್ಮ ಸಹಾಯಕಿ",
    elderLabel: "ನೀವು",
    today: "ಇಂದು",
    yesterday: "ನಿನ್ನೆ",
    dayBefore: "ಮೊನ್ನೆ",
    lastWeek: "ಕಳೆದ ವಾರ",
    onDate: "{date}ರಂದು",
  },
};

// A var may be a plain value or a per-language object like { en, hi, kn }.
function resolveVar(value, lang) {
  if (value && typeof value === "object") return value[lang] ?? value.en ?? "";
  return value ?? "";
}

export function t(lang, key, vars = {}) {
  const table = S[lang] || S.en;
  const template = table[key] ?? S.en[key] ?? key;
  return template
    .replace(/\{(\w+)\}/g, (_, name) => String(resolveVar(vars[name], lang)))
    .replace(/\s{2,}/g, " ")
    .trim();
}

// A message to show in the chosen language, with an English copy to speak
// when the device has no voice for that language.
export function msg(lang, key, vars = {}) {
  return { text: t(lang, key, vars), en: t("en", key, vars) };
}

export function joinMsgs(...parts) {
  const list = parts.filter(Boolean);
  return {
    text: list.map((m) => m.text).join(" "),
    en: list.map((m) => m.en).join(" "),
    speak: list.map((m) => m.speak ?? m.text).join(" "),
    speakEn: list.map((m) => m.speakEn ?? m.en).join(" "),
  };
}

// ---------- dates ----------

export function formatDay(iso, lang) {
  const d = new Date(`${iso}T12:00:00`);
  return new Intl.DateTimeFormat(LANGS[lang]?.locale ?? "en-IN", { day: "numeric", month: "long" }).format(d);
}

// A date field is { iso } for a known day, { label } for "yesterday" etc., or { unknown: true }.
// Returns a per-language phrase like { en: "on 12 November", hi: "12 नवंबर को", kn: "12 ನವೆಂಬರ್ರಂದು" }.
export function datePhrase(date) {
  if (!date || date.unknown) return null;
  const out = {};
  for (const lang of Object.keys(LANGS)) {
    out[lang] = date.label ? t(lang, date.label) : t(lang, "onDate", { date: formatDay(date.iso, lang) });
  }
  return out;
}

// ---------- understanding short replies ----------

const PUNCT = /[.,!?।॥"'“”‘’()\-–—:;]/g;
export function normalize(text) {
  return String(text ?? "").toLowerCase().replace(PUNCT, " ").replace(/\s+/g, " ").trim();
}

const YES = ["yes", "yeah", "yep", "yup", "correct", "right", "ok", "okay", "sure", "haan", "han", "ha", "houdu", "howdu", "sari",
  "हाँ", "हां", "हा", "जी", "सही", "ठीक", "ಹೌದು", "ಹೂ", "ಹೂಂ", "ಸರಿ", "ಹು"];
const NO = ["no", "nope", "nah", "wrong", "nahi", "nahin", "illa", "nope", "नहीं", "नही", "ना", "गलत", "ग़लत", "ಇಲ್ಲ", "ಬೇಡ", "ತಪ್ಪು"];
const STOP = ["stop", "cancel", "stop it", "enough", "ruko", "band karo", "bas", "रुको", "रुकिए", "बंद करो", "बस", "बस करो",
  "ನಿಲ್ಲಿಸಿ", "ನಿಲ್ಸಿ", "ಸಾಕು"];
const REPEAT = ["repeat", "say again", "say it again", "again", "pardon", "come again", "phir se", "dobara", "फिर से", "दोबारा",
  "फिर से बोलिए", "फिर से बताइए", "ಮತ್ತೆ ಹೇಳಿ", "ಮತ್ತೊಮ್ಮೆ", "ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ", "ಮತ್ತೆ"];

function words(text) {
  return normalize(text).split(" ").filter(Boolean);
}

export function isYes(text) {
  const w = words(text);
  return w.some((x) => YES.includes(x)) && !w.some((x) => NO.includes(x));
}

export function isNo(text) {
  const w = words(text);
  return w.some((x) => NO.includes(x)) && !w.some((x) => YES.includes(x));
}

// Spoken commands that work at any moment. Only the whole (short) utterance counts,
// so "they stopped my card" is not a stop command.
export function matchCommand(text, { repeat = true } = {}) {
  const n = normalize(text);
  if (!n || n.split(" ").length > 3) return null;
  if (STOP.includes(n)) return "stop";
  if (repeat && REPEAT.includes(n)) return "repeat";
  return null;
}

export function parseChoice(text) {
  const n = normalize(text);
  if (/complain|write|shikayat|शिकायत|ದೂರು|ಬರೆ/.test(n)) return "complaint";
  if (/connect|direct|talk|speak|jodo|जोड़|जोड|सीधे|बात|ಜೋಡಿಸ|ಸಂಪರ್ಕ|ನೇರ|ಮಾತನಾಡ/.test(n)) return "connect";
  if (/later|again|try|baad|phir|बाद|फिर|ಆಮೇಲೆ|ನಂತರ|ಮತ್ತೆ/.test(n)) return "later";
  return null;
}

export function parseLanguage(text) {
  const n = normalize(text);
  if (/kannad|ಕನ್ನಡ|kanada|canada/.test(n)) return "kn";
  if (/hindi|हिंदी|हिन्दी|indie/.test(n)) return "hi";
  if (/english|इंग्लिश|अंग्रेज़ी|अंग्रेजी|ಇಂಗ್ಲಿಷ್/.test(n)) return "en";
  return null;
}

// "NB-48213" -> "N B 4 8 2 1 3", so a voice reads it one character at a time.
export function spellOut(ref) {
  return String(ref).replace(/[^A-Za-z0-9]/g, "").split("").join(" ");
}

// "My name is Saroja" -> "Saroja"
export function cleanName(text) {
  const n = String(text ?? "")
    .replace(/^(my name is|i am|i'm|this is|call me|मेरा नाम|मैं|मुझे|ನನ್ನ ಹೆಸರು|ನಾನು)\s*/i, "")
    .replace(/\s*(है|हूँ|हूं|बुलाइए|ಅಂತ|ಎಂದು ಕರೆಯಿರಿ)[.।]?\s*$/i, "")
    .replace(/[.।!?]+$/, "")
    .trim();
  return n.slice(0, 40);
}
