import { Video } from "@remotion/media";
import { AbsoluteFill, Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import data from "../demo-data.json";
import { C, FONT } from "../theme";

type Caption = { speaker: string; role: string; text: string; en: string | null; startMs: number; endMs: number };
type Chapter = { atMs: number; title: string; body: string };

const captions = data.captions as Caption[];
const chapters = data.chapters as Chapter[];

// Phone on the left: the recording is 860 x 1864, shown at 0.47 scale inside a device frame.
const SCREEN_H = 876;
const SCREEN_W = Math.round((SCREEN_H * data.videoWidth) / data.videoHeight);
const BEZEL = 16;
const PHONE_LEFT = 150;
const PHONE_TOP = (1080 - SCREEN_H - 2 * BEZEL) / 2 - 12;

const ROLE_COLOR: Record<string, string> = { elder: C.elder, assistant: C.green, support: C.support };

function useMs() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { frame, fps, ms: (frame / fps) * 1000 };
}

const Phone: React.FC = () => {
  const { frame, fps } = useMs();
  const p = spring({ frame, fps, config: { damping: 18 } });
  return (
    <div
      style={{
        position: "absolute",
        left: PHONE_LEFT,
        top: PHONE_TOP,
        padding: BEZEL,
        borderRadius: 64,
        background: "#0d1511",
        boxShadow: "0 40px 90px rgba(16,41,31,0.35), inset 0 0 0 2px #2b3a33",
        opacity: p,
        translate: `${(1 - p) * -120}px 0`,
      }}
    >
      <div style={{ width: SCREEN_W, height: SCREEN_H, borderRadius: 48, overflow: "hidden", background: C.cream }}>
        <Video src={staticFile("demo/demo.mp4")} style={{ width: SCREEN_W, height: SCREEN_H }} objectFit="cover" />
      </div>
    </div>
  );
};

const LiveTag: React.FC = () => {
  const { frame } = useMs();
  const blink = interpolate(frame % 40, [0, 20, 40], [1, 0.3, 1]);
  return (
    <div style={{ position: "absolute", left: PHONE_LEFT, top: 26, display: "flex", gap: 14, alignItems: "center", fontSize: 24, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: C.green }}>
      <span style={{ width: 14, height: 14, borderRadius: 7, background: "#d93a2b", opacity: blink }} />
      Live demo · हिन्दी · Kamla, 72, Patna
    </div>
  );
};

const StepCard: React.FC<{ index: number }> = ({ index }) => {
  const { frame, fps, ms } = useMs();
  const ch = chapters[index];
  const since = ((ms - ch.atMs) / 1000) * fps;
  const p = interpolate(since, [0, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  void frame;
  return (
    <div style={{ background: C.green, color: C.cream, borderRadius: 32, padding: "38px 46px", minHeight: 300, opacity: p, translate: `0 ${(1 - p) * 30}px` }}>
      <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: C.yellow }}>
        Step {index + 1} of {chapters.length}
      </div>
      <div style={{ fontSize: 60, fontWeight: 800, lineHeight: 1.1, marginTop: 14 }}>{ch.title}</div>
      <div style={{ fontSize: 36, lineHeight: 1.4, marginTop: 18, color: "#e6f2ea" }}>{ch.body}</div>
    </div>
  );
};

const StepList: React.FC<{ index: number }> = ({ index }) => (
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 28px", marginTop: 30 }}>
    {chapters.map((c, i) => {
      const done = i < index;
      const now = i === index;
      return (
        <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", fontSize: 25, fontWeight: now ? 700 : 500, color: now ? C.green : done ? C.ink : "#9aa39e" }}>
          <span style={{ width: 30, height: 30, borderRadius: 15, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 700, color: done || now ? C.cream : "#9aa39e", background: done ? C.green : now ? C.elder : "transparent", border: done || now ? "none" : "2px solid #c9d0cc" }}>
            {done ? "✓" : i + 1}
          </span>
          {c.title}
        </div>
      );
    })}
  </div>
);

const LiveCaption: React.FC = () => {
  const { fps, ms } = useMs();
  const cur = [...captions].reverse().find((c) => c.startMs <= ms && ms <= c.endMs + 600);
  if (!cur) return null;
  const since = ((ms - cur.startMs) / 1000) * fps;
  const p = interpolate(since, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const translated = cur.en && cur.en !== cur.text;
  // Long lines get smaller type so the box never grows into the step list above it.
  const len = cur.text.length + (translated ? (cur.en ?? "").length : 0);
  const main = len > 170 ? 29 : len > 100 ? 33 : 38;
  const sub = len > 170 ? 23 : len > 100 ? 26 : 30;
  return (
    <div style={{ position: "absolute", left: 820, right: 90, bottom: 56, maxHeight: 300, overflow: "hidden", background: "#fff", border: `2px solid ${C.line}`, borderRadius: 28, padding: "20px 32px 22px", opacity: p, translate: `0 ${(1 - p) * 14}px`, boxShadow: "0 18px 40px rgba(29,36,32,0.08)" }}>
      <div style={{ display: "inline-block", fontSize: 20, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#fff", background: ROLE_COLOR[cur.role] ?? C.green, borderRadius: 999, padding: "3px 16px" }}>
        {cur.speaker}
      </div>
      <div style={{ fontSize: main, fontWeight: 600, lineHeight: 1.32, marginTop: 10, color: C.ink }}>{cur.text}</div>
      {translated ? <div style={{ fontSize: sub, lineHeight: 1.32, marginTop: 6, color: C.muted, fontStyle: "italic" }}>{cur.en}</div> : null}
    </div>
  );
};

const ChapterBar: React.FC = () => {
  const { ms } = useMs();
  const total = data.durationMs;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 10, background: C.line }}>
      <div style={{ height: 10, width: `${Math.min(100, (ms / total) * 100)}%`, background: C.green }} />
      {chapters.map((c, i) => (
        <div key={i} style={{ position: "absolute", top: -6, left: `${(c.atMs / total) * 100}%`, width: 4, height: 22, background: c.atMs <= ms ? C.yellow : "#b9b1a2" }} />
      ))}
    </div>
  );
};

export const Demo: React.FC = () => {
  const { ms } = useMs();
  let index = 0;
  chapters.forEach((c, i) => {
    if (c.atMs <= ms) index = i;
  });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(90deg, ${C.paper} 0%, ${C.paper} 38%, ${C.cream} 38%)`, fontFamily: FONT, color: C.ink }}>
      <LiveTag />
      <Phone />
      <div style={{ position: "absolute", left: 820, right: 90, top: 70 }}>
        <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: C.muted, marginBottom: 20 }}>What's happening</div>
        <StepCard key={index} index={index} />
        <StepList index={index} />
      </div>
      <LiveCaption />
      <ChapterBar />
    </AbsoluteFill>
  );
};
