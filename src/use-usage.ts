import { environment, getPreferenceValues, LaunchType } from "@raycast/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { PROVIDERS, type Provider } from "./providers";
import { canForce, isDue, quietInterval, refresh, refreshInterval } from "./refresh";
import { loadSnapshot, saveSnapshot } from "./store";
import { currentLogs, sourceRoots } from "./tokens/scan";
import { byMostConsumed, MINUTE, type ProviderId, type Snapshot } from "./usage";

export type UsageEntry = { provider: Provider; snapshot: Snapshot };

type Snapshots = Map<ProviderId, Snapshot | undefined>;

export function useUsage() {
  const [preferences] = useState(() => getPreferenceValues<Preferences>());
  const [providers] = useState(() => PROVIDERS.filter(({ id }) => preferences[id]));
  const interval = refreshInterval(preferences);
  const [snapshots, setSnapshots] = useState(() => loadSnapshots(providers));
  const [now, setNow] = useState(Date.now);
  const isProviderDue = useCallback(
    (id: ProviderId, snapshot: Snapshot | undefined, at: number) => {
      if (!isDue(snapshot, at, interval)) return false;
      return (
        !runsUnseen() || isDue(snapshot, at, quietInterval(snapshot, activeAt(id, preferences), interval))
      );
    },
    [preferences, interval],
  );
  const [isLoading, setIsLoading] = useState(() => hasDue(snapshots, now, isProviderDue));
  const running = useRef<AbortController | undefined>(undefined);

  const update = useCallback(
    async (force: boolean) => {
      if (running.current) return;
      const startedAt = Date.now();
      const saved = loadSnapshots(providers);
      const due = providers.filter(({ id }) =>
        force ? canForce(saved.get(id), startedAt) : isProviderDue(id, saved.get(id), startedAt),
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
    [preferences, providers, interval, isProviderDue],
  );

  useEffect(() => {
    if (hasDue(snapshots, now, isProviderDue)) {
      void update(false);
      return;
    }
    const timer = setTimeout(() => void update(false), MINUTE - (Date.now() % MINUTE));
    return () => clearTimeout(timer);
  }, [snapshots, now, isProviderDue, update]);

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

function hasDue(
  snapshots: Snapshots,
  now: number,
  isProviderDue: (id: ProviderId, snapshot: Snapshot | undefined, at: number) => boolean,
): boolean {
  return [...snapshots].some(([id, snapshot]) => isProviderDue(id, snapshot, now));
}

function runsUnseen(): boolean {
  return environment.commandMode === "menu-bar" && environment.launchType === LaunchType.Background;
}

function activeAt(id: ProviderId, preferences: Preferences): number | undefined {
  if (id !== "claude" && id !== "codex") return undefined;
  return currentLogs(sourceRoots(preferences)).activeAt[id];
}

function toEntries(providers: Provider[], snapshots: Snapshots): UsageEntry[] {
  return providers.flatMap((provider) => {
    const snapshot = snapshots.get(provider.id);
    return snapshot ? [{ provider, snapshot }] : [];
  });
}
