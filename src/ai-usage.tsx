import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { getProgressIcon } from "@raycast/utils";
import { SEVERITY_COLORS } from "./colors";
import { describeRow } from "./display";
import { describeReset, formatPercent } from "./format";
import { hasReset, severity } from "./usage";
import { useUsage, type UsageEntry } from "./use-usage";

export default function AIUsageCommand() {
  const { entries, isLoading, now, refreshNow } = useUsage();
  return (
    <List isLoading={isLoading} searchBarPlaceholder="Filter limits">
      <List.EmptyView title="No usage to show" description="Choose providers in the extension settings." />
      {entries.map((entry) => (
        <ProviderSection key={entry.provider.id} entry={entry} now={now} onRefresh={refreshNow} />
      ))}
    </List>
  );
}

type SectionProps = { entry: UsageEntry; now: number; onRefresh: () => void };

function ProviderSection({ entry: { provider, snapshot }, now, onRefresh }: SectionProps) {
  const row = describeRow(provider.name, snapshot, now);
  const actions = (
    <ActionPanel>
      <Action.OpenInBrowser title={`Open ${provider.name} Usage Page`} url={provider.usageUrl} />
      <Action
        title="Refresh"
        icon={Icon.ArrowClockwise}
        shortcut={{ modifiers: ["cmd"], key: "r" }}
        onAction={onRefresh}
      />
      <Action.CopyToClipboard title="Copy Limits" content={row.summary} />
    </ActionPanel>
  );

  return (
    <List.Section title={provider.name} subtitle={snapshot.reading?.plan}>
      {snapshot.reading?.windows.map((window) => {
        const color = SEVERITY_COLORS[severity(window.usedPercent)] ?? Color.Green;
        const pending = hasReset(window, now);
        return (
          <List.Item
            key={window.id}
            icon={pending ? Icon.Circle : getProgressIcon(window.usedPercent / 100, color)}
            title={window.name}
            subtitle={describeReset(window, now)}
            keywords={[provider.name]}
            accessories={[
              { text: pending ? "New reading pending" : `${formatPercent(window.usedPercent)} used` },
            ]}
            actions={actions}
          />
        );
      })}
      {row.notice ? (
        <List.Item
          icon={{ source: Icon.ExclamationMark, tintColor: Color.Orange }}
          title={row.notice}
          keywords={[provider.name]}
          actions={actions}
        />
      ) : null}
    </List.Section>
  );
}
