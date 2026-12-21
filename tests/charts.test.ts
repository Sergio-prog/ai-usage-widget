import { expect, test } from "bun:test";
import { dayChart, limitBar, markdownImage } from "../src/charts";

test("stacks each day's series and labels the axis ends", () => {
  const chart = dayChart(
    ["1 Jan", "2 Jan", "3 Jan"],
    [
      { name: "In", color: "#111111", values: [1, 0, 3] },
      { name: "Out", color: "#222222", values: [1, 2, 0] },
    ],
    (value) => `${value} tokens`,
    "dark",
  );
  expect(chart.match(/fill="#111111"/g)?.length).toBe(3);
  expect(chart.match(/fill="#222222"/g)?.length).toBe(3);
  expect(chart).toContain(">3 tokens<");
  expect(chart).toContain(">1 Jan<");
  expect(chart).toContain(">3 Jan<");
});

test("draws a bar with a pace marker and embeds it as an image", () => {
  const bar = limitBar(0.3, "#00ff00", 0.5, "light");
  expect(bar).toContain('width="138"');
  expect(bar).toContain('x="229"');
  expect(markdownImage(bar, "5h")).toStartWith("![5h](data:image/svg+xml;base64,");
});

test("draws gridlines at round values under the tallest day and labels every day", () => {
  const labels = ["1", "2", "3"];
  const chart = dayChart(labels, [{ name: "Cost", color: "#111111", values: [119, 30, 0] }], String, "light");
  expect(chart).toContain(">50<");
  expect(chart).toContain(">100<");
  expect(chart).not.toContain(">119<");
  for (const label of labels) expect(chart).toContain(`>${label}</text>`);
});
