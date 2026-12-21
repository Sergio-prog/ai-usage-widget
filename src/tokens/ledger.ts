import { readFile, rename, writeFile } from "node:fs/promises";
import { addCounts, NO_TOKENS, type TokenCounts } from "./counts";
import type { LogFile, TokenSource } from "./find-logs";
import { localDay, parseClaudeLine, parseCodexLine, type CodexCursor } from "./parse";
import { createLineReader } from "./read-lines";

export type { TokenSource } from "./find-logs";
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

export async function updateLedger(ledger: Ledger, logs: LogFile[], since: number): Promise<Ledger> {
  const firstDay = localDay(since);
  const files: Record<string, FileState> = {};
  const readMatchingLines = createLineReader();
  let changed = false;
  for (const log of logs) {
    const { source, path, size, mtimeMs } = log;
    const known = ledger.files[path];
    if (known && isRead(known, log)) {
      files[path] = known;
      continue;
    }
    const resumes = known !== undefined && known.source === source && size >= known.offset;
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
    Object.assign(state, { offset, size, mtimeMs });
    state.rows = Object.fromEntries(Object.entries(state.rows).filter(([, [day]]) => day >= firstDay));
    files[path] = state;
    changed = true;
  }
  const unchanged = !changed && Object.keys(files).length === Object.keys(ledger.files).length;
  return unchanged ? ledger : { version: 2, files };
}

export function hasRead({ files }: Ledger, logs: LogFile[]): boolean {
  return logs.every((log) => isRead(files[log.path], log));
}

export function ledgerEntries(ledger: Ledger): TokenEntry[] {
  const seen = new Set<string>();
  const entries = new Map<string, TokenEntry>();
  for (const { source, rows } of Object.values(ledger.files)) {
    for (const key in rows) {
      if (source === "claude") {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      const [day, model, input, output, cacheRead, cacheWrite, cacheWriteLong] = rows[key]!;
      const id = `${source}|${day}|${model}`;
      let entry = entries.get(id);
      if (!entry) {
        entry = { source, day, model, counts: { ...NO_TOKENS } };
        entries.set(id, entry);
      }
      entry.counts.input += input;
      entry.counts.output += output;
      entry.counts.cacheRead += cacheRead;
      entry.counts.cacheWrite += cacheWrite;
      entry.counts.cacheWriteLong += cacheWriteLong;
    }
  }
  return [...entries.values()];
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

function isRead(state: FileState | undefined, { source, size, mtimeMs }: LogFile): boolean {
  return state?.source === source && state.size === size && state.mtimeMs === mtimeMs;
}
