import { AbsoluteFill, useCurrentFrame } from "remotion";
import { bounce, ease, linear } from "./motion";
import { COLORS, FONT } from "./theme";
import { T } from "./timeline";
import { Keycap } from "./ui";

export function HotkeyIntro() {
  const frame = useCurrentFrame();
  const appear = (offset: number) => bounce(frame, T.keys + offset, 40, 0, 1, 14);
  const press = (at: number) => ease(frame, at, 8);
  const hide = linear(frame, T.open, 4);
  if (hide === 1) return null;
  const enter = (progress: number) => ({
    opacity: Math.min(1, progress * 1.5),
    translate: `0px ${(1 - progress) * 50}px`,
  });
  return (
    <AbsoluteFill
      style={{ alignItems: "center", justifyContent: "center", opacity: 1 - hide, translate: "0px 210px" }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 34 }}>
        <Keycap
          glyph="⌥"
          label="option"
          width={200}
          height={146}
          lit={press(T.option)}
          pressed={press(T.option)}
          style={enter(appear(0))}
        />
        <span
          style={{
            fontFamily: FONT,
            fontSize: 64,
            fontWeight: 300,
            color: COLORS.muted,
            ...enter(appear(5)),
          }}
        >
          +
        </span>
        <Keycap
          width={500}
          height={146}
          lit={press(T.space)}
          pressed={press(T.space)}
          style={enter(appear(10))}
        />
      </div>
    </AbsoluteFill>
  );
}
