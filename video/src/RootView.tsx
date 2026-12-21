import type { ReactNode } from "react";
import { random, useCurrentFrame } from "remotion";
import { SECTIONS, WIDGET_ROWS } from "./data";
import { ease } from "./motion";
import { COLORS, LAYOUT, ROOT_LAYOUT as R, WINDOW } from "./theme";
import { T } from "./timeline";
import { ActionBar, AppIcon, Caret, RaycastIcon, Ring } from "./ui";

type Rect = { x: number; y: number; width: number; height: number; radius: number; outline: number };

const CARD_WIDTH = (WINDOW.width - LAYOUT.inset * 2 - R.cardGap) / 2;
const BTC: Rect = {
  x: LAYOUT.inset,
  y: R.cardTop,
  width: CARD_WIDTH,
  height: R.cardHeight,
  radius: R.cardRadius,
  outline: 1,
};
const USAGE: Rect = { ...BTC, x: LAYOUT.inset + CARD_WIDTH + R.cardGap };

const SECTION_LAYOUT = SECTIONS.reduce<{ header: number; rowsTop: number }[]>((layout, section, index) => {
  const previous = layout[index - 1];
  const start = previous
    ? previous.rowsTop + SECTIONS[index - 1].items.length * LAYOUT.rowHeight
    : R.cardTop + R.cardHeight;
  layout.push({ header: start + 19, rowsTop: start + 32 });
  return layout;
}, []);

const ROW: Rect = {
  x: LAYOUT.inset,
  y: SECTION_LAYOUT[0].rowsTop,
  width: WINDOW.width - LAYOUT.inset * 2,
  height: LAYOUT.rowHeight,
  radius: LAYOUT.rowRadius,
  outline: 0,
};

export const USAGE_CENTER = { x: USAGE.x + USAGE.width / 2, y: USAGE.y + USAGE.height / 2 };

function mix(a: Rect, b: Rect, t: number): Rect {
  const lerp = (from: number, to: number) => from + (to - from) * t;
  return {
    x: lerp(a.x, b.x),
    y: lerp(a.y, b.y),
    width: lerp(a.width, b.width),
    height: lerp(a.height, b.height),
    radius: lerp(a.radius, b.radius),
    outline: lerp(a.outline, b.outline),
  };
}

export function RootView() {
  const frame = useCurrentFrame();
  const selection = mix(mix(ROW, BTC, ease(frame, T.arrowUp, 14)), USAGE, ease(frame, T.arrowRight, 14));
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <SearchBar />
      <div
        style={{
          position: "absolute",
          left: selection.x,
          top: selection.y,
          width: selection.width,
          height: selection.height,
          borderRadius: selection.radius,
          background: `rgba(255,255,255,${0.095 - selection.outline * 0.035})`,
          boxShadow: `0 0 0 ${selection.outline * 1.5}px rgba(255,255,255,${selection.outline * 0.55})`,
        }}
      />
      <BtcWidget />
      <UsageWidget />
      {SECTIONS.map((section, sectionIndex) => (
        <div key={section.title}>
          <div
            style={{
              position: "absolute",
              left: 15.5,
              top: SECTION_LAYOUT[sectionIndex].header - 8,
              height: 16,
              display: "flex",
              alignItems: "center",
              fontSize: 12.5,
              fontWeight: 500,
              color: COLORS.muted,
            }}
          >
            {section.title}
          </div>
          {section.items.map((item, index) => (
            <div
              key={item.title}
              style={{
                position: "absolute",
                left: 15.5,
                right: 15.5,
                top: SECTION_LAYOUT[sectionIndex].rowsTop + index * LAYOUT.rowHeight,
                height: LAYOUT.rowHeight,
                display: "flex",
                alignItems: "center",
                fontSize: 15,
              }}
            >
              <AppIcon id={item.icon} size={22} />
              <span style={{ marginLeft: 12, color: COLORS.text, fontWeight: 500 }}>{item.title}</span>
              {item.subtitle ? (
                <span style={{ marginLeft: 12, color: COLORS.muted }}>{item.subtitle}</span>
              ) : null}
              <span style={{ marginLeft: "auto", color: COLORS.muted }}>{item.kind}</span>
            </div>
          ))}
        </div>
      ))}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 96,
          background: `linear-gradient(180deg, transparent, ${COLORS.window}E6 78%)`,
        }}
      />
      <ActionBar primary={frame < T.arrowUp ? "Open Application" : "Open Command"} />
    </div>
  );
}

function SearchBar() {
  const frame = useCurrentFrame();
  return (
    <>
      <div style={{ position: "absolute", left: 15, top: LAYOUT.searchCenter - 11 }}>
        <RaycastIcon name="logo" size={22} color={COLORS.icon} />
      </div>
      <Caret frame={frame - T.open} left={LAYOUT.textLeft} />
      <div
        style={{
          position: "absolute",
          left: LAYOUT.textLeft + 1,
          top: LAYOUT.searchCenter - 13,
          height: 26,
          display: "flex",
          alignItems: "center",
          fontSize: 19.5,
          color: COLORS.placeholder,
        }}
      >
        Search for apps or commands...
      </div>
    </>
  );
}

function Card({ rect, children }: { rect: Rect; children: ReactNode }) {
  return (
    <div
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
        borderRadius: rect.radius,
        background: COLORS.card,
        overflow: "hidden",
      }}
    >
      {children}
    </div>
  );
}

const BTC_POINTS = Array.from({ length: 64 }, (_, index) => index).reduce<number[]>((points, index) => {
  const last = points[index - 1] ?? 0.45;
  const step = (random(`btc-${index}`) - 0.46) * 0.17;
  points.push(Math.min(0.95, Math.max(0.08, last + step)));
  return points;
}, []);

function BtcWidget() {
  const frame = useCurrentFrame();
  const draw = ease(frame, T.open + 2, 44);
  const width = BTC.width - 40;
  const height = 22;
  const path = BTC_POINTS.map(
    (value, index) =>
      `${index === 0 ? "M" : "L"}${(index / (BTC_POINTS.length - 1)) * width},${height - value * height}`,
  ).join(" ");
  return (
    <Card rect={BTC}>
      <div
        style={{
          position: "absolute",
          left: 10,
          right: 20,
          top: 9,
          height: 16,
          display: "flex",
          alignItems: "center",
          fontSize: 12.5,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span style={{ color: COLORS.text, fontWeight: 600 }}>BTC/USDT</span>
        <span style={{ marginLeft: "auto", color: COLORS.muted, fontWeight: 500 }}>97,412.55</span>
        <span style={{ marginLeft: 6, color: COLORS.green, fontWeight: 500 }}>+1.84%</span>
      </div>
      <svg width={width} height={height + 12} style={{ position: "absolute", left: 10, top: 30 }}>
        <defs>
          <linearGradient id="btc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={COLORS.green} stopOpacity="0.3" />
            <stop offset="1" stopColor={COLORS.green} stopOpacity="0" />
          </linearGradient>
          <clipPath id="btc-clip">
            <rect x="0" y="0" width={width * draw} height={height + 12} />
          </clipPath>
        </defs>
        <line
          x1="0"
          x2={width}
          y1={height * 0.5}
          y2={height * 0.5}
          stroke="rgba(255,255,255,0.28)"
          strokeDasharray="2 3"
        />
        <g clipPath="url(#btc-clip)">
          <path d={`${path} L${width},${height + 12} L0,${height + 12} Z`} fill="url(#btc-fill)" />
          <path d={path} fill="none" stroke={COLORS.green} strokeWidth={1.3} strokeLinejoin="round" />
        </g>
      </svg>
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          style={{
            position: "absolute",
            right: 7.5,
            top: 21 + dot * 10.5,
            width: 3.2,
            height: 3.2,
            borderRadius: 2,
            background: dot === 0 ? COLORS.text : COLORS.faint,
          }}
        />
      ))}
    </Card>
  );
}

function UsageWidget() {
  const frame = useCurrentFrame();
  return (
    <Card rect={USAGE}>
      <div style={{ position: "absolute", left: 10.5, right: 10.5, top: 8 }}>
        {WIDGET_ROWS.map((gauge, index) => {
          const fill = ease(frame, T.open + 4 + index * 5, 48);
          return (
            <div
              key={`${gauge.provider}-${gauge.label}`}
              style={{
                height: 16,
                display: "flex",
                alignItems: "center",
                fontSize: 12.5,
                fontWeight: 500,
                whiteSpace: "nowrap",
              }}
            >
              <Ring
                size={11.5}
                width={1.7}
                fraction={(gauge.left / 100) * fill}
                color={gauge.color}
                track="transparent"
              />
              <span style={{ marginLeft: 6, color: COLORS.text, fontWeight: 600 }}>
                {gauge.provider} {gauge.label}
              </span>
              <span style={{ marginLeft: 5, color: COLORS.muted }}>{gauge.caption}</span>
              <span style={{ marginLeft: "auto", color: COLORS.muted, fontVariantNumeric: "tabular-nums" }}>
                {Math.round(gauge.left * fill)}% left
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
