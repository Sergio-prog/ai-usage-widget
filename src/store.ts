import { readState, writeState } from "./state";
import type { ProviderId, Snapshot } from "./usage";

export function loadSnapshot(id: ProviderId): Snapshot | undefined {
  return readState(`usage-${id}`);
}

export function saveSnapshot(id: ProviderId, snapshot: Snapshot): void {
  writeState(`usage-${id}`, snapshot);
}
