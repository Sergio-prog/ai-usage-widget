import { Action, ActionPanel, Color, Icon, List, environment, getPreferenceValues } from "@raycast/api";
import { useCachedState } from "@raycast/utils";
import { useMemo, useState } from "react";
import type { Theme } from "./charts";
import { formatPercent } from "./format";
import { openReport } from "./open-report";
import { TokenLabels } from "./token-details";
import { addCounts, formatTokens, NO_TOKENS } from "./tokens/counts";
import type { TokenSource } from "./tokens/ledger";
import { describeCost } from "./tokens/prices";
import { sourceColor, sourceIcon, sourceName } from "./tokens/sources";
import { periodDays, summarize, type Period, type Total } from "./tokens/summary";
import { usePrices } from "./tokens/use-prices";
import { useTokens } from "./tokens/use-tokens";
import { chartMarkdown, type ChartGroup, type ChartMetric } from "./usage-chart";

const PERIODS: { value: Period; title: string }[] = [
  { value: "today", title: "Today" },
  { value: "week", title: "Last 7 Days" },
  { value: "month", title: "Last 30 Days" },
];

const METRICS: { value: ChartMetric; title: string }[] = [
  { value: "cost", title: "Chart Cost" },
  { value: "tokens", title: "Chart Tokens" },
  { value: "types", title: "Chart Token Types" },
];

type Row = {
  id: string;
  title: string;
  icon: List.Item.Props["icon"];
  total: Total;
  groups: ChartGroup[];
  focus?: TokenSource;
  share?: { of: string; percent: number };
  topModel?: string;
};

export default function TokenUsageCommand() {
  const [period, setPeriod] = useCachedState<Period>("token-period", "week");
  const [metric, setMetric] = useCachedState<ChartMetric>("token-metric", "cost");
  const [{ prices: showsPrices }] = useState(() => getPreferenceValues<Preferences.TokenUsage>());
  const { entries, isLoading, now, hasSources, rescan } = useTokens();
  const models = useMemo(() => [...new Set(entries.map(({ model }) => model))], [entries]);
  const loadedPrices = usePrices(models, showsPrices);
  const prices = showsPrices ? loadedPrices : {};
  const days = periodDays(period, now);
  const theme: Theme = environment.appearance === "light" ? "light" : "dark";
  const periodTitle = PERIODS.find(({ value }) => value === period)?.title ?? "";

  const summaries = summarize(entries, days, prices);
  const providerRows: Row[] = summaries.map((summary) => ({
    id: summary.source,
    title: sourceName(summary.source),
    icon: sourceIconFor(summary.source),
    total: summary.total,
    groups: [{ name: sourceName(summary.source), color: sourceColor(summary.source), days: summary.days }],
    focus: summary.source,
    topModel: summary.models[0]?.name,
  }));
  const overall: Row | undefined =
    summaries.length > 1
      ? {
          id: "all",
          title: "All Providers",
          icon: Icon.BarChart,
          total: combine(
            "All Providers",
            summaries.map(({ total }) => total),
          ),
          groups: providerRows.flatMap(({ groups }) => groups),
          topModel: summaries.flatMap(({ models: totals }) => totals).sort((a, b) => b.total - a.total)[0]
            ?.name,
        }
      : undefined;
  const modelRows: Row[] = summaries.flatMap((summary) =>
    summary.models.map((model) => ({
      id: `${summary.source}:${model.name}`,
      title: model.name,
      icon: sourceIconFor(summary.source),
      total: model,
      groups: [
        {
          name: model.name,
          color: sourceColor(summary.source),
          days:
            summarize(
              entries.filter((entry) => entry.source === summary.source && entry.model === model.name),
              days,
              prices,
            )[0]?.days ?? [],
        },
      ],
      focus: summary.source,
      share: { of: sourceName(summary.source), percent: (model.total / summary.total.total) * 100 },
    })),
  );

  const item = (row: Row) => (
    <List.Item
      key={row.id}
      icon={row.icon}
      title={row.title}
      accessories={[{ text: formatTokens(row.total.total) }]}
      detail={
        <List.Item.Detail
          markdown={[
            `## ${row.title}`,
            period === "today"
              ? "_Pick 7 or 30 days to see a chart._"
              : chartMarkdown(days, row.groups, metric, theme),
          ].join("\n\n")}
          metadata={
            <List.Item.Detail.Metadata>
              <List.Item.Detail.Metadata.Label title="Period" text={periodTitle} />
              <TokenLabels total={row.total} />
              {row.share ? (
                <List.Item.Detail.Metadata.Label
                  title={`Share of ${row.share.of}`}
                  text={formatPercent(row.share.percent)}
                />
              ) : null}
              {row.topModel ? (
                <List.Item.Detail.Metadata.Label title="Top model" text={row.topModel} />
              ) : null}
            </List.Item.Detail.Metadata>
          }
        />
      }
      actions={
        <ActionPanel>
          <Action
            title="Open Interactive Chart"
            icon={Icon.LineChart}
            onAction={() => openReport(entries, prices, { now, period, focus: row.focus })}
          />
          <Action
            title="Rescan Logs"
            icon={Icon.ArrowClockwise}
            shortcut={{ modifiers: ["cmd"], key: "r" }}
            onAction={rescan}
          />
          <ActionPanel.Section title="Chart">
            {METRICS.map(({ value, title }, index) => (
              <Action
                key={value}
                title={title}
                icon={value === metric ? Icon.CheckCircle : Icon.Circle}
                shortcut={{ modifiers: ["cmd"], key: String(index + 1) as "1" | "2" | "3" }}
                onAction={() => setMetric(value)}
              />
            ))}
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );

  return (
    <List
      isLoading={isLoading}
      isShowingDetail={summaries.length > 0}
      searchBarPlaceholder="Filter providers and models"
      searchBarAccessory={
        <List.Dropdown tooltip="Period" value={period} onChange={(value) => setPeriod(value as Period)}>
          {PERIODS.map(({ value, title }) => (
            <List.Dropdown.Item key={value} value={value} title={title} />
          ))}
        </List.Dropdown>
      }
    >
      <List.EmptyView
        icon={Icon.BarChart}
        title={hasSources ? "No tokens in this period" : "No providers selected"}
        description="Counts come from the session logs Claude Code and Codex keep on this Mac."
      />
      {overall ? (
        <List.Section title="Total" subtitle={describeCost(overall.total)}>
          {item(overall)}
        </List.Section>
      ) : null}
      <List.Section title="Providers">{providerRows.map(item)}</List.Section>
      <List.Section title="Models">{modelRows.map(item)}</List.Section>
    </List>
  );
}

function sourceIconFor(source: TokenSource): List.Item.Props["icon"] {
  return { source: sourceIcon(source), tintColor: Color.PrimaryText };
}

function combine(name: string, totals: Total[]): Total {
  return totals.reduce<Total>(
    (sum, total) => ({
      name,
      counts: addCounts(sum.counts, total.counts),
      total: sum.total + total.total,
      cost: sum.cost + total.cost,
      unpriced: sum.unpriced || total.unpriced,
    }),
    { name, counts: NO_TOKENS, total: 0, cost: 0, unpriced: false },
  );
}
