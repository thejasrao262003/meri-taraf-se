import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { MicMark, SoundRings } from "../parts";
import { C, FONT } from "../theme";

const POINTS = [
  { k: "Voice first", v: "Kannada, Hindi and English, mixed speech too. Nothing to type or read." },
  { k: "Never touches secrets", v: "Asked for an OTP or PIN, it hands the call to the person." },
  { k: "Nothing sent without a yes", v: "Unclear answers count as no. Every letter is read out first." },
  { k: "Family stays in the loop", v: "Every case, transcript and complaint, from another city." },
];

export const Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const head = interpolate(frame, [0, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const foot = interpolate(frame, [90, 110], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 85% 20%, ${C.green} 0%, ${C.deep} 75%)`, fontFamily: FONT, color: C.cream }}>
      <SoundRings x={1700} y={180} color={C.mint} />
      <div style={{ position: "absolute", left: 120, top: 110, right: 120 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 26, opacity: head }}>
          <MicMark size={88} />
          <div style={{ fontSize: 40, fontWeight: 800 }}>Meri Taraf Se</div>
        </div>
        <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1.08, marginTop: 34, opacity: head, translate: `0 ${(1 - head) * 30}px` }}>
          One button. Say it once.
          <br />
          <span style={{ color: C.yellow }}>The assistant does the rest.</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginTop: 56 }}>
          {POINTS.map((pt, i) => {
            const p = spring({ frame: frame - (24 + i * 10), fps, config: { damping: 16 } });
            return (
              <div key={i} style={{ background: "rgba(251,246,236,0.08)", border: "2px solid rgba(251,246,236,0.18)", borderRadius: 24, padding: "24px 30px", opacity: p, scale: interpolate(p, [0, 1], [0.94, 1]) }}>
                <div style={{ fontSize: 38, fontWeight: 800, color: C.yellow }}>{pt.k}</div>
                <div style={{ fontSize: 30, lineHeight: 1.35, marginTop: 8 }}>{pt.v}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ position: "absolute", left: 120, right: 120, bottom: 64, fontSize: 26, color: "#cfe3d8", opacity: foot }}>
        Prototype · helplines simulated · runs with <b style={{ color: C.cream }}>docker compose up</b> · voices by ElevenLabs when a key is set, the browser's own voices otherwise
      </div>
    </AbsoluteFill>
  );
};
