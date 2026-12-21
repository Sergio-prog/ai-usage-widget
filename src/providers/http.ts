import type { IncomingMessage } from "node:http";
import { get } from "node:https";
import { pipeline, type Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { UsageError } from "../usage";

const TIMEOUT = 10_000;
const USER_AGENT = "raycast-ai-usage";

type Body = AsyncIterable<string>;

export async function getJson(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  parse: (body: Body) => Promise<unknown> = parseWhole,
): Promise<unknown> {
  const response = await send(url, headers, signal);
  try {
    checkStatus(response.statusCode ?? 0, response.headers["retry-after"], Date.now());
    return await readAnswer(response, response.headers["content-encoding"], parse);
  } finally {
    response.destroy();
  }
}

export function checkStatus(status: number, retryAfter: string | undefined, now: number): void {
  if (status === 401 || status === 403) {
    throw new UsageError("rejected", "The provider rejected the saved sign-in. Sign in again");
  }
  if (status === 429) {
    const retryAt = parseRetryAfter(retryAfter, now);
    throw new UsageError("rateLimited", "The provider is rate limiting usage checks", { retryAt });
  }
  if (status !== 200) throw new UsageError("failed", `The provider answered with HTTP ${status}`);
}

export async function readAnswer(
  response: Readable,
  encoding: string | undefined,
  parse: (body: Body) => Promise<unknown> = parseWhole,
): Promise<unknown> {
  const body = encoding === "gzip" ? pipeline(response, createGunzip(), () => undefined) : response;
  body.setEncoding("utf8");
  try {
    return await parse(body);
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new UsageError("failed", "The provider sent an unreadable answer");
    throw offline();
  }
}

export function parseRetryAfter(value: string | undefined, now: number): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return now + Math.max(0, seconds) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : date;
}

async function parseWhole(body: Body): Promise<unknown> {
  let text = "";
  for await (const chunk of body) text += chunk;
  return JSON.parse(text);
}

function send(url: string, headers: Record<string, string>, signal: AbortSignal): Promise<IncomingMessage> {
  const options = {
    agent: false as const,
    headers: { Accept: "application/json", "Accept-Encoding": "gzip", "User-Agent": USER_AGENT, ...headers },
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]),
  };
  return new Promise((resolve, reject) => {
    get(url, options, resolve).on("error", () => reject(offline()));
  });
}

function offline(): UsageError {
  return new UsageError("offline", "Couldn't reach the provider");
}
