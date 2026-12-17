import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { useCachedState } from "@raycast/utils";
import { textBar } from "./bar";
import { formatPercent } from "./format";
import { describeCounts, formatTokens } from "./tokens/counts";
import { sourceIcon, sourceName } from "./tokens/sources";
import { periodDays, summarize, type Period, type SourceSummary } from "./tokens/summary";
import { useTokens } from "./tokens/use-tokens";

const PERIODS: { value: Period; title: string }[] = [
  { value: "today", title: "Today" },
  { value: "week", title: "Last 7 Days" },
  { value: "month", title: "Last 30 Days" },
];

export default function TokenUsageCommand() {
  const [period, setPeriod] = useCachedState<Period>("token-period", "week");
  const { entries, isLoading, now, hasSources, rescan } = useTokens();
  const days = periodDays(period, now);
  const summaries = summarize(entries, days);
  const busiest = Math.max(1, ...days.map((_, index) => dayTotal(summaries, index)));

  const actions = (copy: string) => (
    <ActionPanel>
      <Action.CopyToClipboard title="Copy" content={copy} />
      <Action
        title="Rescan Logs"
        icon={Icon.ArrowClockwise}
        shortcut={{ modifiers: ["cmd"], key: "r" }}
        onAction={rescan}
      />
    </ActionPanel>
  );

  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder="Filter models and days"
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
      {summaries.map((summary) => (
        <List.Section
          key={summary.source}
          title={sourceName(summary.source)}
          subtitle={`${formatTokens(summary.total.total)} tokens`}
        >
          {summary.models.map((model) => (
            <List.Item
              key={model.name}
              icon={{ source: sourceIcon(summary.source), tintColor: Color.PrimaryText }}
              title={model.name}
              subtitle={describeCounts(model.counts)}
              accessories={[
                {
                  text: formatPercent((model.total / summary.total.total) * 100),
                  tooltip: "Share of tokens",
                },
                { text: formatTokens(model.total) },
              ]}
              actions={actions(`${model.name}: ${describeCounts(model.counts)}`)}
            />
          ))}
        </List.Section>
      ))}
      {period !== "today" && summaries.length > 0 ? (
        <List.Section title="By Day">
          {days
            .map((day, index) => ({ day, index, total: dayTotal(summaries, index) }))
            .reverse()
            .map(({ day, index, total }) => (
              <List.Item
                key={day}
                icon={Icon.Calendar}
                title={formatDay(day)}
                subtitle={textBar(total / busiest)}
                accessories={[
                  ...summaries.map((summary) => ({
                    text: `${sourceName(summary.source)} ${formatTokens(summary.days[index]?.total ?? 0)}`,
                  })),
                  { text: formatTokens(total) },
                ]}
                actions={actions(`${day}: ${formatTokens(total)} tokens`)}
              />
            ))}
        </List.Section>
      ) : null}
    </List>
  );
}

function dayTotal(summaries: SourceSummary[], index: number): number {
  return summaries.reduce((sum, summary) => sum + (summary.days[index]?.total ?? 0), 0);
}

function formatDay(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
