import type { CSSProperties } from "react";
import { useCurrentFrame } from "remotion";
import { DAYS, DETAILS, PROVIDERS, type Detail } from "./data";
import { ease, glide, linear } from "./motion";
import { COLORS, COMMAND_LAYOUT as C, LAYOUT, WINDOW } from "./theme";
import { T } from "./timeline";
import { ActionBar, AppIcon, Caret, ProviderIcon, RaycastIcon, Ring } from "./ui";

const PANE_TOP = 56;
const PANE_LEFT = C.listWidth + 1;
const CONTENT_WIDTH = WINDOW.width - C.detailLeft - C.detailRight;
const SCROLL = 92;
const LIMIT_PITCH = 90;
const CHART = { top: 276, height: 120 };

export const DETAIL_CENTER = { x: (PANE_LEFT + WINDOW.width) / 2, y: 250 };

export function CommandView() {
  const frame = useCurrentFrame();
  const toCodex = ease(frame, T.arrowDown, 12);
  const codexIn = linear(frame, T.codex - 6, 10);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <SearchBar />
      <div
        style={{
          position: "absolute",
          left: LAYOUT.inset,
          top: C.listTop + toCodex * LAYOUT.rowHeight,
          width: C.listWidth - LAYOUT.inset * 2,
          height: LAYOUT.rowHeight,
          borderRadius: LAYOUT.rowRadius,
          background: COLORS.selected,
        }}
      />
      {PROVIDERS.map((provider, index) => (
        <div
          key={provider.id}
          style={{
            position: "absolute",
            left: 17,
            width: C.listWidth - 17 - 16,
            top: C.listTop + index * LAYOUT.rowHeight,
            height: LAYOUT.rowHeight,
            display: "flex",
            alignItems: "center",
            fontSize: 15,
          }}
        >
          <ProviderIcon id={provider.id} size={18} />
          <span style={{ marginLeft: 14, color: COLORS.text, fontWeight: 500 }}>{provider.name}</span>
          <span style={{ marginLeft: 12, color: COLORS.muted }}>{provider.plan}</span>
          <span
            style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 7, color: COLORS.muted }}
          >
            <Ring
              size={14}
              width={1.8}
              fraction={provider.left / 100}
              color={provider.color}
              track="transparent"
            />
            {provider.left}%
          </span>
        </div>
      ))}
      <div
        style={{
          position: "absolute",
          left: C.listWidth,
          top: C.listTop + 4,
          bottom: 0,
          width: 1,
          background: COLORS.divider,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: PANE_LEFT,
          right: 0,
          top: PANE_TOP,
          bottom: 0,
          overflow: "hidden",
          maskImage:
            "linear-gradient(180deg, transparent 0, #000 14px, #000 calc(100% - 86px), rgba(0,0,0,0.22) calc(100% - 22px))",
        }}
      >
        <div style={{ position: "absolute", inset: 0, opacity: 1 - codexIn }}>
          <DetailPane detail={DETAILS.claude} start={T.claude} scroll={glide(frame, T.scroll, 44) * SCROLL} />
        </div>
        {codexIn > 0 ? (
          <div
            style={{
              position: "absolute",
              inset: 0,
              opacity: codexIn,
              translate: `${(1 - codexIn) * 10}px 0px`,
            }}
          >
            <DetailPane detail={DETAILS.codex} start={T.codex} scroll={0} />
          </div>
        ) : null}
      </div>
      <ActionBar
        primary={frame < T.arrowDown ? "Open Claude Usage Page" : "Open Codex Usage Page"}
        origin={
          <>
            <AppIcon id="ai-usage" size={17} />
            AI Usage
          </>
        }
      />
    </div>
  );
}

function SearchBar() {
  const frame = useCurrentFrame();
  const line = (center: number, height = 26): CSSProperties => ({
    position: "absolute",
    top: center - height / 2,
    height,
    display: "flex",
    alignItems: "center",
  });
  return (
    <>
      <div style={{ ...line(LAYOUT.searchCenter, 16), left: 17 }}>
        <RaycastIcon name="back" size={16} color={COLORS.secondary} />
      </div>
      <Caret frame={frame - T.enter} left={LAYOUT.textLeft} />
      <div
        style={{
          ...line(LAYOUT.searchCenter),
          left: LAYOUT.textLeft + 1,
          fontSize: 19.5,
          color: COLORS.placeholder,
        }}
      >
        Filter providers...
      </div>
      <div
        style={{
          ...line(LAYOUT.searchCenter),
          right: 24,
          gap: 10,
          fontSize: 15,
          fontWeight: 500,
          color: COLORS.muted,
        }}
      >
        Last 7 Days
        <RaycastIcon name="dropdown" size={15} color={COLORS.muted} />
      </div>
    </>
  );
}

function DetailPane({ detail, start, scroll }: { detail: Detail; start: number; scroll: number }) {
  const frame = useCurrentFrame();
  const local = frame - start;
  const at = (center: number, height: number, delay: number): CSSProperties => {
    const appear = ease(local, delay, 18);
    return {
      position: "absolute",
      left: C.detailLeft - PANE_LEFT,
      width: CONTENT_WIDTH,
      top: center - PANE_TOP - height / 2,
      height,
      display: "flex",
      alignItems: "center",
      whiteSpace: "nowrap",
      opacity: appear,
      translate: `0px ${(1 - appear) * 6}px`,
    };
  };
  const count = ease(local, 30, 50);
  return (
    <div style={{ position: "absolute", inset: 0, translate: `0px ${-scroll}px`, color: COLORS.text }}>
      <div style={{ ...at(91, 26, 0), fontSize: 20, fontWeight: 700 }}>{detail.title}</div>
      {detail.limits.map((limit, index) => {
        const offset = index * LIMIT_PITCH;
        const fill = ease(local, 4 + index * 6, 44);
        return (
          <div key={limit.name}>
            <div style={{ ...at(125 + offset, 20, 3 + index * 4), fontSize: 14.5, fontWeight: 700 }}>
              {limit.name} · {Math.round(limit.left * fill)}% left
            </div>
            <div style={at(153.5 + offset, 12, 5 + index * 4)}>
              <div
                style={{
                  position: "absolute",
                  left: 6,
                  right: 0,
                  top: 3,
                  height: 6,
                  borderRadius: 3,
                  background: COLORS.track,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 6,
                  top: 3,
                  height: 6,
                  borderRadius: 3,
                  width: `calc((100% - 6px) * ${(limit.left / 100) * fill})`,
                  background: detail.color,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: `calc(6px + (100% - 6px) * ${limit.expected / 100})`,
                  top: 0,
                  width: 1.6,
                  height: 12,
                  borderRadius: 1,
                  background: "#F0E4DF",
                  opacity: ease(local, 26 + index * 4, 14),
                }}
              />
            </div>
            <div style={{ ...at(182 + offset, 20, 8 + index * 4), fontSize: 14.5 }}>{limit.note}</div>
          </div>
        );
      })}
      <div style={{ ...at(315, 22, 12), fontSize: 17, fontWeight: 700 }}>Last 7 Days</div>
      <CostChart detail={detail} start={Math.max(start + 20, T.scroll + 6)} />
      <div style={{ ...at(CHART.top + CHART.height + 20 + PANE_TOP, 20, 16), fontSize: 14.5 }}>
        <b>{Math.round(detail.tokens * count)}M tokens</b>
        <span style={{ color: COLORS.muted, margin: "0 6px" }}>·</span>≈ ${Math.round(detail.cost * count)} at
        API prices
        <span style={{ color: COLORS.muted, margin: "0 6px" }}>·</span>
        {Math.round(detail.cacheHits * count)}% cache hits
      </div>
      <div
        style={{
          ...at(CHART.top + CHART.height + 44 + PANE_TOP, 18, 18),
          fontSize: 12.5,
          color: COLORS.muted,
        }}
      >
        {detail.types}
      </div>
    </div>
  );
}

function CostChart({ detail, start }: { detail: Detail; start: number }) {
  const frame = useCurrentFrame();
  const grow = (index: number) => ease(frame, start + index * 4, 34);
  const width = CONTENT_WIDTH;
  const { height } = CHART;
  const gutter = 34;
  const bottom = 18;
  const top = 8;
  const highest = Math.max(...detail.costs);
  const plot = height - top - bottom;
  const half = highest / 2;
  const power = 10 ** Math.floor(Math.log10(half));
  const step = [5, 2, 1].map((multiple) => multiple * power).find((value) => value <= half) ?? power;
  const lines = [0, ...Array.from({ length: Math.floor(highest / step) }, (_, index) => (index + 1) * step)];
  const slot = (width - gutter) / detail.costs.length;
  const barWidth = slot * 0.6;
  const y = (value: number) => height - bottom - (value / highest) * plot;
  return (
    <svg
      width={width}
      height={height}
      style={{
        position: "absolute",
        left: C.detailLeft - PANE_LEFT,
        top: CHART.top,
        opacity: ease(frame, start - 6, 16),
      }}
    >
      {lines.map((value) => (
        <g key={value}>
          <line x1={gutter} x2={width} y1={y(value)} y2={y(value)} stroke="rgba(255,255,255,0.09)" />
          <text x={gutter - 6} y={y(value) + 3.5} textAnchor="end" fill={COLORS.muted} fontSize="10">
            {value === 0 ? "0" : `$${value}`}
          </text>
        </g>
      ))}
      {detail.costs.map((value, index) => {
        const barHeight = (value / highest) * plot * grow(index);
        const x = gutter + index * slot + (slot - barWidth) / 2;
        return (
          <g key={DAYS[index]}>
            <rect
              x={x}
              y={height - bottom - barHeight}
              width={barWidth}
              height={barHeight}
              rx={2.5}
              fill={detail.color}
            />
            <text x={x + barWidth / 2} y={height - 4} textAnchor="middle" fill={COLORS.muted} fontSize="10">
              {DAYS[index]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
