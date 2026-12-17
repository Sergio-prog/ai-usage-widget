import type { LimitWindow } from "./usage";

const HOUR = 3600;
const DAY = 24 * HOUR;

const KNOWN_WINDOWS: Record<number, { label: string; name: string }> = {
  [5 * HOUR]: { label: "5h", name: "5-hour limit" },
  [7 * DAY]: { label: "wk", name: "Weekly limit" },
  [30 * DAY]: { label: "mo", name: "Monthly limit" },
};

export const FIVE_HOURS = 5 * HOUR;
export const WEEK = 7 * DAY;
export const MONTH = 30 * DAY;

type WindowInput = {
  seconds: number;
  usedPercent: unknown;
  resetsAt?: number;
  scope?: string;
  label?: string;
  name?: string;
};

export function createWindow({
  seconds,
  usedPercent,
  resetsAt,
  scope,
  ...names
}: WindowInput): LimitWindow | undefined {
  if (typeof usedPercent !== "number" || !Number.isFinite(usedPercent) || seconds <= 0) return undefined;
  const { label, name } = { ...(KNOWN_WINDOWS[seconds] ?? describeLength(seconds)), ...names };
  return {
    id: [scope, label].filter(Boolean).join("-"),
    label,
    name: scope ? `${scope} ${name.toLowerCase()}` : name,
    usedPercent: Math.max(0, usedPercent),
    resetsAt,
    seconds,
    scope,
  };
}

export function isWindow(window: LimitWindow | undefined): window is LimitWindow {
  return window !== undefined;
}

export function parseTimestamp(value: unknown): number | undefined {
  const timestamp = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isNaN(timestamp) ? undefined : timestamp;
}

function describeLength(seconds: number): { label: string; name: string } {
  const days = Math.round(seconds / DAY);
  if (days >= 1) return { label: `${days}d`, name: `${days}-day limit` };
  const hours = Math.max(1, Math.round(seconds / HOUR));
  return { label: `${hours}h`, name: `${hours}-hour limit` };
}
