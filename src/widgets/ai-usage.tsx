import { Action, ActionPanel, Color, Icon, LaunchType, Widget, launchCommand } from "@raycast/api";
import { SEVERITY_COLORS } from "../colors";
import { describeRow, type Row } from "../display";
import { useUsage } from "../use-usage";

export default function AIUsageWidget() {
  const { entries, hasProviders, isLoading, now, refreshNow } = useUsage();
  const commonActions = (
    <>
      <Action
        title="Show All Limits"
        icon={Icon.List}
        onAction={() => launchCommand({ name: "ai-usage", type: LaunchType.UserInitiated })}
      />
      <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={refreshNow} />
    </>
  );

  return (
    <Widget.List layout="rows" isLoading={isLoading} actions={<ActionPanel>{commonActions}</ActionPanel>}>
      <Widget.EmptyState
        title={hasProviders ? "No usage yet" : "No providers selected"}
        subtitle={hasProviders ? undefined : "Choose them in the extension settings"}
      />
      {entries.map(({ provider, snapshot }) => {
        const row = describeRow(provider.name, snapshot, now);
        return (
          <Widget.List.Item
            key={provider.id}
            id={provider.id}
            icon={{ value: { source: provider.icon, tintColor: Color.PrimaryText }, tooltip: row.summary }}
            title={provider.name}
            subtitle={row.subtitle}
            accessories={accessories(row)}
            actions={
              <ActionPanel>
                {commonActions}
                <Action.OpenInBrowser title={`Open ${provider.name} Usage Page`} url={provider.usageUrl} />
                <Action.CopyToClipboard title="Copy Limits" content={row.summary} />
              </ActionPanel>
            }
          />
        );
      })}
    </Widget.List>
  );
}

function accessories({ cells, notice }: Row): Widget.Accessory[] {
  const limits = cells.map((cell) => ({
    text: { value: cell.text, color: SEVERITY_COLORS[cell.severity] },
    tooltip: cell.tooltip,
  }));
  if (!notice) return limits;
  const icon = cells.length > 0 ? Icon.Clock : Icon.ExclamationMark;
  return [{ icon: { source: icon, tintColor: Color.SecondaryText }, tooltip: notice }, ...limits];
}
