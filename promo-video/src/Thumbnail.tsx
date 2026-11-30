import { AbsoluteFill, Still } from "remotion";
import { MicMark } from "./parts";
import { C, FONT } from "./theme";

export const ThumbnailStill = () => <Still id="Thumbnail" component={Thumbnail} width={1280} height={720} />;

const Thumbnail: React.FC = () => (
  <AbsoluteFill style={{ background: `radial-gradient(circle at 20% 40%, ${C.green} 0%, ${C.deep} 75%)`, fontFamily: FONT, color: C.cream, padding: 70 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
      <MicMark size={86} />
      <div style={{ fontSize: 40, fontWeight: 800 }}>Meri Taraf Se</div>
    </div>
    <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1.02, marginTop: 50 }}>
      AI that calls
      <br />
      customer care
      <br />
      <span style={{ color: C.yellow }}>for your parents</span>
    </div>
    <div style={{ position: "absolute", right: 70, bottom: 70, fontSize: 40, fontWeight: 700, background: C.yellow, color: C.deep, borderRadius: 18, padding: "12px 26px" }}>
      हिन्दी · ಕನ್ನಡ · English
    </div>
  </AbsoluteFill>
);
