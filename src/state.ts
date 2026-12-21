import { environment } from "@raycast/api";
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function readState<T>(name: string): T | undefined {
  try {
    return JSON.parse(readFileSync(statePath(name), "utf8")) as T;
  } catch {
    return undefined;
  }
}

export function writeState(name: string, value: unknown): void {
  const temporary = `${statePath(name)}.${crypto.randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, JSON.stringify(value));
    renameSync(temporary, statePath(name));
  } catch {
    rmSync(temporary, { force: true });
  }
}

function statePath(name: string): string {
  return join(environment.supportPath, `${name}.json`);
}
