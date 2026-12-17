import type { ReactNode } from "react";
import type { LimitView, UsageView } from "../display";
import type { Amount } from "../format";

export type CardProps = {
  usage: UsageView[];
  amount: Amount;
  offset: number;
  isLoading: boolean;
  actions: ReactNode;
  emptyState: ReactNode;
  actionsFor: (view: UsageView) => ReactNode;
  colorFor: (view: UsageView, limit: LimitView) => string;
};
