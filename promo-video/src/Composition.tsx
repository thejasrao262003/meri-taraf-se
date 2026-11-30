import { Audio } from "@remotion/media";
import { linearTiming, springTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { Composition, interpolate, Sequence, staticFile } from "remotion";
import data from "./demo-data.json";
import { Closing } from "./scenes/Closing";
import { Demo } from "./scenes/Demo";
import { Problem } from "./scenes/Problem";
import { Title } from "./scenes/Title";
import { CLOSING_FRAMES, FPS, PROBLEM_FRAMES, TITLE_FRAMES, TRANSITION_FRAMES } from "./theme";

const DEMO_FRAMES = Math.ceil((data.durationMs / 1000) * FPS);
const DEMO_FROM = TITLE_FRAMES + PROBLEM_FRAMES - 2 * TRANSITION_FRAMES;
export const TOTAL_FRAMES = DEMO_FROM + DEMO_FRAMES + CLOSING_FRAMES - TRANSITION_FRAMES;

export const MyComposition = () => {
  return (
    <Composition
      id="MeriTarafSe"
      component={MeriTarafSe}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
};

export const MeriTarafSe: React.FC = () => {
  return (
    <>
      <TransitionSeries name="Scenes">
        <TransitionSeries.Sequence name="Title" durationInFrames={TITLE_FRAMES}>
          <Title />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })} />
        <TransitionSeries.Sequence name="Problem" durationInFrames={PROBLEM_FRAMES}>
          <Problem />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={wipe({ direction: "from-left" })} timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })} />
        <TransitionSeries.Sequence name="Demo" durationInFrames={DEMO_FRAMES}>
          <Demo />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: "from-bottom" })} timing={springTiming({ config: { damping: 200 }, durationInFrames: TRANSITION_FRAMES })} />
        <TransitionSeries.Sequence name="Closing" durationInFrames={CLOSING_FRAMES}>
          <Closing />
        </TransitionSeries.Sequence>
      </TransitionSeries>

      {/* A soft music bed under the opening and closing slides only, so the demo's voices stay clear. */}
      <Sequence name="Opening music" durationInFrames={DEMO_FROM + 20}>
        <Audio
          src={staticFile("audio/bed.wav")}
          volume={(f) => interpolate(f, [0, 20, DEMO_FROM - 20, DEMO_FROM + 20], [0, 0.32, 0.32, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      </Sequence>
      <Sequence name="Closing music" from={DEMO_FROM + DEMO_FRAMES - TRANSITION_FRAMES} durationInFrames={CLOSING_FRAMES}>
        <Audio
          src={staticFile("audio/bed.wav")}
          volume={(f) => interpolate(f, [0, 25, CLOSING_FRAMES - 40, CLOSING_FRAMES], [0, 0.32, 0.32, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      </Sequence>
    </>
  );
};
