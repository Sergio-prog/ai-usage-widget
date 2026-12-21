import { get } from "node:https";
import type { IncomingMessage } from "node:http";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { UsageError } from "../usage";

const TIMEOUT = 10_000;
const USER_AGENT = "raycast-ai-usage";

type Answer = { status: number; body: string; retryAfter?: string };

export async function getJson(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<unknown> {
  return parseAnswer(await request(url, headers, signal), Date.now());
}

export function parseAnswer({ status, body, retryAfter }: Answer, now: number): unknown {
  if (status === 401 || status === 403) {
    throw new UsageError("rejected", "The provider rejected the saved sign-in. Sign in again");
  }
  if (status === 429) {
    const retryAt = parseRetryAfter(retryAfter, now);
    throw new UsageError("rateLimited", "The provider is rate limiting usage checks", { retryAt });
  }
  if (status !== 200) throw new UsageError("failed", `The provider answered with HTTP ${status}`);
  try {
    return JSON.parse(body);
  } catch {
    throw new UsageError("failed", "The provider sent an unreadable answer");
  }
}

export function parseRetryAfter(value: string | undefined, now: number): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return now + Math.max(0, seconds) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : date;
}

async function request(url: string, headers: Record<string, string>, signal: AbortSignal): Promise<Answer> {
  try {
    const response = await send(url, {
      agent: false as const,
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip",
        "User-Agent": USER_AGENT,
        ...headers,
      },
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]),
    });
    const chunks: Buffer[] = [];
    for await (const chunk of response) chunks.push(chunk);
    const body = await decodeBody(Buffer.concat(chunks), response.headers["content-encoding"]);
    return { status: response.statusCode ?? 0, body, retryAfter: response.headers["retry-after"] };
  } catch {
    throw new UsageError("offline", "Couldn't reach the provider");
  }
}

export async function decodeBody(body: Buffer, encoding: string | undefined): Promise<string> {
  return (encoding === "gzip" ? await promisify(gunzip)(body) : body).toString("utf8");
}

function send(url: string, options: Parameters<typeof get>[1]): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    get(url, options, resolve).on("error", reject);
  });
}
