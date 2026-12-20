import { List } from "@raycast/api";
import { formatPercent } from "./format";
import { formatTokens } from "./tokens/counts";
import { describeCost } from "./tokens/prices";
import type { Total } from "./tokens/summary";

const { Label } = List.Item.Detail.Metadata;

export function TokenLabels({
  total,
  cost = true,
  types = true,
  cacheRate = true,
}: {
  total: Total;
  cost?: boolean;
  types?: boolean;
  cacheRate?: boolean;
}) {
  const { counts } = total;
  const cacheBase = counts.input + counts.cacheRead + counts.cacheWrite;
  const price = cost ? describeCost(total) : undefined;
  return (
    <>
      <Label title="Tokens" text={formatTokens(total.total)} />
      {price ? <Label title="At API prices" text={price} /> : null}
      {types ? (
        <>
          <Label title="Input" text={formatTokens(counts.input)} />
          <Label title="Output" text={formatTokens(counts.output)} />
          <Label title="Cache read" text={formatTokens(counts.cacheRead)} />
          <Label title="Cache write" text={formatTokens(counts.cacheWrite)} />
        </>
      ) : null}
      {cacheRate && cacheBase > 0 ? (
        <Label title="Cache hit rate" text={formatPercent((counts.cacheRead / cacheBase) * 100)} />
      ) : null}
    </>
  );
}
