import { AbsoluteFill, useCurrentFrame } from "remotion";
import { COLORS } from "./theme";

export function Background() {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 90) * 40;
  return (
    <AbsoluteFill style={{ background: COLORS.background, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(900px 620px at ${560 + drift}px ${300 - drift / 2}px, rgba(255,99,99,0.16), transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(1000px 700px at ${1420 - drift}px ${820 + drift / 2}px, rgba(76,141,255,0.13), transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: "radial-gradient(1400px 900px at 50% 50%, transparent 55%, rgba(0,0,0,0.65))",
        }}
      />
    </AbsoluteFill>
  );
}
