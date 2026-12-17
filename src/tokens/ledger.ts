import { readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { addCounts, type TokenCounts } from "./counts";
import { localDay, parseClaudeLine, parseCodexLine, type CodexCursor } from "./parse";
import { createLineReader } from "./read-lines";

export type TokenSource = "claude" | "codex";
export type SourceRoot = { source: TokenSource; directory: string };
export type TokenEntry = { source: TokenSource; day: string; model: string; counts: TokenCounts };

type Row = [
  day: string,
  model: string,
  input: number,
  output: number,
  cacheRead: number,
  cacheWrite: number,
  cacheWriteLong: number,
];
type FileState = {
  source: TokenSource;
  size: number;
  mtimeMs: number;
  offset: number;
  cursor?: CodexCursor;
  rows: Record<string, Row>;
};
export type Ledger = { version: 2; files: Record<string, FileState> };

const MARKERS: Record<TokenSource, string[]> = {
  claude: ['"usage":'],
  codex: ['"turn_context"', '"token_count"'],
};

export const EMPTY_LEDGER: Ledger = { version: 2, files: {} };

export async function updateLedger(ledger: Ledger, roots: SourceRoot[], since: number): Promise<Ledger> {
  const firstDay = localDay(since);
  const files: Record<string, FileState> = {};
  const readMatchingLines = createLineReader();
  for (const { source, directory } of roots) {
    for (const path of await listLogs(directory)) {
      const info = await stat(path).catch(() => undefined);
      if (!info || info.mtimeMs < since) continue;
      const known = ledger.files[path];
      if (known && known.size === info.size && known.mtimeMs === info.mtimeMs) {
        files[path] = known;
        continue;
      }
      const resumes = known !== undefined && known.source === source && info.size >= known.offset;
      const state: FileState = resumes
        ? { ...known, rows: { ...known.rows }, cursor: known.cursor && { ...known.cursor } }
        : { source, size: 0, mtimeMs: 0, offset: 0, cursor: source === "codex" ? {} : undefined, rows: {} };
      const offset = await readMatchingLines(path, state.offset, MARKERS[source], (line) =>
        addLine(state, line),
      ).catch(() => undefined);
      if (offset === undefined) {
        if (known) files[path] = known;
        continue;
      }
      state.offset = offset;
      state.size = info.size;
      state.mtimeMs = info.mtimeMs;
      state.rows = Object.fromEntries(Object.entries(state.rows).filter(([, [day]]) => day >= firstDay));
      files[path] = state;
    }
  }
  return { version: 2, files };
}

export function ledgerEntries(ledger: Ledger): TokenEntry[] {
  const seen = new Set<string>();
  const entries: TokenEntry[] = [];
  for (const { source, rows } of Object.values(ledger.files)) {
    for (const [key, [day, model, input, output, cacheRead, cacheWrite, cacheWriteLong]] of Object.entries(
      rows,
    )) {
      if (source === "claude") {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      entries.push({ source, day, model, counts: { input, output, cacheRead, cacheWrite, cacheWriteLong } });
    }
  }
  return entries;
}

export async function loadLedger(path: string): Promise<Ledger> {
  try {
    const ledger = JSON.parse(await readFile(path, "utf8")) as Ledger;
    return ledger.version === 2 ? ledger : EMPTY_LEDGER;
  } catch {
    return EMPTY_LEDGER;
  }
}

export async function saveLedger(path: string, ledger: Ledger): Promise<void> {
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, JSON.stringify(ledger));
  await rename(temporary, path);
}

function addLine(state: FileState, line: string): void {
  if (state.source === "claude") {
    const row = parseClaudeLine(line);
    if (row) state.rows[row.key] = toRow(row.day, row.model, row.counts);
    return;
  }
  const row = parseCodexLine(line, (state.cursor ??= {}));
  if (!row) return;
  const key = `${row.day}|${row.model}`;
  const [, , input = 0, output = 0, cacheRead = 0, cacheWrite = 0, cacheWriteLong = 0] =
    state.rows[key] ?? [];
  state.rows[key] = toRow(
    row.day,
    row.model,
    addCounts({ input, output, cacheRead, cacheWrite, cacheWriteLong }, row.counts),
  );
}

function toRow(day: string, model: string, counts: TokenCounts): Row {
  const { input, output, cacheRead, cacheWrite, cacheWriteLong } = counts;
  return [day, model, input, output, cacheRead, cacheWrite, cacheWriteLong];
}

async function listLogs(directory: string): Promise<string[]> {
  const names = await readdir(directory, { recursive: true }).catch(() => []);
  return names.filter((name) => name.endsWith(".jsonl")).map((name) => join(directory, name));
}
