// DEMO_MODE=true: a public, key-free build. No LLM or voice service is ever called, even if keys are
// present; the studio replays conversations recorded from the live app (public/demos/*.json).
export const demoMode = /^(1|true|yes|on)$/i.test(String(process.env.DEMO_MODE ?? "").trim());

// Where cases and the voice cache are kept. Serverless hosts (Vercel) only allow writing to /tmp.
import path from "node:path";
export const dataDir = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/meri-taraf-se" : path.resolve("data"));
