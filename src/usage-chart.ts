import { dayChart, markdownImage, type Series, type Theme } from "./charts";
import { formatTokens, type TokenCounts } from "./tokens/counts";
import { formatCost } from "./tokens/prices";
import type { Total } from "./tokens/summary";

export type ChartMetric = "cost" | "tokens" | "types";
export type ChartGroup = { name: string; color: string; days: Total[] };

const TYPES: { name: string; color: string; key: keyof TokenCounts }[] = [
  { name: "Input", color: "#56C2FF", key: "input" },
  { name: "Output", color: "#FF9F43", key: "output" },
  { name: "Cache write", color: "#B98AFF", key: "cacheWrite" },
];

const CAPTIONS: Record<ChartMetric, string> = {
  cost: "What each day would cost at API prices.",
  tokens: "Tokens per day, cache included.",
  types: "Tokens per day by type. Cache reads are left out; see the cache hit rate.",
};

export function chartMarkdown(
  days: string[],
  groups: ChartGroup[],
  wanted: ChartMetric,
  theme: Theme,
): string {
  const priced = groups.some((group) => group.days.some(({ cost }) => cost > 0));
  const metric = wanted === "cost" && !priced ? "tokens" : wanted;
  const valueAt = (index: number, pick: (total: Total) => number) =>
    groups.reduce((sum, group) => sum + (group.days[index] ? pick(group.days[index]) : 0), 0);
  const series: Series[] =
    metric === "types"
      ? TYPES.map(({ name, color, key }) => ({
          name,
          color,
          values: days.map((_, index) => valueAt(index, ({ counts }) => counts[key])),
        }))
      : groups.map(({ name, color, days: totals }) => ({
          name,
          color,
          values: totals.map((total) => (metric === "cost" ? total.cost : total.total)),
        }));
  const format = metric === "cost" ? (value: number) => formatCost(value).replace(/\.00$/, "") : formatTokens;
  const labels = days.length > 10 ? days.map(dayOfMonth) : days.map(shortDay);
  const chart = dayChart(labels, series, format, theme);
  return [markdownImage(chart, "Usage by day"), `_${CAPTIONS[metric]}_`].join("\n\n");
}

export function shortDay(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function dayOfMonth(day: string): string {
  return String(Number(day.slice(8, 10)));
}
