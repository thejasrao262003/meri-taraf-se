import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C } from "./theme";

// The app's mark: a microphone in a rounded square.
export const MicMark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <rect width="64" height="64" rx="16" fill={C.cream} />
    <path
      fill={C.green}
      d="M32 38a6 6 0 0 0 6-6V20a6 6 0 0 0-12 0v12a6 6 0 0 0 6 6Zm10-6a10 10 0 0 1-20 0h-4a14 14 0 0 0 12 13.84V50h4v-4.16A14 14 0 0 0 46 32h-4Z"
    />
  </svg>
);

// Rings expanding outwards like a voice, looping every 2 seconds.
export const SoundRings: React.FC<{ x: number; y: number; color: string }> = ({ x, y, color }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const period = 2 * fps;
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const p = ((frame + (i * period) / 4) % period) / period;
        const r = interpolate(p, [0, 1], [110, 520]);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - r,
              top: y - r,
              width: r * 2,
              height: r * 2,
              borderRadius: "50%",
              border: `3px solid ${color}`,
              opacity: interpolate(p, [0, 0.15, 1], [0, 0.35, 0]),
            }}
          />
        );
      })}
    </>
  );
};
