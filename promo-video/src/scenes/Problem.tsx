import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../theme";

const HEADLINE = "Customer care makes you press buttons before it lets you speak.";

const STATS = [
  { big: "149 million", small: "Indians aged 60 and above (2022)" },
  { big: "1 in 5", small: "of them live alone or only with a spouse" },
  { big: "#1", small: "customer-service frustration in India: not reaching a human" },
];

export const Problem: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = HEADLINE.split(" ");

  return (
    <AbsoluteFill style={{ background: C.cream, fontFamily: FONT, color: C.ink }}>
      <div style={{ position: "absolute", left: 120, top: 150, width: 900 }}>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: C.green }}>The problem</div>
        <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.12, marginTop: 24 }}>
          {words.map((w, i) => {
            const d = 6 + i * 2.2;
            const p = interpolate(frame, [d, d + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.16, 1, 0.3, 1) });
            return (
              <span key={i} style={{ display: "inline-block", marginRight: 22, opacity: p, translate: `0 ${(1 - p) * 26}px`, color: w === "speak." ? C.green : C.ink }}>
                {w}
              </span>
            );
          })}
        </div>
        <div style={{ fontSize: 40, lineHeight: 1.45, color: C.muted, marginTop: 40, opacity: interpolate(frame, [50, 70], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          Older people who can't manage keypad menus, chatbots or apps wait for their children to make the call.
        </div>
      </div>

      <div style={{ position: "absolute", right: 120, top: 170, width: 640, display: "flex", flexDirection: "column", gap: 28 }}>
        {STATS.map((s, i) => {
          const p = spring({ frame: frame - (30 + i * 12), fps, config: { damping: 16 } });
          return (
            <div key={i} style={{ background: "#fff", border: `2px solid ${C.line}`, borderLeft: `12px solid ${C.green}`, borderRadius: 24, padding: "26px 34px", opacity: p, translate: `${(1 - p) * 80}px 0` }}>
              <div style={{ fontSize: 72, fontWeight: 800, color: C.green, lineHeight: 1 }}>{s.big}</div>
              <div style={{ fontSize: 34, marginTop: 10, lineHeight: 1.3 }}>{s.small}</div>
            </div>
          );
        })}
      </div>

      <div style={{ position: "absolute", left: 120, bottom: 70, fontSize: 24, color: C.muted }}>
        Sources: UNFPA India Ageing Report 2023 · Genesys consumer research 2026
      </div>
    </AbsoluteFill>
  );
};
