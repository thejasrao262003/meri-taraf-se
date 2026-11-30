// Listening and speaking, using the browser's own speech recognition and voices,
// so no key or paid service is needed. Swap this one file to use a better speech service.

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);
export const canSpeak = "speechSynthesis" in window;

let voicesPromise = null;
function voices() {
  if (!canSpeak) return Promise.resolve([]);
  voicesPromise ??= new Promise((resolve) => {
    const now = speechSynthesis.getVoices();
    if (now.length) return resolve(now);
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
  return voicesPromise;
}

// Best voice for "kn-IN", "hi-IN" or "en-IN": exact match first, then same language.
export async function findVoice(code, avoid = null) {
  const all = await voices();
  const base = code.split("-")[0];
  const norm = (v) => v.lang.replace("_", "-");
  const pool = all.filter((v) => v !== avoid);
  return (
    pool.find((v) => norm(v) === code && /google|natural|premium|enhanced/i.test(v.name)) ||
    pool.find((v) => norm(v) === code) ||
    pool.find((v) => norm(v).startsWith(`${base}-`) || norm(v) === base) ||
    null
  );
}

function splitSentences(text) {
  return String(text).match(/[^.!?।]+[.!?।]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
}

let muted = false;
export function setMuted(value) {
  muted = value;
}

// "elevenlabs" when the server has an ElevenLabs key, otherwise "browser".
let ttsMode = "browser";
export function setTtsMode(mode) {
  ttsMode = mode === "elevenlabs" ? "elevenlabs" : "browser";
}
export const usesNaturalVoices = () => ttsMode === "elevenlabs";

// Natural voice from the server (ElevenLabs). Throws on any problem so the caller can fall back.
let playing = null;
async function speakNatural(text, lang, role) {
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, lang, role }),
  });
  if (!res.ok) throw new Error(`tts ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  try {
    await new Promise((resolve, reject) => {
      const audio = new Audio(url);
      playing = { audio, stop: resolve };
      audio.onended = resolve;
      audio.onerror = () => reject(new Error("audio playback failed"));
      audio.play().catch(reject);
    });
  } finally {
    playing = null;
    URL.revokeObjectURL(url);
  }
}

// Speak one sentence at a time (long utterances get cut off in some browsers).
// Resolves when done, or after a time limit if the browser never reports the end.
// role is "assistant" (our assistant) or "support" (the helpline), for choosing a natural voice.
export async function speak(text, { voice = null, lang = "en-IN", rate = 0.9, pitch = 1, role = "assistant" } = {}) {
  if (!text) return;
  // Demo recording (?demo=1): the recorder voices the line and tells us when it is done.
  if (window.__demoSpeak) return window.__demoSpeak({ text, en: window.__demoCaption ?? null, voice: voice?.name ?? null, lang: voice?.lang ?? lang, rate, role, natural: ttsMode === "elevenlabs" });
  if (muted) return;
  if (ttsMode === "elevenlabs") {
    try {
      return await speakNatural(text, lang, role);
    } catch (err) {
      console.warn("Natural voice unavailable, using the browser voice:", err.message);
    }
  }
  if (!canSpeak) return;
  for (const sentence of splitSentences(text)) {
    await new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(sentence);
      u.lang = voice?.lang ?? lang;
      if (voice) u.voice = voice;
      u.rate = rate;
      u.pitch = pitch;
      const limit = setTimeout(resolve, 2500 + sentence.length * 110);
      u.onend = u.onerror = () => {
        clearTimeout(limit);
        resolve();
      };
      speechSynthesis.speak(u);
    });
  }
}

export function cancelSpeech() {
  if (playing) {
    playing.audio.pause();
    playing.stop();
  }
  if (canSpeak) speechSynthesis.cancel();
}

// Speak a message in the chosen language; if this device has no voice for it,
// speak the English copy instead and keep the screen in the chosen language.
export async function speakMessage(message, langCode, opts = {}) {
  // Natural voices speak Kannada, Hindi and English, so no fallback to English is needed.
  if (ttsMode === "elevenlabs") {
    await speak(message.speak ?? message.text, { ...opts, lang: langCode });
    return { fellBack: false };
  }
  const voice = await findVoice(langCode);
  if (voice || langCode.startsWith("en")) {
    await speak(message.speak ?? message.text, { ...opts, voice, lang: langCode });
    return { fellBack: false };
  }
  const english = await findVoice("en-IN");
  await speak(message.speakEn ?? message.en, { ...opts, voice: english, lang: "en-IN" });
  return { fellBack: true };
}

// Listen once. Ends silenceMs after the person stops talking (or when finish() is called), or reports
// silence if nothing is said within noSpeechMs. Browsers end a recognition session on their own after
// a pause; while the person is still within the allowed pause, a new session is started and what they
// said before is kept, so a long pause mid-sentence does not cut them off.
// Returns { promise, finish, abort }; promise resolves to
// { type: "text", text } | { type: "silence" } | { type: "error", error }.
export function listen({ lang, silenceMs = 2000, noSpeechMs = 8000, onInterim } = {}) {
  if (!Recognition) {
    return { promise: Promise.resolve({ type: "error", error: "unsupported" }), finish() {}, abort() {} };
  }
  let rec = null;
  let committed = ""; // text from earlier sessions of this same turn
  let heard = "";
  let done = false;
  let silenceTimer = null;
  let noSpeechTimer = null;
  let resolveFn;
  const promise = new Promise((r) => (resolveFn = r));

  const finish = (result) => {
    if (done) return;
    done = true;
    clearTimeout(silenceTimer);
    clearTimeout(noSpeechTimer);
    try {
      rec?.stop();
    } catch {}
    resolveFn(result ?? (heard.trim() ? { type: "text", text: heard.trim() } : { type: "silence" }));
  };
  noSpeechTimer = setTimeout(() => finish({ type: "silence" }), noSpeechMs);

  const open = () => {
    const r = new Recognition();
    rec = r;
    r.lang = lang;
    r.interimResults = true;
    r.continuous = true;
    r.maxAlternatives = 1;
    r.onresult = (event) => {
      clearTimeout(noSpeechTimer);
      const now = Array.from(event.results, (x) => x[0].transcript).join(" ");
      heard = `${committed} ${now}`.replace(/\s+/g, " ");
      onInterim?.(heard.trim());
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => finish(), silenceMs);
    };
    r.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") finish({ type: "error", error: "mic-blocked" });
      else if (event.error === "no-speech" || event.error === "aborted") return; // onend decides
      else finish({ type: "error", error: event.error });
    };
    r.onend = () => {
      if (done || rec !== r) return;
      // The browser stopped early. Keep listening: the silence or no-speech timer decides when the turn ends.
      committed = heard;
      try {
        open();
      } catch {
        finish();
      }
    };
    r.start();
  };

  try {
    open();
  } catch (err) {
    finish({ type: "error", error: err.message });
  }
  return {
    promise,
    finish: () => finish(),
    abort: () => {
      done = true;
      clearTimeout(silenceTimer);
      clearTimeout(noSpeechTimer);
      try {
        rec?.abort();
      } catch {}
    },
  };
}
