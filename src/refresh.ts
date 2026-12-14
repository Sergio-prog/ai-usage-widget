import type { Provider, ReadOptions } from "./providers";
import { hasReset, MINUTE, UsageError, type Problem, type Reading, type Snapshot } from "./usage";

export const REFRESH_INTERVAL = 5 * MINUTE;

const MAX_BACKOFF = 60 * MINUTE;
const LOCAL_PROBLEMS = new Set(["signedOut", "expired", "unsupported"]);

export function isDue(snapshot: Snapshot | undefined, now: number): boolean {
  if (!snapshot || now >= snapshot.nextCheckAt) return true;
  if (snapshot.problem) return false;
  return (
    snapshot.reading?.windows.some(
      (window) => hasReset(window, now) && window.resetsAt! > snapshot.checkedAt,
    ) ?? false
  );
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
    return succeed(await provider.read(options), options.now);
  } catch (error) {
    const known = error instanceof UsageError ? error : new UsageError("failed", "Couldn't read the limits");
    return fail(known, previous, options.now);
  }
}

function succeed(reading: Reading, now: number): Snapshot {
  return { reading, checkedAt: now, nextCheckAt: now + REFRESH_INTERVAL, failures: 0 };
}

function fail(error: UsageError, previous: Snapshot | undefined, now: number): Snapshot {
  const failures = LOCAL_PROBLEMS.has(error.kind) ? 1 : (previous?.failures ?? 0) + 1;
  const backoff = Math.min(REFRESH_INTERVAL * 2 ** (failures - 1), MAX_BACKOFF);
  const problem: Problem = { kind: error.kind, message: error.message };
  return {
    reading: lastReading(error, previous),
    problem,
    checkedAt: now,
    nextCheckAt: Math.max(now + backoff, error.details.retryAt ?? 0),
    failures,
  };
}

function lastReading(error: UsageError, previous: Snapshot | undefined): Reading | undefined {
  if (error.kind === "signedOut" || error.kind === "unsupported") return undefined;
  const saved = error.details.lastReading;
  const known = previous?.reading;
  return saved && (!known || saved.takenAt > known.takenAt) ? saved : known;
}
