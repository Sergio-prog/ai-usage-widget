import { describeWindow, formatAge, formatDuration, formatPercent } from "./format";
import {
  hasReset,
  headlineWindows,
  isStale,
  severity,
  tightestWindow,
  type ProblemKind,
  type Severity,
  type Snapshot,
} from "./usage";

export type Cell = { text: string; tooltip: string; severity: Severity };
export type Row = { subtitle: string; cells: Cell[]; notice?: string; summary: string };

const PROBLEM_LABELS: Record<ProblemKind, string> = {
  signedOut: "Signed out",
  expired: "Sign-in expired",
  rejected: "Sign-in rejected",
  rateLimited: "Rate limited",
  offline: "Offline",
  unsupported: "No limits",
  failed: "Unavailable",
};

export function describeRow(name: string, snapshot: Snapshot, now: number): Row {
  const { reading, problem } = snapshot;
  if (!reading) {
    const notice = problem?.message ?? "No reading yet";
    return {
      subtitle: problem ? PROBLEM_LABELS[problem.kind] : notice,
      cells: [],
      notice,
      summary: `${name}: ${notice}`,
    };
  }

  const outdated = problem !== undefined || isStale(snapshot, now);
  const tightest = tightestWindow(snapshot, now);
  const age = `Updated ${formatAge(reading.takenAt, now)}`;
  return {
    subtitle: tightest?.resetsAt ? `↻ ${formatDuration(tightest.resetsAt - now)}` : "",
    cells: headlineWindows(reading).map((window) => ({
      text: `${window.scope ?? window.label} ${hasReset(window, now) ? "–" : formatPercent(window.usedPercent)}`,
      tooltip: describeWindow(window, now),
      severity: outdated || hasReset(window, now) ? "normal" : severity(window.usedPercent),
    })),
    notice: outdated ? [problem?.message, age].filter(Boolean).join(". ") : undefined,
    summary: [
      [name, reading.plan && `(${reading.plan})`].filter(Boolean).join(" "),
      ...reading.windows.map((window) => describeWindow(window, now)),
      age,
    ].join("\n"),
  };
}
