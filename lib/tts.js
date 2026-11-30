// Optional: natural voices from ElevenLabs for everything the assistant and the helplines say.
// Used only when ELEVENLABS_API_KEY (or ELEVEN_LABS_API_KEY) is set; otherwise the browser's own
// voices speak. Each sentence is cached on disk, so a repeated sentence costs nothing.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { demoMode, dataDir } from "./demo.js";

const KEY = process.env.ELEVENLABS_API_KEY || process.env.ELEVEN_LABS_API_KEY || "";
const API = "https://api.elevenlabs.io/v1";
const CACHE = path.join(dataDir, "tts-cache");
const MAX_CHARS = 600;

export const ttsEnabled = !demoMode && Boolean(KEY);

// Who is speaking decides the voice; the language decides the model.
// Voice IDs are ElevenLabs premade voices; override with env vars if you like.
const VOICES = {
  assistant: process.env.ELEVENLABS_VOICE_ASSISTANT || "EXAVITQu4vr4xnSDxMaL", // Sarah: mature, reassuring
  support: process.env.ELEVENLABS_VOICE_SUPPORT || "cjVigY5qzO86Huf0OWal", // Eric: smooth call-centre voice
  elder: process.env.ELEVENLABS_VOICE_CUSTOMER || "XrExE9yKIg1WjnnlVkGX", // Matilda: older woman, for the simulated customer
};

// Kannada needs the v3 or v4 family; v4 Turbo is the faster one. Hindi and English use Flash v2.5.
const MODELS = {
  kn: { model_id: "eleven_v4_turbo", language_code: "kn" },
  hi: { model_id: "eleven_flash_v2_5", language_code: "hi" },
  en: { model_id: "eleven_flash_v2_5", language_code: "en" },
};

function langOf(code) {
  const base = String(code || "en").slice(0, 2);
  return MODELS[base] ? base : "en";
}

export async function synthesize({ text, lang, role }) {
  if (!ttsEnabled) throw Object.assign(new Error(demoMode ? "Voices are off in the demo version" : "ElevenLabs key not set"), { status: 503 });
  const clean = String(text ?? "").trim().slice(0, MAX_CHARS);
  if (!clean) throw Object.assign(new Error("No text"), { status: 400 });
  const voice = VOICES[role] ?? VOICES.assistant;
  const model = MODELS[langOf(lang)];
  // The assistant speaks a little slower to older listeners; the helpline at normal pace.
  const speed = role === "support" ? 1 : 0.9;
  const body = { text: clean, ...model, voice_settings: { stability: 0.55, similarity_boost: 0.75, speed } };

  const id = createHash("sha1").update(JSON.stringify([voice, body])).digest("hex");
  const file = path.join(CACHE, `${id}.mp3`);
  try {
    return { audio: await readFile(file), cached: true };
  } catch {}

  const res = await fetch(`${API}/text-to-speech/${voice}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "xi-api-key": KEY, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 200);
    throw Object.assign(new Error(`ElevenLabs ${res.status}: ${detail}`), { status: 502 });
  }
  const audio = Buffer.from(await res.arrayBuffer());
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, audio);
  return { audio, cached: false };
}
