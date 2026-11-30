// Three fictional companies whose helplines are simulated inside the app.
// Each has its own phone menu and its own way of treating the caller.

export const COMPANIES = {
  bank: {
    id: "nidhi-bank",
    category: "bank",
    temperament: "helpful",
    name: { en: "Nidhi Bank", hi: "निधि बैंक", kn: "ನಿಧಿ ಬ್ಯಾಂಕ್" },
    rep: "Priya",
    menu: [
      { say: "Nidhi Bank. For English, press 1.", press: "1" },
      { say: "For disputed payments, press 4.", press: "4" },
    ],
    hold: "Please hold.",
    refPrefix: "NB",
    days: 5,
  },
  telecom: {
    id: "swara-telecom",
    category: "telecom",
    temperament: "stubborn",
    name: { en: "Swara Telecom", hi: "स्वर टेलीकॉम", kn: "ಸ್ವರ ಟೆಲಿಕಾಂ" },
    rep: "Rahul",
    menu: [
      { say: "Swara Telecom. For English, press 1.", press: "1" },
      { say: "For billing, press 3.", press: "3" },
    ],
    hold: "Please hold.",
    refPrefix: "ST",
    days: 7,
  },
  shop: {
    id: "bazaarkart",
    category: "shop",
    temperament: "refuses_ai",
    name: { en: "BazaarKart", hi: "बाज़ारकार्ट", kn: "ಬಜಾರ್‌ಕಾರ್ಟ್" },
    rep: "Kiran",
    menu: [
      { say: "BazaarKart. For English, press 1.", press: "1" },
      { say: "For refunds, press 2.", press: "2" },
    ],
    hold: "Please hold.",
    refPrefix: "BK",
    days: null,
  },
};

export function companyFor(category) {
  return COMPANIES[category] ?? null;
}

export function publicCompanies() {
  return Object.values(COMPANIES).map(({ id, category, name, menu, hold }) => ({ id, category, name, menu, hold }));
}
