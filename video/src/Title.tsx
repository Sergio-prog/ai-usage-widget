import { measureText } from "@remotion/layout-utils";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { ease, glide } from "./motion";
import { COLORS, FONT, WINDOW } from "./theme";
import { T } from "./timeline";
import { RaycastIcon } from "./ui";

const SIZE = 118;
const LOGO = 168;
const GAP = 44;
const ICON = 104;
const TEXT = { fontFamily: FONT, fontSize: SIZE, fontWeight: "700", letterSpacing: "-0.035em" } as const;
const LEAD = "AI usage right in";
const BRAND = "Raycast";
const LOWER_SCALE = 0.34;

export function Title() {
  const frame = useCurrentFrame();
  const lead = measureText({ text: LEAD, ...TEXT }).width;
  const brand = measureText({ text: BRAND, ...TEXT }).width;
  const textWidth = lead + 30 + ICON + 22 + brand;
  const groupWidth = LOGO + GAP + textWidth;

  const settle = ease(frame, T.logo, 70);
  const logoShift = ease(frame, T.shift, 44, (GAP + textWidth) / 2, 0);

  const lower = ease(frame, T.open, 44);
  const back = glide(frame, T.end + 6, 50);
  const placement = lower * (1 - back);
  const lowerScale = 1 - placement * (1 - LOWER_SCALE);
  const lowerX = WINDOW.x + (groupWidth * LOWER_SCALE) / 2 - 960;
  const lowerY = 990 - 540;
  const endLift = back * -70;

  const words = ["AI", "usage", "right", "in", "@icon", BRAND];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          width: groupWidth,
          translate: `${placement * lowerX}px ${placement * lowerY + endLift}px`,
          scale: `${lowerScale}`,
        }}
      >
        <Img
          src={staticFile("logo.png")}
          style={{
            width: LOGO,
            height: LOGO,
            marginRight: GAP,
            translate: `${logoShift}px 0px`,
            scale: `${1.05 - settle * 0.05}`,
            filter: "drop-shadow(0 20px 60px rgba(255,99,140,0.35))",
          }}
        />
        <div
          style={{ display: "flex", alignItems: "center", whiteSpace: "nowrap", ...TEXT, color: COLORS.text }}
        >
          {words.map((word, index) => {
            const appear = ease(frame, T.words + index * 5, 34);
            const style = {
              display: "inline-block",
              opacity: appear,
              translate: `0px ${(1 - appear) * 46}px`,
              filter: `blur(${(1 - appear) * 10}px)`,
            };
            if (word === "@icon") {
              return (
                <span
                  key={word}
                  style={{
                    ...style,
                    width: ICON,
                    height: ICON,
                    margin: "0 22px 0 30px",
                    borderRadius: ICON * 0.225,
                    background: "#1A1A1A",
                    boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.1), 0 14px 40px rgba(0,0,0,0.45)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <RaycastIcon name="logo" size={ICON * 0.62} color="#FFFFFF" />
                </span>
              );
            }
            return (
              <span key={word} style={{ ...style, marginRight: index < 3 ? "0.24em" : 0 }}>
                {word}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
}
