import type { ProviderId, Reading } from "../usage";
import { readClaude } from "./claude";
import { readCodex } from "./codex";
import { readOpenCodeGo } from "./opencode-go";

export type ReadOptions = { signal: AbortSignal; now: number; force: boolean; claudeLive: boolean };

export type Provider = {
  id: ProviderId;
  name: string;
  icon: string;
  color: string;
  usageUrl: string;
  read: (options: ReadOptions) => Promise<Reading>;
};

export const PROVIDERS: Provider[] = [
  {
    id: "codex",
    name: "Codex",
    icon: "codex.svg",
    color: "#4C8DFF",
    usageUrl: "https://chatgpt.com/codex/settings/usage",
    read: readCodex,
  },
  {
    id: "claude",
    name: "Claude",
    icon: "claude.svg",
    color: "#D97757",
    usageUrl: "https://claude.ai/settings/usage",
    read: readClaude,
  },
  {
    id: "opencodeGo",
    name: "OpenCode Go",
    icon: "opencode.svg",
    color: "#A78BFA",
    usageUrl: "https://opencode.ai/auth",
    read: readOpenCodeGo,
  },
];
