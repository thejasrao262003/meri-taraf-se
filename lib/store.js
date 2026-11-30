// Cases are kept in one JSON file, so the family view on another device sees the same cases.

import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR || path.resolve("data");
const FILE = path.join(DATA_DIR, "cases.json");

let cache = null;
let writing = Promise.resolve();

async function load() {
  if (cache) return cache;
  try {
    cache = JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    cache = {};
  }
  return cache;
}

function persist() {
  // Writes go one after another, through a temporary file, so a crash never leaves half a file.
  writing = writing.then(async () => {
    await mkdir(DATA_DIR, { recursive: true });
    const tmp = `${FILE}.tmp`;
    await writeFile(tmp, JSON.stringify(cache, null, 2));
    await rename(tmp, FILE);
  });
  return writing;
}

export async function listCases() {
  const all = await load();
  return Object.values(all).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function getCase(id) {
  return (await load())[id] ?? null;
}

export async function saveCase(c) {
  const all = await load();
  all[c.id] = { ...all[c.id], ...c, updatedAt: new Date().toISOString() };
  await persist();
  return all[c.id];
}

export async function addEvent(id, text, patch = {}) {
  const c = await getCase(id);
  if (!c) return null;
  const events = [...(c.events ?? []), { at: new Date().toISOString(), text }];
  return saveCase({ ...c, ...patch, events });
}
