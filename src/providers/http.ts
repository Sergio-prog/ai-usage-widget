import { UsageError } from "../usage";

const TIMEOUT = 10_000;

export async function getJson(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await request(url, headers, signal);
  if (response.ok) return readJson(response);
  await response.body?.cancel();
  if (response.status === 401 || response.status === 403) {
    throw new UsageError("rejected", "The provider rejected the saved sign-in. Sign in again");
  }
  if (response.status === 429) {
    const retryAt = parseRetryAfter(response.headers.get("retry-after"), Date.now());
    throw new UsageError("rateLimited", "The provider is rate limiting usage checks", { retryAt });
  }
  throw new UsageError("failed", `The provider answered with HTTP ${response.status}`);
}

export function parseRetryAfter(value: string | null, now: number): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return now + Math.max(0, seconds) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : date;
}

async function request(url: string, headers: Record<string, string>, signal: AbortSignal): Promise<Response> {
  try {
    return await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "raycast-ai-usage", ...headers },
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]),
    });
  } catch {
    throw new UsageError("offline", "Couldn't reach the provider");
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new UsageError("failed", "The provider sent an unreadable answer");
  }
}
