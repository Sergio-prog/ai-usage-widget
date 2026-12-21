import { describe, expect, test } from "bun:test";
import { textBar } from "../src/bar";
import { describeUsage, type DisplayOptions, type LimitSelection } from "../src/display";
import { describeReset, formatClock, formatDuration, formatPercent } from "../src/format";
import { PROVIDERS } from "../src/providers";
import { byMostConsumed, MINUTE, type LimitWindow, type Snapshot } from "../src/usage";

const NOW = Date.parse("2026-01-15T12:00:00Z");
const HOUR = 60 * MINUTE;

function limit(label: string, usedPercent: number, resetsIn: number, scope?: string): LimitWindow {
  const id = [scope, label].filter(Boolean).join("-");
  return { id, label, name: `${label} limit`, usedPercent, resetsAt: NOW + resetsIn, scope };
}

function snapshot(windows: LimitWindow[], changes: Partial<Snapshot> = {}): Snapshot {
  return { reading: { windows, takenAt: NOW }, checkedAt: NOW, nextCheckAt: NOW, failures: 0, ...changes };
}

const signedOut: Snapshot = {
  problem: { kind: "signedOut", message: "Sign in" },
  checkedAt: NOW,
  nextCheckAt: NOW,
  failures: 1,
};

describe("ordering", () => {
  const order = (entries: Record<string, Snapshot>) =>
    byMostConsumed(
      Object.entries(entries).map(([name, value]) => ({ name, snapshot: value })),
      NOW,
    ).map(({ name }) => name);

  test("ranks by the tightest limit and puts unreadable providers last", () => {
    expect(
      order({
        signedOut,
        low: snapshot([limit("5h", 40, HOUR), limit("wk", 10, HOUR)]),
        high: snapshot([limit("5h", 2, HOUR), limit("wk", 52, HOUR)]),
      }),
    ).toEqual(["high", "low", "signedOut"]);
  });

  test("ignores limits that have reset since the reading", () => {
    expect(
      order({
        reset: snapshot([limit("5h", 99, -MINUTE), limit("wk", 10, HOUR)]),
        active: snapshot([limit("5h", 20, HOUR)]),
      }),
    ).toEqual(["active", "reset"]);
  });

  test("counts a per-model limit only once it is nearly used up", () => {
    const base = limit("wk", 30, HOUR);
    expect(
      order({
        shared: snapshot([limit("wk", 40, HOUR)]),
        quietModel: snapshot([base, limit("wk", 60, HOUR, "Fable")]),
        busyModel: snapshot([base, limit("wk", 80, HOUR, "Fable")]),
      }),
    ).toEqual(["busyModel", "shared", "quietModel"]);
  });
});

describe("view", () => {
  const provider = PROVIDERS[0]!;
  const view = (value: Snapshot, options: Partial<DisplayOptions> = {}) =>
    describeUsage(provider, value, {
      now: NOW,
      interval: 5 * MINUTE,
      amount: "used",
      limits: "all",
      ...options,
    });
  const both = snapshot([limit("5h", 12, HOUR), limit("wk", 92, 117 * HOUR)]);

  test("shows both limits with their resets and severity", () => {
    const result = view(both);
    expect(
      result.limits.map(({ label, percent, reset, caption, severity }) => [
        label,
        percent,
        reset,
        caption,
        severity,
      ]),
    ).toEqual([
      ["5h", "12%", "1h", "1h", "normal"],
      ["wk", "92%", "4d 21h", "4d 21h", "critical"],
    ]);
    expect(result.notice).toBeUndefined();
  });

  test("shows what is left without changing the severity", () => {
    const result = view(both, { amount: "left" });
    expect(result.limits.map(({ percent, fraction, severity }) => [percent, fraction, severity])).toEqual([
      ["88%", 0.88, "normal"],
      ["8%", 0.08, "critical"],
    ]);
    expect(result.summary).toContain("8% left");
  });

  test("selects the limits to show", () => {
    const value = snapshot([limit("5h", 12, HOUR), limit("wk", 52, HOUR), limit("wk", 3, HOUR, "Fable")]);
    const labels = (limits: LimitSelection) => view(value, { limits }).limits.map(({ label }) => label);
    expect(labels("all")).toEqual(["5h", "wk"]);
    expect(labels("fullest")).toEqual(["wk"]);
    expect(labels("every")).toEqual(["5h", "wk", "Fable"]);
    expect(labels("fiveHour")).toEqual(["5h"]);
    expect(labels("weekly")).toEqual(["wk"]);
    const monthly = snapshot([limit("Chat", 40, HOUR), limit("Code", 10, HOUR)]);
    expect(view(monthly, { limits: "weekly" }).limits.map(({ label }) => label)).toEqual(["Chat"]);
  });

  test("captions a limit with its reset, its pace or nothing", () => {
    const weekly = { ...limit("wk", 2, 6 * 24 * HOUR + HOUR), seconds: 7 * 24 * 3600 };
    const caption = (options: Partial<DisplayOptions>) =>
      view(snapshot([weekly]), options).limits[0]?.caption;
    expect(caption({})).toBe("6d 1h");
    const scoped = { ...limit("wk", 2, 6 * 24 * HOUR + HOUR, "Fable"), seconds: 7 * 24 * 3600 };
    expect(view(snapshot([scoped]), { limits: "every" }).limits[0]?.caption).toBe("6d");
    expect(caption({ caption: "pace" })).toBe("lasts");
    expect(caption({ caption: "none" })).toBeUndefined();
    expect(view(snapshot([weekly]), { pace: false }).limits[0]?.paceDetail).toBeUndefined();
    expect(view(snapshot([weekly])).limits[0]?.tooltip).toContain("Pace: 12% in reserve · Lasts until reset");
  });

  test("drops the number once a limit has reset", () => {
    const result = view(snapshot([limit("5h", 88, -MINUTE)]));
    expect(result.limits[0]).toMatchObject({
      percent: undefined,
      fraction: undefined,
      reset: "reset",
      caption: "reset",
    });
    expect(result.summary).not.toContain("88");
  });

  test("marks a kept reading with its problem and age", () => {
    const problem = { kind: "rateLimited", message: "Rate limited" } as const;
    const result = view(snapshot([limit("5h", 95, 5 * HOUR)], { problem }), { now: NOW + 2 * HOUR });
    expect(result.notice).toBe("Rate limited. Updated 2h ago");
    expect(result.limits[0]?.tooltip).toContain("Rate limited");
  });

  test("marks an old reading even without a problem", () => {
    expect(view(snapshot([limit("wk", 5, 90 * HOUR)]), { now: NOW + HOUR }).notice).toBe("Updated 1h ago");
  });

  test("lets a reading age with the refresh interval before marking it", () => {
    const hourly = { now: NOW + 2 * HOUR, interval: HOUR };
    expect(view(snapshot([limit("wk", 5, 90 * HOUR)]), hourly).notice).toBeUndefined();
    expect(view(snapshot([limit("wk", 5, 90 * HOUR)]), { ...hourly, now: NOW + 4 * HOUR }).notice).toBe(
      "Updated 4h ago",
    );
  });

  test("shows no number when signed out", () => {
    expect(view(signedOut)).toMatchObject({ status: "Signed out", limits: [] });
  });
});

test("bars show any use, but only fill up at the limit", () => {
  expect(textBar(0)).toBe("▱▱▱▱▱▱▱▱");
  expect(textBar(0.01)).toBe("▰▱▱▱▱▱▱▱");
  expect(textBar(0.54)).toBe("▰▰▰▰▱▱▱▱");
  expect(textBar(0.99)).toBe("▰▰▰▰▰▰▰▱");
  expect(textBar(1)).toBe("▰▰▰▰▰▰▰▰");
});

test("durations and percentages stay short and never round up to full", () => {
  expect([30_000, 59 * MINUTE, 5 * HOUR, 135 * MINUTE, 24 * HOUR, 117 * HOUR].map(formatDuration)).toEqual([
    "<1m",
    "59m",
    "5h",
    "2h 15m",
    "1d",
    "4d 21h",
  ]);
  expect([0, 0.4, 12.7, 99.9, 100].map(formatPercent)).toEqual(["0%", "<1%", "12%", "99%", "100%"]);
});

test("a window without a reset time hasn't started", () => {
  expect(describeReset({ ...limit("5h", 0, 0), resetsAt: undefined }, NOW)).toBe("not started");
});

test("clock times round to the minute, across midnight too", () => {
  const noon = new Date(2026, 0, 15, 12, 0).getTime();
  expect(formatClock(noon - 200, noon)).toBe("12:00");
  expect(formatClock(noon + 13_000, noon)).toBe("12:00");
  expect(formatClock(new Date(2026, 0, 15, 23, 59, 59, 800).getTime(), noon)).toBe("Fri 16 Jan, 00:00");
});
