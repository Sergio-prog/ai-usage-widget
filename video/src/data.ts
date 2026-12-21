import { COLORS } from "./theme";

export type Item = { icon: string; title: string; subtitle?: string; kind: "Application" | "Command" };

export const SECTIONS: { title: string; items: Item[] }[] = [
  {
    title: "Favorites",
    items: [
      { icon: "t3", title: "T3 Code", kind: "Application" },
      { icon: "claude", title: "Claude Code", kind: "Application" },
      { icon: "codex", title: "Codex", kind: "Application" },
      { icon: "chrome", title: "Google Chrome", kind: "Application" },
    ],
  },
  {
    title: "Suggestions",
    items: [
      { icon: "ai-usage", title: "AI Usage", subtitle: "AI Usage", kind: "Command" },
      { icon: "music", title: "Music", kind: "Application" },
      { icon: "figma", title: "Figma", kind: "Application" },
    ],
  },
];

export const WIDGET_ROWS = [
  { provider: "Claude", label: "wk", caption: "2d 5h", left: 22, color: COLORS.claude },
  { provider: "Codex", label: "wk", caption: "4d 20h", left: 46, color: COLORS.codex },
  { provider: "Claude", label: "5h", caption: "3h 10m", left: 66, color: COLORS.claude },
];

export const PROVIDERS = [
  { id: "claude", name: "Claude", plan: "max", left: 22, color: COLORS.claude },
  { id: "codex", name: "Codex", plan: "plus", left: 46, color: COLORS.codex },
  { id: "copilot", name: "Copilot", plan: "pro", left: 63, color: COLORS.copilot },
  { id: "antigravity", name: "Antigravity", plan: "pro", left: 88, color: COLORS.antigravity },
];

export type Detail = {
  title: string;
  color: string;
  limits: { name: string; left: number; expected: number; note: string }[];
  costs: number[];
  tokens: number;
  cost: number;
  cacheHits: number;
  types: string;
};

export const DAYS = ["15 Dec", "16 Dec", "17 Dec", "18 Dec", "19 Dec", "20 Dec", "21 Dec"];

export const DETAILS: Record<"claude" | "codex", Detail> = {
  claude: {
    title: "Claude · max",
    color: COLORS.claude,
    limits: [
      {
        name: "5-hour limit",
        left: 66,
        expected: 63,
        note: "Resets in 3h 10m (04:20) · 3% in reserve · Lasts until reset",
      },
      {
        name: "Weekly limit",
        left: 22,
        expected: 32,
        note: "Resets in 2d 5h · 10% in deficit · Runs out in 1d 8h",
      },
    ],
    costs: [86, 80, 18, 70, 33, 30, 137],
    tokens: 626,
    cost: 458,
    cacheHits: 97,
    types: "Input 60.8K · Output 4.1M · Cache read 608M · Cache write 13.5M",
  },
  codex: {
    title: "Codex · plus",
    color: COLORS.codex,
    limits: [
      {
        name: "5-hour limit",
        left: 88,
        expected: 30,
        note: "Resets in 1h 32m (02:40) · 58% in reserve · Lasts until reset",
      },
      {
        name: "Weekly limit",
        left: 46,
        expected: 69,
        note: "Resets in 4d 20h · 23% in deficit · Runs out in 1d 20h",
      },
    ],
    costs: [22, 12, 30, 9, 24, 28, 16],
    tokens: 186,
    cost: 125,
    cacheHits: 98,
    types: "Input 3.6M · Output 577K · Cache read 182M · Cache write 0",
  },
};
