import { Widget } from "@raycast/api";
import { rotate } from "../rotate";
import type { CardProps } from "./card";

export function StatsCard({
  usage,
  amount: _,
  offset,
  emptyState,
  actionsFor,
  colorFor,
  ...card
}: CardProps) {
  const items = usage.flatMap((view) => {
    const { provider } = view;
    const actions = actionsFor(view);
    if (view.limits.length === 0) {
      return (
        <Widget.Stats.Item
          key={provider.id}
          id={provider.id}
          title={provider.name}
          value={view.status ?? "–"}
          tooltip={view.notice}
          actions={actions}
        />
      );
    }
    return view.limits.map((limit) => (
      <Widget.Stats.Item
        key={`${provider.id}-${limit.id}`}
        id={`${provider.id}-${limit.id}`}
        title={[`${provider.name} ${limit.label}`, limit.reset].filter(Boolean).join(" · ")}
        value={limit.percent ?? "–"}
        fraction={limit.fraction}
        color={colorFor(view, limit)}
        isStale={view.notice !== undefined}
        tooltip={limit.tooltip}
        actions={actions}
      />
    ));
  });
  return (
    <Widget.Stats {...card}>
      {emptyState}
      {rotate(items, offset)}
    </Widget.Stats>
  );
}
