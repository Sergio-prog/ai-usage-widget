import { Readable } from "node:stream";
import { gzipSync } from "node:zlib";
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseAntigravityUsage } from "../src/providers/antigravity";
import { parseClaudeUsage, parseSavedUsage } from "../src/providers/claude";
import { parseCodexUsage, tokenExpiry } from "../src/providers/codex";
import { parseCopilotUsage, parseGitHubHosts } from "../src/providers/copilot";
import { checkStatus, parseRetryAfter, readAnswer } from "../src/providers/http";
import { parseOpenCodeGoUsage } from "../src/providers/opencode-go";
import type { UsageError } from "../src/usage";
import claudeUsage from "./fixtures/claude-usage.json";
import codexUsage from "./fixtures/codex-usage.json";
import copilotUsage from "./fixtures/copilot-usage.json";
import openCodeUsage from "./fixtures/opencode-go-usage.json";

const NOW = Date.parse("2026-01-15T12:00:00Z");

describe("Antigravity", () => {
  const report = readFileSync(join(__dirname, "fixtures", "antigravity-usage.txt"), "utf8");

  test("reads each quota pool, with the Gemini pool unscoped", () => {
    const { windows } = parseAntigravityUsage(report, NOW);
    expect(windows.map(({ id, usedPercent }) => [id, Math.round(usedPercent)])).toEqual([
      ["wk", 14],
      ["5h", 5],
      ["Claude and GPT-wk", 80],
      ["Claude and GPT-5h", 0],
    ]);
    expect(windows[1]?.resetsAt).toBe(Date.parse("2026-01-15T15:48:04Z"));
  });

  test("refuses failed reports and reports without quota", () => {
    expect(() => parseAntigravityUsage('{"status":"ERROR","command":{"name":"usage"}}', NOW)).toThrow(
      "couldn't report",
    );
    expect(() => parseAntigravityUsage('{"groups":[]}', NOW)).toThrow("no quota");
    expect(() => parseAntigravityUsage("not json", NOW)).toThrow("unreadable");
  });
});

describe("Copilot", () => {
  test("reads the monthly quotas that have a limit", () => {
    const { plan, windows } = parseCopilotUsage(copilotUsage, NOW);
    expect(plan).toBe("individual");
    expect(windows.map(({ id, name, usedPercent }) => [id, name, usedPercent])).toEqual([
      ["Premium", "Premium requests", 37.5],
    ]);
    expect(windows[0]?.resetsAt).toBe(Date.parse("2026-02-01T00:00:00Z"));
    expect(windows[0]?.seconds).toBe(31 * 86_400);
  });

  test("shows the free plan's chat and completion quotas", () => {
    const free = {
      access_type_sku: "free_limited_copilot",
      quota_snapshots: {
        premium_interactions: { entitlement: 0, percent_remaining: 0 },
        chat: { entitlement: 200, percent_remaining: 90 },
        completions: { entitlement: 2000, percent_remaining: 100 },
      },
    };
    const { plan, windows } = parseCopilotUsage(free, NOW);
    expect(plan).toBe("free");
    expect(windows.map(({ label, usedPercent }) => [label, usedPercent])).toEqual([
      ["Chat", 10],
      ["Code", 0],
    ]);
  });

  test("refuses a plan without limits", () => {
    expect(() => parseCopilotUsage({}, NOW)).toThrow("no monthly limits");
  });

  test("finds the active GitHub CLI user and a token kept outside the Keychain", () => {
    const keyring =
      "github.com:\n    git_protocol: https\n    users:\n        octo:\n    user: octo\nghe.example:\n    user: other\n";
    expect(parseGitHubHosts(keyring)).toEqual({ user: "octo", token: undefined });
    const plain = "github.com:\n    oauth_token: example-token\n    user: octo\n";
    expect(parseGitHubHosts(plain)).toEqual({ user: "octo", token: "example-token" });
  });
});

describe("Codex", () => {
  test("reads each window by its length", () => {
    const { plan, windows } = parseCodexUsage(codexUsage, NOW);
    expect(plan).toBe("plus");
    expect(windows.map(({ id, usedPercent }) => [id, usedPercent])).toEqual([
      ["5h", 12],
      ["wk", 52],
      ["Spark-5h", 5],
    ]);
    expect(windows[0]?.resetsAt).toBe(Date.parse("2026-01-15T14:00:00Z"));
  });

  test("labels a weekly-only plan as weekly and puts 5h first when the slots are swapped", () => {
    const { primary_window: fiveHour, secondary_window: weekly } = codexUsage.rate_limit;
    const weeklyOnly = { rate_limit: { primary_window: weekly, secondary_window: null } };
    const swapped = { rate_limit: { primary_window: weekly, secondary_window: fiveHour } };
    expect(parseCodexUsage(weeklyOnly, NOW).windows.map(({ label }) => label)).toEqual(["wk"]);
    expect(parseCodexUsage(swapped, NOW).windows.map(({ label }) => label)).toEqual(["5h", "wk"]);
  });

  test("refuses a payload without limits", () => {
    expect(() => parseCodexUsage({ rate_limit: null }, NOW)).toThrow("no limits");
    expect(() => parseCodexUsage(null, NOW)).toThrow("no limits");
  });

  test("reads the token expiry without trusting malformed tokens", () => {
    const claims = Buffer.from(JSON.stringify({ exp: 1768485600 })).toString("base64url");
    expect(tokenExpiry(`header.${claims}.signature`)).toBe(1768485600000);
    expect(tokenExpiry("opaque")).toBe(Infinity);
  });
});

describe("Claude", () => {
  test("reads the shared limits and the per-model weekly limit once each", () => {
    const { windows } = parseClaudeUsage(claudeUsage, NOW);
    expect(windows.map(({ id, usedPercent }) => [id, usedPercent])).toEqual([
      ["5h", 34],
      ["wk", 61],
      ["Fable-wk", 80],
    ]);
    expect(windows[2]?.name).toBe("Fable weekly limit");
  });

  test("keeps a session that hasn't started without a reset time", () => {
    const { windows } = parseClaudeUsage({ five_hour: { utilization: 0, resets_at: null } }, NOW);
    expect(windows).toHaveLength(1);
    expect(windows[0]?.resetsAt).toBeUndefined();
  });

  test("never turns a missing percentage into zero", () => {
    const { windows } = parseClaudeUsage({ ...claudeUsage, five_hour: { utilization: null } }, NOW);
    expect(windows.map(({ id }) => id)).toEqual(["wk", "Fable-wk"]);
  });

  test("uses saved limits only for the signed-in account", () => {
    const cachedUsageUtilization = { fetchedAtMs: NOW, accountUuid: "account-a", utilization: claudeUsage };
    const signedIn = (accountUuid: string) => ({
      oauthAccount: { accountUuid, organizationType: "claude_max" },
      cachedUsageUtilization,
    });
    expect(parseSavedUsage(signedIn("account-a"))).toMatchObject({ plan: "max", takenAt: NOW });
    expect(parseSavedUsage(signedIn("account-b"))).toBeUndefined();
  });
});

test("OpenCode Go reads percentages as whole percents", () => {
  const { windows } = parseOpenCodeGoUsage(openCodeUsage, NOW);
  expect(windows.map(({ id, usedPercent }) => [id, usedPercent])).toEqual([
    ["5h", 1],
    ["wk", 20],
    ["mo", 95],
  ]);
});

test("Retry-After accepts seconds and dates", () => {
  expect(parseRetryAfter("120", NOW)).toBe(NOW + 120_000);
  expect(parseRetryAfter("Thu, 15 Jan 2026 13:00:00 GMT", NOW)).toBe(NOW + 3_600_000);
  expect(parseRetryAfter(undefined, NOW)).toBeUndefined();
  expect(parseRetryAfter("soon", NOW)).toBeUndefined();
});

test("turns HTTP answers into known problems", () => {
  const kindOf = (status: number) => {
    try {
      checkStatus(status, "60", NOW);
      return "ok";
    } catch (error) {
      return (error as UsageError).kind;
    }
  };
  expect(kindOf(200)).toBe("ok");
  expect([401, 403, 429, 302, 500].map((status) => kindOf(status))).toEqual([
    "rejected",
    "rejected",
    "rateLimited",
    "failed",
    "failed",
  ]);
});

test("reads plain and compressed answers and rejects broken ones", async () => {
  const body = Buffer.from('{"plan":"ж"}');
  const bytes = [...body].map((byte) => Buffer.from([byte]));
  expect(await readAnswer(Readable.from(bytes), undefined)).toEqual({ plan: "ж" });
  expect(await readAnswer(Readable.from([gzipSync(body)]), "gzip")).toEqual({ plan: "ж" });
  const kindOf = (chunk: string, encoding?: string) =>
    readAnswer(Readable.from([Buffer.from(chunk)]), encoding).catch((error: UsageError) => error.kind);
  expect(await kindOf("<html>")).toBe("failed");
  expect(await kindOf("not gzip", "gzip")).toBe("offline");
});
