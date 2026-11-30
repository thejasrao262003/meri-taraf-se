// Meri Taraf Se: a small web server with no framework.
// Serves the app from public/ and a JSON API for intake, the simulated call and cases.

import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { intake } from "./lib/intake.js";
import { callNext } from "./lib/call.js";
import { draftComplaint } from "./lib/complaint.js";
import { listCases, getCase, saveCase, addEvent } from "./lib/store.js";
import { publicCompanies, companyFor } from "./lib/companies.js";
import { llmEnabled } from "./lib/llm.js";
import { ttsEnabled, synthesize } from "./lib/tts.js";
import { provider, brainLabel } from "./lib/brain.js";
import { turn, studioConfig } from "./lib/sim.js";
import { demoMode } from "./lib/demo.js";
import { LANGS, msg } from "./public/i18n.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(here, "public");
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

const today = () => new Date().toISOString().slice(0, 10);

function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 200_000) throw Object.assign(new Error("Request too large"), { status: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("Invalid JSON"), { status: 400 });
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, "http://localhost");
  const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: "Forbidden" });
  try {
    if (!(await stat(file)).isFile()) throw new Error("not a file");
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" });
    res.end(await readFile(file));
  } catch {
    send(res, 404, { error: "Not found" });
  }
}

async function requireCase(id) {
  const c = await getCase(id);
  if (!c) throw Object.assign(new Error("Case not found"), { status: 404 });
  return c;
}

// Draft the complaint and park it until a person approves it.
async function prepareComplaint(c, reason) {
  const draft = draftComplaint(c, today());
  return addEvent(c.id, reason ? `${reason} Complaint drafted, waiting for approval.` : "Complaint drafted, waiting for approval.", {
    status: "draft_ready",
    statusBeforeDraft: c.status === "draft_ready" ? c.statusBeforeDraft : c.status,
    complaint: { text: draft, draftedAt: new Date().toISOString(), sent: false },
  });
}

const routes = [
  ["GET", /^\/api\/config$/, async () => ({ demo: demoMode, llm: llmEnabled, tts: ttsEnabled ? "elevenlabs" : "browser", brain: { provider, label: demoMode ? "Demo recordings (no API keys)" : brainLabel }, studio: studioConfig(), companies: publicCompanies(), languages: LANGS })],

  // One turn of the live, LLM-driven conversation (see lib/sim.js).
  ["POST", /^\/api\/sim\/turn$/, async (req) => {
    if (demoMode) throw Object.assign(new Error("The live conversation is off in the demo version"), { status: 403 });
    return turn(await readJson(req));
  }],

  ["POST", /^\/api\/intake$/, async (req) => intake(await readJson(req))],

  ["POST", /^\/api\/call\/next$/, async (req) => callNext(await readJson(req))],

  ["GET", /^\/api\/cases$/, async () => ({ cases: await listCases() })],

  ["PUT", /^\/api\/cases\/([\w-]+)$/, async (req, [id]) => {
    const body = await readJson(req);
    const existing = await getCase(id);
    // The browser owns the conversation; the server owns the complaint and its approval.
    // (A live, LLM-run conversation has no server-side state, so it sends its own complaint.)
    const { complaint, ...rest } = body;
    if (body.live && complaint) rest.complaint = complaint;
    const c = await saveCase({ ...rest, id, createdAt: existing?.createdAt ?? body.createdAt ?? new Date().toISOString() });
    if (c.status === "promised" && !c.dueDate && c.days) return saveCase({ ...c, dueDate: addDays(today(), c.days) });
    return c;
  }],

  // Elder said yes to writing a complaint.
  ["POST", /^\/api\/cases\/([\w-]+)\/complaint$/, async (req, [id]) => {
    const { lang = "en" } = await readJson(req);
    const c = await prepareComplaint(await requireCase(id));
    const co = companyFor(c.fields.category);
    return { case: c, msg: msg(lang, "complaintReady", { company: co.name, amount: c.fields.amount }) };
  }],

  // Family view: pretend the promised date has passed with no refund.
  ["POST", /^\/api\/cases\/([\w-]+)\/due-passed$/, async (req, [id]) => {
    const c = await requireCase(id);
    return prepareComplaint({ ...c, dueDate: c.dueDate ?? today() }, "Due date passed with no refund.");
  }],

  ["POST", /^\/api\/cases\/([\w-]+)\/approve$/, async (req, [id]) => {
    const c = await requireCase(id);
    if (!c.complaint) throw Object.assign(new Error("No complaint to approve"), { status: 409 });
    const { by = "family" } = await readJson(req);
    return addEvent(id, `Complaint approved by ${by === "elder" ? "the account holder" : "family"} and sent to the grievance officer (simulated).`, {
      status: "escalated",
      complaint: { ...c.complaint, sent: true, sentAt: new Date().toISOString(), approvedBy: by },
    });
  }],

  ["POST", /^\/api\/cases\/([\w-]+)\/hold$/, async (req, [id]) => {
    const c = await requireCase(id);
    return addEvent(id, "Complaint kept as a draft, not sent.", { status: c.status });
  }],

  ["POST", /^\/api\/cases\/([\w-]+)\/resolve$/, async (req, [id]) => {
    await requireCase(id);
    return addEvent(id, "Marked as resolved by family.", { status: "resolved" });
  }],
];

// The request handler, also used as a Vercel function (api/index.js).
export async function handler(req, res) {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/tts" && req.method === "POST") {
      const { audio, cached } = await synthesize(await readJson(req));
      res.writeHead(200, { "content-type": "audio/mpeg", "cache-control": "no-store", "x-tts-cache": cached ? "hit" : "miss" });
      return res.end(audio);
    }
    if (url.pathname.startsWith("/api/")) {
      for (const [method, pattern, handler] of routes) {
        const m = pattern.exec(url.pathname);
        if (m && req.method === method) return send(res, 200, await handler(req, m.slice(1)));
      }
      return send(res, 404, { error: "Not found" });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "Method not allowed" });
    return serveStatic(req, res);
  } catch (err) {
    const status = err.status ?? 500;
    if (status === 500) console.error(err);
    return send(res, status, { error: err.message });
  }
}

// Start a server only when run directly (node server.js), not when imported by Vercel.
const runDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (runDirectly) http.createServer(handler).listen(PORT, HOST, () => {
  console.log(`Meri Taraf Se is running on http://localhost:${PORT}`);
  if (demoMode) return console.log("DEMO_MODE is on: no API keys are used; the studio replays recorded demos.");
  console.log(llmEnabled ? "Claude is on for understanding speech." : "ANTHROPIC_API_KEY not set: using the built-in rules to understand speech.");
  console.log(provider === "none" ? "No LLM found (set ANTHROPIC_API_KEY or install Claude Code): the studio shows the scripted demo." : `Live demo brain: ${brainLabel}.`);
  console.log(ttsEnabled ? "ElevenLabs voices are on." : "ElevenLabs key not set: using the browser's own voices.");
});
