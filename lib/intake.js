// Turns what the person says into a case: company, amount, date and what went wrong.
// Asks one question at a time, never guesses, and reads the whole case back before acting.

import { companyFor } from "./companies.js";
import { extractScripted } from "./extract.js";
import { extractWithClaude, llmEnabled } from "./llm.js";
import { LANGS, msg, joinMsgs, t, datePhrase } from "../public/i18n.js";

const QUESTION = { company: "askCompany", amount: "askAmount", date: "askDate" };
const MAX_TRIES = 2;
const MAX_OPTIONAL_QUESTIONS = 2;

function perLang(fn) {
  return Object.fromEntries(Object.keys(LANGS).map((lang) => [lang, fn(lang)]));
}

// "Nidhi Bank, 499 rupees" in each language, or null when nothing is known yet.
function knownSummary(fields) {
  const company = companyFor(fields.category);
  if (!company && fields.amount == null) return null;
  return perLang((lang) =>
    [company?.name[lang], fields.amount != null ? t(lang, "known_amount", { amount: fields.amount }) : null]
      .filter(Boolean)
      .join(", "),
  );
}

export function readBack(fields, lang) {
  const company = companyFor(fields.category);
  const phrase = datePhrase(fields.date);
  const dateSentence = phrase ? perLang((l) => t(l, "dateSentence", { date: phrase[l] })) : "";
  return msg(lang, `readback_${fields.issue ?? "other"}`, { company: company.name, amount: fields.amount, dateSentence });
}

async function understand({ utterance, fields, expecting, today, name }) {
  if (llmEnabled) {
    try {
      return { found: await extractWithClaude({ utterance, known: fields, expecting, today, name }), source: "claude" };
    } catch (err) {
      console.warn(`[intake] Claude unavailable, using rules: ${err.message}`);
    }
  }
  return { found: extractScripted(utterance, today), source: "rules" };
}

export async function intake(input) {
  const lang = LANGS[input.lang] ? input.lang : "en";
  const today = input.today || new Date().toISOString().slice(0, 10);
  const utterance = String(input.utterance ?? "").slice(0, 1000);
  const expecting = input.expecting ?? null;
  const fields = { ...(input.fields ?? {}) };
  const tries = { company: 0, amount: 0, ...(input.tries ?? {}) };
  let asked = Number(input.asked) || 0;

  const { found, source } = await understand({ utterance, fields, expecting, today, name: input.name });
  for (const key of ["category", "amount", "date", "issue", "problemEn"]) {
    if (found[key] != null) fields[key] = found[key];
  }
  if (expecting === "company" && !found.category) tries.company += 1;
  if (expecting === "amount" && found.amount == null) tries.amount += 1;
  // Asked for the date and did not get one: accept that and do not ask again.
  if (expecting === "date" && !found.date) fields.date = { unknown: true };

  const base = { fields, tries, asked, source };
  const missing = [!fields.category && "company", fields.amount == null && "amount"].filter(Boolean);

  if (missing.length) {
    const field = missing[0];
    const question = msg(lang, QUESTION[field]);
    const known = knownSummary(fields);
    const understood = known ? msg(lang, "understood", { known }) : msg(lang, "notCaught");
    if (tries[field] >= MAX_TRIES) {
      return {
        ...base,
        tries: { ...tries, [field]: 0 },
        expecting: field,
        next: {
          type: "stuck",
          msg: joinMsgs(understood, msg(lang, "stillNeed", { field: perLang((l) => t(l, `field_${field}`)) }), msg(lang, "waitForButton")),
          question,
        },
      };
    }
    // After a failed try, say what was understood and ask only for the missing part.
    const lead = tries[field] >= 1 ? understood : null;
    return { ...base, asked: asked + 1, expecting: field, next: { type: "ask", field, msg: joinMsgs(lead, question) } };
  }

  if (!fields.date && asked < MAX_OPTIONAL_QUESTIONS) {
    return { ...base, asked: asked + 1, expecting: "date", next: { type: "ask", field: "date", msg: msg(lang, QUESTION.date) } };
  }

  fields.issue ??= "other";
  return { ...base, fields, expecting: null, next: { type: "readback", msg: readBack(fields, lang) } };
}
