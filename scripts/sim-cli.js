// Runs a full simulated conversation in the terminal (text only), to try personas quickly.
// With --out file.json it also saves the conversation as a replayable demo for DEMO_MODE.
// Usage: node scripts/sim-cli.js [lang] [scenario] [customerPersona] [companyPersona] [positive|negative] [--out path]
import { writeFileSync } from "node:fs";
import { runConversation } from "../public/conversation.js";
import { turn, defaultName } from "../lib/sim.js";

const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const outPath = outIdx >= 0 ? args.splice(outIdx, 2)[1] : null;
const [lang = "hi", scenario = "double_charge", customerPersona = "confident", companyPersona = "friendly", outcome = "positive"] = args;
const config = { lang, scenario, customerPersona, companyPersona, outcome, customerMode: "sim", name: defaultName(lang) };

const steps = [];
let thinkStart = null;
const t0 = Date.now();
const out = await runConversation(config, {
  turn,
  thinking: (who) => {
    if (who) thinkStart = { who, at: Date.now() };
  },
  show: async (l, phase) => {
    const think = thinkStart ? { who: thinkStart.who, ms: Date.now() - thinkStart.at } : null;
    thinkStart = null;
    steps.push({ type: "line", phase, line: l, think });
    console.log(`[${phase}] ${l.who}${l.to ? ` → ${l.to}` : ""}: ${l.text}${l.en && l.en !== l.text ? `\n        (${l.en})` : ""}`);
  },
  phase: (p, info) => {
    steps.push({ type: "phase", name: p, info: info ?? null });
    console.log(`\n=== ${p} ${info ? JSON.stringify(info) : ""}`);
  },
  sound: async (kind) => {
    steps.push({ type: "sound", kind });
  },
  note: (t) => {
    steps.push({ type: "note", text: t });
    console.log(`  · ${t}`);
  },
  letter: (c) => {
    steps.push({ type: "letter", letter: { ...c } });
    console.log(`--- letter (${c.sent ? "sent" : "draft"}) ---\n${c.text}\n---`);
  },
  summary: (s) => {
    steps.push({ type: "summary", summary: s });
    console.log(JSON.stringify(s, null, 2));
  },
});
console.log(`\nresult: ${JSON.stringify({ ...out.result, complaint: out.result.complaint ? { sent: out.result.complaint.sent } : null })}  lines: ${out.lines.length}  time: ${Math.round((Date.now() - t0) / 1000)}s`);

if (outPath) {
  writeFileSync(outPath, JSON.stringify({ config, case: out.kase, result: out.result, steps }, null, 1));
  console.log(`saved ${outPath}`);
}
