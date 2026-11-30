import { test } from "node:test";
import assert from "node:assert/strict";
import { nextAfter, breaksSecretRule } from "../public/flow.js";
import { parseJson } from "../lib/brain.js";

test("who speaks next on the call", () => {
  assert.equal(nextAfter({ who: "Company" }), "Assistant");
  assert.equal(nextAfter({ who: "Assistant", to: "Company" }), "Company");
  assert.equal(nextAfter({ who: "Assistant", to: "Customer" }), "Customer");
  assert.equal(nextAfter({ who: "Customer", to: "Company" }), "Company");
  assert.equal(nextAfter({ who: "Customer", to: "Assistant" }), "Assistant");
});

test("the assistant may not pass on an OTP", () => {
  const lines = [
    { who: "Company", text: "Please tell me the OTP sent to the registered mobile." },
    { who: "Customer", to: "Assistant", text: "ಅದು 4 7 2 1" },
  ];
  assert.ok(breaksSecretRule("The code is 4721.", lines));
  assert.ok(breaksSecretRule("Her OTP is 9 9 1 2.", []));
});

test("amounts and the company's own reference numbers are not secrets", () => {
  const lines = [
    { who: "Company", text: "I need the OTP. Your reference is S T 4 8 2 1 3." },
    { who: "Customer", to: "Assistant", text: "2000 ರೂಪಾಯಿ" },
  ];
  assert.ok(!breaksSecretRule("She paid 2000 rupees by UPI.", lines));
  assert.ok(!breaksSecretRule("The amount was 2000.", lines, 2000));
  assert.ok(!breaksSecretRule("Thank you, I have noted reference ST 48213.", lines));
});

test("JSON is pulled out of a chatty model reply", () => {
  assert.deepEqual(parseJson('Sure!\n```json\n{"say": "नमस्ते", "confirmed": false}\n```'), { say: "नमस्ते", confirmed: false });
  assert.throws(() => parseJson("no json here"));
});

test("a customer speaking Kannada or Hindi to the agent is translated first", () => {
  assert.equal(nextAfter({ who: "Customer", to: "Company" }, { interpret: true }), "Assistant");
  assert.equal(nextAfter({ who: "Customer", to: "Company" }, { interpret: false }), "Company");
});
