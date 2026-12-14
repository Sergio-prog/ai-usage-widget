import { describe, expect, test } from "bun:test";
import { describeRow } from "../src/display";
import { describeReset, formatClock, formatDuration, formatPercent } from "../src/format";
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

describe("row", () => {
  test("shows both limits and when the tightest one resets", () => {
    const row = describeRow("Codex", snapshot([limit("5h", 12, HOUR), limit("wk", 92, 117 * HOUR)]), NOW);
    expect(row.subtitle).toBe("↻ 4d 21h");
    expect(row.cells.map(({ text, severity }) => [text, severity])).toEqual([
      ["5h 12%", "normal"],
      ["wk 92%", "critical"],
    ]);
    expect(row.notice).toBeUndefined();
  });

  test("drops the number once a limit has reset", () => {
    const row = describeRow("Codex", snapshot([limit("5h", 88, -MINUTE)]), NOW);
    expect(row.cells[0]?.text).toBe("5h –");
    expect(row.summary).not.toContain("88");
  });

  test("marks a kept reading with its problem and age", () => {
    const problem = { kind: "rateLimited", message: "Rate limited" } as const;
    const row = describeRow("Codex", snapshot([limit("5h", 95, 5 * HOUR)], { problem }), NOW + 2 * HOUR);
    expect(row.notice).toBe("Rate limited. Updated 2h ago");
    expect(row.cells[0]?.severity).toBe("normal");
  });

  test("marks an old reading even without a problem", () => {
    expect(describeRow("Claude", snapshot([limit("wk", 5, 90 * HOUR)]), NOW + HOUR).notice).toBe(
      "Updated 1h ago",
    );
  });

  test("shows no number when signed out", () => {
    expect(describeRow("Claude", signedOut, NOW)).toMatchObject({ subtitle: "Signed out", cells: [] });
  });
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
