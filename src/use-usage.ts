import { getPreferenceValues } from "@raycast/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { PROVIDERS, type Provider } from "./providers";
import { canForce, isDue, refresh, refreshInterval } from "./refresh";
import { loadSnapshot, saveSnapshot } from "./store";
import { byMostConsumed, MINUTE, type ProviderId, type Snapshot } from "./usage";

export type UsageEntry = { provider: Provider; snapshot: Snapshot };

type Snapshots = Map<ProviderId, Snapshot | undefined>;

export function useUsage() {
  const [preferences] = useState(() => getPreferenceValues<Preferences>());
  const [providers] = useState(() => PROVIDERS.filter(({ id }) => preferences[id]));
  const interval = refreshInterval(preferences);
  const [snapshots, setSnapshots] = useState(() => loadSnapshots(providers));
  const [now, setNow] = useState(Date.now);
  const [isLoading, setIsLoading] = useState(() => hasDue(snapshots, now, interval));
  const running = useRef<AbortController | undefined>(undefined);

  const update = useCallback(
    async (force: boolean) => {
      if (running.current) return;
      const startedAt = Date.now();
      const saved = loadSnapshots(providers);
      const due = providers.filter(({ id }) =>
        force ? canForce(saved.get(id), startedAt) : isDue(saved.get(id), startedAt, interval),
      );
      if (due.length > 0) {
        const controller = new AbortController();
        running.current = controller;
        setIsLoading(true);
        await Promise.all(
          due.map(async (provider) => {
            const snapshot = await refresh(provider, saved.get(provider.id), {
              signal: controller.signal,
              now: startedAt,
              interval,
              force,
              claudeLive: preferences.claudeLive,
            });
            if (controller.signal.aborted) return;
            saveSnapshot(provider.id, snapshot);
            saved.set(provider.id, snapshot);
          }),
        );
        if (controller.signal.aborted) return;
        running.current = undefined;
      }
      setSnapshots(saved);
      setNow(Date.now());
      setIsLoading(false);
    },
    [preferences, providers, interval],
  );

  useEffect(() => {
    if (hasDue(snapshots, now, interval)) {
      void update(false);
      return;
    }
    const timer = setTimeout(() => void update(false), MINUTE - (Date.now() % MINUTE));
    return () => clearTimeout(timer);
  }, [snapshots, now, interval, update]);

  useEffect(
    () => () => {
      running.current?.abort();
      running.current = undefined;
    },
    [],
  );

  return {
    entries: byMostConsumed(toEntries(providers, snapshots), now),
    hasProviders: providers.length > 0,
    interval,
    isLoading,
    now,
    refreshNow: () => update(true),
  };
}

function loadSnapshots(providers: Provider[]): Snapshots {
  return new Map(providers.map(({ id }) => [id, loadSnapshot(id)]));
}

function hasDue(snapshots: Snapshots, now: number, interval: number): boolean {
  return [...snapshots.values()].some((snapshot) => isDue(snapshot, now, interval));
}

function toEntries(providers: Provider[], snapshots: Snapshots): UsageEntry[] {
  return providers.flatMap((provider) => {
    const snapshot = snapshots.get(provider.id);
    return snapshot ? [{ provider, snapshot }] : [];
  });
}
