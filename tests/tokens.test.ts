import { afterAll, describe, expect, test } from "bun:test";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatTokens } from "../src/tokens/counts";
import { EMPTY_LEDGER, ledgerEntries, updateLedger, type SourceRoot } from "../src/tokens/ledger";
import { parseCodexLine, type CodexCursor } from "../src/tokens/parse";
import { periodDays, summarize } from "../src/tokens/summary";

const NOW = Date.parse("2026-01-15T12:00:00Z");
const DAY = "2026-01-15";
const root = mkdtempSync(join(tmpdir(), "ai-usage-tokens-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

function claudeLine(id: string, output: number, model = "claude-test-1"): string {
  return JSON.stringify({
    type: "assistant",
    timestamp: "2026-01-15T10:00:00.000Z",
    requestId: `req_${id}`,
    message: {
      id: `msg_${id}`,
      model,
      usage: {
        input_tokens: 10,
        output_tokens: output,
        cache_read_input_tokens: 100,
        cache_creation_input_tokens: 5,
      },
    },
  });
}

function codexLines(totals: number[]): string[] {
  return [
    JSON.stringify({ type: "turn_context", payload: { model: "gpt-test" } }),
    ...totals.map((input) =>
      JSON.stringify({
        timestamp: "2026-01-15T11:00:00.000Z",
        type: "event_msg",
        payload: {
          type: "token_count",
          info: {
            total_token_usage: {
              input_tokens: input,
              cached_input_tokens: input / 2,
              output_tokens: input / 10,
            },
            last_token_usage: { input_tokens: 40, cached_input_tokens: 20, output_tokens: 4 },
          },
        },
      }),
    ),
  ];
}

function write(path: string, lines: string[]): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, lines.map((line) => `${line}\n`).join(""));
}

describe("codex lines", () => {
  test("counts what each event adds and ignores repeated totals", () => {
    const cursor: CodexCursor = {};
    const rows = codexLines([100, 100, 300]).map((line) => parseCodexLine(line, cursor));
    expect(rows[0]).toBeUndefined();
    expect(rows[1]?.counts).toEqual({ input: 50, output: 10, cacheRead: 50, cacheWrite: 0 });
    expect(rows[2]).toBeUndefined();
    expect(rows[3]?.counts).toEqual({ input: 100, output: 20, cacheRead: 100, cacheWrite: 0 });
    expect(rows[3]?.model).toBe("gpt-test");
  });

  test("falls back to the last turn when a session's totals start over", () => {
    const cursor: CodexCursor = { model: "gpt-test" };
    const [, first, restarted] = codexLines([300, 40]).map((line) => parseCodexLine(line, cursor));
    expect(first?.counts.input).toBe(150);
    expect(restarted?.counts).toEqual({ input: 20, output: 4, cacheRead: 20, cacheWrite: 0 });
  });
});

describe("ledger", () => {
  const claudeDir = join(root, "claude");
  const codexDir = join(root, "codex");
  const roots: SourceRoot[] = [
    { source: "claude", directory: claudeDir },
    { source: "codex", directory: codexDir },
  ];

  test("counts a message once when it appears in several logs and reads only new lines", async () => {
    write(join(claudeDir, "project", "a.jsonl"), [
      claudeLine("1", 50),
      claudeLine("1", 50),
      claudeLine("2", 30),
    ]);
    write(join(claudeDir, "project", "b", "subagents", "c.jsonl"), [claudeLine("2", 30), "{broken"]);
    write(join(codexDir, "2026", "01", "15", "rollout.jsonl"), codexLines([100, 300]));

    const first = await updateLedger(EMPTY_LEDGER, roots, 0);
    const summaries = summarize(ledgerEntries(first), [DAY]);
    const claude = summaries.find(({ source }) => source === "claude");
    const codex = summaries.find(({ source }) => source === "codex");
    expect(claude?.total.counts).toEqual({ input: 20, output: 80, cacheRead: 200, cacheWrite: 10 });
    expect(codex?.total.total).toBe(330);

    appendFileSync(
      join(claudeDir, "project", "a.jsonl"),
      `${claudeLine("3", 20, "claude-other")}\n{"partial`,
    );
    const second = await updateLedger(first, roots, 0);
    const updated = summarize(ledgerEntries(second), [DAY]).find(({ source }) => source === "claude");
    expect(updated?.total.counts.output).toBe(100);
    expect(updated?.models.map(({ name }) => name)).toEqual(["claude-test-1", "claude-other"]);
  });

  test("leaves out days outside the period", async () => {
    const ledger = await updateLedger(EMPTY_LEDGER, roots, 0);
    expect(summarize(ledgerEntries(ledger), ["2026-01-14"])).toEqual([]);
  });
});

test("formats token counts compactly", () => {
  expect([999, 1_234, 12_345_678, 532_000_000, 1_200_000_000].map(formatTokens)).toEqual([
    "999",
    "1.2K",
    "12.3M",
    "532M",
    "1.2B",
  ]);
});

test("lists each calendar day once across a daylight saving change", () => {
  const days = periodDays("month", Date.parse("2026-11-03T23:30:00"));
  expect(new Set(days).size).toBe(30);
  expect(days.at(-1)).toBe("2026-11-03");
  expect(days[0]).toBe("2026-10-05");
});
