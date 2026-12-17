import { Color } from "@raycast/api";
import type { LimitView } from "./display";
import type { Provider } from "./providers";
import type { Severity } from "./usage";

export type ColorScheme = "level" | "provider" | "blue" | "purple" | "magenta" | "yellow" | "mono";

export const SEVERITY_COLORS: Record<Severity, Color> = {
  normal: Color.Green,
  warning: Color.Orange,
  critical: Color.Red,
};

const ACCENTS: Record<Exclude<ColorScheme, "level" | "provider">, Color> = {
  blue: Color.Blue,
  purple: Color.Purple,
  magenta: Color.Magenta,
  yellow: Color.Yellow,
  mono: Color.PrimaryText,
};

export function limitColor(scheme: ColorScheme, provider: Provider, { severity }: LimitView): string {
  if (scheme === "level" || severity === "critical") return SEVERITY_COLORS[severity];
  if (scheme === "provider") return provider.color;
  return ACCENTS[scheme];
}
