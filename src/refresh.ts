import type { Provider, ReadOptions } from "./providers";
import { MINUTE, UsageError, type Problem, type Reading, type Snapshot } from "./usage";

export const DEFAULT_INTERVAL = 10 * MINUTE;
export const QUIET_INTERVAL = 30 * MINUTE;

const MAX_BACKOFF = 60 * MINUTE;
const BACKGROUND_DRIFT = MINUTE;
const LOCAL_PROBLEMS = new Set(["signedOut", "expired", "unsupported"]);

export function refreshInterval({ refreshInterval }: Preferences): number {
  return Number(refreshInterval) * MINUTE || DEFAULT_INTERVAL;
}

export function nextRefresh(lastRefresh: number, interval: number): number {
  return lastRefresh + interval - BACKGROUND_DRIFT;
}

export function quietInterval(
  snapshot: Snapshot | undefined,
  activeAt: number | undefined,
  interval: number,
): number {
  const isQuiet = snapshot !== undefined && activeAt !== undefined && activeAt < snapshot.checkedAt;
  return isQuiet ? Math.max(interval, QUIET_INTERVAL) : interval;
}

export function dueAt(snapshot: Snapshot | undefined, interval: number): number {
  if (!snapshot) return 0;
  if (snapshot.problem) return snapshot.nextCheckAt;
  const resets = (snapshot.reading?.windows ?? []).flatMap(({ resetsAt }) =>
    resetsAt !== undefined && resetsAt > snapshot.checkedAt ? [resetsAt] : [],
  );
  return Math.min(nextRefresh(snapshot.checkedAt, interval), ...resets);
}

export function isDue(snapshot: Snapshot | undefined, now: number, interval: number): boolean {
  return now >= dueAt(snapshot, interval);
}

export function canForce(snapshot: Snapshot | undefined, now: number): boolean {
  return snapshot?.problem?.kind !== "rateLimited" || now >= snapshot.nextCheckAt;
}

export async function refresh(
  provider: Provider,
  previous: Snapshot | undefined,
  options: ReadOptions,
): Promise<Snapshot> {
  try {
    return succeed(await provider.read(options), options);
  } catch (error) {
    const known = error instanceof UsageError ? error : new UsageError("failed", "Couldn't read the limits");
    return fail(known, previous, options);
  }
}

function succeed(reading: Reading, { now, interval }: ReadOptions): Snapshot {
  return { reading, checkedAt: now, nextCheckAt: now + interval, failures: 0 };
}

function fail(error: UsageError, previous: Snapshot | undefined, { now, interval }: ReadOptions): Snapshot {
  const failures = LOCAL_PROBLEMS.has(error.kind) ? 1 : (previous?.failures ?? 0) + 1;
  const backoff = Math.min(interval * 2 ** (failures - 1), Math.max(MAX_BACKOFF, interval));
  const problem: Problem = { kind: error.kind, message: error.message };
  return {
    reading: lastReading(error, previous),
    problem,
    checkedAt: now,
    nextCheckAt: Math.max(nextRefresh(now, backoff), error.details.retryAt ?? 0),
    failures,
  };
}

function lastReading(error: UsageError, previous: Snapshot | undefined): Reading | undefined {
  if (error.kind === "signedOut" || error.kind === "unsupported") return undefined;
  const saved = error.details.lastReading;
  const known = previous?.reading;
  return saved && (!known || saved.takenAt > known.takenAt) ? saved : known;
}
