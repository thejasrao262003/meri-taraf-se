// The live demo: settings on the left, the conversation in a phone on the right.
// Every line is written by Claude as the conversation goes, and spoken as soon as it arrives.

import { runConversation, Stopped } from "./conversation.js";
import * as speech from "./speech.js";
import * as phone from "./audio.js";

const params = new URLSearchParams(location.search);
const TEST = params.has("test"); // no sound, short waits (automated tests)
speech.setMuted(TEST);
phone.setFast(TEST);

const $ = (id) => document.getElementById(id);
const LANGS = { kn: { name: "ಕನ್ನಡ", sub: "Kannada", code: "kn-IN" }, hi: { name: "हिन्दी", sub: "Hindi", code: "hi-IN" }, en: { name: "English", sub: "English", code: "en-IN" } };
const SAVED = "mts.studio";

let server = null;
let cfg = { lang: "hi", scenario: "double_charge", customerMode: "sim", customerPersona: "confident", companyPersona: "by_the_book", outcome: "positive", voices: "browser", name: "" };
try {
  Object.assign(cfg, JSON.parse(localStorage.getItem(SAVED) || "{}"));
} catch {}

let running = false;
let stopFlag = false;
let hearWaiter = null;
let listenHandle = null;
let callTimer = null;

// ---------- settings panel ----------

const syncers = [];
function seg(id, key, onChange) {
  const box = $(id);
  const sync = () => box.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === cfg[key]));
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b || b.disabled) return;
    cfg[key] = b.dataset.v;
    sync();
    save();
    onChange?.();
  });
  sync();
  syncers.push(sync);
  return sync;
}

function cards(id, key, items, onChange) {
  const box = $(id);
  box.innerHTML = "";
  for (const [v, item] of Object.entries(items)) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.v = v;
    b.innerHTML = "<b></b><span></span>";
    b.querySelector("b").textContent = item.label;
    b.querySelector("span").textContent = item.blurb ?? item.company ?? "";
    box.append(b);
  }
  return seg(id, key, onChange);
}

function save() {
  try {
    localStorage.setItem(SAVED, JSON.stringify(cfg));
  } catch {}
}

function refreshPanel() {
  const human = cfg.customerMode === "human";
  $("customerPersona").hidden = human;
  $("humanHint").hidden = !human;
  $("hintLine").textContent = server.studio.scenarios[cfg.scenario].hint[cfg.lang];
  $("name").placeholder = server.studio.names[cfg.lang];
  $("voiceChip").textContent = cfg.voices === "elevenlabs" ? "Voices: ElevenLabs" : "Voices: browser";
  speech.setTtsMode(cfg.voices);
}

function buildPanel() {
  const langBox = $("lang");
  for (const [v, l] of Object.entries(LANGS)) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.v = v;
    b.textContent = l.name;
    b.title = l.sub;
    langBox.append(b);
  }
  seg("lang", "lang", refreshPanel);
  cards("scenario", "scenario", server.studio.scenarios, refreshPanel);
  seg("customerMode", "customerMode", refreshPanel);
  cards("customerPersona", "customerPersona", server.studio.customerPersonas);
  cards("companyPersona", "companyPersona", server.studio.companyPersonas);
  seg("outcome", "outcome");
  if (server.tts !== "elevenlabs") {
    cfg.voices = "browser";
    const b = $("voices").querySelector('[data-v="elevenlabs"]');
    b.disabled = true;
    b.textContent = "ElevenLabs (key not set)";
  }
  seg("voices", "voices", refreshPanel);
  $("name").value = cfg.name;
  $("name").addEventListener("input", () => {
    cfg.name = $("name").value;
    save();
  });
  refreshPanel();
}

// ---------- phone screen ----------

const WHO = { Assistant: "Assistant", Customer: "Customer", Company: "Company agent" };

function scrollDown() {
  $("chat").scrollTop = $("chat").scrollHeight;
}

function bubble(line) {
  $("empty")?.remove();
  const li = document.createElement("li");
  const whisper = line.who === "Assistant" && line.to === "Customer" && document.body.dataset.phase === "call";
  li.className = `msg ${line.who.toLowerCase()}${whisper ? " whisper" : ""}${line.to === "Company" && line.who === "Customer" ? " direct" : ""}`;
  const who = document.createElement("span");
  who.className = "who";
  const label = line.who === "Customer" ? currentName() : line.who === "Company" ? `${currentCompany()} agent` : WHO[line.who];
  who.textContent = line.to && document.body.dataset.phase === "call" ? `${label} → ${line.to === "Customer" ? currentName() : line.to === "Company" ? "agent" : "assistant"}` : label;
  const text = document.createElement("span");
  text.className = "said";
  text.textContent = line.text;
  li.append(who, text);
  // Show a translation only for Hindi or Kannada text.
  if (line.en && line.en !== line.text && /[\u0900-\u097F\u0C80-\u0CFF]/.test(line.text)) {
    const en = document.createElement("span");
    en.className = "en";
    en.textContent = line.en;
    li.append(en);
  }
  $("chat").append(li);
  scrollDown();
  return li;
}

function note(text) {
  $("empty")?.remove();
  const li = document.createElement("li");
  li.className = "note";
  li.textContent = text;
  $("chat").append(li);
  scrollDown();
}

function letterCard(c) {
  let card = $("letterCard");
  if (!card) {
    card = document.createElement("li");
    card.id = "letterCard";
    card.className = "letter";
    card.innerHTML = "<details open><summary></summary><pre></pre></details>";
    $("chat").append(card);
  }
  card.querySelector("summary").textContent = c.sent ? "✓ Complaint sent to the grievance officer" : "Complaint letter (draft, not sent)";
  card.querySelector("pre").textContent = c.text;
  card.classList.toggle("sent", c.sent);
  scrollDown();
}

// While an LLM turn is being generated: soft music, a moving bar and a label in the chosen language.
const THINKING = {
  Assistant: { kn: "ಸಹಾಯಕಿ ಯೋಚಿಸುತ್ತಿದ್ದಾರೆ…", hi: "सहायक सोच रही है…", en: "The assistant is thinking…" },
  Company: { kn: "ಕಂಪನಿಯ ಏಜೆಂಟ್ ಉತ್ತರಿಸುತ್ತಿದ್ದಾರೆ…", hi: "कंपनी का एजेंट जवाब दे रहा है…", en: "The company's agent is replying…" },
  Customer: { kn: "{name} ಮಾತನಾಡಲಿದ್ದಾರೆ…", hi: "{name} बोलने वाले हैं…", en: "{name} is about to speak…" },
};

function thinking(who) {
  $("typing")?.remove();
  if (!who) {
    $("thinking").hidden = true;
    phone.stopThinking();
    return;
  }
  $("thinkingText").textContent = THINKING[who][cfg.lang].replace("{name}", activeName);
  $("thinking").hidden = false;
  phone.startThinking();
  const li = document.createElement("li");
  li.id = "typing";
  li.className = `msg ${who.toLowerCase()} typing`;
  li.innerHTML = "<span></span><span></span><span></span>";
  $("chat").append(li);
  scrollDown();
}

let company = "";
const currentCompany = () => company || server.studio.scenarios[cfg.scenario].company;
const currentName = () => activeName;
let activeName = "";

function setPhase(name, info) {
  document.body.dataset.phase = name;
  const label = { intake: "Listening to the customer", call: "On the call", wrap: "Back with the customer", summary: "Writing the summary", done: "Finished", idle: "Ready" }[name];
  $("phase").textContent = label;
  if (name === "call") {
    company = info.company;
    $("callName").textContent = `Calling ${company} customer care`;
    $("callbar").hidden = false;
    const t0 = Date.now();
    callTimer = setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      $("callTime").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    }, 500);
  } else if (callTimer && name !== "call") {
    clearInterval(callTimer);
    callTimer = null;
    $("callbar").hidden = true;
  }
}

// ---------- voices ----------

async function say(line) {
  const custCode = LANGS[cfg.lang].code;
  let opts;
  if (line.who === "Company") {
    const en = await speech.findVoice("en-IN");
    opts = { lang: "en-IN", voice: (await speech.findVoice("en-GB", en)) ?? en, rate: 1, pitch: 0.85, role: "support" };
  } else if (line.who === "Assistant") {
    const code = line.to === "Customer" ? custCode : "en-IN";
    opts = { lang: code, voice: await speech.findVoice(code), rate: line.to === "Customer" ? 0.9 : 1, pitch: 1.1, role: "assistant" };
  } else {
    // The simulated customer: same language, slower and lower, so it sounds like a different, older person.
    const assistantVoice = await speech.findVoice(custCode);
    const other = cfg.lang === "en" ? await speech.findVoice("en-US", assistantVoice) : null;
    opts = { lang: custCode, voice: other ?? assistantVoice, rate: 0.8, pitch: 0.6, role: "elder" };
  }
  await speech.speak(line.text, opts);
}

async function show(line) {
  const li = bubble(line);
  if (line.human) return;
  li.classList.add("speaking");
  $("status").textContent = "";
  try {
    await say(line);
  } finally {
    li.classList.remove("speaking");
  }
}

// ---------- the human customer speaks ----------

function hear({ direct }) {
  return new Promise((resolve) => {
    const done = (text) => {
      hearWaiter = null;
      listenHandle?.abort();
      listenHandle = null;
      $("micBtn").classList.remove("live");
      $("micBtn").disabled = true;
      $("status").textContent = "";
      resolve(text);
    };
    hearWaiter = done;
    $("micBtn").disabled = false;
    const start = () => {
      if (hearWaiter !== done) return;
      $("status").textContent = direct ? "Speak to the company's agent… tap the mic when done" : "Your turn. Speak, then tap the mic when done";
      $("micBtn").classList.add("live");
      if (TEST || !speech.canListen) {
        $("status").textContent = speech.canListen ? "Type your reply" : "This browser has no speech recognition. Type your reply.";
        return;
      }
      // Older people pause mid-sentence: wait 4 s of silence before the turn ends. Tapping the mic ends it now.
      const handle = speech.listen({
        lang: LANGS[cfg.lang].code,
        silenceMs: 4000,
        noSpeechMs: 15000,
        onInterim: (s) => ($("status").textContent = `${s}  ·  tap the mic when done`),
      });
      listenHandle = handle;
      handle.promise.then((r) => {
        if (hearWaiter !== done || listenHandle !== handle) return;
        if (r.type === "text" && r.text.trim()) return done(r.text.trim());
        // Nothing heard or the microphone is blocked: wait for a tap on the microphone, or typing.
        $("micBtn").classList.remove("live");
        $("status").textContent = r.type === "error" && r.error === "mic-blocked" ? "Microphone is blocked. Allow it, or type below." : "I did not hear anything. Tap the microphone and speak, or type.";
        listenHandle = null;
      });
    };
    $("micBtn").onclick = () => (listenHandle ? listenHandle.finish() : start());
    start();
  });
}

// ---------- run ----------

async function api(path, body, method = "POST") {
  const res = await fetch(path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
  return res.json();
}

function showSummary(summary) {
  $("sumHead").textContent = summary.headline;
  $("sumBullets").innerHTML = "";
  for (const b of summary.bullets) {
    const li = document.createElement("li");
    li.textContent = b;
    $("sumBullets").append(li);
  }
  $("sumNext").textContent = `Next: ${summary.next_step}`;
  $("summary").hidden = false;
  $("summary").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// Save the case so it appears in the family view.
async function saveCase(config, { kase, result, lines }, summary) {
  const today = new Date();
  const due = result.days ? new Date(today.getTime() + result.days * 864e5).toISOString().slice(0, 10) : null;
  const status = result.outcome === "approved" ? "promised" : result.complaint?.sent ? "escalated" : result.complaint ? "draft_ready" : result.outcome === "rejected" ? "refused" : "open";
  const speaker = { Assistant: "agent", Company: "support", Customer: "elder" };
  const id = `live-${today.getTime().toString(36)}`;
  await api(`/api/cases/${id}`, {
    id,
    live: true,
    createdAt: today.toISOString(),
    lang: config.lang,
    name: config.name,
    status,
    companyName: kase.company,
    problemText: kase.summary_en,
    fields: { amount: kase.amount, issue: "other" },
    utterances: [lines.find((l) => l.who === "Customer")?.text].filter(Boolean),
    transcript: lines.filter((l) => speaker[l.who]).map((l) => ({ speaker: speaker[l.who], text: l.en && l.en !== l.text ? `${l.text} (${l.en})` : l.text })),
    events: [
      { at: today.toISOString(), text: `Live conversation with ${config.customerMode === "human" ? "a person" : "a simulated customer"}; every line generated by the LLM.` },
      { at: today.toISOString(), text: summary.headline },
    ],
    ref: result.ref,
    dueDate: result.outcome === "approved" ? due : null,
    summary,
    complaint: result.complaint ? { text: result.complaint.text, sent: result.complaint.sent, draftedAt: today.toISOString() } : undefined,
  }, "PUT");
}

async function start() {
  if (running) return;
  running = true;
  stopFlag = false;
  const config = { ...cfg, name: (cfg.customerMode === "human" && cfg.name.trim()) || server.studio.names[cfg.lang] };
  activeName = config.name;
  company = "";
  $("chat").innerHTML = "";
  $("summary").hidden = true;
  $("settings").disabled = true;
  $("startBtn").hidden = true;
  $("stopBtn").hidden = false;
  $("typeForm").hidden = config.customerMode !== "human";
  document.body.dataset.running = "yes";
  try {
    await runConversation(config, {
      turn: (body) => api("/api/sim/turn", body),
      show,
      hear,
      phase: setPhase,
      note,
      thinking: (who) => {
        thinking(who);
        if (who) $("status").textContent = "";
      },
      letter: letterCard,
      stopped: () => stopFlag,
      sound: (kind) => (kind === "ring" ? phone.ring(1) : kind === "hold" ? phone.holdMusic(2) : phone.keypress("#")),
      summary: (summary, data) => {
        showSummary(summary);
        saveCase(config, data, summary).catch((err) => console.warn("Could not save the case:", err.message));
      },
    });
    $("status").textContent = "Finished. Change the settings and run it again.";
  } catch (err) {
    thinking(null);
    if (err instanceof Stopped) {
      note("Stopped.");
      $("status").textContent = "";
    } else {
      console.error(err);
      note(`Something went wrong: ${err.message}`);
    }
  } finally {
    running = false;
    setPhase(stopFlag ? "idle" : document.body.dataset.phase === "done" ? "done" : "idle");
    document.body.dataset.running = "no";
    $("settings").disabled = false;
    $("startBtn").hidden = false;
    $("stopBtn").hidden = true;
    $("micBtn").disabled = true;
    $("typeForm").hidden = true;
  }
}

function stop() {
  stopFlag = true;
  if (playingAudio) {
    playingAudio.a.pause();
    playingAudio.resolve();
  }
  phone.stopThinking();
  speech.cancelSpeech();
  phone.stopAll();
  hearWaiter?.("");
}


// ---------- demo version (DEMO_MODE): replay recorded conversations, no API keys ----------

const demos = {};
let playingAudio = null;

const pause = async (ms) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (stopFlag) throw new Stopped();
    await new Promise((r) => setTimeout(r, Math.min(100, until - Date.now())));
  }
};

function lockDemoPanel() {
  // Only the language can change; the rest shows what the recording used, and is locked.
  document.querySelectorAll("#settings button").forEach((b) => {
    b.disabled = !b.closest("#lang");
  });
  $("customerPersona").hidden = false;
  $("humanHint").hidden = true;
}

function applyDemo() {
  const d = demos[cfg.lang];
  if (!d) return;
  Object.assign(cfg, d.config, { voices: d.voices === "recorded" ? "elevenlabs" : "browser" });
  syncers.forEach((f) => f());
  speech.setTtsMode("browser"); // recorded audio is played as files; nothing is generated
  $("voiceChip").textContent = d.voices === "recorded" ? "Voices: ElevenLabs (recorded)" : "Voices: browser";
  lockDemoPanel();
}

async function setupDemo() {
  document.body.classList.add("demo");
  $("demoBanner").hidden = false;
  $("noBrain").hidden = true;
  $("startBtn").textContent = "▶ Play the recorded demo";
  $("empty").textContent = "Demo version: pick a language on the left, then press Play to replay a conversation recorded from the live app.";
  document.querySelector('.summary a').hidden = true;
  const voicesBtn = $("voices").querySelector('[data-v="elevenlabs"]');
  voicesBtn.textContent = "ElevenLabs (recorded)";
  await Promise.all(
    Object.keys(LANGS).map(async (lang) => {
      const res = await fetch(`demos/${lang}.json`);
      if (res.ok) demos[lang] = await res.json();
    }),
  );
  $("lang").addEventListener("click", () => setTimeout(applyDemo, 0));
  applyDemo();
}

async function sayRecorded(line) {
  if (TEST) return;
  if (line.audio) {
    await new Promise((resolve) => {
      const a = new Audio(line.audio);
      playingAudio = { a, resolve };
      a.onended = a.onerror = resolve;
      a.play().catch(resolve);
    });
    playingAudio = null;
    return;
  }
  // No recorded audio: the browser speaks. Without a voice for this language, read the English.
  const native = /[ऀ-ॿಀ-೿]/.test(line.text);
  const code = native ? LANGS[cfg.lang].code : "en-IN";
  if (native && !(await speech.findVoice(code)) && line.en) return say({ ...line, text: line.en, to: "Company" });
  return say(line);
}

async function playDemo() {
  if (running) return;
  const d = demos[cfg.lang];
  if (!d) return note("This demo could not be loaded.");
  running = true;
  stopFlag = false;
  activeName = d.config.name;
  company = "";
  $("chat").innerHTML = "";
  $("summary").hidden = true;
  $("settings").disabled = true;
  $("startBtn").hidden = true;
  $("stopBtn").hidden = false;
  document.body.dataset.running = "yes";
  try {
    for (const st of d.steps) {
      if (stopFlag) throw new Stopped();
      if (st.type === "phase") setPhase(st.name, st.info ?? undefined);
      else if (st.type === "note") note(st.text);
      else if (st.type === "sound") await (st.kind === "ring" ? phone.ring(1) : st.kind === "hold" ? phone.holdMusic(2) : phone.keypress("#"));
      else if (st.type === "letter") letterCard(st.letter);
      else if (st.type === "summary") showSummary(st.summary);
      else if (st.type === "line") {
        // Show the thinking bar for a moment, as in the live app (shortened for the replay).
        thinking(st.think?.who ?? st.line.who);
        await pause(TEST ? 20 : Math.min(Math.max(st.think?.ms ?? 900, 700), 2200));
        thinking(null);
        const li = bubble(st.line);
        li.classList.add("speaking");
        await sayRecorded(st.line);
        li.classList.remove("speaking");
      }
    }
    $("status").textContent = "Finished. Pick another language to see a different situation.";
  } catch (err) {
    thinking(null);
    if (err instanceof Stopped) note("Stopped.");
    else note(`Something went wrong: ${err.message}`);
  } finally {
    running = false;
    setPhase(stopFlag ? "idle" : "done");
    document.body.dataset.running = "no";
    $("settings").disabled = false;
    $("startBtn").hidden = false;
    $("stopBtn").hidden = true;
    lockDemoPanel();
  }
}

$("startBtn").addEventListener("click", () => (server?.demo ? playDemo() : start()));
$("stopBtn").addEventListener("click", stop);
$("typeForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("typeInput").value.trim();
  if (!text || !hearWaiter) return;
  $("typeInput").value = "";
  hearWaiter(text);
});

(async () => {
  try {
    server = await api("/api/config", undefined, "GET");
  } catch (err) {
    $("brainChip").textContent = `Server not reachable: ${err.message}`;
    return;
  }
  $("brainChip").textContent = `Brain: ${server.brain.label}`;
  $("brainChip").classList.toggle("ok", server.brain.provider !== "none");
  buildPanel();
  if (server.demo) {
    await setupDemo();
  } else if (server.brain.provider === "none") {
    // No LLM: keep the working scripted demo in the phone, so the app is never empty.
    $("noBrain").hidden = false;
    $("settings").disabled = true;
    $("startBtn").disabled = true;
    $("screen").hidden = true;
    $("classic").hidden = false;
    $("classic").src = "classic.html";
  }
  document.body.dataset.phase = "idle";
})();

// For automated tests.
window.__studio = { start, stop, playDemo, cfg: () => cfg, set: (patch) => {
  Object.assign(cfg, patch);
  syncers.forEach((f) => f());
  $("name").value = cfg.name ?? "";
  refreshPanel();
}, running: () => running, reply: (t) => hearWaiter?.(t) };
