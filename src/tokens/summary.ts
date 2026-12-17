import { addCounts, NO_TOKENS, totalTokens, type TokenCounts } from "./counts";
import type { TokenEntry, TokenSource } from "./ledger";
import { localDay } from "./parse";

export type Period = "today" | "week" | "month";
export type Total = { name: string; counts: TokenCounts; total: number };
export type SourceSummary = { source: TokenSource; total: Total; models: Total[]; days: Total[] };

const PERIOD_DAYS: Record<Period, number> = { today: 1, week: 7, month: 30 };

export function periodDays(period: Period, now: number): string[] {
  const today = new Date(now);
  return Array.from({ length: PERIOD_DAYS[period] }, (_, index) =>
    localDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - index, 12).getTime()),
  ).reverse();
}

export function summarize(entries: TokenEntry[], days: string[]): SourceSummary[] {
  const wanted = new Set(days);
  const sums = new Map<TokenSource, { total: Sums; models: Sums; days: Sums }>();
  for (const entry of entries) {
    if (!wanted.has(entry.day)) continue;
    let source = sums.get(entry.source);
    if (!source) {
      source = { total: new Map(), models: new Map(), days: new Map() };
      sums.set(entry.source, source);
    }
    add(source.total, entry.source, entry.counts);
    add(source.models, entry.model, entry.counts);
    add(source.days, entry.day, entry.counts);
  }
  return [...sums]
    .map(([source, { total, models, days: daySums }]) => ({
      source,
      total: toTotal(source, total.get(source)),
      models: [...models].map(([name, counts]) => toTotal(name, counts)).sort((a, b) => b.total - a.total),
      days: days.map((day) => toTotal(day, daySums.get(day))),
    }))
    .sort((a, b) => b.total.total - a.total.total);
}

type Sums = Map<string, TokenCounts>;

function add(sums: Sums, key: string, counts: TokenCounts): void {
  sums.set(key, addCounts(sums.get(key) ?? NO_TOKENS, counts));
}

function toTotal(name: string, counts: TokenCounts = NO_TOKENS): Total {
  return { name, counts, total: totalTokens(counts) };
}
