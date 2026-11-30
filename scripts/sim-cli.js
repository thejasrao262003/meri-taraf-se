// Runs a full simulated conversation in the terminal (text only), to try personas quickly.
// Usage: node scripts/sim-cli.js [lang] [scenario] [customerPersona] [companyPersona] [positive|negative]
import { runConversation } from "../public/conversation.js";
import { turn, defaultName } from "../lib/sim.js";

const [lang = "hi", scenario = "double_charge", customerPersona = "confident", companyPersona = "friendly", outcome = "positive"] = process.argv.slice(2);
const config = { lang, scenario, customerPersona, companyPersona, outcome, customerMode: "sim", name: defaultName(lang) };
const t0 = Date.now();
const out = await runConversation(config, {
  turn,
  show: async (l, phase) => console.log(`[${phase}] ${l.who}${l.to ? ` → ${l.to}` : ""}: ${l.text}${l.en && l.en !== l.text ? `\n        (${l.en})` : ""}`),
  phase: (p, info) => console.log(`\n=== ${p} ${info ? JSON.stringify(info) : ""}`),
  sound: async () => {},
  note: (t) => console.log(`  · ${t}`),
  letter: (c) => console.log(`--- letter (${c.sent ? "sent" : "draft"}) ---\n${c.text}\n---`),
  summary: (s) => console.log(JSON.stringify(s, null, 2)),
});
console.log(`\nresult: ${JSON.stringify({ ...out.result, complaint: out.result.complaint ? { sent: out.result.complaint.sent } : null })}  lines: ${out.lines.length}  time: ${Math.round((Date.now() - t0) / 1000)}s`);
