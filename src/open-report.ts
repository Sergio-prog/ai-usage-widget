import { environment, open } from "@raycast/api";
import { showFailureToast } from "@raycast/utils";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildReport, reportHtml } from "./report";
import type { TokenEntry, TokenSource } from "./tokens/ledger";
import type { PriceList } from "./tokens/prices";
import { periodDays, type Period } from "./tokens/summary";

export async function openReport(
  entries: TokenEntry[],
  prices: PriceList,
  { now, period, focus }: { now: number; period: Period; focus?: TokenSource },
): Promise<void> {
  try {
    const data = buildReport(entries, periodDays("month", now), prices, {
      range: period === "month" ? 30 : 7,
      focus,
    });
    const path = join(environment.supportPath, "usage-report.html");
    await mkdir(environment.supportPath, { recursive: true });
    await writeFile(path, reportHtml(data));
    await open(path);
  } catch (error) {
    await showFailureToast(error, { title: "Couldn't open the chart" });
  }
}
