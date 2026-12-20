import { describe, expect, test } from "bun:test";
import { formatApprox } from "../src/format";
import { describePace, measurePace, paceCaption } from "../src/pace";
import { rotate } from "../src/rotate";
import { MINUTE, type LimitWindow } from "../src/usage";

const NOW = Date.parse("2026-01-15T12:00:00Z");
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function window(usedPercent: number, resetsIn: number, length = 5 * HOUR): LimitWindow {
  return { id: "x", label: "x", name: "x", usedPercent, resetsAt: NOW + resetsIn, seconds: length / 1000 };
}

function pace(usedPercent: number, resetsIn: number, length?: number) {
  const measured = measurePace(window(usedPercent, resetsIn, length), NOW);
  return measured && [describePace(measured), paceCaption(measured)];
}

describe("pace", () => {
  test("says a lightly used window lasts until reset", () => {
    expect(pace(2, 6 * DAY, 7 * DAY)).toEqual(["12% in reserve · Lasts until reset", "lasts"]);
    expect(pace(0, 3 * HOUR)).toEqual(["40% in reserve · Lasts until reset", "lasts"]);
  });

  test("projects when a fast spend runs out", () => {
    expect(pace(50, 4 * HOUR)).toEqual(["30% in deficit · Runs out in 1h", "out ~1h"]);
    expect(pace(100, HOUR)).toEqual(["20% in deficit · Runs out now", "out now"]);
  });

  test("calls small differences on pace", () => {
    expect(pace(41, 3 * HOUR)?.[0]).toBe("On pace · Runs out in 2h 53m");
    expect(pace(39, 3 * HOUR)?.[0]).toBe("On pace · Lasts until reset");
  });

  test("says nothing without a length, right after a start or after a reset", () => {
    expect(measurePace({ ...window(50, HOUR), seconds: undefined }, NOW)).toBeUndefined();
    expect(measurePace(window(5, 4.9 * HOUR), NOW)).toBeUndefined();
    expect(measurePace(window(50, -MINUTE), NOW)).toBeUndefined();
  });
});

test("approximate durations round to the largest unit", () => {
  expect(
    [20_000, 44 * MINUTE, 4 * HOUR + 10 * MINUTE, 23.4 * HOUR, 6 * DAY + HOUR].map(formatApprox),
  ).toEqual(["<1m", "~44m", "~4h", "~23h", "~6d"]);
});

describe("rotate", () => {
  test("starts the list further along and wraps around", () => {
    expect(rotate([1, 2, 3], 1)).toEqual([2, 3, 1]);
    expect(rotate([1, 2, 3], 4)).toEqual([2, 3, 1]);
    expect(rotate([1, 2, 3], 0)).toEqual([1, 2, 3]);
    expect(rotate([], 3)).toEqual([]);
  });
});
