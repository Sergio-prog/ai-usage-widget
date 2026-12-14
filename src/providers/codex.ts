import { UsageError, type LimitWindow, type Reading } from "../usage";
import { createWindow, isWindow } from "../windows";
import { readHomeJson } from "./files";
import { getJson } from "./http";
import type { ReadOptions } from "./index";

const USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";
const EXPIRED_MESSAGE = "The Codex sign-in expired. Run Codex once to renew it";

type CodexAuth = {
  tokens?: { access_token?: string; account_id?: string } | null;
  OPENAI_API_KEY?: string | null;
};
type CodexWindow = { used_percent?: number; limit_window_seconds?: number; reset_at?: number } | null;
type CodexRateLimit = { primary_window?: CodexWindow; secondary_window?: CodexWindow } | null;
type CodexUsage = {
  plan_type?: string;
  rate_limit?: CodexRateLimit;
  additional_rate_limits?: { limit_name?: string; rate_limit?: CodexRateLimit }[] | null;
};

export async function readCodex({ signal, now }: ReadOptions): Promise<Reading> {
  const auth = await readHomeJson<CodexAuth>(".codex", "auth.json");
  const token = auth?.tokens?.access_token;
  if (!token) {
    throw auth?.OPENAI_API_KEY
      ? new UsageError("unsupported", "Codex uses an API key, which has no subscription limits")
      : new UsageError("signedOut", "Sign in with the Codex CLI");
  }
  if (tokenExpiry(token) <= now) throw new UsageError("expired", EXPIRED_MESSAGE);

  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (auth.tokens?.account_id) headers["ChatGPT-Account-Id"] = auth.tokens.account_id;
  return parseCodexUsage(await getJson(USAGE_URL, headers, signal), now);
}

export function parseCodexUsage(payload: unknown, now: number): Reading {
  const usage = (payload ?? {}) as CodexUsage;
  const scoped = (usage.additional_rate_limits ?? []).flatMap((limit) =>
    parseRateLimit(limit.rate_limit, limit.limit_name ?? "Model"),
  );
  const windows = [...parseRateLimit(usage.rate_limit), ...scoped];
  if (windows.length === 0) throw new UsageError("unsupported", "This Codex plan reports no limits");
  return { plan: usage.plan_type, windows, takenAt: now };
}

export function tokenExpiry(token: string): number {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
    return typeof claims.exp === "number" ? claims.exp * 1000 : Infinity;
  } catch {
    return Infinity;
  }
}

function parseRateLimit(rateLimit: CodexRateLimit | undefined, scope?: string): LimitWindow[] {
  return [rateLimit?.primary_window, rateLimit?.secondary_window]
    .map((window) =>
      createWindow({
        seconds: window?.limit_window_seconds ?? 0,
        usedPercent: window?.used_percent,
        resetsAt: window?.reset_at ? window.reset_at * 1000 : undefined,
        scope,
      }),
    )
    .filter(isWindow)
    .sort((a, b) => Number(a.label !== "5h") - Number(b.label !== "5h"));
}
