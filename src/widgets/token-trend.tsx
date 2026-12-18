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
import { periodDays, summarize, type Total } from "../tokens/summary";
import { usePrices } from "../tokens/use-prices";
import { useTokens } from "../tokens/use-tokens";

export default function TokenTrendWidget() {
  const [{ days: period, cacheReads, prices: showsPrices }] = useState(() =>
    getPreferenceValues<Preferences.Widgets.TokenTrend>(),
  );
  const counted = ({ total, counts }: Total) => (cacheReads ? total : total - counts.cacheRead);
  const kind = cacheReads ? "Tokens, cache reads included" : "Tokens without cache reads";
  const { entries, isLoading, now, hasSources, rescan } = useTokens();
  const models = useMemo(() => [...new Set(entries.map(({ model }) => model))], [entries]);
  const prices = usePrices(models, showsPrices);
  const summaries = summarize(entries, periodDays(period, now), showsPrices ? prices : {});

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
        const today = days.at(-1);
        return (
          <Widget.Charts.Item
            key={source}
            id={source}
            title={sourceName(source)}
            accessories={[
              { text: `${formatTokens(today ? counted(today) : 0)} today`, tooltip: `${kind}, today` },
              {
                text: describeCost(total) ?? formatTokens(counted(total)),
                tooltip: [
                  `${kind}: ${formatTokens(counted(total))} over the last ${days.length} days`,
                  describeCost(total) && `${describeCost(total)} at API prices`,
                ]
                  .filter(Boolean)
                  .join("\n"),
              },
            ]}
            color={sourceColor(source)}
            points={days.map(counted)}
            min={0}
            actions={actions}
          />
        );
      })}
    </Widget.Charts>
  );
}
