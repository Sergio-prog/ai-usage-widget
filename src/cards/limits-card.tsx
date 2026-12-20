import { Color, Widget } from "@raycast/api";
import { textBar } from "../bar";
import { limitIcon, noticeAccessory } from "../visuals";
import { rotate } from "../rotate";
import type { LimitView, UsageView } from "../display";
import type { CardProps } from "./card";

type LimitsCardProps = CardProps & { showsBars: boolean };

export function LimitsCard({
  showsBars,
  usage,
  amount,
  offset,
  emptyState,
  actionsFor,
  colorFor,
  ...card
}: LimitsCardProps) {
  const items = usage.flatMap((view) => {
    const { provider } = view;
    const providerIcon = { source: provider.icon, tintColor: Color.PrimaryText };
    const actions = actionsFor(view);
    if (view.limits.length === 0) {
      return (
        <Widget.List.Item
          key={provider.id}
          id={provider.id}
          icon={providerIcon}
          title={provider.name}
          subtitle={view.status}
          accessories={noticeAccessory(view)}
          actions={actions}
        />
      );
    }
    return view.limits.map((limit) => {
      const color = colorFor(view, limit);
      return (
        <Widget.List.Item
          key={`${provider.id}-${limit.id}`}
          id={`${provider.id}-${limit.id}`}
          icon={{ value: showsBars ? providerIcon : limitIcon(limit, color), tooltip: view.summary }}
          title={showsBars ? limit.label : `${provider.name} ${limit.label}`}
          subtitle={limit.caption}
          accessories={
            showsBars ? barAccessories(view, limit, color) : percentAccessories(view, limit, amount)
          }
          actions={actions}
        />
      );
    });
  });
  return (
    <Widget.List layout="rows" {...card}>
      {emptyState}
      {rotate(items, offset)}
    </Widget.List>
  );
}

function barAccessories(view: UsageView, limit: LimitView, color: string): Widget.Accessory[] {
  return [
    {
      text: { value: textBar(limit.fraction), color: view.notice ? Color.SecondaryText : color },
      tooltip: limit.tooltip,
    },
    { text: limit.percent ?? "–", tooltip: limit.tooltip },
  ];
}

function percentAccessories(view: UsageView, limit: LimitView, amount: string): Widget.Accessory[] {
  const text = limit.percent ? `${limit.percent} ${amount}` : "–";
  return [...noticeAccessory(view), { text, tooltip: limit.tooltip }];
}
