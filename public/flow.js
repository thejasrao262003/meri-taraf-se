// Small pure rules shared by the browser and the server for the live call.

// Who speaks after a line on the call?
//   Company speaks            -> Assistant (it replies, or turns to the customer)
//   Assistant -> Company      -> Company
//   Assistant -> Customer     -> Customer
//   Customer (direct)         -> Company, or Assistant first to translate when { interpret: true }
//   Customer (to assistant)   -> Assistant
export function nextAfter(line, { interpret = false } = {}) {
  if (line.who === "Company") return "Assistant";
  if (line.who === "Assistant") return line.to === "Customer" ? "Customer" : "Company";
  if (line.who === "Customer") return line.to === "Company" && !interpret ? "Company" : "Assistant";
  return "Assistant";
}

export const HANDOVER_EN = "I cannot share an OTP, PIN or password. I will connect the account holder to verify directly.";

const SECRET_WORDS = /\b(otp|one[- ]time (password|code)|pin|password|passcode|cvv)\b/i;

const squeeze = (t) => String(t ?? "").replace(/(\d)[\s-]+(?=\d)/g, "$1");

// True when the assistant is about to pass a secret to the company. Two cases:
//   A. its line names a secret (OTP, PIN...) and carries a 4-8 digit code;
//   B. a secret was asked for recently and its line repeats a code the customer just said.
// Amounts ("1200 rupees") and numbers the company itself gave (reference numbers) are not secrets.
export function breaksSecretRule(text, lines = [], amount = null) {
  const said = squeeze(text);
  const recent = lines.slice(-6);
  const askedRecently = recent.some((l) => SECRET_WORDS.test(l.text));
  const customerDigits = squeeze(recent.filter((l) => l.who === "Customer").map((l) => l.text).join(" "));
  for (const m of said.matchAll(/\d{4,8}/g)) {
    const code = m[0];
    const after = said.slice(m.index + code.length, m.index + code.length + 10);
    if (/^\s*(rupees|rs\b|inr|\/-)/i.test(after) || String(amount) === code) continue;
    if (lines.some((l) => l.who === "Company" && squeeze(l.text).includes(code))) continue;
    if (SECRET_WORDS.test(text)) return true;
    if (askedRecently && customerDigits.includes(code)) return true;
  }
  return false;
}
