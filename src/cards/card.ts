import type { ReactNode } from "react";
import type { UsageView } from "../display";
import type { Amount } from "../format";

export type CardProps = {
  usage: UsageView[];
  amount: Amount;
  isLoading: boolean;
  actions: ReactNode;
  emptyState: ReactNode;
  actionsFor: (view: UsageView) => ReactNode;
};
