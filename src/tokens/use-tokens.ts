import { environment, getPreferenceValues, LaunchType } from "@raycast/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { nextRefresh, refreshInterval } from "../refresh";
import type { SourceRoot } from "./find-logs";
import { countTokens, currentLogs, loadTotals, sourceRoots, type Totals } from "./scan";

type Counted = { totals?: Totals; isCurrent: boolean; checkedAt: number; nextCheckAt: number };

export function useTokens() {
  const [preferences] = useState(() => getPreferenceValues<Preferences>());
  const [roots] = useState(() => sourceRoots(preferences));
  const interval = refreshInterval(preferences);
  const [counted, setCounted] = useState(() => check(roots, interval, opensFresh()));
  const [isCounting, setIsCounting] = useState(false);
  const counting = useRef(false);

  const count = useCallback(async () => {
    if (counting.current) return;
    counting.current = true;
    setIsCounting(true);
    try {
      const totals = await countTokens(roots);
      const checkedAt = Date.now();
      setCounted({ totals, isCurrent: true, checkedAt, nextCheckAt: nextCheck(checkedAt, interval) });
    } finally {
      counting.current = false;
      setIsCounting(false);
    }
  }, [roots, interval]);

  useEffect(() => {
    if (!counted.isCurrent) {
      void count();
      return;
    }
    const wait = counted.nextCheckAt - Date.now();
    const timer = setTimeout(() => setCounted(check(roots, interval, false)), Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [counted, roots, interval, count]);

  return {
    entries: counted.totals?.entries ?? [],
    isLoading: isCounting || !counted.isCurrent,
    now: counted.checkedAt,
    hasSources: roots.length > 0,
    rescan: () => setCounted(check(roots, interval, true)),
  };
}

function check(roots: SourceRoot[], interval: number, force: boolean): Counted {
  const checkedAt = Date.now();
  const totals = loadTotals(roots);
  const recountAt = totals ? nextCheck(totals.countedAt, interval) : 0;
  if (!force && checkedAt < recountAt) return { totals, isCurrent: true, checkedAt, nextCheckAt: recountAt };
  const isCurrent = totals?.fingerprint === currentLogs(roots).fingerprint;
  return { totals, isCurrent, checkedAt, nextCheckAt: nextCheck(checkedAt, interval) };
}

function opensFresh(): boolean {
  return environment.launchType === LaunchType.UserInitiated;
}

function nextCheck(lastCheck: number, interval: number): number {
  const day = new Date(lastCheck);
  const nextDay = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
  return Math.min(nextRefresh(lastCheck, interval), nextDay);
}
