import { expect, test } from "bun:test";
import { buildReport, reportHtml } from "../src/report";
import { NO_TOKENS } from "../src/tokens/counts";
import type { TokenEntry } from "../src/tokens/ledger";

const DAYS = ["2026-01-01", "2026-01-02"];
const PRICE = { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, cacheWriteLong: 0 };

const entry = (day: string, model: string, input: number, output: number): TokenEntry => ({
  source: "claude",
  day,
  model,
  counts: { ...NO_TOKENS, input, output },
});

test("lays out each model's tokens and cost by day and skips days outside the range", () => {
  const report = buildReport(
    [
      entry("2026-01-01", "opus", 10, 1),
      entry("2026-01-02", "opus", 5, 0),
      entry("2026-01-02", "secret", 1, 0),
      entry("2025-12-31", "opus", 99, 99),
    ],
    DAYS,
    { opus: PRICE },
    { range: 7, focus: "claude" },
  );
  expect(report.range).toBe(7);
  expect(report.focus).toBe("claude");
  expect(report.sources).toHaveLength(1);
  const [opus, unpriced] = report.sources[0]?.models ?? [];
  expect(opus).toEqual({
    name: "opus",
    priced: true,
    days: [
      [10, 1, 0, 0, 12],
      [5, 0, 0, 0, 5],
    ],
  });
  expect(unpriced?.priced).toBe(false);
  expect(unpriced?.days[1]).toEqual([1, 0, 0, 0, 0]);
});

test("keeps model names from closing the data script", () => {
  const html = reportHtml(buildReport([entry("2026-01-01", "</script><b>", 1, 0)], DAYS, {}, { range: 7 }));
  expect(html.match(/<\/script>/g)).toHaveLength(2);
  expect(html).toContain("\\u003c/script>");
});
