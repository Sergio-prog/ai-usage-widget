import { environment, getPreferenceValues } from "@raycast/api";
import { homedir } from "node:os";
import { join } from "node:path";
import { useCallback, useEffect, useState } from "react";
import {
  ledgerEntries,
  loadLedger,
  saveLedger,
  updateLedger,
  type SourceRoot,
  type TokenEntry,
} from "./ledger";

const KEPT_DAYS = 31;
const DAY = 86_400_000;

export function useTokens() {
  const [roots] = useState(() => sourceRoots(getPreferenceValues<Preferences>()));
  const [entries, setEntries] = useState<TokenEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [now, setNow] = useState(Date.now);

  const scan = useCallback(async () => {
    setIsLoading(true);
    const path = join(environment.supportPath, "tokens-v1.json");
    const startedAt = Date.now();
    try {
      const ledger = await updateLedger(await loadLedger(path), roots, startedAt - KEPT_DAYS * DAY);
      await saveLedger(path, ledger).catch(() => undefined);
      setEntries(ledgerEntries(ledger));
      setNow(startedAt);
    } finally {
      setIsLoading(false);
    }
  }, [roots]);

  useEffect(() => {
    void scan();
  }, [scan]);

  return { entries, isLoading, now, hasSources: roots.length > 0, rescan: scan };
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
