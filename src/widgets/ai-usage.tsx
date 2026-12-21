import {
  Action,
  ActionPanel,
  Icon,
  LaunchType,
  Widget,
  getPreferenceValues,
  launchCommand,
  openExtensionPreferences,
} from "@raycast/api";
import { useState } from "react";
import type { CardProps } from "../cards/card";
import { CompactCard } from "../cards/compact-card";
import { GaugesCard } from "../cards/gauges-card";
import { LimitsCard } from "../cards/limits-card";
import { StatsCard } from "../cards/stats-card";
import { TilesCard } from "../cards/tiles-card";
import { limitColor } from "../colors";
import { describeUsage, type UsageView } from "../display";
import { useRotation } from "../use-rotation";
import { useUsage } from "../use-usage";

type Style = Preferences.Widgets.AiUsage["style"];

export default function AIUsageWidget() {
  const [{ style, amount, limits, rotation, colors, caption, pace }] = useState(() =>
    getPreferenceValues<Preferences.Widgets.AiUsage>(),
  );
  const { entries, hasProviders, interval, isLoading, now, refreshNow } = useUsage();
  const offset = useRotation(Number(rotation));

  const commonActions = (
    <>
      <Action
        title="Show All Limits"
        icon={Icon.List}
        onAction={() => launchCommand({ name: "ai-usage", type: LaunchType.UserInitiated })}
      />
      <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={refreshNow} />
      <Action
        title="Providers and Colors"
        icon={Icon.Gear}
        shortcut={{ modifiers: ["cmd", "shift"], key: "," }}
        onAction={openExtensionPreferences}
      />
    </>
  );
  const actionsFor = ({ provider, summary }: UsageView) => (
    <ActionPanel>
      {commonActions}
      <Action.OpenInBrowser title={`Open ${provider.name} Usage Page`} url={provider.usageUrl} />
      <Action.CopyToClipboard title="Copy Limits" content={summary} />
    </ActionPanel>
  );

  return renderCard(style, {
    usage: entries.map(({ provider, snapshot }) =>
      describeUsage(provider, snapshot, { now, interval, amount, limits, caption, pace }),
    ),
    amount,
    offset,
    isLoading,
    actions: <ActionPanel>{commonActions}</ActionPanel>,
    actionsFor,
    colorFor: (view, limit) => limitColor(colors, view.provider, limit),
    emptyState: (
      <Widget.EmptyState
        title={hasProviders ? "No usage yet" : "No providers selected"}
        subtitle={hasProviders ? undefined : "Choose them in the extension settings"}
      />
    ),
  });
}

function renderCard(style: Style, props: CardProps) {
  switch (style) {
    case "dials":
      return <GaugesCard variant="dial" {...props} />;
    case "activity":
      return <StatsCard {...props} />;
    case "bars":
      return <LimitsCard showsBars {...props} />;
    case "list":
      return <LimitsCard showsBars={false} {...props} />;
    case "tiles":
      return <TilesCard {...props} />;
    case "compact":
      return <CompactCard {...props} />;
    default:
      return <GaugesCard variant="ring" {...props} />;
  }
}
