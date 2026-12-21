import { hasReset, MINUTE, type LimitWindow } from "./usage";

export type Amount = "used" | "left";

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];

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
  const time = [date.getHours(), date.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
  if (date.toDateString() === new Date(now).toDateString()) return time;
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}, ${time}`;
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

export function formatApprox(milliseconds: number): string {
  const minutes = Math.round(milliseconds / MINUTE);
  if (minutes < 1) return "<1m";
  if (minutes < 60) return `~${minutes}m`;
  const hours = Math.round(milliseconds / HOUR);
  if (hours < 24) return `~${hours}h`;
  return `~${Math.round(milliseconds / DAY)}d`;
}
