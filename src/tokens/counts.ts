export type TokenCounts = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  cacheWriteLong: number;
};

export const NO_TOKENS: TokenCounts = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cacheWriteLong: 0 };

export function addCounts(a: TokenCounts, b: TokenCounts): TokenCounts {
  return {
    input: a.input + b.input,
    output: a.output + b.output,
    cacheRead: a.cacheRead + b.cacheRead,
    cacheWrite: a.cacheWrite + b.cacheWrite,
    cacheWriteLong: a.cacheWriteLong + b.cacheWriteLong,
  };
}

export function totalTokens({ input, output, cacheRead, cacheWrite }: TokenCounts): number {
  return input + output + cacheRead + cacheWrite;
}

export function formatTokens(tokens: number): string {
  const units: [number, string][] = [
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  for (const [size, unit] of units) {
    if (tokens >= size)
      return `${(tokens / size).toFixed(tokens >= size * 100 ? 0 : 1).replace(/\.0$/, "")}${unit}`;
  }
  return String(Math.round(tokens));
}

export function describeCounts(counts: TokenCounts): string {
  return [
    `${formatTokens(counts.input)} in`,
    `${formatTokens(counts.output)} out`,
    `${formatTokens(counts.cacheRead)} cache read`,
    `${formatTokens(counts.cacheWrite)} cache write`,
  ].join(" · ");
}
