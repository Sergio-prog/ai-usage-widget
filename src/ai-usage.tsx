import { Action, ActionPanel, Color, Icon, List, getPreferenceValues } from "@raycast/api";
import { useState } from "react";
import { describeUsage } from "./display";
import type { Amount } from "./format";
import { limitIcon } from "./visuals";
import { useUsage, type UsageEntry } from "./use-usage";

export default function AIUsageCommand() {
  const [{ amount }] = useState(() => getPreferenceValues<Preferences.AiUsage>());
  const { entries, isLoading, now, refreshNow } = useUsage();
  return (
    <List isLoading={isLoading} searchBarPlaceholder="Filter limits">
      <List.EmptyView title="No usage to show" description="Choose providers in the extension settings." />
      {entries.map((entry) => (
        <ProviderSection
          key={entry.provider.id}
          entry={entry}
          now={now}
          amount={amount}
          onRefresh={refreshNow}
        />
      ))}
    </List>
  );
}

type SectionProps = { entry: UsageEntry; now: number; amount: Amount; onRefresh: () => void };

function ProviderSection({ entry: { provider, snapshot }, now, amount, onRefresh }: SectionProps) {
  const view = describeUsage(provider, snapshot, { now, amount, limits: "every" });
  const actions = (
    <ActionPanel>
      <Action.OpenInBrowser title={`Open ${provider.name} Usage Page`} url={provider.usageUrl} />
      <Action
        title="Refresh"
        icon={Icon.ArrowClockwise}
        shortcut={{ modifiers: ["cmd"], key: "r" }}
        onAction={onRefresh}
      />
      <Action.CopyToClipboard title="Copy Limits" content={view.summary} />
    </ActionPanel>
  );

  return (
    <List.Section title={provider.name} subtitle={snapshot.reading?.plan}>
      {view.limits.map((limit) => (
        <List.Item
          key={limit.id}
          icon={limitIcon(limit)}
          title={limit.name}
          subtitle={limit.resetDetail}
          keywords={[provider.name]}
          accessories={[{ text: limit.percent ? `${limit.percent} ${amount}` : "New reading pending" }]}
          actions={actions}
        />
      ))}
      {view.notice ? (
        <List.Item
          icon={{ source: Icon.ExclamationMark, tintColor: Color.Orange }}
          title={view.notice}
          keywords={[provider.name]}
          actions={actions}
        />
      ) : null}
    </List.Section>
  );
}
