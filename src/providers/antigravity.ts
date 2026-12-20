import { execFile } from "node:child_process";
import { access, constants } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { UsageError, type Reading } from "../usage";
import { createWindow, FIVE_HOURS, isWindow, parseTimestamp, WEEK } from "../windows";
import type { ReadOptions } from "./index";

const CLI_TIMEOUT = 60_000;
const OUTPUT_LIMIT = 1 << 20;
const WINDOW_SECONDS: Record<string, number> = { "5h": FIVE_HOURS, weekly: WEEK };

type Bucket = {
  window?: string;
  remaining_fraction?: number;
  remainingFraction?: number;
  reset_time?: string;
  resetTime?: string;
  disabled?: boolean;
};
type Group = { name?: string; buckets?: Bucket[] };
type Report = { status?: string; command?: { name?: string; data?: { groups?: Group[] } }; groups?: Group[] };

export async function readAntigravity({ signal, now }: ReadOptions): Promise<Reading> {
  const binary = await findBinary();
  if (!binary) throw new UsageError("signedOut", "Install the Antigravity CLI (agy) and sign in with it");
  return parseAntigravityUsage(await runUsage(binary, signal), now);
}

export function parseAntigravityUsage(output: string, now: number): Reading {
  const report = parseReport(output);
  const succeeded = report.status === undefined || report.status === "SUCCESS";
  const named = report.command === undefined || report.command.name === "usage";
  if (!succeeded || !named)
    throw new UsageError("failed", "Antigravity couldn't report usage. Sign in with agy");
  const groups = report.command?.data?.groups ?? report.groups ?? [];
  const windows = groups.flatMap((group, index) =>
    (group.buckets ?? []).map((bucket) => {
      const seconds = WINDOW_SECONDS[bucket.window ?? ""];
      const remaining = bucket.remaining_fraction ?? bucket.remainingFraction;
      if (!seconds || bucket.disabled || typeof remaining !== "number") return undefined;
      return createWindow({
        seconds,
        usedPercent: (1 - remaining) * 100,
        resetsAt: parseTimestamp(bucket.reset_time ?? bucket.resetTime),
        scope: index === 0 ? undefined : groupName(group.name),
      });
    }),
  );
  const known = windows.filter(isWindow);
  if (known.length === 0)
    throw new UsageError("unsupported", "Antigravity reports no quota for this account");
  return { windows: known, takenAt: now };
}

function parseReport(output: string): Report {
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  try {
    return JSON.parse(output.slice(start, end + 1)) as Report;
  } catch {
    throw new UsageError("failed", "Antigravity's CLI sent an unreadable report");
  }
}

function groupName(name: string | undefined): string {
  return (name ?? "Other").replace(/\s+models$/i, "");
}

async function findBinary(): Promise<string | undefined> {
  const home = homedir();
  const candidates = [
    process.env.ANTIGRAVITY_CLI_PATH,
    join(home, ".local", "bin", "agy"),
    "/opt/homebrew/bin/agy",
    "/usr/local/bin/agy",
    join(home, ".antigravity", "antigravity", "bin", "agy"),
    "/Applications/Gemini.app/Contents/Helpers/agy",
    join(home, "Applications", "Gemini.app", "Contents", "Helpers", "agy"),
  ];
  for (const candidate of candidates) {
    if (
      candidate &&
      (await access(candidate, constants.X_OK).then(
        () => true,
        () => false,
      ))
    )
      return candidate;
  }
  return undefined;
}

function runUsage(binary: string, signal: AbortSignal): Promise<string> {
  const env = { ...process.env, AGY_CLI_DISABLE_AUTO_UPDATE: "true" };
  return new Promise((resolve, reject) => {
    execFile(
      binary,
      ["usage", "--json"],
      { env, signal, timeout: CLI_TIMEOUT, maxBuffer: OUTPUT_LIMIT },
      (error, stdout) => {
        if (error) reject(new UsageError("failed", "Antigravity's CLI didn't answer. Sign in with agy"));
        else resolve(stdout);
      },
    );
  });
}
