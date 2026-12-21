import { formatPercent } from "./format";
import { formatTokens } from "./tokens/counts";
import { describeCost } from "./tokens/prices";
import type { Total } from "./tokens/summary";

export type TokenDetails = { cost?: boolean; types?: boolean; cacheRate?: boolean };

export function tokenMarkdown(
  total: Total,
  { cost = true, types = true, cacheRate = true }: TokenDetails = {},
): string {
  const { counts } = total;
  const cacheBase = counts.input + counts.cacheRead + counts.cacheWrite;
  const price = cost ? describeCost(total) : undefined;
  const headline = [
    `**${formatTokens(total.total)} tokens**`,
    price && `${price} at API prices`,
    cacheRate && cacheBase > 0 && `${formatPercent((counts.cacheRead / cacheBase) * 100)} cache hits`,
  ]
    .filter(Boolean)
    .join(" · ");
  if (!types) return headline;
  const cells = [counts.input, counts.output, counts.cacheRead, counts.cacheWrite].map(formatTokens);
  return [
    headline,
    [
      "| Input | Output | Cache read | Cache write |",
      "| ---: | ---: | ---: | ---: |",
      `| ${cells.join(" | ")} |`,
    ].join("\n"),
  ].join("\n\n");
}
