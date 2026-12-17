import {
  Action,
  ActionPanel,
  Icon,
  LaunchType,
  Widget,
  getPreferenceValues,
  launchCommand,
} from "@raycast/api";
import { useMemo, useState } from "react";
import { formatTokens } from "../tokens/counts";
import { describeCost } from "../tokens/prices";
import { sourceColor, sourceName } from "../tokens/sources";
import { periodDays, summarize } from "../tokens/summary";
import { usePrices } from "../tokens/use-prices";
import { useTokens } from "../tokens/use-tokens";

export default function TokenTrendWidget() {
  const [{ days: period }] = useState(() => getPreferenceValues<Preferences.Widgets.TokenTrend>());
  const { entries, isLoading, now, hasSources, rescan } = useTokens();
  const models = useMemo(() => [...new Set(entries.map(({ model }) => model))], [entries]);
  const prices = usePrices(models, false);
  const summaries = summarize(entries, periodDays(period, now), prices);

  const actions = (
    <ActionPanel>
      <Action
        title="Show Token Usage"
        icon={Icon.BarChart}
        onAction={() => launchCommand({ name: "token-usage", type: LaunchType.UserInitiated })}
      />
      <Action title="Rescan Logs" icon={Icon.ArrowClockwise} onAction={rescan} />
    </ActionPanel>
  );

  return (
    <Widget.Charts isLoading={isLoading} actions={actions}>
      <Widget.EmptyState
        title={hasSources ? "No tokens yet" : "No providers selected"}
        subtitle={
          hasSources ? "Use Claude Code or Codex and check back" : "Choose them in the extension settings"
        }
      />
      {summaries.map(({ source, total, days }) => {
        const today = days.at(-1)?.total ?? 0;
        return (
          <Widget.Charts.Item
            key={source}
            id={source}
            title={sourceName(source)}
            accessories={[
              { text: `${formatTokens(today)} today`, tooltip: "Tokens used today, cache included" },
              {
                text: describeCost(total) ?? formatTokens(total.total),
                tooltip: [
                  `${formatTokens(total.total)} tokens over the last ${days.length} days`,
                  describeCost(total) && `${describeCost(total)} at API prices`,
                ]
                  .filter(Boolean)
                  .join("\n"),
              },
            ]}
            color={sourceColor(source)}
            points={days.map(({ total: tokens }) => tokens)}
            min={0}
            actions={actions}
          />
        );
      })}
    </Widget.Charts>
  );
}
