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
import { describeUsage, type UsageView } from "../display";
import { useUsage } from "../use-usage";

type Style = Preferences.Widgets.AiUsage["style"];

export default function AIUsageWidget() {
  const [{ style, amount, limits }] = useState(() => getPreferenceValues<Preferences.Widgets.AiUsage>());
  const { entries, hasProviders, isLoading, now, refreshNow } = useUsage();

  const commonActions = (
    <>
      <Action
        title="Show All Limits"
        icon={Icon.List}
        onAction={() => launchCommand({ name: "ai-usage", type: LaunchType.UserInitiated })}
      />
      <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={refreshNow} />
      <Action title="Change Style and Providers" icon={Icon.Gear} onAction={openExtensionPreferences} />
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
      describeUsage(provider, snapshot, { now, amount, limits }),
    ),
    amount,
    isLoading,
    actions: <ActionPanel>{commonActions}</ActionPanel>,
    actionsFor,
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
    case "bars":
      return <LimitsCard showsBars {...props} />;
    case "list":
      return <LimitsCard showsBars={false} {...props} />;
    case "compact":
      return <CompactCard {...props} />;
    default:
      return <GaugesCard variant="ring" {...props} />;
  }
}
