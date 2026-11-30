// The LLM behind the live demo. Two ways to reach Claude, picked automatically:
//   1. ANTHROPIC_API_KEY set        -> Anthropic API, Claude Sonnet
//   2. the `claude` CLI is installed -> Claude Code in non-interactive mode (uses your login)
// With neither, the studio falls back to the scripted demo.
// Force one with LLM_PROVIDER=anthropic | claude-code | none.

import Anthropic from "@anthropic-ai/sdk";
import { spawn, spawnSync } from "node:child_process";
import os from "node:os";
import { demoMode } from "./demo.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const CLI_MODEL = process.env.CLAUDE_CODE_MODEL || "sonnet";

function hasCli() {
  try {
    return spawnSync("claude", ["--version"], { timeout: 8000 }).status === 0;
  } catch {
    return false;
  }
}

function pickProvider() {
  if (demoMode) return "none";
  const forced = (process.env.LLM_PROVIDER || "auto").toLowerCase();
  if (forced === "none") return "none";
  if (forced === "anthropic") return process.env.ANTHROPIC_API_KEY ? "anthropic" : "none";
  if (forced === "claude-code") return hasCli() ? "claude-code" : "none";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return hasCli() ? "claude-code" : "none";
}

export const provider = pickProvider();
export const brainLabel = { anthropic: `Claude API (${MODEL})`, "claude-code": `Claude Code (${CLI_MODEL})`, none: "not set" }[provider];

let client = null;

async function viaApi(system, user) {
  client ??= new Anthropic();
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 4000,
    system,
    output_config: { effort: "low" },
    messages: [{ role: "user", content: user }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined this request");
  return res.content.filter((b) => b.type === "text").map((b) => b.text).join("");
}

function viaCli(system, user) {
  return new Promise((resolve, reject) => {
    const args = ["-p", "--model", CLI_MODEL, "--output-format", "json", "--system-prompt", system, "--tools", "",
      "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence", "--effort", "low"];
    // Run outside the project so no project instructions or memory leak into the role-play.
    // Skipping Claude Code's start-up network checks and telemetry cuts each reply from 15+ s to 1-3 s.
    const env = { ...process.env, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", DISABLE_TELEMETRY: "1" };
    const child = spawn("claude", args, { cwd: os.tmpdir(), env, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), 120_000);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(out);
        if (parsed.is_error) return reject(new Error(`Claude Code: ${String(parsed.result).slice(0, 200)}`));
        resolve(String(parsed.result ?? ""));
      } catch {
        reject(new Error(`Claude Code exited ${code}: ${(err || out).slice(0, 200)}`));
      }
    });
    child.stdin.end(user);
  });
}

export async function complete(system, user) {
  if (provider === "anthropic") return viaApi(system, user);
  if (provider === "claude-code") {
    try {
      return await viaCli(system, user);
    } catch {
      return viaCli(system, user); // one retry: a slow or dropped call should not end the demo
    }
  }
  throw Object.assign(new Error("No LLM configured"), { status: 503 });
}

// Pull the JSON object out of a model reply (tolerates code fences and stray text).
export function parseJson(text) {
  const s = String(text);
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("No JSON in model reply");
  return JSON.parse(s.slice(start, end + 1));
}

// Ask for JSON; one retry if the reply does not parse.
export async function completeJson(system, user) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return parseJson(await complete(system, attempt ? `${user}\n\nReply with one valid JSON object only.` : user));
    } catch (err) {
      lastErr = err;
      if (err.status === 503) throw err;
    }
  }
  throw Object.assign(new Error(`LLM reply unusable: ${lastErr.message}`), { status: 502 });
}
