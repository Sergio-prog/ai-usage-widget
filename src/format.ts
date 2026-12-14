import { hasReset, MINUTE, type LimitWindow } from "./usage";

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatPercent(usedPercent: number): string {
  if (usedPercent > 0 && usedPercent < 1) return "<1%";
  return `${Math.floor(usedPercent)}%`;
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

export function describeWindow(window: LimitWindow, now: number): string {
  const reset = describeReset(window, now);
  if (hasReset(window, now)) return `${window.name}: ${reset}, new reading pending`;
  return `${window.name}: ${formatPercent(window.usedPercent)} used, ${reset}`;
}
