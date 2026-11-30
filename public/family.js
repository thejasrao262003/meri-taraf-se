// The family view: what the assistant did for a parent, and approval for anything sent in writing.

import { datePhrase, formatDay } from "./i18n.js";
import { speak, findVoice } from "./speech.js";

const $ = (id) => document.getElementById(id);
let timer = null;
let config = null;

const STATUS = {
  open: ["Being described", "neutral"],
  calling: ["On the call", "active"],
  promised: ["Refund promised", "good"],
  resolved: ["Resolved", "good"],
  refused: ["Refund refused", "bad"],
  refused_ai: ["Company refused the assistant", "bad"],
  draft_ready: ["Complaint waiting for approval", "warn"],
  escalated: ["Complaint sent", "active"],
  stopped: ["Stopped", "neutral"],
};

const ISSUE = {
  double_charge: "Charged twice",
  refund_pending: "Refund not received",
  wrong_charge: "Unexpected charge",
  other: "Payment problem",
};

async function api(path, body) {
  const res = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function time(iso) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function action(label, cls, fn) {
  const b = el("button", `fbtn ${cls}`, label);
  b.type = "button";
  b.addEventListener("click", async () => {
    b.disabled = true;
    try {
      await fn();
    } finally {
      await render(true);
    }
  });
  return b;
}

function caseCard(c) {
  const co = config.companies.find((x) => x.category === c.fields?.category);
  const [label, tone] = STATUS[c.status] ?? [c.status, "neutral"];
  const card = el("article", "fcase");

  const head = el("header", "fhead");
  head.append(el("h3", "", `${c.companyName ?? co?.name.en ?? "Not yet known"} · ${c.fields?.amount != null ? `₹${c.fields.amount}` : "amount not given"}`));
  head.append(el("span", `chip ${tone}`, label));
  card.append(head);

  const when = datePhrase(c.fields?.date)?.en;
  const facts = el("dl", "facts");
  const fact = (k, v) => {
    if (!v) return;
    facts.append(el("dt", "", k), el("dd", "", v));
  };
  fact("For", c.name || "Account holder");
  fact("Problem", c.problemText ?? `${ISSUE[c.fields?.issue] ?? "Not yet described"}${when ? `, ${when}` : ""}`);
  if (c.summary) {
    fact("Summary", c.summary.bullets.join(" "));
    fact("Next step", c.summary.next_step);
  }
  fact("In their words", c.utterances?.[0] ? `“${c.utterances[0]}”` : "");
  fact("Reference", c.ref);
  fact("Promised by", c.dueDate ? formatDay(c.dueDate, "en") : "");
  card.append(facts);

  const steps = el("ol", "timeline");
  for (const e of c.events ?? []) {
    const li = el("li");
    li.append(el("time", "", time(e.at)), el("span", "", e.text));
    steps.append(li);
  }
  if (steps.children.length) card.append(steps);

  if (c.transcript?.length) {
    const d = el("details", "ftranscript");
    d.append(el("summary", "", `Call transcript (${c.transcript.length} lines)`));
    const ol = el("ol");
    for (const line of c.transcript) {
      const li = el("li", `turn ${line.speaker}`);
      li.append(el("b", "", { agent: "Assistant", support: c.companyName ?? co?.name.en ?? "Company", elder: c.name || "Account holder" }[line.speaker] + ": "), document.createTextNode(line.text));
      ol.append(li);
    }
    d.append(ol);
    card.append(d);
  }

  if (c.complaint) {
    const box = el("section", "complaint");
    box.append(el("h4", "", c.complaint.sent ? "Complaint sent" : "Complaint draft"));
    box.append(el("pre", "", c.complaint.text));
    if (!c.complaint.sent) {
      const row = el("div", "factions");
      row.append(
        action("Read aloud", "ghost", async () => speak(c.complaint.text.replace(/\n+/g, ". "), { voice: await findVoice("en-IN"), rate: 1 })),
        action("Approve and send", "primary", () => api(`/api/cases/${c.id}/approve`, { by: "family" })),
        action("Keep as draft", "ghost", () => api(`/api/cases/${c.id}/hold`, {})),
      );
      box.append(row);
    }
    card.append(box);
  }

  const row = el("div", "factions");
  if (!c.live && ["promised", "refused", "refused_ai"].includes(c.status)) {
    row.append(action("Simulate: due date passed", "warn", () => api(`/api/cases/${c.id}/due-passed`, {})));
  }
  if (!["resolved", "open", "calling"].includes(c.status)) {
    row.append(action("Mark resolved", "ghost", () => api(`/api/cases/${c.id}/resolve`, {})));
  }
  if (row.children.length) card.append(row);
  return card;
}

async function render(force = false) {
  config ??= await api("/api/config");
  const { cases } = await api("/api/cases");
  const list = $("cases");
  // Do not redraw while someone is reading a transcript or pressing a button.
  if (!force && (list.contains(document.activeElement) || list.querySelector("details[open]"))) return;
  list.innerHTML = "";
  if (!cases.length) list.append(el("p", "empty", "No cases yet. When your parent speaks to the assistant, each case appears here."));
  for (const c of cases) list.append(caseCard(c));
}

export async function showFamily() {
  clearInterval(timer);
  await render(true).catch((err) => ($("cases").textContent = `Could not load cases: ${err.message}`));
  timer = setInterval(() => {
    if (location.hash !== "#family") return clearInterval(timer);
    render().catch(() => {});
  }, 3000);
}
