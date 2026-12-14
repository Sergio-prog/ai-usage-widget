import { getPreferenceValues } from "@raycast/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { PROVIDERS, type Provider } from "./providers";
import { canForce, isDue, refresh } from "./refresh";
import { loadSnapshot, saveSnapshot } from "./store";
import { byMostConsumed, MINUTE, type Snapshot } from "./usage";

export type UsageEntry = { provider: Provider; snapshot: Snapshot };

export function useUsage() {
  const [preferences] = useState(() => getPreferenceValues<Preferences>());
  const [providers] = useState(() => PROVIDERS.filter(({ id }) => preferences[id]));
  const [entries, setEntries] = useState(() => loadEntries(providers));
  const [now, setNow] = useState(Date.now);
  const [isLoading, setIsLoading] = useState(() => dueProviders(providers, now).length > 0);
  const running = useRef<AbortController | undefined>(undefined);

  const update = useCallback(
    async (force: boolean) => {
      if (running.current) return;
      const startedAt = Date.now();
      const due = force
        ? providers.filter(({ id }) => canForce(loadSnapshot(id), startedAt))
        : dueProviders(providers, startedAt);
      if (due.length > 0) {
        const controller = new AbortController();
        running.current = controller;
        setIsLoading(true);
        await Promise.all(
          due.map(async (provider) => {
            const snapshot = await refresh(provider, loadSnapshot(provider.id), {
              signal: controller.signal,
              now: startedAt,
              force,
              claudeLive: preferences.claudeLive,
            });
            if (!controller.signal.aborted) saveSnapshot(provider.id, snapshot);
          }),
        );
        if (controller.signal.aborted) return;
        running.current = undefined;
      }
      setEntries(loadEntries(providers));
      setNow(Date.now());
      setIsLoading(false);
    },
    [preferences, providers],
  );

  useEffect(() => {
    void update(false);
    const timer = setInterval(() => void update(false), MINUTE);
    return () => {
      clearInterval(timer);
      running.current?.abort();
      running.current = undefined;
    };
  }, [update]);

  return {
    entries: byMostConsumed(entries, now),
    hasProviders: providers.length > 0,
    isLoading,
    now,
    refreshNow: () => update(true),
  };
}

function loadEntries(providers: Provider[]): UsageEntry[] {
  return providers.flatMap((provider) => {
    const snapshot = loadSnapshot(provider.id);
    return snapshot ? [{ provider, snapshot }] : [];
  });
}

function dueProviders(providers: Provider[], now: number): Provider[] {
  return providers.filter(({ id }) => isDue(loadSnapshot(id), now));
}
