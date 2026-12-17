import { UsageError, type Reading } from "../usage";
import { createWindow, isWindow, MONTH, parseTimestamp } from "../windows";
import { readHomeText } from "./files";
import { getJson } from "./http";
import type { ReadOptions } from "./index";
import { readKeychainItem } from "./keychain";

const USER_URL = "https://api.github.com/copilot_internal/user";
const KEYRING_PREFIX = "go-keyring-base64:";
const SIGN_IN = "Sign in with gh auth login";

type CopilotQuota = { entitlement?: number; percent_remaining?: number; unlimited?: boolean } | null;
type CopilotUser = {
  copilot_plan?: string;
  access_type_sku?: string;
  quota_reset_date_utc?: string;
  quota_snapshots?: { premium_interactions?: CopilotQuota; chat?: CopilotQuota; completions?: CopilotQuota };
};

const QUOTAS = [
  { key: "premium_interactions", label: "Premium", name: "Premium requests" },
  { key: "chat", label: "Chat", name: "Chat messages" },
  { key: "completions", label: "Code", name: "Code completions" },
] as const;

export async function readCopilot({ signal, now }: ReadOptions): Promise<Reading> {
  const token = await readGitHubToken(now);
  const headers = { Authorization: `token ${token}`, Accept: "application/json" };
  return parseCopilotUsage(await getJson(USER_URL, headers, signal), now);
}

export function parseCopilotUsage(payload: unknown, now: number): Reading {
  const user = (payload ?? {}) as CopilotUser;
  const resetsAt = parseTimestamp(user.quota_reset_date_utc);
  const windows = QUOTAS.map(({ key, label, name }) => {
    const quota = user.quota_snapshots?.[key];
    if (!quota || quota.unlimited || !(Number(quota.entitlement) > 0)) return undefined;
    const usedPercent = 100 - Number(quota.percent_remaining);
    return createWindow({ seconds: monthLength(resetsAt), usedPercent, resetsAt, label, name });
  }).filter(isWindow);
  if (windows.length === 0) throw new UsageError("unsupported", "This Copilot plan has no monthly limits");
  return { plan: planName(user), windows, takenAt: now };
}

function monthLength(resetsAt: number | undefined): number {
  if (resetsAt === undefined) return MONTH;
  const reset = new Date(resetsAt);
  const start = Date.UTC(reset.getUTCFullYear(), reset.getUTCMonth() - 1, reset.getUTCDate());
  return (resetsAt - start) / 1000;
}

function planName({ access_type_sku, copilot_plan }: CopilotUser): string | undefined {
  return access_type_sku?.includes("free") ? "free" : copilot_plan;
}

export function parseGitHubHosts(hosts: string): { user?: string; token?: string } {
  const block = /^github\.com:\n((?:[ \t].*(?:\n|$))*)/m.exec(hosts)?.[1] ?? "";
  const field = (name: string) => new RegExp(`^ {4}${name}:[ \t]*(\\S+)`, "m").exec(block)?.[1];
  return { user: field("user"), token: field("oauth_token") };
}

async function readGitHubToken(now: number): Promise<string> {
  const hosts = await readHomeText(".config", "gh", "hosts.yml");
  if (hosts === undefined) throw new UsageError("signedOut", SIGN_IN);
  const { user, token } = parseGitHubHosts(hosts);
  if (token) return token;
  if (!user) throw new UsageError("signedOut", SIGN_IN);
  const stored = await readKeychainItem({
    service: "gh:github.com",
    account: user,
    owner: "GitHub CLI",
    signIn: SIGN_IN,
    now,
  });
  return stored.startsWith(KEYRING_PREFIX)
    ? Buffer.from(stored.slice(KEYRING_PREFIX.length), "base64").toString("utf8")
    : stored;
}
