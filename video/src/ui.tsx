import type { CSSProperties, ReactNode } from "react";
import { Img, interpolateColors, staticFile } from "remotion";
import { RAYCAST_ICONS, type RaycastIconName } from "./raycast-icons";
import { COLORS, FONT, LAYOUT } from "./theme";

export function Ring({
  size,
  width,
  fraction,
  color,
  track = "rgba(255,255,255,0.14)",
  children,
}: {
  size: number;
  width: number;
  fraction: number;
  color: string;
  track?: string;
  children?: ReactNode;
}) {
  const radius = (size - width) / 2;
  const length = 2 * Math.PI * radius;
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg width={size} height={size} style={{ rotate: "-90deg", display: "block" }}>
        <circle cx={size / 2} cy={size / 2} r={radius} stroke={track} strokeWidth={width} fill="none" />
        {fraction > 0.002 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={width}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${length * fraction} ${length}`}
          />
        ) : null}
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function ProviderIcon({ id, size }: { id: string; size: number }) {
  return (
    <Img src={staticFile(`providers/${id}.svg`)} style={{ width: size, height: size, display: "block" }} />
  );
}

export function AppIcon({ id, size }: { id: string; size: number }) {
  if (id === "codex") {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.23,
          background: "linear-gradient(180deg, #2B2B2F, #0E0E10)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "inset 0 0 0 0.5px rgba(255,255,255,0.18)",
        }}
      >
        <ProviderIcon id="codex" size={size * 0.62} />
      </div>
    );
  }
  const source = id === "ai-usage" ? "logo.png" : `apps/${id}.png`;
  return (
    <Img
      src={staticFile(source)}
      style={{ width: size, height: size, display: "block", borderRadius: size * 0.2 }}
    />
  );
}

export function Keycap({
  glyph,
  label,
  width,
  height,
  lit,
  pressed,
  style,
}: {
  glyph?: string;
  label?: string;
  width: number;
  height: number;
  lit: number;
  pressed: number;
  style?: CSSProperties;
}) {
  const face = interpolateColors(lit, [0, 1], ["#0C0C0F", "#FFFFFF"]);
  const ink = interpolateColors(lit, [0, 1], ["#A1A1A8", "#0C0C0F"]);
  const edge = interpolateColors(lit, [0, 1], ["rgba(255,255,255,0.34)", "rgba(255,255,255,1)"]);
  const radius = height * 0.18;
  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: radius,
        background: face,
        border: `2.5px solid ${edge}`,
        boxShadow: `0 ${10 - pressed * 8}px 0 -2px rgba(255,255,255,${0.1 - pressed * 0.07}), 0 ${24 - pressed * 18}px 60px rgba(0,0,0,0.55), 0 0 ${lit * 70}px rgba(255,255,255,${lit * 0.35})`,
        translate: `0px ${pressed * 7}px`,
        scale: `${1 - pressed * 0.04}`,
        fontFamily: FONT,
        color: ink,
        ...style,
      }}
    >
      {glyph ? (
        <span
          style={{
            position: "absolute",
            right: height * 0.16,
            top: height * 0.1,
            fontSize: height * 0.3,
            fontWeight: 500,
          }}
        >
          {glyph}
        </span>
      ) : null}
      {label ? (
        <span
          style={{
            position: "absolute",
            left: height * 0.18,
            bottom: height * 0.13,
            fontSize: height * 0.2,
            fontWeight: 500,
            letterSpacing: "0.01em",
          }}
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}

export function RaycastIcon({ name, size, color }: { name: RaycastIconName; size: number; color: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      style={{ display: "block", flex: "none", color }}
      dangerouslySetInnerHTML={{ __html: RAYCAST_ICONS[name] }}
    />
  );
}

export function Caret({ frame, left }: { frame: number; left: number }) {
  const visible = Math.floor(frame / 32) % 2 === 0;
  return (
    <span
      style={{
        position: "absolute",
        left,
        top: LAYOUT.searchCenter - 11,
        width: 1.6,
        height: 22,
        borderRadius: 1,
        background: COLORS.secondary,
        opacity: visible ? 1 : 0,
      }}
    />
  );
}

function KeyBox({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 18,
        height: 18,
        borderRadius: 5,
        border: "1px solid rgba(255,255,255,0.2)",
        color: COLORS.muted,
        fontSize: 11,
        fontWeight: 600,
      }}
    >
      {children}
    </span>
  );
}

const FLOAT: CSSProperties = {
  position: "absolute",
  bottom: LAYOUT.inset,
  height: LAYOUT.floatHeight,
  display: "flex",
  alignItems: "center",
  borderRadius: 999,
  background: COLORS.pill,
  boxShadow: `inset 0 0 0 1px ${COLORS.pillEdge}, 0 8px 24px rgba(0,0,0,0.35)`,
  fontSize: 15,
  fontWeight: 500,
};

export function ActionBar({ primary, origin }: { primary: string; origin?: ReactNode }) {
  return (
    <>
      {origin ? (
        <div
          style={{ ...FLOAT, left: LAYOUT.inset, gap: 8, padding: "0 14px 0 11px", color: COLORS.secondary }}
        >
          {origin}
        </div>
      ) : (
        <div
          style={{
            ...FLOAT,
            left: LAYOUT.inset,
            width: LAYOUT.floatHeight,
            justifyContent: "center",
            background: COLORS.menu,
            boxShadow: `inset 0 0 0 1px ${COLORS.menuEdge}, 0 8px 24px rgba(0,0,0,0.35)`,
          }}
        >
          <RaycastIcon name="menu" size={19} color={COLORS.muted} />
        </div>
      )}
      <div style={{ ...FLOAT, right: LAYOUT.inset, gap: 8, padding: "0 9px 0 14px", color: COLORS.text }}>
        <span>{primary}</span>
        <KeyBox>
          <RaycastIcon name="enter" size={11} color={COLORS.muted} />
        </KeyBox>
        <span style={{ marginLeft: 8, color: COLORS.secondary }}>Actions</span>
        <span style={{ display: "flex", gap: 3 }}>
          <KeyBox>
            <RaycastIcon name="command" size={10} color={COLORS.muted} />
          </KeyBox>
          <KeyBox>K</KeyBox>
        </span>
      </div>
    </>
  );
}
