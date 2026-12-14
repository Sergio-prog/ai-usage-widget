import { Color, Widget } from "@raycast/api";
import { textBar } from "../bar";
import { limitIcon, noticeAccessory } from "../visuals";
import { SEVERITY_COLORS } from "../colors";
import type { LimitView, UsageView } from "../display";
import type { CardProps } from "./card";

type LimitsCardProps = CardProps & { showsBars: boolean };

export function LimitsCard({ showsBars, usage, amount, emptyState, actionsFor, ...card }: LimitsCardProps) {
  return (
    <Widget.List layout="rows" {...card}>
      {emptyState}
      {usage.flatMap((view) => {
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
        return view.limits.map((limit) => (
          <Widget.List.Item
            key={`${provider.id}-${limit.id}`}
            id={`${provider.id}-${limit.id}`}
            icon={{ value: showsBars ? providerIcon : limitIcon(limit), tooltip: view.summary }}
            title={showsBars ? limit.label : `${provider.name} ${limit.label}`}
            subtitle={limit.reset}
            accessories={showsBars ? barAccessories(view, limit) : percentAccessories(view, limit, amount)}
            actions={actions}
          />
        ));
      })}
    </Widget.List>
  );
}

function barAccessories(view: UsageView, limit: LimitView): Widget.Accessory[] {
  const color = view.notice ? Color.SecondaryText : SEVERITY_COLORS[limit.severity];
  return [
    { text: { value: textBar(limit.fraction), color }, tooltip: limit.tooltip },
    { text: limit.percent ?? "–", tooltip: limit.tooltip },
  ];
}

function percentAccessories(view: UsageView, limit: LimitView, amount: string): Widget.Accessory[] {
  const text = limit.percent ? `${limit.percent} ${amount}` : "–";
  return [...noticeAccessory(view), { text, tooltip: limit.tooltip }];
}
