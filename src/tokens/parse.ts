import { NO_TOKENS, type TokenCounts } from "./counts";

export type TokenRow = { day: string; model: string; counts: TokenCounts };
export type ClaudeRow = TokenRow & { key: string };
export type CodexCursor = { model?: string; total?: TokenCounts };

type ClaudeLine = {
  type?: string;
  timestamp?: string;
  requestId?: string;
  message?: {
    id?: string;
    model?: string;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_read_input_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_creation?: { ephemeral_1h_input_tokens?: number };
    };
  };
};

type CodexUsage = {
  input_tokens?: number;
  cached_input_tokens?: number;
  cache_write_input_tokens?: number;
  output_tokens?: number;
};

type CodexLine = {
  timestamp?: string;
  type?: string;
  payload?: {
    type?: string;
    model?: string;
    info?: { total_token_usage?: CodexUsage; last_token_usage?: CodexUsage } | null;
  };
};

export function localDay(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseClaudeLine(line: string): ClaudeRow | undefined {
  const entry = parse<ClaudeLine>(line);
  const message = entry?.message;
  const usage = message?.usage;
  const time = Date.parse(entry?.timestamp ?? "");
  if (entry?.type !== "assistant" || !message?.id || !usage || Number.isNaN(time)) return undefined;
  if (!message.model || message.model.startsWith("<")) return undefined;
  return {
    key: `${message.id}:${entry.requestId ?? ""}`,
    day: localDay(time),
    model: message.model,
    counts: {
      input: count(usage.input_tokens),
      output: count(usage.output_tokens),
      cacheRead: count(usage.cache_read_input_tokens),
      cacheWrite: count(usage.cache_creation_input_tokens),
      cacheWriteLong: count(usage.cache_creation?.ephemeral_1h_input_tokens),
    },
  };
}

export function parseCodexLine(line: string, cursor: CodexCursor): TokenRow | undefined {
  const entry = parse<CodexLine>(line);
  const payload = entry?.payload;
  if (entry?.type === "turn_context" && payload?.model) {
    cursor.model = payload.model;
    return undefined;
  }
  const time = Date.parse(entry?.timestamp ?? "");
  const total = payload?.info?.total_token_usage;
  if (payload?.type !== "token_count" || !total || Number.isNaN(time)) return undefined;
  const current = codexCounts(total);
  const previous = cursor.total ?? NO_TOKENS;
  const restarted = (Object.keys(current) as (keyof TokenCounts)[]).some(
    (key) => current[key] < previous[key],
  );
  const counts = restarted
    ? codexCounts(payload.info?.last_token_usage ?? {})
    : difference(current, previous);
  cursor.total = current;
  if (Object.values(counts).every((value) => value === 0)) return undefined;
  return { day: localDay(time), model: cursor.model ?? "unknown", counts };
}

function codexCounts(usage: CodexUsage): TokenCounts {
  const cached = count(usage.cached_input_tokens);
  return {
    input: Math.max(0, count(usage.input_tokens) - cached),
    output: count(usage.output_tokens),
    cacheRead: cached,
    cacheWrite: count(usage.cache_write_input_tokens),
    cacheWriteLong: 0,
  };
}

function difference(a: TokenCounts, b: TokenCounts): TokenCounts {
  return {
    input: a.input - b.input,
    output: a.output - b.output,
    cacheRead: a.cacheRead - b.cacheRead,
    cacheWrite: a.cacheWrite - b.cacheWrite,
    cacheWriteLong: a.cacheWriteLong - b.cacheWriteLong,
  };
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function parse<T>(line: string): T | undefined {
  try {
    return JSON.parse(line) as T;
  } catch {
    return undefined;
  }
}
