import { execFile } from "node:child_process";
import { hasReset, MINUTE, UsageError, type LimitWindow, type Reading } from "../usage";
import { createWindow, FIVE_HOURS, isWindow, parseTimestamp, WEEK } from "../windows";
import { readHomeJson } from "./files";
import { getJson } from "./http";
import type { ReadOptions } from "./index";

const USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
const KEYCHAIN_SERVICE = "Claude Code-credentials";
const KEYCHAIN_TIMEOUT = 5_000;
const KEYCHAIN_RETRY_DELAY = 360 * MINUTE;
const ITEM_NOT_FOUND = 44;
const SAVED_USAGE_LIFETIME = 5 * MINUTE;

type ClaudeWindow = { utilization?: number | null; resets_at?: string | null } | null;
type ClaudeLimit = {
  kind?: string;
  percent?: number;
  resets_at?: string | null;
  scope?: { model?: { display_name?: string | null } | null } | null;
};
type ClaudeUsage = { five_hour?: ClaudeWindow; seven_day?: ClaudeWindow; limits?: ClaudeLimit[] | null };
export type ClaudeState = {
  oauthAccount?: { accountUuid?: string; organizationType?: string };
  cachedUsageUtilization?: { fetchedAtMs?: number; accountUuid?: string; utilization?: unknown };
};
type ClaudeCredentials = { claudeAiOauth?: { accessToken?: string; expiresAt?: number } };

export async function readClaude({ signal, now, force, claudeLive }: ReadOptions): Promise<Reading> {
  const state = await readHomeJson<ClaudeState>(".claude.json");
  if (!state?.oauthAccount) throw new UsageError("signedOut", "Sign in with Claude Code");

  const saved = parseSavedUsage(state);
  if (saved && (!claudeLive || (!force && isCurrent(saved, now)))) return saved;
  if (!claudeLive) throw new UsageError("unsupported", "Claude Code hasn't saved any limits yet");

  try {
    const token = await readAccessToken(now);
    const headers = { Authorization: `Bearer ${token}`, "anthropic-beta": "oauth-2025-04-20" };
    const usage = await getJson(USAGE_URL, headers, signal);
    return parseClaudeUsage(usage, now, planName(state));
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    throw new UsageError(error.kind, error.message, { ...error.details, lastReading: saved });
  }
}

export function parseSavedUsage(state: ClaudeState): Reading | undefined {
  const saved = state.cachedUsageUtilization;
  if (!saved?.fetchedAtMs || saved.accountUuid !== state.oauthAccount?.accountUuid) return undefined;
  try {
    return parseClaudeUsage(saved.utilization, saved.fetchedAtMs, planName(state));
  } catch {
    return undefined;
  }
}

export function parseClaudeUsage(payload: unknown, takenAt: number, plan?: string): Reading {
  const usage = (payload ?? {}) as ClaudeUsage;
  const windows = [
    parseWindow(FIVE_HOURS, usage.five_hour),
    parseWindow(WEEK, usage.seven_day),
    ...(usage.limits ?? []).map(parseScopedLimit),
  ].filter(isWindow);
  if (windows.length === 0) throw new UsageError("unsupported", "This Claude plan reports no limits");
  return { plan, windows, takenAt };
}

function parseWindow(seconds: number, window: ClaudeWindow | undefined): LimitWindow | undefined {
  return createWindow({
    seconds,
    usedPercent: window?.utilization,
    resetsAt: parseTimestamp(window?.resets_at),
  });
}

function parseScopedLimit(limit: ClaudeLimit): LimitWindow | undefined {
  const scope = limit.scope?.model?.display_name;
  if (limit.kind !== "weekly_scoped" || !scope) return undefined;
  return createWindow({
    seconds: WEEK,
    usedPercent: limit.percent,
    resetsAt: parseTimestamp(limit.resets_at),
    scope,
  });
}

function isCurrent(reading: Reading, now: number): boolean {
  return (
    now - reading.takenAt < SAVED_USAGE_LIFETIME && !reading.windows.some((window) => hasReset(window, now))
  );
}

function planName(state: ClaudeState): string | undefined {
  return state.oauthAccount?.organizationType?.replace(/^claude_/, "");
}

async function readAccessToken(now: number): Promise<string> {
  const credentials = parseCredentials(await readKeychainItem(now));
  if (!credentials?.accessToken) throw new UsageError("signedOut", "Sign in with Claude Code");
  if ((credentials.expiresAt ?? Infinity) <= now) {
    throw new UsageError("expired", "The Claude sign-in expired. Run Claude Code once to renew it");
  }
  return credentials.accessToken;
}

function parseCredentials(text: string): ClaudeCredentials["claudeAiOauth"] {
  try {
    return (JSON.parse(text) as ClaudeCredentials).claudeAiOauth;
  } catch {
    return undefined;
  }
}

function readKeychainItem(now: number): Promise<string> {
  const args = ["find-generic-password", "-s", KEYCHAIN_SERVICE, "-w"];
  return new Promise((resolve, reject) => {
    execFile("/usr/bin/security", args, { timeout: KEYCHAIN_TIMEOUT }, (error, stdout) => {
      if (!error) return resolve(stdout);
      if (error.code === ITEM_NOT_FOUND) {
        return reject(new UsageError("signedOut", "Sign in with Claude Code"));
      }
      const retryAt = now + KEYCHAIN_RETRY_DELAY;
      reject(new UsageError("failed", "The Keychain didn't allow reading the Claude sign-in", { retryAt }));
    });
  });
}
