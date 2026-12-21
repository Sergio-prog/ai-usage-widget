import { expect, test } from "bun:test";
import type { Provider } from "../src/providers";
import { canForce, dueAt, isDue, quietInterval, refresh } from "../src/refresh";
import { MINUTE, UsageError, type Reading, type Snapshot } from "../src/usage";

const NOW = Date.parse("2026-01-15T12:00:00Z");
const INTERVAL = 5 * MINUTE;

function reading(takenAt: number, resetsAt = NOW + 60 * MINUTE): Reading {
  return { takenAt, windows: [{ id: "5h", label: "5h", name: "5-hour limit", usedPercent: 10, resetsAt }] };
}

function run(result: Reading | Error, previous?: Snapshot, interval = INTERVAL) {
  const provider: Provider = {
    id: "codex",
    name: "Codex",
    icon: "",
    color: "",
    usageUrl: "",
    read: async () => {
      if (result instanceof Error) throw result;
      return result;
    },
  };
  const signal = new AbortController().signal;
  return refresh(provider, previous, { signal, now: NOW, interval, force: false, claudeLive: true });
}

test("waits for the interval, or for a limit to reset", async () => {
  const fresh = await run(reading(NOW));
  expect(isDue(fresh, NOW + MINUTE, INTERVAL)).toBe(false);
  expect(isDue(fresh, NOW + INTERVAL, INTERVAL)).toBe(true);
  expect(isDue(undefined, NOW, INTERVAL)).toBe(true);

  const resettingSoon = await run(reading(NOW, NOW + MINUTE));
  expect(dueAt(resettingSoon, INTERVAL)).toBe(NOW + MINUTE);
  expect(isDue(resettingSoon, NOW + 2 * MINUTE, INTERVAL)).toBe(true);
});

test("follows a changed interval and accepts a background run that comes a little early", async () => {
  const fresh = await run(reading(NOW), undefined, 60 * MINUTE);
  expect(isDue(fresh, NOW + 10 * MINUTE, 10 * MINUTE)).toBe(true);
  expect(isDue(fresh, NOW + 9 * MINUTE, 10 * MINUTE)).toBe(true);
  expect(isDue(fresh, NOW + 5 * MINUTE, 10 * MINUTE)).toBe(false);
});

test("waits out a failure's backoff even when the interval is shorter", async () => {
  const failed = await run(new UsageError("offline", "Offline"), undefined, 30 * MINUTE);
  expect(isDue(failed, NOW + 10 * MINUTE, 5 * MINUTE)).toBe(false);
  expect(isDue(failed, NOW + 30 * MINUTE, 5 * MINUTE)).toBe(true);
});

test("waits longer while no log has changed since the last check", async () => {
  const checked = await run(reading(NOW));
  expect(quietInterval(checked, NOW - 1, INTERVAL)).toBe(30 * MINUTE);
  expect(quietInterval(checked, NOW - 1, 60 * MINUTE)).toBe(60 * MINUTE);
  expect(quietInterval(checked, NOW + 1, INTERVAL)).toBe(INTERVAL);
  expect(quietInterval(checked, undefined, INTERVAL)).toBe(INTERVAL);
  expect(quietInterval(undefined, NOW - 1, INTERVAL)).toBe(INTERVAL);
});

test("retries on the background run that lands on the backoff", async () => {
  const failed = await run(new UsageError("offline", "Offline"), undefined, 10 * MINUTE);
  expect(isDue(failed, NOW + 10 * MINUTE - 500, 10 * MINUTE)).toBe(true);
});

test("backs off after repeated errors and keeps the last reading", async () => {
  let snapshot = await run(reading(NOW));
  const delays = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    snapshot = await run(new UsageError("offline", "Offline"), snapshot);
    delays.push((snapshot.nextCheckAt - NOW) / MINUTE);
  }
  expect(delays).toEqual([4, 9, 19, 39, 59, 59]);
  expect(snapshot.reading?.takenAt).toBe(NOW);
});

test("honours Retry-After, even for a manual refresh", async () => {
  const retryAt = NOW + 45 * MINUTE;
  const snapshot = await run(new UsageError("rateLimited", "Slow down", { retryAt }));
  expect(snapshot.nextCheckAt).toBe(retryAt);
  expect(canForce(snapshot, NOW)).toBe(false);
  expect(canForce(snapshot, retryAt)).toBe(true);
});

test("forgets the reading after signing out", async () => {
  const snapshot = await run(new UsageError("signedOut", "Sign in"), await run(reading(NOW)));
  expect(snapshot.reading).toBeUndefined();
});

test("falls back to the newest known reading", async () => {
  const lastReading = reading(NOW - MINUTE);
  const error = new UsageError("expired", "Expired", { lastReading });
  const older = await run(reading(NOW - 10 * MINUTE));
  expect((await run(error, older)).reading).toBe(lastReading);
  expect((await run(error, await run(reading(NOW)))).reading?.takenAt).toBe(NOW);
});

test("hides unexpected error details", async () => {
  const snapshot = await run(new Error("Bearer secret"));
  expect(snapshot.problem).toEqual({ kind: "failed", message: "Couldn't read the limits" });
});
