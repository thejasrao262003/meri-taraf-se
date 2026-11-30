// The elder's screen: one button, everything spoken. The whole job is done by talking.

import { LANGS, t, msg, joinMsgs, isYes, isNo, matchCommand, parseChoice, parseLanguage, spellOut, formatDay, cleanName } from "./i18n.js";
import * as speech from "./speech.js";
import * as phone from "./audio.js";

const params = new URLSearchParams(location.search);
// ?test=1 types instead of talking, skips the voice and shortens waits (for automated tests).
// ?type=1 shows a text box next to the microphone (handy for demos in a noisy room).
const TEST = params.has("test");
// ?demo=1 is for recording the demo video: input is injected by the recorder, voices are real.
const DEMO = params.has("demo");
const TYPING = TEST || params.has("type");
speech.setMuted(TEST);
phone.setFast(TEST);

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};

let lang = LANGS[store.get("mts.lang")] ? store.get("mts.lang") : null;
let elderName = store.get("mts.name");
let config = { companies: [] };
let lastSaid = null;
let stopped = false;
let busy = false;
let currentCase = null;
let inputWaiter = null;
let pressWaiter = null;
let listenHandle = null;
let listenCount = 0;

class Stopped extends Error {}

const today = () => new Date().toISOString().slice(0, 10);
const L = (key, vars) => t(lang ?? "en", key, vars);
const M = (key, vars) => msg(lang ?? "en", key, vars);
const company = (category) => config.companies.find((c) => c.category === category);

// ---------- screen ----------

function setMode(mode) {
  document.body.dataset.mode = mode;
  const label = { listening: L("listening"), speaking: L("speaking"), waiting: L("waiting"), idle: "" }[mode] ?? "";
  $("status").textContent = document.body.dataset.calling === "yes" && mode !== "listening" ? L("calling") : label;
  $("speakLabel").textContent = mode === "listening" ? L("listening") : L("speakBtn");
}

function refreshLabels() {
  document.documentElement.lang = lang ?? "en";
  $("speakLabel").textContent = L("speakBtn");
  $("stopBtn").textContent = L("stopBtn");
  $("familyLink").textContent = L("familyLink");
  $("langBtn").textContent = lang ? LANGS[lang].name : "ಕನ್ನಡ · हिन्दी · English";
}

function showChoices(options) {
  const box = $("choices");
  box.innerHTML = "";
  for (const { label, value } of options) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "choice";
    b.textContent = label;
    b.addEventListener("click", () => offerInput({ type: "text", text: value, viaButton: true }));
    box.append(b);
  }
  box.hidden = options.length === 0;
}

const yesNoButtons = () =>
  showChoices([
    { label: L("yes"), value: "yes" },
    { label: L("no"), value: "no" },
  ]);

function addTranscript(speaker, text) {
  const co = currentCase ? company(currentCase.fields.category) : null;
  const who = { agent: L("agentLabel"), support: co?.name[lang] ?? "", elder: L("elderLabel") }[speaker];
  const li = document.createElement("li");
  li.className = `turn ${speaker}`;
  li.innerHTML = `<span class="who"></span><span class="said"></span>`;
  li.querySelector(".who").textContent = who;
  li.querySelector(".said").textContent = text;
  $("transcript").append(li);
  li.scrollIntoView({ block: "end", behavior: "smooth" });
  if (currentCase) currentCase.transcript.push({ speaker, text, at: new Date().toISOString() });
}

// ---------- speaking and listening ----------

function checkStopped() {
  if (stopped) throw new Stopped();
}

async function say(message) {
  checkStopped();
  lastSaid = message;
  if (DEMO) window.__demoCaption = message.en; // English copy, for the demo video's subtitles
  $("line").textContent = message.text;
  setMode("speaking");
  const { fellBack } = await speech.speakMessage(message, LANGS[lang ?? "en"].speech, { rate: 0.85, role: "assistant" });
  $("note").textContent = fellBack ? L("noVoiceNote") : "";
  checkStopped();
}

async function callVoice(speaker, text) {
  checkStopped();
  setMode("speaking");
  if (DEMO) window.__demoCaption = null;
  addTranscript(speaker, text);
  const en = await speech.findVoice("en-IN");
  const voice = speaker === "support" ? (await speech.findVoice("en-GB", en)) ?? en : en;
  await speech.speak(text, { voice, lang: "en-IN", rate: 1, pitch: speaker === "support" ? 0.85 : 1.1, role: speaker === "support" ? "support" : "assistant" });
  checkStopped();
}

function offerInput(result) {
  if (!inputWaiter) return;
  const w = inputWaiter;
  inputWaiter = null;
  w(result);
}

function listenOnce() {
  listenCount += 1;
  return new Promise((resolve) => {
    inputWaiter = (r) => {
      listenHandle?.abort();
      listenHandle = null;
      resolve(r);
    };
    $("heard").textContent = "";
    setMode("listening");
    if (TEST || DEMO) return;
    if (!speech.canListen) {
      if (!TYPING) offerInput({ type: "error", error: "unsupported" });
      return;
    }
    const handle = speech.listen({ lang: LANGS[lang ?? "en"].speech, onInterim: (s) => ($("heard").textContent = s) });
    listenHandle = handle;
    handle.promise.then((r) => {
      if (listenHandle === handle) listenHandle = null;
      offerInput(r);
    });
  });
}

function waitForPress() {
  setMode("waiting");
  return new Promise((resolve) => (pressWaiter = resolve));
}

// Resolves with a choice-button answer, or null when the main button is pressed.
function waitForPressOrButton() {
  setMode("waiting");
  return new Promise((resolve) => {
    pressWaiter = () => {
      inputWaiter = null;
      resolve(null);
    };
    inputWaiter = (r) => {
      pressWaiter = null;
      if (r.type === "stopped") return resolve(null);
      resolve(r.type === "text" ? r.text : null);
    };
  });
}

// Listen for an answer. Handles "repeat" and "stop" at any moment, one gentle retry on silence,
// then waits for the button. Returns the text heard.
async function hear({ question, repeatCommand = true } = {}) {
  let silences = 0;
  for (;;) {
    checkStopped();
    const r = await listenOnce();
    checkStopped();
    if (r.type === "stopped") throw new Stopped();
    if (r.type === "text" && r.text.trim()) {
      $("heard").textContent = r.viaButton ? "" : `“${r.text}”`;
      const command = matchCommand(r.text, { repeat: repeatCommand });
      if (command === "stop") {
        stopped = true;
        throw new Stopped();
      }
      if (command === "repeat" && lastSaid) {
        await say(lastSaid);
        continue;
      }
      return r.text.trim();
    }
    if (r.type === "error") {
      // Microphone blocked or missing: say how to fix it. The Yes and No buttons still answer;
      // the main button tries the microphone again.
      await say(M("micBlocked"));
      const fromButton = await waitForPressOrButton();
      if (fromButton) return fromButton;
      if (question) await say(question);
      continue;
    }
    silences += 1;
    if (silences === 1) {
      await say(M("didNotHear"));
      if (question) await say(question);
      continue;
    }
    await say(M("waitForButton"));
    await waitForPress();
    silences = 0;
    if (question) await say(question);
  }
}

async function ask(question, opts) {
  await say(question);
  return hear({ question, ...opts });
}

// Yes or no, by voice or button. Anything unclear three times counts as "no":
// nothing is sent or done without a clear yes.
async function askYesNo(question) {
  yesNoButtons();
  try {
    let prompt = question;
    for (let i = 0; i < 3; i++) {
      const answer = await ask(prompt);
      if (isYes(answer)) return true;
      if (isNo(answer)) return false;
      prompt = joinMsgs(M("sayYesOrNo"), question);
    }
    return false;
  } finally {
    showChoices([]);
  }
}

// ---------- server ----------

async function api(path, body, method = "POST") {
  const res = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
  return res.json();
}

async function saveCase(patch = {}) {
  if (!currentCase) return;
  Object.assign(currentCase, patch);
  const saved = await api(`/api/cases/${currentCase.id}`, currentCase, "PUT");
  currentCase.dueDate = saved.dueDate ?? currentCase.dueDate;
}

function logEvent(text) {
  currentCase?.events.push({ at: new Date().toISOString(), text });
}

// ---------- the conversation ----------

async function chooseLanguage() {
  lang = null;
  refreshLabels();
  showChoices([
    { label: "ಕನ್ನಡ", value: "kannada" },
    { label: "हिन्दी", value: "hindi" },
    { label: "English", value: "english" },
  ]);
  const question = { text: "ಕನ್ನಡ · हिन्दी · English", en: t("en", "chooseLanguage"), speak: t("en", "chooseLanguage") };
  try {
    for (;;) {
      const choice = parseLanguage(await ask(question));
      if (choice) {
        lang = choice;
        break;
      }
    }
  } finally {
    showChoices([]);
  }
  store.set("mts.lang", lang);
  refreshLabels();
}

async function askName() {
  elderName = cleanName(await ask(M("askName"))) || null;
  if (elderName) {
    store.set("mts.name", elderName);
    await say(M("thanksName", { name: elderName }));
  }
}

function newCase() {
  return {
    id: `case-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    lang,
    name: elderName,
    status: "open",
    fields: {},
    utterances: [],
    transcript: [],
    events: [],
  };
}

async function intakeConversation(c) {
  let state = { fields: {}, tries: {}, asked: 0, expecting: null };
  let utterance = await ask(M("welcome"));
  for (let round = 0; round < 15; round++) {
    c.utterances.push(utterance);
    const res = await api("/api/intake", { lang, utterance, today: today(), name: elderName, ...state });
    state = { fields: res.fields, tries: res.tries, asked: res.asked, expecting: res.expecting };
    c.fields = res.fields;
    if (res.next.type === "readback") {
      if (await askYesNo(res.next.msg)) return true;
      state.expecting = null;
      utterance = await ask(M("whichPartWrong"));
      continue;
    }
    if (res.next.type === "stuck") {
      await say(res.next.msg);
      await waitForPress();
      utterance = await ask(res.next.question);
      continue;
    }
    utterance = await ask(res.next.msg);
  }
  return false;
}

function showCall(on, co) {
  document.body.dataset.calling = on ? "yes" : "no";
  $("call").hidden = !on;
  $("stopBtn").hidden = !on;
  if (on) {
    $("callTitle").textContent = L("callTitle", { company: co.name });
    $("transcript").innerHTML = "";
  }
}

async function runCall(c) {
  const co = company(c.fields.category);
  await say(M("callingNow", { company: co.name }));
  showCall(true, co);
  c.callAt = new Date().toISOString();
  logEvent(`Called ${co.name.en} customer care.`);
  await saveCase({ status: "calling" });

  await phone.ring(2);
  for (const step of co.menu) {
    await callVoice("support", step.say);
    addTranscript("agent", `Pressed ${step.press}`);
    await phone.keypress(step.press);
  }
  await callVoice("support", co.hold);
  await phone.holdMusic(DEMO ? 4 : 10);

  let callState = { step: 0 };
  let input = { type: "start" };
  for (let turn = 0; turn < 10; turn++) {
    const r = await api("/api/call/next", { case: c, callState, input, lang });
    callState = r.callState;
    for (const line of r.lines) await callVoice(line.speaker, line.text);
    const ev = r.event;

    if (ev.type === "ask_elder") {
      const answer = await ask(ev.msg);
      addTranscript("elder", answer);
      input = { type: "elder_said", text: answer };
    } else if (ev.type === "identity" || ev.type === "elder_turn") {
      const answer = await ask(M(ev.type === "identity" ? "identity" : "connectedSpeak"));
      addTranscript("elder", answer);
      input = { type: "elder_said", text: answer };
    } else if (ev.type === "refuse_ai") {
      logEvent("The company would not talk to the AI assistant.");
      const choice = await askChoice();
      if (choice === "connect") {
        input = { type: "connect" };
        continue;
      }
      showCall(false);
      await saveCase({ status: "refused_ai" });
      if (choice === "complaint") return complaintFlow();
      return say(M("tryLater"));
    } else if (ev.type === "agree") {
      showCall(false);
      logEvent(`${co.name.en} agreed to return ${c.fields.amount} rupees. Reference ${ev.ref}.`);
      await saveCase({ status: "promised", ref: ev.ref, days: ev.days, dueDate: null });
      return resultFlow(co);
    } else if (ev.type === "refuse_refund") {
      showCall(false);
      logEvent(`${co.name.en} refused the refund: ${ev.reason.en}.`);
      await saveCase({ status: "refused", reasonKey: ev.reasonKey });
      if (await askYesNo(M("refundRefused", { reason: { [lang]: ev.reason.text, en: ev.reason.en } }))) return complaintFlow();
      return say(M("caseSaved"));
    } else {
      break;
    }
  }
  showCall(false);
  await saveCase();
  return say(M("caseSaved"));
}

async function askChoice() {
  showChoices([
    { label: L("connect"), value: "connect" },
    { label: L("later"), value: "later" },
    { label: L("complaint"), value: "complaint" },
  ]);
  try {
    let prompt = M("refusedAI");
    for (let i = 0; i < 3; i++) {
      const choice = parseChoice(await ask(prompt, { repeatCommand: false }));
      if (choice) return choice;
      prompt = joinMsgs(M("choiceUnclear"));
    }
    return "later";
  } finally {
    showChoices([]);
  }
}

async function resultFlow(co) {
  const c = currentCase;
  const due = c.dueDate ? { en: formatDay(c.dueDate, "en"), hi: formatDay(c.dueDate, "hi"), kn: formatDay(c.dueDate, "kn") } : "";
  const result = M("result", { company: co.name, amount: c.fields.amount, ref: c.ref, due });
  // Show "NB-48213", but read it out one character at a time.
  result.speak = t(lang, "result", { company: co.name, amount: c.fields.amount, ref: spellOut(c.ref), due });
  result.speakEn = t("en", "result", { company: co.name, amount: c.fields.amount, ref: spellOut(c.ref), due });
  await say(result);
  for (let i = 0; i < 3 && (await askYesNo(M("sayAgain"))); i++) await say(result);
  await say(M("goodbye"));
}

async function complaintFlow() {
  const c = currentCase;
  const r = await api(`/api/cases/${c.id}/complaint`, { lang });
  Object.assign(c, { status: r.case.status, complaint: r.case.complaint, events: r.case.events });
  $("line").textContent = r.msg.text;
  if (await askYesNo(r.msg)) {
    const sent = await api(`/api/cases/${c.id}/approve`, { by: "elder" });
    Object.assign(c, { status: sent.status, complaint: sent.complaint, events: sent.events });
    return say(M("complaintSent"));
  }
  await api(`/api/cases/${c.id}/hold`, {});
  return say(M("complaintHeld"));
}

async function runSession() {
  if (busy) return;
  busy = true;
  stopped = false;
  currentCase = null;
  $("note").textContent = "";
  try {
    if (!lang) await chooseLanguage();
    if (!elderName) await askName();
    currentCase = newCase();
    if (await intakeConversation(currentCase)) {
      logEvent("Problem confirmed by voice.");
      await saveCase();
      await runCall(currentCase);
    }
  } catch (err) {
    speech.cancelSpeech();
    phone.stopAll();
    showChoices([]);
    showCall(false);
    stopped = false;
    if (err instanceof Stopped) {
      if (currentCase?.fields?.category) {
        logEvent("Stopped by the account holder.");
        if (["open", "calling"].includes(currentCase.status)) currentCase.status = "stopped";
        await saveCase().catch(() => {});
      }
      await say(M("stopped")).catch(() => {});
    } else {
      console.error(err);
      $("line").textContent = String(err.message ?? err);
    }
  } finally {
    busy = false;
    showCall(false);
    setMode("idle");
  }
}

function stopEverything() {
  stopped = true;
  speech.cancelSpeech();
  phone.stopAll();
  offerInput({ type: "stopped" });
  pressWaiter?.();
  pressWaiter = null;
}

// ---------- start ----------

$("speakBtn").addEventListener("click", () => {
  if (pressWaiter) {
    const w = pressWaiter;
    pressWaiter = null;
    return w();
  }
  if (document.body.dataset.mode === "listening") return listenHandle?.finish();
  if (!busy) runSession();
});
$("stopBtn").addEventListener("click", stopEverything);
$("langBtn").addEventListener("click", () => {
  if (busy) return;
  store.set("mts.lang", "");
  lang = null;
  runSession();
});
$("typeForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("typeInput").value.trim();
  if (!text) return;
  $("typeInput").value = "";
  offerInput({ type: "text", text });
});
$("typeForm").hidden = !TYPING;

window.addEventListener("hashchange", route);
function route() {
  const family = location.hash === "#family";
  $("elder").hidden = family;
  $("family").hidden = !family;
  if (family) import("./family.js").then((m) => m.showFamily());
}

(async () => {
  try {
    config = await api("/api/config", undefined, "GET");
    speech.setTtsMode(config.tts);
  } catch (err) {
    $("line").textContent = `Server not reachable: ${err.message}`;
  }
  refreshLabels();
  setMode("idle");
  $("line").textContent = lang ? L("welcome") : "ಕನ್ನಡ · हिन्दी · English";
  route();
})();

// For automated tests.
window.__mts = { offerInput, press: () => $("speakBtn").click(), state: () => ({ mode: document.body.dataset.mode, lang, case: currentCase, listenCount }) };
