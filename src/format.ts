import { hasReset, MINUTE, type LimitWindow } from "./usage";

export type Amount = "used" | "left";

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function measure(window: LimitWindow, amount: Amount): number {
  return amount === "used" ? window.usedPercent : Math.max(0, 100 - window.usedPercent);
}

export function formatPercent(percent: number): string {
  if (percent > 0 && percent < 1) return "<1%";
  return `${Math.floor(percent)}%`;
}

export function formatDuration(milliseconds: number): string {
  if (milliseconds < MINUTE) return "<1m";
  const days = Math.floor(milliseconds / DAY);
  const hours = Math.floor((milliseconds % DAY) / HOUR);
  const minutes = Math.floor((milliseconds % HOUR) / MINUTE);
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  return `${minutes}m`;
}

export function formatClock(timestamp: number, now: number): string {
  const date = new Date(Math.round(timestamp / MINUTE) * MINUTE);
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === new Date(now).toDateString()) return time;
  const day = date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return `${day}, ${time}`;
}

export function formatAge(timestamp: number, now: number): string {
  return now - timestamp < MINUTE ? "just now" : `${formatDuration(now - timestamp)} ago`;
}

export function describeReset(window: LimitWindow, now: number): string {
  if (window.resetsAt === undefined) return "not started";
  if (hasReset(window, now)) return `reset at ${formatClock(window.resetsAt, now)}`;
  return `resets in ${formatDuration(window.resetsAt - now)} (${formatClock(window.resetsAt, now)})`;
}

export function describeWindow(window: LimitWindow, now: number, amount: Amount): string {
  const reset = describeReset(window, now);
  if (hasReset(window, now)) return `${window.name}: ${reset}, new reading pending`;
  return `${window.name}: ${formatPercent(measure(window, amount))} ${amount}, ${reset}`;
}

const MIN_PACE_ELAPSED = 0.05;
const PACE_TOLERANCE = 5;

export function describePace(window: LimitWindow, now: number): string | undefined {
  const { resetsAt, seconds, usedPercent } = window;
  if (resetsAt === undefined || seconds === undefined || hasReset(window, now)) return undefined;
  if (usedPercent >= 100) return undefined;
  const length = seconds * 1000;
  const elapsed = 1 - (resetsAt - now) / length;
  if (elapsed < MIN_PACE_ELAPSED || elapsed > 1) return undefined;
  const ahead = usedPercent - elapsed * 100;
  if (ahead <= PACE_TOLERANCE) {
    return ahead < -PACE_TOLERANCE ? `${Math.round(-ahead)}% under pace` : "on pace";
  }
  const runsOutIn = Math.round((((100 - usedPercent) / usedPercent) * elapsed * length) / MINUTE) * MINUTE;
  return `${Math.round(ahead)}% ahead of pace, runs out in ${formatDuration(runsOutIn)}`;
}
