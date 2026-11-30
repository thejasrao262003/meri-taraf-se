"""Turns a demo recording (frames + timeline from the recorder) into what the Remotion edit needs:
  public/demo/demo.mp4     the phone-screen recording with its soundtrack, silent gaps trimmed
  src/demo-data.json       captions (spoken line + English), chapters and duration, on the cut's clock
  ../demo-video/*.srt      YouTube subtitles for the final video
It also prints a sync report, so drift or frozen frames are caught before editing.

Usage: python3 prepare_demo.py <rec dir> <mix.py> [intro_ms]
"""
import json, os, subprocess, sys

REC, MIX = sys.argv[1], sys.argv[2]
INTRO_MS = int(sys.argv[3]) if len(sys.argv) > 3 else 9500  # when the demo starts in the final video
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PUB = os.path.join(ROOT, "public", "demo")
os.makedirs(PUB, exist_ok=True)

tl = json.load(open(f"{REC}/timeline.json"))
events, marks = tl["events"], tl["marks"]
speech = [e for e in events if e["kind"] == "speech"]


def run(*cmd):
    subprocess.run(cmd, check=True)


# ---------- 1. sync report ----------
frames = []
with open(f"{REC}/frames.txt") as f:
    for line in f:
        if line.startswith("duration"):
            frames.append(float(line.split()[1]))
lags = [e["fetched"] - e["t"] for e in speech if e.get("fetched")]
print(f"frames: {len(frames)}, longest still frame {max(frames):.2f}s (a still screen between changes is normal)")
print(f"voice fetch time after text appears: median {sorted(lags)[len(lags)//2]:.0f} ms, max {max(lags):.0f} ms "
      f"(audio is placed when the text appears, so this no longer shifts sync)")

# ---------- 2. soundtrack and uncut video ----------
run("python3", MIX, REC)
raw = f"{REC}/raw.mp4"
run("ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{REC}/frames.txt",
    "-i", f"{REC}/soundtrack.wav", "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "16",
    "-preset", "medium", "-c:a", "aac", "-b:a", "192k", "-shortest", raw)

# ---------- 3. decide what to keep ----------
first = min(e["t"] for e in speech) / 1000
fam = marks.get("familyNav", marks.get("family", marks["end"])) / 1000
start = max(0.0, first - 0.8)
end = min(marks["end"] / 1000, fam + 20.0)

busy = []
for e in events:
    t = e["t"] / 1000
    if e["kind"] == "speech":
        busy.append((t, t + e["dur"]))
    elif e["kind"] == "ring":
        busy.append((t, t + 1.8))
    elif e["kind"] == "dtmf":
        busy.append((t, t + 0.25))
    elif e["kind"] == "hold":
        busy.append((t, t + 2.0))
busy.sort()

cuts, prev = [], None
for s, e in busy:
    if prev is not None and s <= fam and s - prev > 0.9:
        cuts.append((prev + 0.35, s - 0.35))
    prev = max(prev or 0, e)
cuts = [(a, b) for a, b in cuts if a >= start and b <= end]
keeps, cur = [], start
for a, b in cuts:
    keeps.append((cur, a))
    cur = b
keeps.append((cur, end))


def to_out(t):
    """Source seconds -> seconds in the cut video (None if inside a cut)."""
    acc = 0.0
    for a, b in keeps:
        if t < a:
            return acc
        if t <= b:
            return acc + (t - a)
        acc += b - a
    return acc


# ---------- 4. cut video ----------
parts = [f"[0:v]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS[v{i}];[0:a]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[a{i}]"
         for i, (a, b) in enumerate(keeps)]
cat = "".join(f"[v{i}][a{i}]" for i in range(len(keeps))) + f"concat=n={len(keeps)}:v=1:a=1[v][a]"
out_mp4 = os.path.join(PUB, "demo.mp4")
run("ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-filter_complex", ";".join(parts) + ";" + cat,
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out_mp4)
dur = sum(b - a for a, b in keeps)

# ---------- 5. captions and chapters ----------
SPEAKER = {"elder": "Kamla", "assistant": "Assistant", "support": "BazaarKart helpline"}
captions = []
for e in speech:
    s = e["t"] / 1000
    if s < start or s > end:
        continue
    o = to_out(s)
    captions.append({
        "speaker": SPEAKER.get(e.get("speaker", e["role"]), "Assistant"),
        "role": e.get("speaker", e["role"]),
        "text": e["text"],
        "en": e.get("en"),
        "startMs": round(o * 1000),
        "endMs": round((o + e["dur"]) * 1000),
    })


def at(pred, default=None):
    for e in events:
        if pred(e):
            return round(to_out(e["t"] / 1000) * 1000)
    return default


txt = lambda e: e.get("text", "")
chapters = [
    {"atMs": at(lambda e: "Which language" in txt(e), 0), "title": "Choose a language, by voice",
     "body": "No menus, no typing. Kamla says “Hindi” and her name."},
    {"atMs": at(lambda e: "क्या गड़बड़" in txt(e)), "title": "Say the problem once",
     "body": "In her own words: a returned order, ₹1,200 refund never came."},
    {"atMs": at(lambda e: txt(e).startswith("आप बाज़ारकार्ट")), "title": "It reads the case back",
     "body": "Nothing happens until she says “yes”. It never guesses an amount or date."},
    {"atMs": at(lambda e: e["kind"] == "ring"), "title": "It phones the company",
     "body": "Works the keypad menu and waits on hold, so she doesn't have to."},
    {"atMs": at(lambda e: "automated system" in txt(e)), "title": "Honest about being an AI",
     "body": "It always says it is an AI calling on her behalf."},
    {"atMs": at(lambda e: "do not discuss accounts" in txt(e)), "title": "Company refuses the AI",
     "body": "The biggest real-world risk. Kamla chooses: “connect me”, so she skips the queue."},
    {"atMs": at(lambda e: "7-day return window" in txt(e)), "title": "Refund refused → complaint",
     "body": "It explains why in Hindi and offers a written complaint to the grievance officer."},
    {"atMs": at(lambda e: "शिकायत लिखी है" in txt(e)), "title": "Sent only after her “yes”",
     "body": "The letter is read out first. Unclear answers count as no."},
    {"atMs": round(to_out(fam) * 1000), "title": "Her family sees everything",
     "body": "Timeline, call transcript and the complaint that was sent, from another city."},
]
chapters = [c for c in chapters if c["atMs"] is not None]

data = {"durationMs": round(dur * 1000), "videoWidth": 860, "videoHeight": 1864, "captions": captions, "chapters": chapters}
json.dump(data, open(os.path.join(ROOT, "src", "demo-data.json"), "w"), ensure_ascii=False, indent=1)


# ---------- 6. YouTube subtitles (.srt) on the final video's clock ----------
def ts(ms):
    h, ms = divmod(int(ms), 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


srt = []
for i, c in enumerate(captions, 1):
    lines = [f"{c['speaker']}: {c['text']}"] + ([c["en"]] if c["en"] and c["en"] != c["text"] else [])
    srt.append(f"{i}\n{ts(c['startMs'] + INTRO_MS)} --> {ts(c['endMs'] + INTRO_MS)}\n" + "\n".join(lines) + "\n")
srt_path = os.path.join(os.path.dirname(ROOT), "demo-video", "meri-taraf-se-hindi-youtube.srt")
open(srt_path, "w").write("\n".join(srt))

print(f"cut {len(cuts)} gaps; demo clip {dur:.1f}s from {start:.1f}s to {end:.1f}s; "
      f"{len(captions)} captions, {len(chapters)} chapters")
print(f"wrote {out_mp4}, src/demo-data.json, {srt_path}")
