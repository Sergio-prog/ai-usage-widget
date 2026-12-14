import type { ProviderId, Reading } from "../usage";
import { readClaude } from "./claude";
import { readCodex } from "./codex";
import { readOpenCodeGo } from "./opencode-go";

export type ReadOptions = { signal: AbortSignal; now: number; force: boolean; claudeLive: boolean };

export type Provider = {
  id: ProviderId;
  name: string;
  icon: string;
  usageUrl: string;
  read: (options: ReadOptions) => Promise<Reading>;
};

export const PROVIDERS: Provider[] = [
  {
    id: "codex",
    name: "Codex",
    icon: "codex.svg",
    usageUrl: "https://chatgpt.com/codex/settings/usage",
    read: readCodex,
  },
  {
    id: "claude",
    name: "Claude",
    icon: "claude.svg",
    usageUrl: "https://claude.ai/settings/usage",
    read: readClaude,
  },
  {
    id: "opencodeGo",
    name: "OpenCode Go",
    icon: "opencode.svg",
    usageUrl: "https://opencode.ai/auth",
    read: readOpenCodeGo,
  },
];
