export type ProviderId = "codex" | "claude" | "copilot" | "antigravity" | "opencodeGo";

export type LimitWindow = {
  id: string;
  label: string;
  name: string;
  usedPercent: number;
  resetsAt?: number;
  seconds?: number;
  scope?: string;
};

export type Reading = {
  plan?: string;
  windows: LimitWindow[];
  takenAt: number;
};

export type ProblemKind =
  "signedOut" | "expired" | "rejected" | "rateLimited" | "offline" | "unsupported" | "failed";

export type Problem = { kind: ProblemKind; message: string };

export type Snapshot = {
  reading?: Reading;
  problem?: Problem;
  checkedAt: number;
  nextCheckAt: number;
  failures: number;
};

export type Severity = "normal" | "warning" | "critical";

export const MINUTE = 60_000;
export const STALE_AFTER = 20 * MINUTE;

const STALE_AFTER_REFRESHES = 3;

const WARNING_PERCENT = 75;
const CRITICAL_PERCENT = 90;

export class UsageError extends Error {
  constructor(
    readonly kind: ProblemKind,
    message: string,
    readonly details: { retryAt?: number; lastReading?: Reading } = {},
  ) {
    super(message);
  }
}

export function severity(usedPercent: number): Severity {
  if (usedPercent >= CRITICAL_PERCENT) return "critical";
  if (usedPercent >= WARNING_PERCENT) return "warning";
  return "normal";
}

export function hasReset(window: LimitWindow, now: number): boolean {
  return window.resetsAt !== undefined && window.resetsAt <= now;
}

export function isStale(snapshot: Snapshot, now: number, interval: number): boolean {
  const staleAfter = Math.max(STALE_AFTER, STALE_AFTER_REFRESHES * interval);
  return snapshot.reading !== undefined && now - snapshot.reading.takenAt > staleAfter;
}

export function headlineWindows(reading: Reading): LimitWindow[] {
  return reading.windows.filter((window) => !window.scope || window.usedPercent >= WARNING_PERCENT);
}

export function tightestWindow(snapshot: Snapshot, now: number): LimitWindow | undefined {
  return headlineWindows(snapshot.reading ?? { windows: [], takenAt: 0 })
    .filter((window) => !hasReset(window, now))
    .reduce<LimitWindow | undefined>(
      (tightest, window) => (tightest && tightest.usedPercent >= window.usedPercent ? tightest : window),
      undefined,
    );
}

export function byMostConsumed<T extends { snapshot: Snapshot }>(entries: T[], now: number): T[] {
  const consumed = ({ snapshot }: T) => tightestWindow(snapshot, now)?.usedPercent ?? -1;
  return [...entries].sort((a, b) => consumed(b) - consumed(a));
}
