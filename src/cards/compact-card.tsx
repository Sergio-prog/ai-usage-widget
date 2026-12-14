import { Color, Widget } from "@raycast/api";
import { limitIcon, noticeAccessory } from "../visuals";
import type { CardProps } from "./card";

export function CompactCard({ usage, amount: _, emptyState, actionsFor, ...card }: CardProps) {
  return (
    <Widget.List layout="rows" {...card}>
      {emptyState}
      {usage.map((view) => (
        <Widget.List.Item
          key={view.provider.id}
          id={view.provider.id}
          icon={{
            value: { source: view.provider.icon, tintColor: Color.PrimaryText },
            tooltip: view.summary,
          }}
          title={view.provider.name}
          subtitle={view.status ?? view.nextReset}
          accessories={[
            ...noticeAccessory(view),
            ...view.limits.map((limit) => ({
              icon: limitIcon(limit),
              text: `${limit.label} ${limit.percent ?? "–"}`,
              tooltip: limit.tooltip,
            })),
          ]}
          actions={actionsFor(view)}
        />
      ))}
    </Widget.List>
  );
}
