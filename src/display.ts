import {
  describePace,
  describeReset,
  describeWindow,
  formatAge,
  formatDuration,
  formatPercent,
  measure,
  type Amount,
} from "./format";
import type { Provider } from "./providers";
import {
  hasReset,
  headlineWindows,
  isStale,
  severity,
  tightestWindow,
  type LimitWindow,
  type ProblemKind,
  type Severity,
  type Snapshot,
} from "./usage";

export type LimitSelection = "all" | "fullest" | "every";
export type DisplayOptions = { now: number; amount: Amount; limits: LimitSelection };

export type LimitView = {
  id: string;
  label: string;
  name: string;
  percent?: string;
  fraction?: number;
  reset?: string;
  resetDetail: string;
  pace?: string;
  severity: Severity;
  tooltip: string;
};

export type UsageView = {
  provider: Provider;
  plan?: string;
  limits: LimitView[];
  nextReset?: string;
  status?: string;
  notice?: string;
  summary: string;
};

const PROBLEM_LABELS: Record<ProblemKind, string> = {
  signedOut: "Signed out",
  expired: "Sign-in expired",
  rejected: "Sign-in rejected",
  rateLimited: "Rate limited",
  offline: "Offline",
  unsupported: "No limits",
  failed: "Unavailable",
};

export function describeUsage(provider: Provider, snapshot: Snapshot, options: DisplayOptions): UsageView {
  const { reading, problem } = snapshot;
  const { now, amount } = options;
  if (!reading) {
    const notice = problem?.message ?? "No reading yet";
    const status = problem ? PROBLEM_LABELS[problem.kind] : notice;
    return { provider, limits: [], status, notice, summary: `${provider.name}: ${notice}` };
  }

  const age = `Updated ${formatAge(reading.takenAt, now)}`;
  const outdated = problem !== undefined || isStale(snapshot, now);
  const notice = outdated ? [problem?.message, age].filter(Boolean).join(". ") : undefined;
  const tightest = tightestWindow(snapshot, now);
  return {
    provider,
    plan: reading.plan,
    limits: selectWindows(snapshot, options).map((window) => describeLimit(window, options, notice)),
    nextReset: tightest && formatReset(tightest, now),
    notice,
    summary: [
      [provider.name, reading.plan && `(${reading.plan})`].filter(Boolean).join(" "),
      ...reading.windows.map((window) => describeWindow(window, now, amount)),
      age,
    ].join("\n"),
  };
}

function selectWindows(snapshot: Snapshot, { now, limits }: DisplayOptions): LimitWindow[] {
  if (!snapshot.reading) return [];
  if (limits === "every") return snapshot.reading.windows;
  const windows = headlineWindows(snapshot.reading);
  if (limits === "all") return windows;
  return [tightestWindow(snapshot, now) ?? windows[0]].filter((window) => window !== undefined);
}

function describeLimit(window: LimitWindow, { now, amount }: DisplayOptions, notice?: string): LimitView {
  const pending = hasReset(window, now);
  const percent = measure(window, amount);
  const pace = describePace(window, now);
  return {
    id: window.id,
    label: window.scope ?? window.label,
    name: window.name,
    percent: pending ? undefined : formatPercent(percent),
    fraction: pending ? undefined : Math.min(percent / 100, 1),
    reset: formatReset(window, now),
    resetDetail: describeReset(window, now),
    pace,
    severity: pending ? "normal" : severity(window.usedPercent),
    tooltip: [describeWindow(window, now, amount), pace && `Pace: ${pace}`, notice]
      .filter(Boolean)
      .join("\n"),
  };
}

function formatReset(window: LimitWindow, now: number): string | undefined {
  if (window.resetsAt === undefined) return undefined;
  return hasReset(window, now) ? "reset" : formatDuration(window.resetsAt - now);
}
