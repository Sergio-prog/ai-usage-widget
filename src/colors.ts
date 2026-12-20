import type { LimitView } from "./display";
import type { Provider } from "./providers";
import type { Severity } from "./usage";

export type ColorScheme = "level" | "provider" | "blue" | "purple" | "magenta" | "yellow" | "mono";

export const SEVERITY_COLORS: Record<Severity, string> = {
  normal: "#59D499",
  warning: "#FF9F43",
  critical: "#FF6363",
};

const ACCENTS: Record<Exclude<ColorScheme, "level" | "provider">, string> = {
  blue: "#56C2FF",
  purple: "#B98AFF",
  magenta: "#FF5FC8",
  yellow: "#FFC531",
  mono: "#8E8E93",
};

export function limitColor(scheme: ColorScheme, provider: Provider, { severity }: LimitView): string {
  if (scheme === "level" || severity === "critical") return SEVERITY_COLORS[severity];
  if (scheme === "provider") return provider.color;
  return ACCENTS[scheme];
}
