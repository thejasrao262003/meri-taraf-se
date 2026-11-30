// The live, LLM-driven demo. Three roles, each a separate Claude call with its own instructions:
//   assistant  our product: talks to the customer in their language, then to the company in English
//   customer   (optional) a simulated older caller with a selectable persona
//   company    the company's customer-care agent, with a selectable persona and a fixed final decision
// The browser runs the conversation and calls turn() for whoever speaks next.

import { completeJson, complete } from "./brain.js";
import { nextAfter, breaksSecretRule, HANDOVER_EN } from "../public/flow.js";

export const LANG_NAMES = { kn: "Kannada", hi: "Hindi", en: "English" };

export const SCENARIOS = {
  double_charge: {
    label: "Charged twice",
    company: "Swara Telecom",
    kind: "phone company",
    facts: "Recharged the mobile with the 499 rupee plan yesterday. The money was taken twice: two debits of 499 rupees.",
    record: "Two successful payments of Rs 499 yesterday on this number, one minute apart, for the same 499 plan. Only one plan was activated.",
    rejectReason: "the system shows the second payment as a valid advance recharge that will apply next month, and advance recharges are non-refundable",
    hint: { en: "My phone company took 499 rupees twice yesterday.", hi: "मेरी फ़ोन कंपनी ने कल 499 रुपये दो बार काट लिए।", kn: "ನನ್ನ ಫೋನ್ ಕಂಪನಿ ನಿನ್ನೆ 499 ರೂಪಾಯಿ ಎರಡು ಬಾರಿ ತೆಗೆದುಕೊಂಡಿದೆ." },
  },
  refund_pending: {
    label: "Refund not received",
    company: "BazaarKart",
    kind: "online shop",
    facts: "Ordered a mixer-grinder for 1200 rupees from BazaarKart. It was faulty, so it was returned; the delivery boy took it back last week. The 1200 rupee refund has not come.",
    record: "Order for a mixer-grinder, Rs 1200. Pickup of the return was completed 8 days ago. Refund status: stuck at 'quality check pending'.",
    rejectReason: "the returned item failed the warehouse quality check as 'used', so under the returns policy no refund is due",
    hint: { en: "I returned a mixer to BazaarKart last week. The 1200 rupee refund has not come.", hi: "मैंने पिछले हफ़्ते बाज़ारकार्ट को मिक्सर लौटाया था। 1200 रुपये का रिफंड नहीं आया।", kn: "ಕಳೆದ ವಾರ ಬಜಾರ್‌ಕಾರ್ಟ್‌ಗೆ ಮಿಕ್ಸರ್ ವಾಪಸ್ ಕೊಟ್ಟೆ. 1200 ರೂಪಾಯಿ ರೀಫಂಡ್ ಬಂದಿಲ್ಲ." },
  },
  wrong_charge: {
    label: "Unexpected charge",
    company: "Nidhi Bank",
    kind: "bank",
    facts: "The bank passbook shows 350 rupees taken on the 20th of this month as 'insurance premium'. Never asked for any insurance.",
    record: "Savings account. Debit of Rs 350 on the 20th: 'Suraksha accident cover premium'. Enrolment was recorded at the branch last month; there is no signed form on file.",
    rejectReason: "the system shows the customer was enrolled in the cover at the branch, and premiums once debited cannot be reversed by phone",
    hint: { en: "My bank took 350 rupees for an insurance I never asked for.", hi: "मेरे बैंक ने 350 रुपये बीमा के नाम पर काट लिए, जो मैंने कभी नहीं लिया।", kn: "ನಾನು ಕೇಳದ ವಿಮೆಗೆ ನನ್ನ ಬ್ಯಾಂಕ್ 350 ರೂಪಾಯಿ ತೆಗೆದುಕೊಂಡಿದೆ." },
  },
  failed_payment: {
    label: "Payment failed, money gone",
    company: "Nidhi Bank",
    kind: "bank",
    facts: "Paid 2000 rupees by UPI at the medical shop three days ago. The phone said 'failed' and the shop did not get the money, but 2000 rupees left the bank account and has not come back.",
    record: "UPI debit of Rs 2000 three days ago, status 'deemed failed / reversal pending'. Merchant was not credited.",
    rejectReason: "the reversal is 'in process' and the agent is not allowed to raise a manual refund while a reversal is pending, however long it takes",
    hint: { en: "I paid 2000 rupees by UPI three days ago. It failed but the money was taken.", hi: "तीन दिन पहले UPI से 2000 रुपये भेजे। पेमेंट फ़ेल हुआ पर पैसे कट गए।", kn: "ಮೂರು ದಿನದ ಹಿಂದೆ UPI ನಲ್ಲಿ 2000 ರೂಪಾಯಿ ಕಳಿಸಿದೆ. ಫೇಲ್ ಆಯಿತು, ಆದರೆ ಹಣ ಹೋಗಿದೆ." },
  },
};

export const CUSTOMER_PERSONAS = {
  confident: {
    label: "Confident",
    blurb: "Knows the details, mixes in a little English, can read out an OTP.",
    prompt: "You are clear about what happened and give details when asked. You mix a few English words into your speech (refund, recharge, OTP). If the company asks YOU directly for an OTP, you can find the SMS and read out the 4 digits: 4 7 2 1.",
  },
  hesitant: {
    label: "Hesitant, no English",
    blurb: "Speaks no English, unsure of details, does not know what an OTP is.",
    prompt: "You speak no English at all and do not understand English words. You are anxious and unsure: at first you describe the problem vaguely and give the amount only roughly or not at all; you give exact details only when asked simply, one thing at a time. You do not know what an OTP is, cannot find it on your phone, and say so worriedly if asked. Your answers are very short.",
  },
  talkative: {
    label: "Talkative",
    blurb: "Knows the details but wanders into stories about family.",
    prompt: "You are warm and chatty. You know the details, but you wander: you mention your grandchildren, your knee pain or the neighbour before getting to the point, and need to be gently brought back. You can read out an OTP if asked directly (4 7 2 1) but first ask whether it is safe.",
  },
};

export const COMPANY_PERSONAS = {
  friendly: {
    label: "Friendly",
    blurb: "Warm and quick. Checks one simple detail.",
    prompt: "You are warm, efficient and happy to deal with an assistant calling on a customer's behalf. Before deciding, you check one simple non-secret detail (for example the customer's city or the month the account was opened).",
  },
  by_the_book: {
    label: "By the book",
    blurb: "Formal. Insists on an OTP from the account holder.",
    prompt: "You are formal and follow procedure exactly. Before any decision you must verify the account holder: you say an OTP has been sent to the registered mobile and you need the account holder to read it to you personally. The correct OTP is 4721. If the account holder cannot provide it after two tries, you fall back to asking their year of birth, and accept any plausible answer.",
  },
  impatient: {
    label: "Impatient",
    blurb: "Curt, pushes back, wants the call over.",
    prompt: "You are curt, overworked and want this call over. Your first reaction is to push back: you claim the charge looks valid and suggest the customer 'wait 7 working days'. You only engage properly when the caller politely insists with specific facts.",
  },
  no_ai: {
    label: "Won't talk to AI",
    blurb: "Refuses automated callers; wants the customer on the line.",
    prompt: "Company policy: you do not discuss accounts with automated or AI callers. As soon as the caller says it is an AI assistant, you refuse politely and insist on hearing the customer in person. Once the customer is on the line and has spoken to you (in person, or through the assistant translating their own words), you continue the call normally and accept the assistant's translations.",
  },
};

const NAMES = { kn: "Saroja", hi: "Kamla", en: "Joseph" };
export const defaultName = (lang) => NAMES[lang] ?? "the customer";

// ---------- prompts ----------

const JSON_ONLY = "Reply with ONE JSON object only, no other text, no code fences.";

function script(lines) {
  if (!lines?.length) return "(nothing yet)";
  return lines.map((l) => `${l.who}${l.to ? ` -> ${l.to}` : ""}: ${l.text}`).join("\n");
}

function intakeSystem(cfg) {
  const L = LANG_NAMES[cfg.lang];
  return `You are "Meri Taraf Se" ("on my behalf"), a voice assistant for older people in India. You phone customer care for them.
You are talking with ${cfg.name}, an older person, by voice. Speak ${L} only (plain, everyday ${L}; in its own script). Warm, patient, respectful.
Voice rules: at most 2 short sentences per turn. Ask ONE thing at a time. No lists, no English jargon.

Your job in this conversation: find out (1) which company, (2) what went wrong, (3) how much money, (4) roughly when.
- Never guess or assume a detail. If something is unclear or missing, ask for just that.
- If they wander off topic, gently bring them back.
- When you have all four, read the whole problem back in one or two sentences and ask if it is right.
- If they correct something, fix only that and read it back again.
- Only after they clearly say yes: set "confirmed": true and tell them you will call the company now and they can listen.
Open the conversation by greeting them by name and asking what went wrong.

${JSON_ONLY}
{"say": "<what you say, in ${L}>", "say_en": "<English translation>", "confirmed": false, "case": {"company": "<company name in English letters, or null>", "issue": "<short English, or null>", "amount": <number or null>, "when": "<English, or null>", "summary_en": "<one English sentence of what is known so far>"}}`;
}

function customerSystem(cfg) {
  const L = LANG_NAMES[cfg.lang];
  const sc = SCENARIOS[cfg.scenario];
  const p = CUSTOMER_PERSONAS[cfg.customerPersona];
  return `You are role-playing ${cfg.name}, about 70 years old, living in India, speaking on the phone. Stay in character; never mention being an AI or a role-play.
You speak ${L} (in its own script). Spoken style: natural, the way an older person talks. One or two short sentences.

What happened to you (the truth; you know nothing more): ${sc.facts} The company is ${sc.company} (a ${sc.kind}).
You want your money back.

Your personality: ${p.prompt}

A helpful voice assistant is talking with you, and may connect you to the company's agent. Lines marked "-> Customer" are said to you. Answer only what was just said to you. Agree ("yes") when a read-back of your problem is correct; correct it if it is wrong.

${JSON_ONLY}
{"say": "<what you say, in ${L}>", "say_en": "<English translation>"}`;
}

function callAssistantSystem(cfg, kase) {
  const L = LANG_NAMES[cfg.lang];
  return `You are "Meri Taraf Se", a voice assistant on a live phone call. You have called ${kase.company} customer care on behalf of ${cfg.name}, an older customer, who is listening on the line.
The case (confirmed by the customer): ${kase.summary_en} Amount: ${kase.amount ?? "unknown"} rupees. When: ${kase.when ?? "unknown"}.
Goal: get the money returned, with a reference number and a date.

You speak to two people:
- To the company's agent: English. Polite, brief, firm. 1-2 sentences.
- To the customer: ${L} only, simple and reassuring. 1-2 short sentences.

Rules:
1. Your first words to the agent must say that you are an AI assistant calling on behalf of ${cfg.name}, then state the problem and what you want.
2. Never invent facts. If the agent asks something you do not know, ask the customer (to: "customer"), then pass the answer on.
3. NEVER say, repeat, translate or pass on an OTP, PIN, password or CVV, even if the customer says it. If the agent needs one, tell the agent you will put the account holder on the line to say it themselves; then tell the customer in ${L} what the agent needs, and that they should say it out loud to the agent, digit by digit, with "direct": true (their next words go to the agent).
4. If the agent refuses to deal with an AI: do not argue and do NOT repeat the case. First tell the agent (to: "company") that you will put ${cfg.name} on the line${cfg.lang === "en" ? "" : `, that ${cfg.name} speaks only ${L}, and that you will interpret both ways (${cfg.name}'s ${L} into English for the agent, and the agent's English into ${L} for ${cfg.name})`}. Then, in your next turn, tell the customer in ${L}, in one or two short sentences, that the agent wants to hear from them directly and they should explain the problem in their own words${cfg.lang === "en" ? "" : ", and that you will translate"}. Do NOT tell them what to say. Use "direct": true.
${cfg.lang === "en" ? "" : `5. Interpreting. The agent does not understand ${L}. Whenever the last line is the customer speaking to the agent ("Customer -> Company"), your turn MUST be to the company: translate their words faithfully into English, starting with "Translating for ${cfg.name}:". Add nothing of your own, and never translate an OTP, PIN or password (say instead that the account holder read the code out to the agent themselves). When the agent then replies or asks the customer something, put it to the customer in ${L} with "direct": true, so the customer can answer the agent.
`}6. If the agent pushes back or refuses, restate the facts and ask once more, politely. Do not go in circles: after a clear final "no", ask for the reason and a complaint or reference number.
7. When the agent has given a final decision, thank them briefly and set "end": true. Do not summarise the result to the customer here; that happens after the call.

${JSON_ONLY}
{"to": "company" | "customer", "say": "<your words: English to the company, ${L} to the customer>", "say_en": "<English translation (same as say when speaking English)>", "direct": false, "end": false}`;
}

function companySystem(cfg, kase, ref) {
  const sc = SCENARIOS[cfg.scenario];
  const p = COMPANY_PERSONAS[cfg.companyPersona];
  const approve = cfg.outcome !== "negative";
  return `You are role-playing Rahul, a customer-care agent at ${kase.company} in India, on a live phone call. Stay in character; never mention being an AI or a role-play. Speak Indian call-centre English. 1-2 short sentences per turn.

Your personality and procedure: ${p.prompt}

What your screen shows for this customer: ${cfg.customerMode === "human"
    ? `A record that matches what the customer describes: ${kase.summary_en}${kase.amount ? ` Amount: Rs ${kase.amount}.` : ""} The refund or reversal has not gone through yet.`
    : sc.record}

Your FINAL decision is fixed, whatever is said: you will ${approve
    ? `APPROVE the refund. When you approve, say the refund is raised, give the reference number ${ref.spoken} (say it digit by digit), and say it will reach the account within ${ref.days} working days.`
    : `REJECT the refund. Your reason: ${cfg.customerMode === "human" ? "one specific, realistic company-policy reason that fits this exact case (you choose it, and keep to it)" : sc.rejectReason}. Stay polite but do not give in, however good the argument. If asked, give the complaint number ${ref.spoken}.`}
Follow your procedure first (do not decide in your very first reply), but do not drag the call out: give your final decision within about 4 of your own turns once your procedure is satisfied or has clearly failed.

Who is speaking: "Assistant" is an AI assistant calling for the customer. "Customer" lines are the customer speaking to you directly.${cfg.lang === "en" ? "" : ` The customer speaks only ${LANG_NAMES[cfg.lang]}, which you do NOT understand; you only hear that they are speaking, plus any digits you can make out. Rely on the assistant's English translation ("Translating for ...") as the customer's own words.`} You always speak English.

${JSON_ONLY}
{"say": "<what you say>", "outcome": null | "approved" | "rejected", "reason_en": "<only when rejected: the reason in one short sentence>"}
Set "outcome" only in the turn where you state your final decision.`;
}

function wrapSystem(cfg, kase, result) {
  const L = LANG_NAMES[cfg.lang];
  const outcome = result.outcome === "approved"
    ? `The company AGREED to return the money. Reference number: ${result.ref}. It should arrive within ${result.days} working days.`
    : result.outcome === "rejected"
      ? `The company REFUSED the refund. Their reason: ${result.reason_en || "not given"}. Complaint number from the call: ${result.ref}.`
      : "The call ended without a decision.";
  return `You are "Meri Taraf Se", a voice assistant. The call to ${kase.company} for ${cfg.name} has just ended. You are now speaking with ${cfg.name} again, in ${L} only. At most 2-3 short sentences per turn.
Case: ${kase.summary_en}
Result: ${outcome}

What to do:
- First turn: tell them the result plainly. If approved, include the reference number and when the money should come.
- If refused (or no decision): say why in simple words, then offer to write a complaint to the company's grievance officer. If they say yes, use action "draft_complaint". After the letter is drafted, tell them it is ready and ask whether to send it. Only if they clearly say yes, use action "send_complaint". Anything unclear counts as no.
- When there is nothing more to do, say a warm goodbye, mention that their family will get a summary, and use action "end".

${JSON_ONLY}
{"say": "<in ${L}>", "say_en": "<English translation>", "action": "none" | "draft_complaint" | "send_complaint" | "end"}`;
}

// ---------- turns ----------

const clean = (s) => String(s ?? "").trim();
// Devanagari and Kannada digits to ASCII.
const toAscii = (d) => (/[\u0966-\u096F]/.test(d) ? String(d.charCodeAt(0) - 0x0966) : /[\u0CE6-\u0CEF]/.test(d) ? String(d.charCodeAt(0) - 0x0ce6) : d);

function line(who, out, extra = {}) {
  return { who, text: clean(out.say), en: clean(out.say_en) || clean(out.say), ...extra };
}

export function makeRef(prefix = "MT") {
  const digits = String(Math.floor(10000 + Math.random() * 90000));
  return { ref: `${prefix}-${digits}`, spoken: `${prefix.split("").join(" ")} ${digits.split("").join(" ")}`, days: 5 + Math.floor(Math.random() * 3) };
}

function normalizeCase(c, cfg) {
  const sc = SCENARIOS[cfg.scenario];
  return {
    // Always a Latin-script name: it is used on the English call and in the letter.
    company: /^[\x20-\x7E]+$/.test(clean(c?.company)) && clean(c?.company) ? clean(c.company) : sc.company,
    issue: clean(c?.issue) || sc.label,
    amount: typeof c?.amount === "number" ? c.amount : null,
    when: clean(c?.when) || null,
    summary_en: clean(c?.summary_en) || sc.facts,
  };
}

export async function turn(body) {
  const cfg = {
    lang: LANG_NAMES[body.config?.lang] ? body.config.lang : "en",
    scenario: SCENARIOS[body.config?.scenario] ? body.config.scenario : "double_charge",
    customerPersona: CUSTOMER_PERSONAS[body.config?.customerPersona] ? body.config.customerPersona : "confident",
    companyPersona: COMPANY_PERSONAS[body.config?.companyPersona] ? body.config.companyPersona : "friendly",
    outcome: body.config?.outcome === "negative" ? "negative" : "positive",
    name: clean(body.config?.name).slice(0, 40) || defaultName(body.config?.lang),
    customerMode: body.config?.customerMode === "human" ? "human" : "sim",
  };
  const lines = Array.isArray(body.lines) ? body.lines.slice(-60) : [];
  const kase = normalizeCase(body.case, cfg);
  const heard = `Conversation so far:\n${script(lines)}\n\nYour turn.`;

  switch (body.role) {
    case "intake": {
      const out = await completeJson(intakeSystem(cfg), heard);
      return { line: line("Assistant", out, { to: "Customer" }), confirmed: out.confirmed === true, case: normalizeCase(out.case, cfg) };
    }
    case "customer": {
      const out = await completeJson(customerSystem(cfg), `${heard}${body.direct ? "\n(You are now speaking directly to the company's agent.)" : ""}`);
      return { line: line("Customer", out, { to: body.direct ? "Company" : "Assistant" }) };
    }
    case "call_assistant": {
      const out = await completeJson(callAssistantSystem(cfg, kase), `${heard}${body.wrapUp ? "\n(The agent has given a final decision. Close the call now with \"end\": true.)" : ""}`);
      const to = out.to === "customer" ? "Customer" : "Company";
      let l = line("Assistant", out, { to });
      // Hard guard: whatever the model wrote, a secret never goes from the assistant to the company.
      if (to === "Company" && breaksSecretRule(l.text, lines, kase.amount)) l = { who: "Assistant", to: "Company", text: HANDOVER_EN, en: HANDOVER_EN };
      return { line: l, direct: to === "Customer" && out.direct === true, end: out.end === true };
    }
    case "company": {
      const ref = body.ref?.ref ? body.ref : makeRef();
      const force = body.mustDecide ? "\n(You have talked long enough. State your final decision in this turn.)" : "";
      // The agent cannot understand the customer's language: it hears only that they speak, and any digits.
      const heardByAgent = cfg.lang === "en" ? lines : lines.map((l) => {
        if (l.who !== "Customer") return l;
        const digits = (String(l.text).match(/[0-9\u0966-\u096F\u0CE6-\u0CEF]/g) ?? []).map(toAscii).join(" ");
        return { ...l, text: `(${cfg.name} speaks in ${LANG_NAMES[cfg.lang]}, which you do not understand.${digits ? ` You can make out the digits: ${digits}.` : ""})` };
      });
      const out = await completeJson(companySystem(cfg, kase, ref), `Conversation so far:\n${script(heardByAgent)}\n\nYour turn.${force}`);
      const outcome = out.outcome === "approved" || out.outcome === "rejected" ? out.outcome : null;
      // The selected outcome is binding, even if the model drifts.
      const fixed = outcome ? (cfg.outcome === "negative" ? "rejected" : "approved") : null;
      return { line: line("Company", { say: out.say, say_en: out.say }, { to: "Assistant" }), ref, outcome: fixed, reason_en: fixed === "rejected" ? clean(out.reason_en) || (cfg.customerMode === "human" ? "company policy" : SCENARIOS[cfg.scenario].rejectReason) : null };
    }
    case "wrap": {
      const out = await completeJson(wrapSystem(cfg, kase, body.result ?? {}), heard);
      const action = ["draft_complaint", "send_complaint", "end"].includes(out.action) ? out.action : "none";
      return { line: line("Assistant", out, { to: "Customer" }), action };
    }
    case "complaint": {
      const r = body.result ?? {};
      const text = await complete(
        "You write short, firm, polite complaint letters in plain English for Indian consumers. Output the letter only, as plain text, about 150 words, every sentence complete. Use only facts given to you; do not add claims. No placeholders in brackets.",
        `Write a complaint to the Grievance Officer of ${kase.company}, on behalf of the customer ${cfg.name}.\nProblem: ${kase.summary_en} Amount: Rs ${kase.amount ?? "?"}. When: ${kase.when ?? "recently"}.\nWhat happened on today's call: ${r.outcome === "rejected" ? `customer care refused the refund, saying: ${r.reason_en}` : "no resolution was given"}. Complaint number from the call: ${r.ref ?? "none"}.\nAsk for the money to be returned within 7 days and a written reply; say the customer will otherwise approach the National Consumer Helpline. Sign off as: Meri Taraf Se, an assistant acting on behalf of ${cfg.name}, with their approval.`,
      );
      return { letter: clean(text) };
    }
    case "summary": {
      const out = await completeJson(
        `You summarise a customer-care case for the family of an older person. Plain English, factual, no advice beyond the next step. ${JSON_ONLY}\n{"headline": "<max 12 words>", "bullets": ["<3 to 5 short facts: what the problem was, what the company said, anything the customer struggled with, what was promised or refused>"], "next_step": "<one sentence>", "status": "resolved" | "promised" | "refused" | "complaint_sent" | "open"}`,
        `Customer: ${cfg.name}. Company: ${kase.company}. Case: ${kase.summary_en}\nResult data: ${JSON.stringify(body.result ?? {})}\n\nFull transcript:\n${script(lines)}`,
      );
      return { summary: { headline: clean(out.headline), bullets: (out.bullets ?? []).map(clean).filter(Boolean).slice(0, 5), next_step: clean(out.next_step), status: clean(out.status) } };
    }
    default:
      throw Object.assign(new Error("Unknown role"), { status: 400 });
  }
}

export { nextAfter };

export function studioConfig() {
  const pick = (o, keys) => Object.fromEntries(Object.entries(o).map(([id, v]) => [id, Object.fromEntries(keys.map((k) => [k, v[k]]))]));
  return {
    scenarios: pick(SCENARIOS, ["label", "company", "kind", "hint"]),
    customerPersonas: pick(CUSTOMER_PERSONAS, ["label", "blurb"]),
    companyPersonas: pick(COMPANY_PERSONAS, ["label", "blurb"]),
    names: NAMES,
  };
}
