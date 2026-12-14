import { Color } from "@raycast/api";
import type { Severity } from "./usage";

export const SEVERITY_COLORS: Record<Severity, Color | undefined> = {
  normal: undefined,
  warning: Color.Orange,
  critical: Color.Red,
};
