import { Color, Widget } from "@raycast/api";
import { SEVERITY_COLORS } from "../colors";
import type { CardProps } from "./card";

type GaugesCardProps = CardProps & { variant: Widget.Gauges.Props["variant"] };

export function GaugesCard({ variant, usage, amount, emptyState, actionsFor, ...card }: GaugesCardProps) {
  const isDial = variant === "dial";
  return (
    <Widget.Gauges variant={variant} {...card}>
      {emptyState}
      {usage.flatMap((view) => {
        const { provider } = view;
        const icon = { source: provider.icon, tintColor: Color.PrimaryText };
        const actions = actionsFor(view);
        if (view.limits.length === 0) {
          return (
            <Widget.Gauges.Item
              key={provider.id}
              id={provider.id}
              title={provider.name}
              subtitle={view.status}
              icon={icon}
              tooltip={view.notice}
              actions={actions}
            />
          );
        }
        return view.limits.map((limit) => (
          <Widget.Gauges.Item
            key={`${provider.id}-${limit.id}`}
            id={`${provider.id}-${limit.id}`}
            title={`${provider.name} ${limit.label}`}
            subtitle={[limit.label, limit.reset].filter(Boolean).join(" · ")}
            value={limit.percent && (isDial ? limit.percent : `${limit.percent} ${amount}`)}
            fraction={limit.fraction}
            icon={icon}
            color={SEVERITY_COLORS[limit.severity]}
            isStale={view.notice !== undefined}
            tooltip={limit.tooltip}
            actions={actions}
          />
        ));
      })}
    </Widget.Gauges>
  );
}
