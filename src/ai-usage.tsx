import {
  Action,
  ActionPanel,
  Icon,
  LaunchType,
  List,
  environment,
  getPreferenceValues,
  launchCommand,
  openExtensionPreferences,
} from "@raycast/api";
import { useCachedState } from "@raycast/utils";
import { useMemo, useState } from "react";
import { limitBar, markdownImage, type Theme } from "./charts";
import { limitColor } from "./colors";
import { describeUsage, type UsageView } from "./display";
import { formatAge } from "./format";
import { openReport } from "./open-report";
import { TokenLabels } from "./token-details";
import { periodDays, summarize, type Period, type SourceSummary } from "./tokens/summary";
import { usePrices } from "./tokens/use-prices";
import { useTokens } from "./tokens/use-tokens";
import { chartMarkdown } from "./usage-chart";
import { useUsage } from "./use-usage";
import { limitIcon } from "./visuals";

type Settings = Preferences.AiUsage;

const PERIODS: { value: Period; title: string }[] = [
  { value: "today", title: "Today" },
  { value: "week", title: "Last 7 Days" },
  { value: "month", title: "Last 30 Days" },
];

export default function AIUsageCommand() {
  const [settings] = useState(() => getPreferenceValues<Settings>());
  const [period, setPeriod] = useCachedState<Period>("usage-period", "week");
  const usage = useUsage();
  const tokens = useTokens();
  const models = useMemo(() => [...new Set(tokens.entries.map(({ model }) => model))], [tokens.entries]);
  const prices = usePrices(models, settings.prices);
  const days = periodDays(period, tokens.now);
  const shownPrices = settings.prices ? prices : {};
  const summaries = summarize(tokens.entries, days, shownPrices);
  const theme: Theme = environment.appearance === "light" ? "light" : "dark";

  const views = usage.entries.map(({ provider, snapshot }) =>
    describeUsage(provider, snapshot, {
      now: usage.now,
      amount: settings.amount,
      limits: "every",
      pace: settings.pace,
    }),
  );

  return (
    <List
      isLoading={usage.isLoading || tokens.isLoading}
      isShowingDetail={views.length > 0}
      searchBarPlaceholder="Filter providers"
      searchBarAccessory={
        <List.Dropdown tooltip="Period" value={period} onChange={(value) => setPeriod(value as Period)}>
          {PERIODS.map(({ value, title }) => (
            <List.Dropdown.Item key={value} value={value} title={title} />
          ))}
        </List.Dropdown>
      }
    >
      <List.EmptyView title="No usage to show" description="Choose providers in the extension settings." />
      {views.map((view) => {
        const fullest = view.limits.find(({ fraction }) => fraction !== undefined);
        const summary = summaries.find(({ source }) => source === view.provider.id);
        return (
          <List.Item
            key={view.provider.id}
            icon={{ source: view.provider.icon, tintColor: { light: "#1C1C1E", dark: "#F2F2F7" } }}
            title={view.provider.name}
            subtitle={view.plan}
            accessories={
              fullest
                ? [
                    {
                      icon: limitIcon(fullest, limitColor(settings.colors, view.provider, fullest)),
                      text: fullest.percent,
                    },
                  ]
                : [{ text: view.status }]
            }
            detail={
              <List.Item.Detail
                markdown={detailMarkdown(view, summary, days, period, settings, theme)}
                metadata={detailMetadata(view, summary, settings, usage.entries, usage.now)}
              />
            }
            actions={
              <ActionPanel>
                <Action.OpenInBrowser
                  title={`Open ${view.provider.name} Usage Page`}
                  url={view.provider.usageUrl}
                />
                <Action
                  title="Refresh"
                  icon={Icon.ArrowClockwise}
                  shortcut={{ modifiers: ["cmd"], key: "r" }}
                  onAction={() => {
                    void usage.refreshNow();
                    void tokens.rescan();
                  }}
                />
                <Action
                  title="Open Interactive Chart"
                  icon={Icon.LineChart}
                  shortcut={{ modifiers: ["cmd"], key: "o" }}
                  onAction={() =>
                    openReport(tokens.entries, shownPrices, {
                      now: tokens.now,
                      period,
                      focus: summary?.source,
                    })
                  }
                />
                <Action
                  title="Show Token Usage"
                  icon={Icon.BarChart}
                  shortcut={{ modifiers: ["cmd"], key: "t" }}
                  onAction={() => launchCommand({ name: "token-usage", type: LaunchType.UserInitiated })}
                />
                <Action
                  title="Providers and Colors"
                  icon={Icon.Gear}
                  shortcut={{ modifiers: ["cmd", "shift"], key: "," }}
                  onAction={openExtensionPreferences}
                />
              </ActionPanel>
            }
          />
        );
      })}
    </List>
  );
}

function detailMarkdown(
  view: UsageView,
  summary: SourceSummary | undefined,
  days: string[],
  period: Period,
  settings: Settings,
  theme: Theme,
): string {
  const title = `## ${[view.provider.name, view.plan].filter(Boolean).join(" · ")}`;
  const limits = view.limits.map((limit) => {
    const color = limitColor(settings.colors, view.provider, limit);
    const heading = `**${limit.name}** · ${limit.percent ? `${limit.percent} ${settings.amount}` : "new reading pending"}`;
    const marker =
      limit.pace && (settings.amount === "used" ? limit.pace.expected : 100 - limit.pace.expected) / 100;
    const notes = [capitalize(limit.resetDetail), limit.paceDetail].filter(Boolean).join(" · ");
    return [
      heading,
      markdownImage(limitBar(limit.fraction, color, marker || undefined, theme), limit.name),
      notes,
    ].join("\n\n");
  });
  const notice = view.notice ? [`> ${view.notice}`] : [];
  const chart =
    settings.chart === "none" || !summary ? [] : chartSection(view, summary, days, period, settings, theme);
  return [title, ...notice, ...limits, ...chart].join("\n\n");
}

function chartSection(
  view: UsageView,
  summary: SourceSummary,
  days: string[],
  period: Period,
  settings: Settings,
  theme: Theme,
): string[] {
  const heading = `### ${PERIODS.find(({ value }) => value === period)?.title ?? ""}`;
  if (period === "today") return [heading, "_Pick 7 or 30 days to see a chart._"];
  const metric = settings.chart === "none" ? "cost" : settings.chart;
  const group = { name: view.provider.name, color: view.provider.color, days: summary.days };
  return [heading, chartMarkdown(days, [group], metric, theme)];
}

function detailMetadata(
  view: UsageView,
  summary: SourceSummary | undefined,
  settings: Settings,
  entries: ReturnType<typeof useUsage>["entries"],
  now: number,
) {
  const takenAt = entries.find(({ provider }) => provider.id === view.provider.id)?.snapshot.reading?.takenAt;
  const topModel = summary?.models[0];
  return (
    <List.Item.Detail.Metadata>
      {takenAt ? <List.Item.Detail.Metadata.Label title="Updated" text={formatAge(takenAt, now)} /> : null}
      {view.status ? <List.Item.Detail.Metadata.Label title="Status" text={view.status} /> : null}
      {summary ? <List.Item.Detail.Metadata.Separator /> : null}
      {summary ? (
        <TokenLabels
          total={summary.total}
          cost={settings.showCost}
          types={settings.showTypes}
          cacheRate={settings.showCacheRate}
        />
      ) : null}
      {topModel ? <List.Item.Detail.Metadata.Label title="Top model" text={topModel.name} /> : null}
    </List.Item.Detail.Metadata>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
