import { expect, test } from "bun:test";
import type { Provider } from "../src/providers";
import { canForce, isDue, refresh, REFRESH_INTERVAL } from "../src/refresh";
import { MINUTE, UsageError, type Reading, type Snapshot } from "../src/usage";

const NOW = Date.parse("2026-01-15T12:00:00Z");

function reading(takenAt: number, resetsAt = NOW + 60 * MINUTE): Reading {
  return { takenAt, windows: [{ id: "5h", label: "5h", name: "5-hour limit", usedPercent: 10, resetsAt }] };
}

function run(result: Reading | Error, previous?: Snapshot) {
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
  return refresh(provider, previous, { signal, now: NOW, force: false, claudeLive: true });
}

test("waits for the interval, or for a limit to reset", async () => {
  const fresh = await run(reading(NOW));
  expect(isDue(fresh, NOW + MINUTE)).toBe(false);
  expect(isDue(fresh, NOW + REFRESH_INTERVAL)).toBe(true);
  expect(isDue(undefined, NOW)).toBe(true);

  const resettingSoon = await run(reading(NOW, NOW + MINUTE));
  expect(isDue(resettingSoon, NOW + 2 * MINUTE)).toBe(true);
});

test("backs off after repeated errors and keeps the last reading", async () => {
  let snapshot = await run(reading(NOW));
  const delays = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    snapshot = await run(new UsageError("offline", "Offline"), snapshot);
    delays.push((snapshot.nextCheckAt - NOW) / MINUTE);
  }
  expect(delays).toEqual([5, 10, 20, 40, 60, 60]);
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
