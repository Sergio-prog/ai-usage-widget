import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { UsageError } from "../usage";

export async function readHomeJson<T>(...path: string[]): Promise<T | undefined> {
  let text: string;
  try {
    text = await readFile(join(homedir(), ...path), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new UsageError("failed", `Couldn't read ~/${path.join("/")}`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new UsageError("failed", `~/${path.join("/")} isn't valid JSON`);
  }
}
