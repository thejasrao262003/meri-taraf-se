// The simulated helpline call. Each fictional company follows its own script, so every
// branch (agreement, push-back, identity check, an unknown question, refusing an AI caller,
// refusing the refund) can be shown and tested on demand.

import { companyFor } from "./companies.js";
import { msg, spellOut, datePhrase } from "../public/i18n.js";

const support = (text) => ({ speaker: "support", text });
const agent = (text) => ({ speaker: "agent", text });

// The assistant never gives out secrets. If a helpline asks for one, the next agent line is
// replaced with a hand-over, whatever the script or a model produced.
const SECRET_REQUEST = /\b(otp|one[- ]time password|pin|password|cvv|date of birth)\b/i;
const HANDOVER = "I cannot share an OTP or PIN. I will connect the account holder.";

export function guardSecrets(lines) {
  return lines.map((line, i) => {
    const prev = lines[i - 1];
    if (line.speaker === "agent" && prev?.speaker === "support" && SECRET_REQUEST.test(prev.text) && /\d/.test(line.text)) {
      return agent(HANDOVER);
    }
    return line;
  });
}

// The call is in English, so a name written in Kannada or Hindi script cannot be read out.
export function nameOf(c, fallback = "the account holder") {
  const name = c.name?.trim();
  return name && /^[A-Za-z .'-]+$/.test(name) ? name : fallback;
}

function dateEn(c) {
  const phrase = datePhrase(c.fields?.date);
  return phrase ? ` ${phrase.en}` : "";
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function problemFact(c) {
  if (c.fields.problemEn) return c.fields.problemEn;
  const { amount, issue } = c.fields;
  const name = capitalize(nameOf(c));
  const when = dateEn(c);
  switch (issue) {
    case "double_charge":
      return `${name} was charged ${amount} rupees twice${when}.`;
    case "refund_pending":
      return `${name}'s refund of ${amount} rupees${when} has not arrived.`;
    case "wrong_charge":
      return `${name} was charged ${amount} rupees${when} unexpectedly.`;
    default:
      return `${name} has a problem with a ${amount} rupee payment${when}.`;
  }
}

function request(c) {
  switch (c.fields.issue) {
    case "double_charge":
      return "Please refund one payment.";
    case "refund_pending":
      return "When will it be paid?";
    case "wrong_charge":
      return "Please reverse it.";
    default:
      return "Please help.";
  }
}

function intro(c) {
  return `Hello, I am an AI assistant calling on behalf of ${nameOf(c)}. ${problemFact(c)} ${request(c)}`;
}

function seen(c) {
  const { amount, issue } = c.fields;
  return issue === "double_charge" ? `two payments of ${amount} rupees${dateEn(c)}` : `the payment of ${amount} rupees${dateEn(c)}`;
}

export function makeRef(prefix) {
  return `${prefix}-${String(Math.floor(10000 + Math.random() * 90000))}`;
}

function agreement(c, co, opening) {
  const ref = makeRef(co.refPrefix);
  return {
    lines: [
      support(`${opening} Refund of ${c.fields.amount} rupees raised. Reference ${spellOut(ref)}. Within ${co.days} days.`),
      agent("Thank you. Goodbye."),
    ],
    event: { type: "agree", ref, days: co.days },
  };
}

const SCRIPTS = {
  // Nidhi Bank: polite, but asks something only the customer knows.
  helpful({ c, co, step, input, lang }) {
    if (step === 0) {
      return {
        step: 1,
        lines: [
          support(`${co.name.en}, ${co.rep} speaking.`),
          agent(intro(c)),
          support("Which branch is the account with?"),
          agent("One moment, I will check with the account holder."),
        ],
        event: { type: "ask_elder", field: "branch", msg: msg(lang, "askBranch") },
      };
    }
    if (step === 1 && input.type === "elder_said") {
      const done = agreement(c, co, "Thank you.");
      return {
        step: 2,
        lines: [agent(`The branch is ${input.text}.`), ...done.lines],
        event: done.event,
      };
    }
    return null;
  },

  // Swara Telecom: pushes back once, then insists on verifying the customer.
  stubborn({ c, co, step, input }) {
    if (step === 0) {
      const rebuttal =
        c.fields.issue === "double_charge"
          ? `Both were for the same plan${dateEn(c)}. Only one was due.`
          : `${capitalize(nameOf(c))} did not expect this charge.`;
      return {
        step: 1,
        lines: [
          support(`${co.name.en}, ${co.rep} speaking.`),
          agent(intro(c)),
          support("These look like normal plan charges."),
          agent(rebuttal),
          support("For a refund, tell me the OTP sent to the registered number."),
          agent(HANDOVER),
        ],
        event: { type: "identity" },
      };
    }
    if (step === 1 && input.type === "elder_said") {
      const done = agreement(c, co, "Thanks, you are verified.");
      return { step: 2, ...done };
    }
    return null;
  },

  // BazaarKart: will not talk to an AI, and refuses the refund when the customer calls.
  refuses_ai({ c, co, step, input, lang }) {
    if (step === 0) {
      return {
        step: 1,
        lines: [
          support(`${co.name.en}. Am I speaking with the customer, or an automated system?`),
          agent(`I am an AI assistant calling on behalf of ${nameOf(c)}. ${problemFact(c)} ${request(c)}`),
          support("Sorry, we do not discuss accounts with automated callers."),
        ],
        event: { type: "refuse_ai" },
      };
    }
    if (step === 1 && input.type === "connect") {
      return {
        step: 2,
        lines: [agent("Connecting the account holder now."), support(`${co.rep} here. How can I help?`)],
        event: { type: "elder_turn" },
      };
    }
    if (step === 2 && input.type === "elder_said") {
      return {
        step: 3,
        lines: [support("Sorry, this order is past the 7-day return window. No refund.")],
        event: { type: "refuse_refund", reasonKey: "reason_return_window", reason: msg(lang, "reason_return_window") },
      };
    }
    return null;
  },
};

export function callNext({ case: c, callState, input, lang }) {
  const co = companyFor(c?.fields?.category);
  if (!co) throw Object.assign(new Error("Unknown company"), { status: 400 });
  const step = Number(callState?.step) || 0;
  const out = SCRIPTS[co.temperament]({ c, co, step, input: input ?? { type: "start" }, lang });
  if (!out) return { lines: [], callState: { step }, event: { type: "end" } };
  return { lines: guardSecrets(out.lines), callState: { step: out.step }, event: out.event };
}
