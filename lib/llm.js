// Optional: Claude understands free speech better than the rules in extract.js.
// Used only when ANTHROPIC_API_KEY is set. Any failure falls back to the rules.

import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";

import { demoMode } from "./demo.js";

export const llmEnabled = !demoMode && Boolean(process.env.ANTHROPIC_API_KEY);

let client = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

const Extraction = z.object({
  category: z.enum(["bank", "telecom", "shop", "unknown"]),
  amount: z.number().nullable(),
  date_kind: z.enum(["exact", "today", "yesterday", "day_before", "last_week", "unknown", "not_said"]),
  date_iso: z.string().nullable(),
  issue: z.enum(["double_charge", "refund_pending", "wrong_charge", "other", "not_said"]),
  problem_en: z.string(),
});

const SYSTEM = `You help an older person in India who is describing a problem with a company, by voice.
Their words come from speech recognition, in Kannada, Hindi, English or a mix, and may contain recognition errors.
Extract only what they actually said. Never guess: if a detail was not said, use "unknown", null or "not_said".
- category: bank (bank account, ATM, card), telecom (phone, mobile, SIM, recharge), shop (online order, delivery).
- amount: the money involved, in rupees, as a number.
- date_kind and date_iso: when it happened; date_iso as YYYY-MM-DD only when date_kind is "exact".
  Use "unknown" if they say they do not know.
- issue: double_charge (paid or charged twice), refund_pending (waiting for money back),
  wrong_charge (charged when they should not have been), other.
- problem_en: one plain English sentence, in the third person, using the person's name, stating only the facts
  known so far (combine the known details with the new words). Do not add a request.`;

export async function extractWithClaude({ utterance, known, expecting, today, name }) {
  const response = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: zodOutputFormat(Extraction) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          today,
          person_name: name || "the account holder",
          details_known_so_far: known,
          question_just_asked_about: expecting ?? "their problem",
          what_they_said: utterance,
        }),
      },
    ],
  });
  if (response.stop_reason === "refusal") throw new Error("Claude declined this request");
  const out = response.parsed_output;
  if (!out) throw new Error("Claude returned no structured output");
  return toFields(out, today);
}

function shiftDays(today, n) {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function toFields(out, today) {
  const dates = {
    exact: /^\d{4}-\d{2}-\d{2}$/.test(out.date_iso ?? "") ? { iso: out.date_iso } : null,
    today: { iso: today, label: "today" },
    yesterday: { iso: shiftDays(today, -1), label: "yesterday" },
    day_before: { iso: shiftDays(today, -2), label: "dayBefore" },
    last_week: { label: "lastWeek" },
    unknown: { unknown: true },
    not_said: null,
  };
  return {
    category: out.category === "unknown" ? null : out.category,
    amount: typeof out.amount === "number" && out.amount > 0 ? out.amount : null,
    date: dates[out.date_kind] ?? null,
    issue: out.issue === "not_said" ? null : out.issue,
    problemEn: out.problem_en?.trim() || null,
  };
}
