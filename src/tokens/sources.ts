import { PROVIDERS } from "../providers";
import type { TokenSource } from "./ledger";

function providerOf(source: TokenSource) {
  return PROVIDERS.find(({ id }) => id === source);
}

export function sourceName(source: TokenSource): string {
  return providerOf(source)?.name ?? source;
}

export function sourceIcon(source: TokenSource): string {
  return providerOf(source)?.icon ?? "icon.png";
}

export function sourceColor(source: TokenSource): string {
  return providerOf(source)?.color ?? "#888888";
}
