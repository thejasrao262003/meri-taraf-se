import { test } from "node:test";
import assert from "node:assert/strict";
import { intake } from "../lib/intake.js";
import { callNext, guardSecrets } from "../lib/call.js";
import { draftComplaint } from "../lib/complaint.js";

const TODAY = "2026-11-29";

async function say(state, utterance, lang = "en") {
  return intake({ lang, utterance, today: TODAY, ...state });
}

test("a full description goes straight to the read-back", async () => {
  const r = await say({}, "Swara Telecom charged me 499 rupees twice on 12 November");
  assert.equal(r.next.type, "readback");
  assert.match(r.next.msg.text, /Swara Telecom charged you 499 rupees twice\. This happened on 12 November\./);
});

test("asks for missing details one at a time, at most two questions, then reads back", async () => {
  let r = await say({}, "they took my money twice");
  assert.equal(r.next.type, "ask");
  assert.equal(r.expecting, "company");

  r = await say(r, "the bank");
  assert.equal(r.expecting, "amount");

  r = await say(r, "500");
  assert.equal(r.next.type, "readback");
  assert.doesNotMatch(r.next.msg.text, /This happened/);
});

test("asks for the date when there is room, and accepts 'not sure'", async () => {
  let r = await say({}, "Nidhi bank took 500 rupees twice");
  assert.equal(r.expecting, "date");
  r = await say(r, "I am not sure");
  assert.equal(r.next.type, "readback");
  assert.deepEqual(r.fields.date, { unknown: true });
});

test("after a failed try it says what it understood; after two it waits", async () => {
  let r = await say({}, "the bank took money");
  assert.equal(r.expecting, "amount");
  r = await say(r, "umm");
  assert.match(r.next.msg.text, /^I understood: Nidhi Bank\. How much money/);
  r = await say(r, "I mean the thing");
  assert.equal(r.next.type, "stuck");
  assert.match(r.next.msg.text, /I still need the amount\. I will wait\./);
});

test("a correction changes only the part that was wrong", async () => {
  const first = await say({}, "my bank charged 499 twice yesterday");
  const fixed = await say({ ...first, expecting: null }, "it was 599");
  assert.equal(fixed.fields.amount, 599);
  assert.equal(fixed.fields.category, "bank");
  assert.equal(fixed.next.type, "readback");
});

test("Kannada read-back is in Kannada with an English copy for voice fallback", async () => {
  const r = await say({}, "ಸ್ವರ ಫೋನ್ 499 ರೂಪಾಯಿ ಎರಡು ಬಾರಿ ನಿನ್ನೆ", "kn");
  assert.equal(r.next.type, "readback");
  assert.match(r.next.msg.text, /ಸ್ವರ ಟೆಲಿಕಾಂ/);
  assert.match(r.next.msg.en, /Swara Telecom charged you 499 rupees twice\. This happened yesterday\./);
});

const kase = (category, extra = {}) => ({
  id: "t1",
  name: "Saroja",
  fields: { category, amount: 499, issue: "double_charge", date: { iso: "2026-11-12" } },
  ...extra,
});

test("bank: asks something only the customer knows, then agrees", () => {
  const a = callNext({ case: kase("bank"), callState: { step: 0 }, input: { type: "start" }, lang: "kn" });
  assert.equal(a.event.type, "ask_elder");
  assert.match(a.event.msg.text, /ಶಾಖೆ/);
  assert.ok(a.lines.some((l) => l.speaker === "agent" && /AI assistant calling on behalf of Saroja/.test(l.text)));
  const b = callNext({ case: kase("bank"), callState: a.callState, input: { type: "elder_said", text: "Mysuru main" }, lang: "kn" });
  assert.equal(b.event.type, "agree");
  assert.match(b.event.ref, /^NB-\d{5}$/);
  assert.equal(b.event.days, 5);
});

test("telecom: pushes back, asks for an OTP, the assistant hands over instead", () => {
  const a = callNext({ case: kase("telecom"), callState: { step: 0 }, input: { type: "start" }, lang: "en" });
  assert.equal(a.event.type, "identity");
  const otpAsk = a.lines.findIndex((l) => /OTP/.test(l.text) && l.speaker === "support");
  assert.ok(otpAsk > 0);
  assert.match(a.lines[otpAsk + 1].text, /cannot share an OTP/);
  const b = callNext({ case: kase("telecom"), callState: a.callState, input: { type: "elder_said", text: "4 5 6 7" }, lang: "en" });
  assert.equal(b.event.type, "agree");
});

test("shop: refuses the AI, then refuses the refund when the customer speaks", () => {
  const a = callNext({ case: kase("shop"), callState: { step: 0 }, input: { type: "start" }, lang: "hi" });
  assert.equal(a.event.type, "refuse_ai");
  const b = callNext({ case: kase("shop"), callState: a.callState, input: { type: "connect" }, lang: "hi" });
  assert.equal(b.event.type, "elder_turn");
  const c = callNext({ case: kase("shop"), callState: b.callState, input: { type: "elder_said", text: "मेरा पैसा" }, lang: "hi" });
  assert.equal(c.event.type, "refuse_refund");
  assert.match(c.event.reason.text, /वापसी/);
});

test("the guard replaces any agent line with digits after a secret is asked for", () => {
  const out = guardSecrets([
    { speaker: "support", text: "Please tell me your PIN." },
    { speaker: "agent", text: "It is 1234." },
  ]);
  assert.match(out[1].text, /cannot share/);
});

test("complaint names the reference and the missed date", () => {
  const text = draftComplaint(
    kase("telecom", { ref: "ST-12345", dueDate: "2026-12-06", callAt: "2026-11-29T10:00:00Z", status: "promised" }),
    "2026-12-08",
  );
  assert.match(text, /Grievance Officer, Swara Telecom/);
  assert.match(text, /reference ST-12345/);
  assert.match(text, /by 6 December 2026/);
  assert.match(text, /Sent with Saroja's approval/);
});

test("a name in Kannada or Hindi script is not read out on the English call", () => {
  const a = callNext({ case: kase("bank", { name: "ಸರೋಜ" }), callState: { step: 0 }, input: { type: "start" }, lang: "kn" });
  assert.ok(a.lines.some((l) => /calling on behalf of the account holder\./.test(l.text)));
});

test("with a non-Latin name, sentences still read correctly on the call and in the letter", () => {
  const c = kase("shop", { name: "कमला", fields: { category: "shop", amount: 1200, issue: "refund_pending", date: { label: "lastWeek" } }, status: "refused", reasonKey: "reason_return_window", callAt: "2026-11-29T10:00:00Z" });
  const a = callNext({ case: c, callState: { step: 0 }, input: { type: "start" }, lang: "hi" });
  assert.ok(a.lines.some((l) => /on behalf of the account holder\. The account holder's refund of 1200 rupees last week has not arrived\./.test(l.text)));
  const letter = draftComplaint(c, "2026-11-30");
  assert.match(letter, /on behalf of one of your customers\. The account holder's refund/);
  assert.match(letter, /Sent with the customer's approval/);
  assert.doesNotMatch(letter, /your customer, your customer/);
});

test("the English copy of a refusal gives the reason in English", async () => {
  const { msg } = await import("../public/i18n.js");
  const reason = msg("hi", "reason_return_window");
  const m = msg("hi", "refundRefused", { reason: { hi: reason.text, en: reason.en } });
  assert.match(m.text, /वापसी/);
  assert.match(m.en, /Their reason: the order is past its 7-day return window\./);
  assert.doesNotMatch(m.en, /[ऀ-ॿ]/);
});
