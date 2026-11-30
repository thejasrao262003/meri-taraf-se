// Phone sounds made in the browser: ringing, keypad tones and hold music. No audio files needed.

let ctx = null;
let active = [];
let fast = false;

export function setFast(value) {
  fast = value;
}

function audio() {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freqs, start, duration, volume = 0.08) {
  const ac = audio();
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.setValueAtTime(volume, start + duration - 0.03);
  gain.gain.linearRampToValueAtTime(0, start + duration);
  gain.connect(ac.destination);
  for (const f of freqs) {
    const osc = ac.createOscillator();
    osc.frequency.value = f;
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + duration);
    active.push(osc);
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, fast ? Math.min(ms, 50) : ms));

const DTMF = {
  1: [697, 1209], 2: [697, 1336], 3: [697, 1477],
  4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477],
  "*": [941, 1209], 0: [941, 1336], "#": [941, 1477],
};

export async function keypress(key) {
  window.__demoSound?.({ kind: "dtmf", key });
  try {
    const ac = audio();
    tone(DTMF[key] ?? DTMF[0], ac.currentTime, 0.18);
  } catch {}
  await wait(350);
}

// Indian ring-back: two short rings, a pause.
export async function ring(times = 2) {
  window.__demoSound?.({ kind: "ring", times });
  try {
    const ac = audio();
    for (let i = 0; i < times; i++) {
      const t = ac.currentTime + i * 2;
      tone([400, 450], t, 0.4, 0.05);
      tone([400, 450], t + 0.6, 0.4, 0.05);
    }
  } catch {}
  await wait(times * 2000);
}

export async function holdMusic(seconds = 10) {
  window.__demoSound?.({ kind: "hold", seconds });
  try {
    const ac = audio();
    const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 698.46];
    const beat = 0.32;
    const count = Math.floor(seconds / beat);
    for (let i = 0; i < count; i++) tone([notes[i % notes.length]], ac.currentTime + i * beat, beat * 0.9, 0.035);
  } catch {}
  await wait(seconds * 1000);
}

export function stopAll() {
  for (const osc of active) {
    try {
      osc.stop();
    } catch {}
  }
  active = [];
}

// Soft music while the assistant (or the agent) is thinking, so a pause never feels like a dead line.
let thinkingTimer = null;
let thinkingGain = null;
export function startThinking() {
  if (thinkingTimer) return;
  window.__demoSound?.({ kind: "thinking", on: true });
  if (fast) return;
  try {
    const ac = audio();
    thinkingGain = ac.createGain();
    thinkingGain.gain.setValueAtTime(0, ac.currentTime);
    thinkingGain.gain.linearRampToValueAtTime(1, ac.currentTime + 0.6);
    thinkingGain.connect(ac.destination);
    const notes = [392, 493.88, 587.33, 493.88, 440, 523.25, 659.25, 523.25];
    let i = 0;
    const play = () => {
      const t = ac.currentTime;
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.03, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.9);
      g.connect(thinkingGain);
      const o = ac.createOscillator();
      o.type = "sine";
      o.frequency.value = notes[i++ % notes.length];
      o.connect(g);
      o.start(t);
      o.stop(t + 1);
    };
    play();
    thinkingTimer = setInterval(play, 420);
  } catch {}
}

export function stopThinking() {
  if (thinkingTimer || fast) window.__demoSound?.({ kind: "thinking", on: false });
  clearInterval(thinkingTimer);
  thinkingTimer = null;
  if (thinkingGain) {
    try {
      const ac = audio();
      thinkingGain.gain.cancelScheduledValues(ac.currentTime);
      thinkingGain.gain.setValueAtTime(thinkingGain.gain.value, ac.currentTime);
      thinkingGain.gain.linearRampToValueAtTime(0, ac.currentTime + 0.25);
    } catch {}
    thinkingGain = null;
  }
}
