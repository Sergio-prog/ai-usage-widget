import type { TokenCounts } from "./counts";

export type Price = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  cacheWriteLong: number;
};
export type PriceList = Record<string, Price | null>;

type LiteLlmEntry = {
  input_cost_per_token?: number;
  output_cost_per_token?: number;
  cache_read_input_token_cost?: number;
  cache_creation_input_token_cost?: number;
  cache_creation_input_token_cost_above_1hr?: number;
};

export function pickPrices(payload: unknown, models: string[]): PriceList {
  const table = (payload ?? {}) as Record<string, LiteLlmEntry | undefined>;
  return Object.fromEntries(models.map((model) => [model, toPrice(table[model])]));
}

export function costOf(counts: TokenCounts, price: Price): number {
  const shortWrites = Math.max(0, counts.cacheWrite - counts.cacheWriteLong);
  return (
    counts.input * price.input +
    counts.output * price.output +
    counts.cacheRead * price.cacheRead +
    shortWrites * price.cacheWrite +
    counts.cacheWriteLong * price.cacheWriteLong
  );
}

export function formatCost(dollars: number): string {
  if (dollars < 0.01) return "<$0.01";
  if (dollars < 100) return `$${dollars.toFixed(2)}`;
  return `$${Math.round(dollars).toLocaleString("en-US")}`;
}

function toPrice(entry: LiteLlmEntry | undefined): Price | null {
  const input = entry?.input_cost_per_token;
  const output = entry?.output_cost_per_token;
  if (typeof input !== "number" || typeof output !== "number") return null;
  const cacheWrite = entry?.cache_creation_input_token_cost ?? input;
  return {
    input,
    output,
    cacheRead: entry?.cache_read_input_token_cost ?? input,
    cacheWrite,
    cacheWriteLong: entry?.cache_creation_input_token_cost_above_1hr ?? cacheWrite,
  };
}

export function describeCost({ cost, unpriced }: { cost: number; unpriced: boolean }): string | undefined {
  if (cost === 0 && unpriced) return undefined;
  return `≈ ${formatCost(cost)}${unpriced ? "+" : ""}`;
}
