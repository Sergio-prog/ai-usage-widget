import type { TokenCounts } from "./counts";

export type Price = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  cacheWriteLong: number;
};
export type PriceList = Record<string, Price | null>;
export type SavedPrices = { fetchedAt: number; triedAt?: number; prices: PriceList };

const HOUR = 3_600_000;
const RETRY_AFTER = HOUR;
const UNPRICED_LIFETIME = 24 * HOUR;
const LIFETIME = 7 * UNPRICED_LIFETIME;

type LiteLlmEntry = {
  input_cost_per_token?: number;
  output_cost_per_token?: number;
  cache_read_input_token_cost?: number;
  cache_creation_input_token_cost?: number;
  cache_creation_input_token_cost_above_1hr?: number;
};

export function needsPrices(saved: SavedPrices | undefined, models: string[], now: number): boolean {
  if (models.length === 0) return false;
  if (!saved) return true;
  if (now - (saved.triedAt ?? 0) < RETRY_AFTER) return false;
  if (models.some((model) => !(model in saved.prices))) return true;
  const lifetime = models.some((model) => saved.prices[model] === null) ? UNPRICED_LIFETIME : LIFETIME;
  return now - saved.fetchedAt >= lifetime;
}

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
