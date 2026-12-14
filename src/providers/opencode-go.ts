import { UsageError, type Reading } from "../usage";
import { createWindow, FIVE_HOURS, isWindow, MONTH, parseTimestamp, WEEK } from "../windows";
import { readHomeJson } from "./files";
import { getJson } from "./http";
import type { ReadOptions } from "./index";

const USAGE_URL = "https://opencode.ai/zen/go/v1/usage";

type OpenCodeAuth = { "opencode-go"?: { key?: string } };
type OpenCodeWindow = { percent?: number; resetsAt?: string } | null;
type OpenCodeUsage = {
  usage?: { rolling?: OpenCodeWindow; weekly?: OpenCodeWindow; monthly?: OpenCodeWindow };
};

export async function readOpenCodeGo({ signal, now }: ReadOptions): Promise<Reading> {
  const auth = await readHomeJson<OpenCodeAuth>(".local", "share", "opencode", "auth.json");
  const key = auth?.["opencode-go"]?.key;
  if (!key) throw new UsageError("signedOut", "Add an OpenCode Go key with opencode auth login");
  return parseOpenCodeGoUsage(await getJson(USAGE_URL, { Authorization: `Bearer ${key}` }, signal), now);
}

export function parseOpenCodeGoUsage(payload: unknown, now: number): Reading {
  const usage = ((payload ?? {}) as OpenCodeUsage).usage;
  const windows = [
    parseWindow(FIVE_HOURS, usage?.rolling),
    parseWindow(WEEK, usage?.weekly),
    parseWindow(MONTH, usage?.monthly),
  ].filter(isWindow);
  if (windows.length === 0) throw new UsageError("unsupported", "This OpenCode plan reports no limits");
  return { plan: "go", windows, takenAt: now };
}

function parseWindow(seconds: number, window: OpenCodeWindow | undefined) {
  return createWindow({ seconds, usedPercent: window?.percent, resetsAt: parseTimestamp(window?.resetsAt) });
}
