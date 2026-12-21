import { environment } from "@raycast/api";
import { homedir } from "node:os";
import { join } from "node:path";
import { readState, writeState } from "../state";
import { findLogs, type Folders, type FoundLogs, type SourceRoot } from "./find-logs";
import { hasRead, ledgerEntries, loadLedger, saveLedger, updateLedger, type TokenEntry } from "./ledger";

const KEPT_DAYS = 31;
const DAY = 86_400_000;
const REUSED_FOR = 1_000;

export type Totals = { roots: string; countedAt: number; fingerprint?: string; entries: TokenEntry[] };

let latest: { roots: string; readAt: number; found: FoundLogs } | undefined;

export function sourceRoots({ claude, codex }: Preferences): SourceRoot[] {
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

export function currentLogs(roots: SourceRoot[]): FoundLogs {
  const key = JSON.stringify(roots);
  const now = Date.now();
  if (latest?.roots === key && now - latest.readAt < REUSED_FOR) return latest.found;
  const known = readState<Folders>("folders") ?? {};
  const found = findLogs(roots, known, now - KEPT_DAYS * DAY);
  if (found.folders !== known) writeState("folders", found.folders);
  latest = { roots: key, readAt: now, found };
  return found;
}

export function loadTotals(roots: SourceRoot[]): Totals | undefined {
  const totals = readState<Totals>("totals");
  return totals?.roots === JSON.stringify(roots) ? totals : undefined;
}

export async function countTokens(roots: SourceRoot[]): Promise<Totals> {
  const { logs, fingerprint } = currentLogs(roots);
  const countedAt = Date.now();
  const path = join(environment.supportPath, "tokens-v2.json");
  const ledger = await loadLedger(path);
  const updated = await updateLedger(ledger, logs, countedAt - KEPT_DAYS * DAY);
  if (updated !== ledger) await saveLedger(path, updated).catch(() => undefined);
  const totals = {
    roots: JSON.stringify(roots),
    countedAt,
    fingerprint: hasRead(updated, logs) ? fingerprint : undefined,
    entries: ledgerEntries(updated),
  };
  writeState("totals", totals);
  return totals;
}
