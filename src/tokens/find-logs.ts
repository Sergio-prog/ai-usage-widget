import { createHash } from "node:crypto";
import { readdirSync, statSync, type Stats } from "node:fs";

export type TokenSource = "claude" | "codex";
export type SourceRoot = { source: TokenSource; directory: string };
export type LogFile = { source: TokenSource; path: string; size: number; mtimeMs: number };
export type Folders = Record<string, Folder>;

type Folder = { mtimeMs: number; logs: string[]; folders: string[] };
export type Activity = Partial<Record<TokenSource, number>>;
export type FoundLogs = { logs: LogFile[]; folders: Folders; fingerprint: string; activeAt: Activity };

export function findLogs(roots: SourceRoot[], known: Folders, since: number): FoundLogs {
  const seen: Folders = {};
  const hash = createHash("sha1");
  const logs: LogFile[] = [];
  const activeAt: Activity = {};
  for (const { source, directory } of roots) {
    const inside: Folders = {};
    const paths = listLogs(directory, known, inside);
    Object.assign(seen, inside);
    const changes = Object.values(inside).map(({ mtimeMs }) => mtimeMs);
    for (const path of paths) {
      const info = statPath(path);
      if (!info || info.mtimeMs < since) continue;
      changes.push(info.mtimeMs);
      logs.push({ source, path, size: info.size, mtimeMs: info.mtimeMs });
      hash.update(`${source}|${path}|${info.size}|${info.mtimeMs}\n`);
    }
    if (changes.length > 0) activeAt[source] = Math.max(activeAt[source] ?? 0, ...changes);
  }
  return {
    logs,
    folders: sameFolders(seen, known) ? known : seen,
    fingerprint: hash.digest("hex"),
    activeAt,
  };
}

function listLogs(directory: string, known: Folders, seen: Folders): string[] {
  const folder = readFolder(directory, known[directory]);
  if (!folder) return [];
  seen[directory] = folder;
  return [
    ...folder.logs.map((name) => `${directory}/${name}`),
    ...folder.folders.flatMap((name) => listLogs(`${directory}/${name}`, known, seen)),
  ];
}

function readFolder(directory: string, known: Folder | undefined): Folder | undefined {
  const mtimeMs = statPath(directory)?.mtimeMs;
  if (mtimeMs === undefined) return undefined;
  if (known?.mtimeMs === mtimeMs) return known;
  try {
    const entries = readdirSync(directory, { withFileTypes: true });
    const logs = entries.filter((entry) => !entry.isDirectory() && entry.name.endsWith(".jsonl"));
    const folders = entries.filter((entry) => entry.isDirectory());
    return { mtimeMs, logs: logs.map(({ name }) => name), folders: folders.map(({ name }) => name) };
  } catch {
    return undefined;
  }
}

function statPath(path: string): Stats | undefined {
  try {
    return statSync(path, { throwIfNoEntry: false });
  } catch {
    return undefined;
  }
}

function sameFolders(a: Folders, b: Folders): boolean {
  const paths = Object.keys(a);
  return paths.length === Object.keys(b).length && paths.every((path) => a[path] === b[path]);
}
