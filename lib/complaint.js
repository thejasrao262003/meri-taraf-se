// The written complaint to a company's grievance officer. Drafted from the case,
// read out to the person, and sent only after they (or their family) say yes.

import { companyFor } from "./companies.js";
import { problemFact, nameOf } from "./call.js";
import { t } from "../public/i18n.js";

function day(iso) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T12:00:00`));
}

const ASK = {
  double_charge: "refund the duplicate payment",
  refund_pending: "pay the pending refund",
  wrong_charge: "reverse the charge",
  other: "resolve the matter",
};

export function draftComplaint(c, today) {
  const co = companyFor(c.fields.category);
  const name = nameOf(c, null); // null when the name is not in Latin script
  const amount = c.fields.amount;
  const callDay = c.callAt ? day(c.callAt.slice(0, 10)) : null;
  const history = [];

  if (c.ref && c.dueDate) {
    history.push(
      `On ${callDay}, your customer care agreed to return Rs ${amount} by ${day(c.dueDate)}, under reference ${c.ref}. As of today the money has not been received.`,
    );
  } else if (c.status === "refused" || c.reasonKey) {
    history.push(`On ${callDay}, your customer care refused the refund, saying that ${t("en", c.reasonKey ?? "reason_return_window")}.`);
  } else if (c.status === "refused_ai") {
    history.push(`On ${callDay}, your customer care declined to speak with the assistant calling on ${name ? `${name}'s` : "their"} behalf.`);
  }

  const ask = ASK[c.fields.issue] ?? ASK.other;
  return [
    `To: The Grievance Officer, ${co.name.en}`,
    `Date: ${day(today)}`,
    `Subject: Unresolved complaint about Rs ${amount}${c.ref ? `, reference ${c.ref}` : ""}`,
    "",
    "Dear Sir or Madam,",
    "",
    `I am writing on behalf of ${name ? `${name}, your customer` : "one of your customers"}. ${problemFact(c)}`,
    ...history,
    "",
    `I request that you ${ask} within 7 days and confirm in writing. If this is not resolved, ${name ?? "the customer"} will take the matter to the National Consumer Helpline.`,
    "",
    `Sent with ${name ? `${name}'s` : "the customer's"} approval by Meri Taraf Se, an assistant acting on their behalf.`,
  ].join("\n");
}
