// Rule-based understanding of what the person said, in Kannada, Hindi, English or a mix.
// Used when no AI key is set, and as the fallback when the AI call fails.
// It never guesses: a detail it cannot find comes back as null.

const CATEGORY_PATTERNS = {
  bank: /bank|nidhi|account|atm|बैंक|निधि|खाता|खाते|एटीएम|ಬ್ಯಾಂಕ್|ನಿಧಿ|ಖಾತೆ|ಎಟಿಎಂ/i,
  telecom: /phone|mobile|\bsim\b|recharge|telecom|airtel|jio|vodafone|\bvi\b|bsnl|swara|फ़ोन|फोन|मोबाइल|सिम|रिचार्ज|टेलीकॉम|स्वर|ಫೋನ್|ಮೊಬೈಲ್|ಸಿಮ್|ರೀಚಾರ್ಜ್|ಟೆಲಿಕಾಂ|ಸ್ವರ/i,
  shop: /shop|store|order|online|delivery|parcel|amazon|flipkart|bazaar|kart|दुकान|ऑर्डर|आर्डर|डिलीवरी|सामान|बाज़ार|बाजार|पार्सल|ಅಂಗಡಿ|ಆರ್ಡರ್|ಡೆಲಿವರಿ|ಬಜಾರ್|ಪಾರ್ಸೆಲ್/i,
};

const ISSUE_PATTERNS = [
  ["double_charge", /twice|two times|2 times|double|duplicate|two payments|दो बार|डबल|दो दफ़ा|ಎರಡು ಬಾರಿ|ಎರಡು ಸಲ|ಎರಡ್ಸಲ|ಡಬಲ್/i],
  ["refund_pending", /refund|not (yet )?(received|come|got|credited)|waiting|money back|रिफंड|रिफ़ंड|वापस नहीं|नहीं आया|नहीं मिला|ರೀಫಂಡ್|ವಾಪಸ್ ಬಂದಿಲ್ಲ|ಬಂದಿಲ್ಲ/i],
  ["wrong_charge", /wrong|extra|without|not mine|didn'?t|unknown charge|गलत|ग़लत|ज़्यादा|ज्यादा|बिना|ತಪ್ಪು|ಹೆಚ್ಚು|ಹೆಚ್ಚಿಗೆ/i],
];

const MONTHS = [
  ["january", "jan", "जनवरी", "ಜನವರಿ"],
  ["february", "feb", "फ़रवरी", "फरवरी", "ಫೆಬ್ರವರಿ"],
  ["march", "mar", "मार्च", "ಮಾರ್ಚ್"],
  ["april", "apr", "अप्रैल", "ಏಪ್ರಿಲ್"],
  ["may", "मई", "ಮೇ"],
  ["june", "jun", "जून", "ಜೂನ್"],
  ["july", "jul", "जुलाई", "ಜುಲೈ"],
  ["august", "aug", "अगस्त", "ಆಗಸ್ಟ್"],
  ["september", "sept", "sep", "सितंबर", "सितम्बर", "ಸೆಪ್ಟೆಂಬರ್"],
  ["october", "oct", "अक्टूबर", "अक्तूबर", "ಅಕ್ಟೋಬರ್"],
  ["november", "nov", "नवंबर", "नवम्बर", "ನವೆಂಬರ್"],
  ["december", "dec", "दिसंबर", "दिसम्बर", "ಡಿಸೆಂಬರ್"],
];
const MONTH_ALT = MONTHS.flat().sort((a, b) => b.length - a.length).join("|");

const CURRENCY = /rupees?|rs\.?|inr|₹|रुपये|रुपए|रुपया|रूपये|ರೂಪಾಯಿ|ರೂ/i;
const DONT_KNOW = /don'?t know|not sure|no idea|can'?t remember|don'?t remember|पता नहीं|याद नहीं|मालूम नहीं|ಗೊತ್ತಿಲ್ಲ|ನೆನಪಿಲ್ಲ/i;

// Devanagari and Kannada digits to ASCII, and "1,500" to "1500".
export function normalizeDigits(text) {
  return String(text ?? "")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[೦-೯]/g, (d) => String(d.charCodeAt(0) - 0x0ce6))
    .replace(/(\d),(?=\d{2,3}\b)/g, "$1");
}

function monthIndex(word) {
  const w = word.toLowerCase();
  return MONTHS.findIndex((names) => names.includes(w));
}

function isoFrom(day, month, today) {
  const year = Number(today.slice(0, 4));
  let date = new Date(Date.UTC(year, month, day));
  if (date.toISOString().slice(0, 10) > today) date = new Date(Date.UTC(year - 1, month, day));
  return date.toISOString().slice(0, 10);
}

function shiftDays(today, n) {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Returns { date, span } where span marks the matched text, so its numbers are not read as an amount.
export function findDate(text, today) {
  const t = normalizeDigits(text);
  const dayFirst = new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${MONTH_ALT})`, "i").exec(t);
  const monthFirst = new RegExp(`(${MONTH_ALT})\\s*(\\d{1,2})(?!\\d)`, "i").exec(t);
  const m = dayFirst ?? monthFirst;
  if (m) {
    const day = Number(dayFirst ? m[1] : m[2]);
    const month = monthIndex(dayFirst ? m[2] : m[1]);
    if (day >= 1 && day <= 31 && month >= 0) {
      return { date: { iso: isoFrom(day, month, today) }, span: [m.index, m.index + m[0].length] };
    }
  }
  if (/day before yesterday|परसों|ಮೊನ್ನೆ/i.test(t)) return { date: { iso: shiftDays(today, -2), label: "dayBefore" } };
  if (/yesterday|कल|ನಿನ್ನೆ/i.test(t)) return { date: { iso: shiftDays(today, -1), label: "yesterday" } };
  if (/today|this morning|आज|ಇಂದು|ಇವತ್ತು/i.test(t)) return { date: { iso: today, label: "today" } };
  if (/last week|पिछले हफ़्ते|पिछले हफ्ते|ಕಳೆದ ವಾರ/i.test(t)) return { date: { label: "lastWeek" } };
  if (DONT_KNOW.test(t)) return { date: { unknown: true } };
  return { date: null };
}

export function findAmount(text, dateSpan) {
  const t = normalizeDigits(text);
  const candidates = [];
  for (const m of t.matchAll(/\d+(?:\.\d+)?/g)) {
    const start = m.index;
    const end = start + m[0].length;
    if (dateSpan && start >= dateSpan[0] && end <= dateSpan[1]) continue;
    const value = Number(m[0]);
    if (!(value > 0) || value > 10_000_000) continue;
    const around = t.slice(Math.max(0, start - 12), end + 12);
    candidates.push({ value, nearCurrency: CURRENCY.test(around) });
  }
  if (!candidates.length) return null;
  return (candidates.find((c) => c.nearCurrency) ?? candidates[0]).value;
}

export function findCategory(text) {
  let best = null;
  for (const [category, pattern] of Object.entries(CATEGORY_PATTERNS)) {
    const m = pattern.exec(text);
    if (m && (best === null || m.index < best.index)) best = { category, index: m.index };
  }
  return best?.category ?? null;
}

export function findIssue(text) {
  for (const [issue, pattern] of ISSUE_PATTERNS) if (pattern.test(text)) return issue;
  return null;
}

export function extractScripted(utterance, today) {
  const { date, span } = findDate(utterance, today);
  return {
    category: findCategory(utterance),
    amount: findAmount(utterance, span),
    date,
    issue: findIssue(utterance),
  };
}
