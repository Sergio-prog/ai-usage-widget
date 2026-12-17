import { describe, expect, test } from "bun:test";
import { describePace } from "../src/format";
import { rotate } from "../src/rotate";
import { MINUTE, type LimitWindow } from "../src/usage";

const NOW = Date.parse("2026-01-15T12:00:00Z");
const HOUR = 60 * MINUTE;

function fiveHour(usedPercent: number, resetsIn: number): LimitWindow {
  return {
    id: "5h",
    label: "5h",
    name: "5-hour limit",
    usedPercent,
    resetsAt: NOW + resetsIn,
    seconds: 5 * 3600,
  };
}

describe("pace", () => {
  test("compares use with an even spend across the window", () => {
    expect(describePace(fiveHour(50, 4 * HOUR), NOW)).toBe("30% ahead of pace, runs out in 1h");
    expect(describePace(fiveHour(42, 3 * HOUR), NOW)).toBe("on pace");
    expect(describePace(fiveHour(10, 2 * HOUR), NOW)).toBe("50% under pace");
  });

  test("says nothing without a length, right after a start or after a reset", () => {
    expect(describePace({ ...fiveHour(50, HOUR), seconds: undefined }, NOW)).toBeUndefined();
    expect(describePace(fiveHour(5, 4.9 * HOUR), NOW)).toBeUndefined();
    expect(describePace(fiveHour(50, -MINUTE), NOW)).toBeUndefined();
    expect(describePace(fiveHour(100, HOUR), NOW)).toBeUndefined();
  });
});

describe("rotate", () => {
  test("starts the list further along and wraps around", () => {
    expect(rotate([1, 2, 3], 1)).toEqual([2, 3, 1]);
    expect(rotate([1, 2, 3], 4)).toEqual([2, 3, 1]);
    expect(rotate([1, 2, 3], 0)).toEqual([1, 2, 3]);
    expect(rotate([], 3)).toEqual([]);
  });
});
