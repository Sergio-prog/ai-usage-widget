import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ease } from "./motion";
import { COLORS, FONT } from "./theme";
import { T } from "./timeline";
import { ProviderIcon } from "./ui";

const PROVIDERS = [
  { id: "claude", name: "Claude" },
  { id: "codex", name: "Codex" },
  { id: "copilot", name: "Copilot" },
  { id: "antigravity", name: "Antigravity" },
  { id: "opencode", name: "OpenCode" },
];

export function EndCard() {
  const frame = useCurrentFrame();
  const subtitle = ease(frame, T.endCard, 36);
  return (
    <AbsoluteFill style={{ alignItems: "center", fontFamily: FONT }}>
      <div
        style={{
          position: "absolute",
          top: 600,
          fontSize: 46,
          fontWeight: 500,
          color: COLORS.muted,
          letterSpacing: "-0.01em",
          opacity: subtitle,
          translate: `0px ${(1 - subtitle) * 30}px`,
        }}
      >
        Limits, pace and token costs. One keystroke away.
      </div>
      <div style={{ position: "absolute", top: 714, display: "flex", gap: 34 }}>
        {PROVIDERS.map(({ id, name }, index) => {
          const appear = ease(frame, T.endCard + 12 + index * 5, 30);
          return (
            <div
              key={id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "16px 26px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                fontSize: 32,
                fontWeight: 500,
                color: COLORS.text,
                opacity: appear,
                translate: `0px ${(1 - appear) * 24}px`,
                scale: `${0.92 + appear * 0.08}`,
              }}
            >
              <ProviderIcon id={id} size={36} />
              {name}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
