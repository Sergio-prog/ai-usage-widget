import { Cache } from "@raycast/api";
import type { ProviderId, Snapshot } from "./usage";

const cache = new Cache({ namespace: "usage-v1" });

export function loadSnapshot(id: ProviderId): Snapshot | undefined {
  const saved = cache.get(id);
  if (!saved) return undefined;
  try {
    return JSON.parse(saved) as Snapshot;
  } catch {
    return undefined;
  }
}

export function saveSnapshot(id: ProviderId, snapshot: Snapshot): void {
  cache.set(id, JSON.stringify(snapshot));
}
