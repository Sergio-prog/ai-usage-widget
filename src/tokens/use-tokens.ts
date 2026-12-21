import { Cache, environment, getPreferenceValues, LaunchType } from "@raycast/api";
import { homedir } from "node:os";
import { join } from "node:path";
import { useCallback, useEffect, useRef, useState } from "react";
import { nextRefresh, refreshInterval } from "../refresh";
import { findLogs, type Folders, type LogFile, type SourceRoot } from "./find-logs";
import { hasRead, ledgerEntries, loadLedger, saveLedger, updateLedger, type TokenEntry } from "./ledger";

const KEPT_DAYS = 31;
const DAY = 86_400_000;
const cache = new Cache({ namespace: "tokens-v1" });

type Totals = { scannedAt: number; sources: string; fingerprint?: string; entries: TokenEntry[] };

export function useTokens() {
  const [preferences] = useState(() => getPreferenceValues<Preferences>());
  const [roots] = useState(() => sourceRoots(preferences));
  const sources = roots.map(({ directory }) => directory).join("\n");
  const interval = refreshInterval(preferences);
  const [totals, setTotals] = useState(() => loadTotals(sources));
  const [isLoading, setIsLoading] = useState(() => opensFresh() || Date.now() >= scanDueAt(totals, interval));
  const scanning = useRef(false);

  const scan = useCallback(async () => {
    if (scanning.current) return;
    scanning.current = true;
    setIsLoading(true);
    try {
      const scanned = await scanLogs(roots, sources);
      setTotals(scanned);
    } finally {
      scanning.current = false;
      setIsLoading(false);
    }
  }, [roots, sources]);

  useEffect(() => {
    if (opensFresh()) void scan();
  }, [scan]);

  useEffect(() => {
    const timer = setTimeout(
      () => {
        const latest = loadTotals(sources);
        if (latest && Date.now() < scanDueAt(latest, interval)) setTotals(latest);
        else void scan();
      },
      Math.max(0, scanDueAt(totals, interval) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [totals, sources, interval, scan]);

  return {
    entries: totals?.entries ?? [],
    isLoading,
    now: totals?.scannedAt ?? Date.now(),
    hasSources: roots.length > 0,
    rescan: scan,
  };
}

async function scanLogs(roots: SourceRoot[], sources: string): Promise<Totals> {
  const scannedAt = Date.now();
  const since = scannedAt - KEPT_DAYS * DAY;
  const known = readCache<Folders>("folders") ?? {};
  const { logs, folders, fingerprint } = findLogs(roots, known, since);
  if (folders !== known) cache.set("folders", JSON.stringify(folders));
  const latest = loadTotals(sources);
  const totals =
    latest?.fingerprint === fingerprint
      ? { ...latest, scannedAt }
      : { scannedAt, sources, ...(await countTokens(logs, fingerprint, since)) };
  cache.set("totals", JSON.stringify(totals));
  return totals;
}

async function countTokens(logs: LogFile[], fingerprint: string, since: number) {
  const path = join(environment.supportPath, "tokens-v2.json");
  const ledger = await loadLedger(path);
  const updated = await updateLedger(ledger, logs, since);
  if (updated !== ledger) await saveLedger(path, updated).catch(() => undefined);
  return {
    fingerprint: hasRead(updated, logs) ? fingerprint : undefined,
    entries: ledgerEntries(updated),
  };
}

function opensFresh(): boolean {
  return environment.launchType === LaunchType.UserInitiated;
}

function scanDueAt(totals: Totals | undefined, interval: number): number {
  if (!totals) return 0;
  const scanned = new Date(totals.scannedAt);
  const nextDay = new Date(scanned.getFullYear(), scanned.getMonth(), scanned.getDate() + 1).getTime();
  return Math.min(nextRefresh(totals.scannedAt, interval), nextDay);
}

function loadTotals(sources: string): Totals | undefined {
  const totals = readCache<Totals>("totals");
  return totals?.sources === sources ? totals : undefined;
}

function readCache<T>(key: string): T | undefined {
  try {
    return JSON.parse(cache.get(key) ?? "") as T;
  } catch {
    return undefined;
  }
}

function sourceRoots({ claude, codex }: Preferences): SourceRoot[] {
  const home = homedir();
  return [
    ...(claude ? [{ source: "claude" as const, directory: join(home, ".claude", "projects") }] : []),
    ...(codex
      ? [
          { source: "codex" as const, directory: join(home, ".codex", "sessions") },
          { source: "codex" as const, directory: join(home, ".codex", "archived_sessions") },
        ]
      : []),
  ];
}
