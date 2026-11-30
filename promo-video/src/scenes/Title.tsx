import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT } from "../theme";
import { MicMark, SoundRings } from "../parts";

export const Title: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = (delay: number) =>
    interpolate(frame, [delay, delay + 0.7 * fps], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });

  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 28% 50%, ${C.green} 0%, ${C.deep} 70%)`, fontFamily: FONT, color: C.cream }}>
      <SoundRings x={520} y={540} color={C.mint} />
      <div style={{ position: "absolute", left: 420, top: 440, scale: spring({ frame, fps, config: { damping: 12 } }) }}>
        <MicMark size={200} />
      </div>
      <div style={{ position: "absolute", left: 780, top: 300, right: 120 }}>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: C.yellow, opacity: enter(6), translate: `0 ${(1 - enter(6)) * 20}px` }}>
          India Runs on Voice · Everyday access for all
        </div>
        <div style={{ fontSize: 132, fontWeight: 800, lineHeight: 1.02, marginTop: 18, opacity: enter(12), translate: `0 ${(1 - enter(12)) * 40}px` }}>
          Meri Taraf Se
        </div>
        <div style={{ fontSize: 50, fontStyle: "italic", color: C.yellow, marginTop: 8, opacity: enter(22) }}>“On my behalf”</div>
        <div style={{ fontSize: 44, lineHeight: 1.35, marginTop: 34, maxWidth: 980, opacity: enter(34), translate: `0 ${(1 - enter(34)) * 24}px` }}>
          A voice agent that phones customer care for older Indians, in their own language.
        </div>
      </div>
    </AbsoluteFill>
  );
};
