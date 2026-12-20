import { formatApprox, formatDuration } from "./format";
import { hasReset, MINUTE, type LimitWindow } from "./usage";

export type Pace = { expected: number; delta: number; lastsToReset: boolean; runsOutIn?: number };

const ON_PACE = 2;
const MIN_EXPECTED = 3;

export function measurePace(window: LimitWindow, now: number): Pace | undefined {
  const { resetsAt, seconds, usedPercent } = window;
  if (resetsAt === undefined || seconds === undefined || hasReset(window, now)) return undefined;
  const length = seconds * 1000;
  const left = resetsAt - now;
  const elapsed = length - left;
  if (left > length || elapsed <= 0) return undefined;
  const expected = (elapsed / length) * 100;
  if (expected < MIN_EXPECTED) return undefined;
  const delta = usedPercent - expected;
  if (usedPercent <= 0) return { expected, delta, lastsToReset: true };
  if (usedPercent >= 100) return { expected, delta, lastsToReset: false, runsOutIn: 0 };
  const runsOutIn = ((100 - usedPercent) / usedPercent) * elapsed;
  if (runsOutIn >= left) return { expected, delta, lastsToReset: true };
  return { expected, delta, lastsToReset: false, runsOutIn: Math.round(runsOutIn / MINUTE) * MINUTE };
}

export function describePace({ delta, lastsToReset, runsOutIn = 0 }: Pace): string {
  const points = Math.round(Math.abs(delta));
  const balance = points <= ON_PACE ? "On pace" : `${points}% ${delta > 0 ? "in deficit" : "in reserve"}`;
  const runway = lastsToReset
    ? "Lasts until reset"
    : runsOutIn < MINUTE
      ? "Runs out now"
      : `Runs out in ${formatDuration(runsOutIn)}`;
  return `${balance} · ${runway}`;
}

export function paceCaption({ lastsToReset, runsOutIn = 0 }: Pace): string {
  if (lastsToReset) return "lasts";
  return runsOutIn < MINUTE ? "out now" : `out ${formatApprox(runsOutIn)}`;
}
