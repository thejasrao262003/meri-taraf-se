// Runs one whole live conversation: intake with the customer, the call to the company, the result,
// and the family summary. It knows nothing about screens or sound; the caller passes hooks:
//   turn(body)        -> ask the server for one LLM turn (POST /api/sim/turn)
//   show(line, phase) -> display and speak a line; resolves when it has been spoken
//   hear({ direct })  -> the human customer's words (only used when config.customerMode === "human")
//   phase(name, info) -> the phase changed: "intake" | "call" | "wrap" | "summary" | "done"
//   sound(kind)       -> "ring" | "hold" | "hangup"; resolves when finished
//   note(text)        -> a system note for the screen (e.g. "Complaint drafted")
//   letter(text), summary(obj), thinking(who | null), stopped() -> boolean
// The next LLM turn is requested while the current line is still being spoken, to keep gaps short.

import { nextAfter } from "./flow.js";

export class Stopped extends Error {}

export async function runConversation(config, hooks) {
  const sim = config.customerMode !== "human";
  const all = []; // everything said, for the assistant, the simulated customer and the summary
  const call = []; // what the company agent has heard
  let kase = null;
  let speaking = Promise.resolve();

  const check = () => {
    if (hooks.stopped?.()) throw new Stopped();
  };
  const ask = async (who, body) => {
    check();
    hooks.thinking?.(who);
    try {
      return await hooks.turn({ config, case: kase, ...body });
    } finally {
      hooks.thinking?.(null);
    }
  };
  const present = async (line, phase, lists = [all]) => {
    await speaking;
    check();
    for (const l of lists) l.push(line);
    speaking = hooks.show(line, phase);
  };
  const narrate = (text, lists = [all]) => {
    for (const l of lists) l.push({ who: "Narrator", text });
    hooks.note?.(text);
  };
  const customerSays = async (phase, direct, lists) => {
    let line;
    if (sim) {
      line = (await ask("Customer", { role: "customer", lines: all, direct })).line;
    } else {
      await speaking;
      check();
      const text = await hooks.hear({ direct });
      check();
      line = { who: "Customer", to: direct ? "Company" : "Assistant", text, en: null, human: true };
    }
    await present(line, phase, lists);
    return line;
  };

  // ---------- 1. intake: the assistant learns the problem ----------
  hooks.phase("intake");
  let confirmed = false;
  for (let i = 0; i < 12 && !confirmed; i++) {
    const r = await ask("Assistant", { role: "intake", lines: all });
    kase = r.case;
    confirmed = r.confirmed;
    await present(r.line, "intake");
    if (!confirmed) await customerSays("intake", false, [all]);
  }

  // ---------- 2. the call ----------
  await speaking;
  check();
  hooks.phase("call", { company: kase.company });
  narrate(`The assistant phones ${kase.company} customer care. ${config.name} is listening.`);
  await hooks.sound("ring");
  await hooks.sound("hold");

  const result = { outcome: null, ref: null, days: null, reason_en: null, complaint: null };
  let ref = null;
  let next = "Company";
  let direct = false;
  let companyTurns = 0;
  const both = [all, call];
  for (let n = 0; n < 24; n++) {
    let line;
    if (next === "Company") {
      const r = await ask("Company", { role: "company", lines: call, ref, mustDecide: companyTurns >= 6 || n >= 18 });
      ref = r.ref;
      companyTurns++;
      line = r.line;
      if (r.outcome) Object.assign(result, { outcome: r.outcome, ref: ref.ref, days: ref.days, reason_en: r.reason_en });
      await present(line, "call", both);
    } else if (next === "Assistant") {
      const r = await ask("Assistant", { role: "call_assistant", lines: all, wrapUp: Boolean(result.outcome) });
      line = r.line;
      direct = r.direct;
      await present(line, "call", both);
      if (result.outcome) break; // the decision is in; this was the assistant's closing line
    } else {
      line = await customerSays("call", direct, both);
      direct = false;
    }
    next = nextAfter(line, { interpret: config.lang !== "en" });
  }
  await speaking;
  check();
  await hooks.sound("hangup");
  narrate(`The call has ended. Outcome: ${result.outcome ?? "no decision"}.`);

  // ---------- 3. the assistant tells the customer what happened ----------
  hooks.phase("wrap", { result });
  for (let i = 0; i < 7; i++) {
    const r = await ask("Assistant", { role: "wrap", lines: all, result });
    await present(r.line, "wrap");
    if (r.action === "end") break;
    if (r.action === "draft_complaint" && !result.complaint) {
      const { letter } = await ask("Assistant", { role: "complaint", lines: all, result });
      result.complaint = { text: letter, sent: false };
      narrate("The complaint letter has been drafted. It has not been sent.");
      hooks.letter?.(result.complaint);
      continue;
    }
    if (r.action === "send_complaint" && result.complaint && !result.complaint.sent) {
      result.complaint.sent = true;
      narrate("The customer said yes. The complaint has been sent (simulated).");
      hooks.letter?.(result.complaint);
      continue;
    }
    await customerSays("wrap", false, [all]);
  }

  // ---------- 4. summary for the family ----------
  await speaking;
  check();
  hooks.phase("summary");
  const { summary } = await ask("Assistant", { role: "summary", lines: all, result });
  hooks.summary?.(summary, { kase, result, lines: all });
  hooks.phase("done");
  return { kase, result, summary, lines: all };
}
