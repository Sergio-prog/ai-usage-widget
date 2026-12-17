import { addCounts, NO_TOKENS, totalTokens, type TokenCounts } from "./counts";
import type { TokenEntry, TokenSource } from "./ledger";
import { localDay } from "./parse";
import { costOf, type PriceList } from "./prices";

export type Period = "today" | "week" | "month";
export type Total = { name: string; counts: TokenCounts; total: number; cost: number; unpriced: boolean };
export type SourceSummary = { source: TokenSource; total: Total; models: Total[]; days: Total[] };

type Sum = { counts: TokenCounts; cost: number; unpriced: boolean };
type Sums = Map<string, Sum>;

const PERIOD_DAYS: Record<Period, number> = { today: 1, week: 7, month: 30 };
const NOTHING: Sum = { counts: NO_TOKENS, cost: 0, unpriced: false };

export function periodDays(period: Period, now: number): string[] {
  const today = new Date(now);
  return Array.from({ length: PERIOD_DAYS[period] }, (_, index) =>
    localDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - index, 12).getTime()),
  ).reverse();
}

export function summarize(entries: TokenEntry[], days: string[], prices: PriceList = {}): SourceSummary[] {
  const wanted = new Set(days);
  const sources = new Map<TokenSource, { total: Sums; models: Sums; days: Sums }>();
  for (const entry of entries) {
    if (!wanted.has(entry.day)) continue;
    let source = sources.get(entry.source);
    if (!source) {
      source = { total: new Map(), models: new Map(), days: new Map() };
      sources.set(entry.source, source);
    }
    const price = prices[entry.model];
    const sum = { counts: entry.counts, cost: price ? costOf(entry.counts, price) : 0, unpriced: !price };
    add(source.total, entry.source, sum);
    add(source.models, entry.model, sum);
    add(source.days, entry.day, sum);
  }
  return [...sources]
    .map(([source, { total, models, days: daySums }]) => ({
      source,
      total: toTotal(source, total.get(source)),
      models: [...models].map(([name, sum]) => toTotal(name, sum)).sort((a, b) => b.total - a.total),
      days: days.map((day) => toTotal(day, daySums.get(day))),
    }))
    .sort((a, b) => b.total.total - a.total.total);
}

export function totalCost(totals: Total[]): Pick<Total, "cost" | "unpriced"> {
  return {
    cost: totals.reduce((sum, { cost }) => sum + cost, 0),
    unpriced: totals.some(({ unpriced }) => unpriced),
  };
}

function add(sums: Sums, key: string, { counts, cost, unpriced }: Sum): void {
  const current = sums.get(key) ?? NOTHING;
  sums.set(key, {
    counts: addCounts(current.counts, counts),
    cost: current.cost + cost,
    unpriced: current.unpriced || unpriced,
  });
}

function toTotal(name: string, { counts, cost, unpriced }: Sum = NOTHING): Total {
  return { name, counts, total: totalTokens(counts), cost, unpriced };
}
