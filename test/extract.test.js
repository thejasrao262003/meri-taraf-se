import { test } from "node:test";
import assert from "node:assert/strict";
import { extractScripted, findAmount, findDate, normalizeDigits } from "../lib/extract.js";
import { isYes, isNo, matchCommand, parseChoice, parseLanguage, cleanName, spellOut } from "../public/i18n.js";

const TODAY = "2026-11-29";

test("English double charge with a date", () => {
  const f = extractScripted("My phone company charged me 499 rupees twice on 12 November", TODAY);
  assert.equal(f.category, "telecom");
  assert.equal(f.amount, 499);
  assert.deepEqual(f.date, { iso: "2026-11-12" });
  assert.equal(f.issue, "double_charge");
});

test("Hindi: the day of the month is not mistaken for the amount", () => {
  const f = extractScripted("मेरे फोन कंपनी ने 12 नवंबर को 499 रुपये दो बार काट लिए", TODAY);
  assert.equal(f.category, "telecom");
  assert.equal(f.amount, 499);
  assert.equal(f.date.iso, "2026-11-12");
  assert.equal(f.issue, "double_charge");
});

test("Kannada with Kannada digits and month-first date", () => {
  const f = extractScripted("ಬ್ಯಾಂಕ್ ನನ್ನಿಂದ ೪೯೯ ರೂಪಾಯಿ ಎರಡು ಬಾರಿ ತೆಗೆದುಕೊಂಡಿದೆ ನವೆಂಬರ್ 12", TODAY);
  assert.equal(f.category, "bank");
  assert.equal(f.amount, 499);
  assert.equal(f.date.iso, "2026-11-12");
  assert.equal(f.issue, "double_charge");
});

test("mixed Hinglish refund still pending, yesterday", () => {
  const f = extractScripted("online order ka refund 1,250 rupees abhi tak nahi aaya, kal return kiya tha", TODAY);
  assert.equal(f.category, "shop");
  assert.equal(f.amount, 1250);
  assert.equal(f.issue, "refund_pending");
});

test("never guesses missing details", () => {
  const f = extractScripted("they took my money", TODAY);
  assert.equal(f.category, null);
  assert.equal(f.amount, null);
  assert.equal(f.date, null);
});

test("dates in the future roll back a year", () => {
  assert.equal(findDate("on 20 December", TODAY).date.iso, "2025-12-20");
});

test("relative and unknown dates", () => {
  assert.equal(findDate("ನಿನ್ನೆ", TODAY).date.label, "yesterday");
  assert.equal(findDate("आज सुबह", TODAY).date.iso, TODAY);
  assert.deepEqual(findDate("पता नहीं", TODAY).date, { unknown: true });
  assert.deepEqual(findDate("ಕಳೆದ ವಾರ", TODAY).date, { label: "lastWeek" });
});

test("digits are normalised", () => {
  assert.equal(normalizeDigits("४९९ and ೧,೫೦೦"), "499 and 1500");
  assert.equal(findAmount("₹ 1,500 was taken"), 1500);
});

test("yes and no in three languages", () => {
  for (const s of ["yes", "Haan ji", "हाँ", "ಹೌದು", "ಸರಿ", "Yes, that's right."]) assert.ok(isYes(s), s);
  for (const s of ["no", "नहीं", "ಇಲ್ಲ", "No, that is wrong"]) assert.ok(isNo(s), s);
  assert.ok(!isYes("no it is wrong"));
});

test("stop and repeat only when said on their own", () => {
  assert.equal(matchCommand("stop"), "stop");
  assert.equal(matchCommand("ನಿಲ್ಲಿಸಿ"), "stop");
  assert.equal(matchCommand("फिर से"), "repeat");
  assert.equal(matchCommand("they stopped my card last week"), null);
  assert.equal(matchCommand("again", { repeat: false }), null);
});

test("choices after a refusal", () => {
  assert.equal(parseChoice("connect me to them"), "connect");
  assert.equal(parseChoice("शिकायत लिखो"), "complaint");
  assert.equal(parseChoice("ಆಮೇಲೆ"), "later");
});

test("language names and names", () => {
  assert.equal(parseLanguage("Kannada"), "kn");
  assert.equal(parseLanguage("हिंदी"), "hi");
  assert.equal(cleanName("My name is Saroja."), "Saroja");
  assert.equal(spellOut("NB-48213"), "N B 4 8 2 1 3");
});
