import {
  Icon,
  LaunchType,
  MenuBarExtra,
  getPreferenceValues,
  launchCommand,
  open,
  openExtensionPreferences,
} from "@raycast/api";
import { useMemo, useState } from "react";
import { limitColor } from "./colors";
import { describeUsage, type LimitSelection, type LimitView, type UsageView } from "./display";
import { formatTokens } from "./tokens/counts";
import { describeCost } from "./tokens/prices";
import { periodDays, summarize, totalCost } from "./tokens/summary";
import { usePrices } from "./tokens/use-prices";
import { useTokens } from "./tokens/use-tokens";
import { useUsage } from "./use-usage";
import { limitIcon } from "./visuals";

export default function MenuBarCommand() {
  const [{ amount, colors, title, prices: showsPrices }] = useState(() =>
    getPreferenceValues<Preferences.MenuBar>(),
  );
  const { entries, isLoading, now, refreshNow } = useUsage();
  const tokens = useTokens();
  const models = useMemo(() => [...new Set(tokens.entries.map(({ model }) => model))], [tokens.entries]);
  const prices = usePrices(models, showsPrices);
  const today = summarize(tokens.entries, periodDays("today", tokens.now), showsPrices ? prices : {});
  const todayTokens = today.reduce((sum, { total }) => sum + total.total, 0);
  const describe = (limits: LimitSelection) =>
    entries.map(({ provider, snapshot }) => describeUsage(provider, snapshot, { now, amount, limits }));
  const views = describe("every");
  const fullest = describe("fullest").flatMap((view) =>
    view.limits.slice(0, 1).map((limit) => ({ view, limit })),
  );
  const top = fullest[0];
  const colorFor = (view: UsageView, limit: LimitView) => limitColor(colors, view.provider, limit);

  return (
    <MenuBarExtra
      isLoading={isLoading || tokens.isLoading}
      icon={top ? limitIcon(top.limit, colorFor(top.view, top.limit)) : "icon.png"}
      title={menuTitle(
        title,
        fullest.map(({ limit }) => limit),
      )}
      tooltip={views.map(({ summary }) => summary).join("\n\n") || "AI Usage"}
    >
      {views.map((view) => (
        <MenuBarExtra.Section
          key={view.provider.id}
          title={[view.provider.name, view.plan, view.status ?? view.notice].filter(Boolean).join(" · ")}
        >
          {view.limits.map((limit) => (
            <MenuBarExtra.Item
              key={limit.id}
              icon={limitIcon(limit, colorFor(view, limit))}
              title={`${limit.name}  ${limit.percent ? `${limit.percent} ${amount}` : "new reading pending"}`}
              subtitle={limit.reset && limit.reset !== "reset" ? `  resets in ${limit.reset}` : undefined}
              tooltip={limit.tooltip}
              onAction={() => open(view.provider.usageUrl)}
            />
          ))}
        </MenuBarExtra.Section>
      ))}
      <MenuBarExtra.Section>
        <MenuBarExtra.Item
          title="Show All Limits"
          icon={Icon.List}
          onAction={() => launchCommand({ name: "ai-usage", type: LaunchType.UserInitiated })}
        />
        <MenuBarExtra.Item
          title={todayTokens > 0 ? `Today  ${formatTokens(todayTokens)} tokens` : "Show Token Usage"}
          subtitle={todayTokens > 0 ? describeCost(totalCost(today.map(({ total }) => total))) : undefined}
          tooltip="Tokens Claude Code and Codex used today, and what they would cost at API prices"
          icon={Icon.BarChart}
          onAction={() => launchCommand({ name: "token-usage", type: LaunchType.UserInitiated })}
        />
        <MenuBarExtra.Item
          title="Refresh"
          icon={Icon.ArrowClockwise}
          shortcut={{ modifiers: ["cmd"], key: "r" }}
          onAction={refreshNow}
        />
        <MenuBarExtra.Item
          title="Settings…"
          icon={Icon.Gear}
          shortcut={{ modifiers: ["cmd"], key: "," }}
          onAction={openExtensionPreferences}
        />
      </MenuBarExtra.Section>
    </MenuBarExtra>
  );
}

function menuTitle(style: Preferences.MenuBar["title"], limits: LimitView[]): string | undefined {
  const percents = limits.flatMap(({ percent }) => percent ?? []);
  if (style === "icon" || percents.length === 0) return undefined;
  return style === "each" ? percents.join(" · ") : percents[0];
}
