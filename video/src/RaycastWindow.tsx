import { AbsoluteFill, useCurrentFrame } from "remotion";
import { CommandView, DETAIL_CENTER } from "./CommandView";
import { ease, glide, linear } from "./motion";
import { RootView, USAGE_CENTER } from "./RootView";
import { COLORS, FONT, WINDOW, toFrame } from "./theme";
import { T } from "./timeline";

type Zoom = {
  weight: number;
  scale: number;
  focus: { x: number; y: number };
  target: { x: number; y: number };
};

function camera(zooms: Zoom[]) {
  const active = zooms.find(({ weight }) => weight > 0);
  if (!active) return { translate: "0px 0px", scale: "1" };
  const scale = 1 + (active.scale - 1) * active.weight;
  const focus = toFrame(active.focus.x, active.focus.y);
  const x = focus.x + (active.target.x - focus.x) * active.weight - scale * focus.x;
  const y = focus.y + (active.target.y - focus.y) * active.weight - scale * focus.y;
  return { translate: `${x}px ${y}px`, scale: `${scale}` };
}

export function RaycastWindow() {
  const frame = useCurrentFrame();
  const appear = linear(frame, T.open, 6);
  const settle = ease(frame, T.open, 16);
  const exit = glide(frame, T.end, 40);
  const toCommand = linear(frame, T.enter + 4, 8);
  const view = camera([
    {
      weight: glide(frame, T.zoomWidget, 40) * (1 - glide(frame, T.enter - 12, 26)),
      scale: 1.85,
      focus: USAGE_CENTER,
      target: { x: 960, y: 440 },
    },
    {
      weight: glide(frame, T.zoomDetail, 46) * (1 - glide(frame, T.zoomOut, 44)),
      scale: 1.5,
      focus: DETAIL_CENTER,
      target: { x: 1000, y: 470 },
    },
  ]);
  if (frame < T.open) return null;
  return (
    <AbsoluteFill style={{ transformOrigin: "0 0", ...view }}>
      <div
        style={{
          position: "absolute",
          left: WINDOW.x,
          top: WINDOW.y,
          width: WINDOW.width,
          height: WINDOW.height,
          transformOrigin: "0 0",
          scale: `${WINDOW.scale}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: WINDOW.radius,
            background: COLORS.window,
            boxShadow:
              "inset 0 0 0 1px rgba(255,255,255,0.09), 0 30px 90px rgba(0,0,0,0.7), 0 0 0 0.5px rgba(0,0,0,0.9)",
            overflow: "hidden",
            fontFamily: FONT,
            opacity: appear * (1 - exit),
            scale: `${(0.985 + settle * 0.015) * (1 - exit * 0.06)}`,
            filter: exit > 0 ? `blur(${exit * 10}px)` : undefined,
          }}
        >
          <div style={{ position: "absolute", inset: 0, opacity: 1 - toCommand }}>
            <RootView />
          </div>
          {toCommand > 0 ? (
            <div style={{ position: "absolute", inset: 0, opacity: toCommand }}>
              <CommandView />
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function ZoomShade() {
  const frame = useCurrentFrame();
  const shade = ease(frame, T.open, 30) * (1 - ease(frame, T.end, 30));
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(180deg, transparent 0%, transparent 76%, rgba(8,8,10,${0.9 * shade}) 92%)`,
        pointerEvents: "none",
      }}
    />
  );
}
