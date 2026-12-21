import {
  describeReset,
  describeWindow,
  formatAge,
  formatDuration,
  formatPercent,
  measure,
  type Amount,
} from "./format";
import { describePace, measurePace, paceCaption, type Pace } from "./pace";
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

export type LimitSelection = "all" | "fullest" | "fiveHour" | "weekly" | "every";
export type Caption = "reset" | "pace" | "none";
export type DisplayOptions = {
  now: number;
  interval: number;
  amount: Amount;
  limits: LimitSelection;
  caption?: Caption;
  pace?: boolean;
};

export type LimitView = {
  id: string;
  label: string;
  name: string;
  percent?: string;
  fraction?: number;
  reset?: string;
  caption?: string;
  resetDetail: string;
  pace?: Pace;
  paceDetail?: string;
  severity: Severity;
  tooltip: string;
};

export type UsageView = {
  provider: Provider;
  plan?: string;
  limits: LimitView[];
  status?: string;
  brief?: string;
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
  const { now, interval, amount } = options;
  if (!reading) {
    const notice = problem?.message ?? "No reading yet";
    const status = problem ? PROBLEM_LABELS[problem.kind] : notice;
    return { provider, limits: [], status, brief: status, notice, summary: `${provider.name}: ${notice}` };
  }

  const age = `Updated ${formatAge(reading.takenAt, now)}`;
  const outdated = problem !== undefined || isStale(snapshot, now, interval);
  const notice = outdated ? [problem?.message, age].filter(Boolean).join(". ") : undefined;
  const brief = outdated
    ? [problem && PROBLEM_LABELS[problem.kind], formatAge(reading.takenAt, now)].filter(Boolean).join(" · ")
    : undefined;
  return {
    provider,
    plan: reading.plan,
    limits: selectWindows(snapshot, options).map((window) => describeLimit(window, options, notice)),
    brief,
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
  const fullest = [tightestWindow(snapshot, now) ?? windows[0]].filter((window) => window !== undefined);
  if (limits === "fullest") return fullest;
  const label = limits === "fiveHour" ? "5h" : "wk";
  const matching = windows.filter((window) => window.label === label);
  return matching.length > 0 ? matching : fullest;
}

const CAPTION_LENGTH = 9;

function describeLimit(window: LimitWindow, options: DisplayOptions, notice?: string): LimitView {
  const { now, amount, caption = "reset" } = options;
  const pending = hasReset(window, now);
  const percent = measure(window, amount);
  const pace = options.pace === false ? undefined : measurePace(window, now);
  const paceDetail = pace && describePace(pace);
  const label = window.scope ?? window.label;
  return {
    id: window.id,
    label,
    name: window.name,
    percent: pending ? undefined : formatPercent(percent),
    fraction: pending ? undefined : Math.min(percent / 100, 1),
    reset: formatReset(window, now),
    caption: describeCaption(window, label, caption, pace, now),
    resetDetail: describeReset(window, now),
    pace,
    paceDetail,
    severity: pending ? "normal" : severity(window.usedPercent),
    tooltip: [describeWindow(window, now, amount), paceDetail && `Pace: ${paceDetail}`, notice]
      .filter(Boolean)
      .join("\n"),
  };
}

function formatReset(window: LimitWindow, now: number): string | undefined {
  if (window.resetsAt === undefined) return undefined;
  return hasReset(window, now) ? "reset" : formatDuration(window.resetsAt - now);
}

function describeCaption(
  window: LimitWindow,
  label: string,
  caption: Caption,
  pace: Pace | undefined,
  now: number,
) {
  if (caption === "none" || window.resetsAt === undefined) return undefined;
  if (hasReset(window, now)) return "reset";
  if (caption === "pace" && pace) return paceCaption(pace);
  const left = formatDuration(window.resetsAt - now);
  return `${label} ${left}`.length <= CAPTION_LENGTH ? left : left.split(" ")[0];
}
