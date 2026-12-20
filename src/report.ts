import { addCounts, NO_TOKENS, type TokenCounts } from "./tokens/counts";
import type { TokenEntry, TokenSource } from "./tokens/ledger";
import { costOf, type PriceList } from "./tokens/prices";
import { sourceColor, sourceName } from "./tokens/sources";

type DayRow = [input: number, output: number, cacheRead: number, cacheWrite: number, cost: number];
type ReportModel = { name: string; priced: boolean; days: DayRow[] };
type ReportSource = { id: TokenSource; name: string; color: string; models: ReportModel[] };
export type ReportOptions = { range: 7 | 30; focus?: TokenSource };
export type ReportData = ReportOptions & { days: string[]; sources: ReportSource[] };

type ModelSums = { counts: TokenCounts[]; costs: number[]; priced: boolean };

export function buildReport(
  entries: TokenEntry[],
  days: string[],
  prices: PriceList,
  options: ReportOptions,
): ReportData {
  const positions = new Map(days.map((day, position) => [day, position]));
  const sources = new Map<TokenSource, Map<string, ModelSums>>();
  for (const entry of entries) {
    const position = positions.get(entry.day);
    if (position === undefined) continue;
    const models = sources.get(entry.source) ?? new Map<string, ModelSums>();
    sources.set(entry.source, models);
    const price = prices[entry.model];
    const model = models.get(entry.model) ?? {
      counts: days.map(() => NO_TOKENS),
      costs: days.map(() => 0),
      priced: Boolean(price),
    };
    models.set(entry.model, model);
    model.counts[position] = addCounts(model.counts[position] ?? NO_TOKENS, entry.counts);
    if (price) model.costs[position] = (model.costs[position] ?? 0) + costOf(entry.counts, price);
  }
  return {
    ...options,
    days,
    sources: [...sources].map(([id, models]) => ({
      id,
      name: sourceName(id),
      color: sourceColor(id),
      models: [...models].map(([name, { counts, costs, priced }]) => ({
        name,
        priced,
        days: counts.map(({ input, output, cacheRead, cacheWrite }, position): DayRow => [
          input,
          output,
          cacheRead,
          cacheWrite,
          Math.round((costs[position] ?? 0) * 1000) / 1000,
        ]),
      })),
    })),
  };
}

export function reportHtml(data: ReportData): string {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI Usage</title>
<style>${STYLE}</style>
</head>
<body>
<main>
  <header>
    <div><h1>AI Usage</h1><p id="subtitle"></p></div>
    <div class="controls"><div class="segmented" id="metric"></div><div class="segmented" id="range"></div></div>
  </header>
  <div class="chips" id="chips"></div>
  <section class="cards" id="cards"></section>
  <section class="panel"><div id="chart"></div><p class="caption" id="caption"></p><div class="tooltip" id="tooltip" hidden></div></section>
  <section class="panel"><table id="models"></table></section>
  <footer>Counts come from the Claude Code and Codex logs on this Mac. Costs use LiteLLM's public API prices; subscriptions don't bill them.</footer>
</main>
<script id="data" type="application/json">${json}</script>
<script>${SCRIPT}</script>
</body>
</html>`;
}

const STYLE = `
:root{color-scheme:light dark;--bg:#f5f5f7;--panel:#fff;--text:#1c1c1e;--muted:#6e6e73;--line:#00000017;--chip:#0000000d}
@media (prefers-color-scheme:dark){:root{--bg:#161618;--panel:#202023;--text:#ececef;--muted:#8e8e93;--line:#ffffff14;--chip:#ffffff12}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif}
main{max-width:1080px;margin:0 auto;padding:32px 28px 48px}
header{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap}
h1{margin:0;font-size:26px;letter-spacing:-.02em}
#subtitle{margin:4px 0 0;color:var(--muted)}
.controls{display:flex;gap:10px;flex-wrap:wrap}
.segmented{display:flex;background:var(--chip);border-radius:9px;padding:3px}
.segmented button{border:0;background:none;color:var(--muted);font:inherit;padding:5px 12px;border-radius:7px;cursor:pointer}
.segmented button.on{background:var(--panel);color:var(--text);box-shadow:0 1px 3px #0000002e}
.chips{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:20px 0 4px}
.chip{display:flex;align-items:center;gap:7px;border:1px solid var(--line);background:var(--panel);color:var(--text);border-radius:99px;padding:5px 12px;font:inherit;cursor:pointer}
.chip.off{opacity:.4}
.divider{width:1px;height:20px;background:var(--line);margin:0 4px}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;flex:none}
.cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:16px 0}
.card{background:var(--panel);border-radius:14px;padding:14px 16px}
.card b{display:block;font-size:22px;letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card span{color:var(--muted);font-size:12px}
.panel{background:var(--panel);border-radius:14px;padding:18px;margin-top:12px;position:relative}
#chart svg{display:block;width:100%;height:auto}
#chart text{fill:var(--muted);font-size:11px}
.col:hover .hit{fill:var(--chip)}
.caption{margin:8px 0 0;color:var(--muted);font-size:12px}
.tooltip{position:absolute;pointer-events:none;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:9px 11px;box-shadow:0 8px 24px #0000003d;font-size:12px;min-width:180px}
.tooltip b{display:block;margin-bottom:4px}
.row{display:flex;justify-content:space-between;gap:14px;font-variant-numeric:tabular-nums}
.row i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px}
.total{margin-top:4px;padding-top:4px;border-top:1px solid var(--line)}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:8px 6px;border-bottom:1px solid var(--line)}
th:first-child,td:first-child{text-align:left}
td:first-child .dot{margin-right:8px}
th{color:var(--muted);font-weight:500;font-size:12px}
tr:last-child td{border-bottom:0}
footer{color:var(--muted);font-size:12px;margin-top:18px}
@media (max-width:720px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;

const SCRIPT = `
const data = JSON.parse(document.getElementById("data").textContent);
const TYPES = [["Input", "#56C2FF", 0], ["Output", "#FF9F43", 1], ["Cache write", "#B98AFF", 3], ["Cache read", "#8E8E93", 2]];
const CAPTIONS = {
  cost: "What each day would cost at API prices.",
  tokens: "Tokens per day, cache included.",
  types: "Tokens per day by type. Cache reads are off by default because they dwarf the rest.",
};
const priced = data.sources.some((source) => source.models.some((model) => model.priced));
const state = {
  metric: priced ? "cost" : "tokens",
  range: data.range,
  hiddenSources: new Set(data.focus ? data.sources.map((source) => source.id).filter((id) => id !== data.focus) : []),
  hiddenTypes: new Set(["Cache read"]),
};
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const trim = (text) => text.replace(/\\.0$/, "");
const formatTokens = (n) => n >= 1e9 ? trim((n / 1e9).toFixed(1)) + "B" : n >= 1e6 ? trim((n / 1e6).toFixed(n >= 1e8 ? 0 : 1)) + "M" : n >= 1e3 ? trim((n / 1e3).toFixed(1)) + "K" : String(Math.round(n));
const formatCost = (n) => n > 0 && n < 0.01 ? "<$0.01" : n < 100 ? "$" + n.toFixed(2) : "$" + Math.round(n).toLocaleString("en-US");
const formatDay = (day, long) => new Date(day + "T12:00:00").toLocaleDateString("en-GB", long ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" });
const tokens = (row) => row[0] + row[1] + row[2] + row[3];
const add = (a, b) => a.map((value, k) => value + b[k]);
const ZERO = [0, 0, 0, 0, 0];

function toggle(set, key) {
  set.has(key) ? set.delete(key) : set.add(key);
  render();
}
function chip(label, color, off, onClick) {
  const button = document.createElement("button");
  button.className = "chip" + (off ? " off" : "");
  button.innerHTML = '<span class="dot" style="background:' + color + '"></span>' + escape(label);
  button.onclick = onClick;
  return button;
}
function segmented(id, options, key) {
  const element = document.getElementById(id);
  element.replaceChildren(...options.map(([value, label]) => {
    const button = document.createElement("button");
    button.textContent = label;
    button.className = state[key] === value ? "on" : "";
    button.onclick = () => { state[key] = value; render(); };
    return button;
  }));
}

function render() {
  segmented("metric", [...(priced ? [["cost", "Cost"]] : []), ["tokens", "Tokens"], ["types", "Token types"]], "metric");
  segmented("range", [[7, "7 days"], [30, "30 days"]], "range");
  const offset = data.days.length - state.range;
  const days = data.days.slice(offset);
  document.getElementById("subtitle").textContent = formatDay(days[0], true) + " – " + formatDay(days[days.length - 1], true);

  const chips = document.getElementById("chips");
  chips.replaceChildren(...data.sources.map((source) => chip(source.name, source.color, state.hiddenSources.has(source.id), () => toggle(state.hiddenSources, source.id))));
  if (state.metric === "types") {
    const divider = document.createElement("span");
    divider.className = "divider";
    chips.append(divider, ...TYPES.map(([name, color]) => chip(name, color, state.hiddenTypes.has(name), () => toggle(state.hiddenTypes, name))));
  }

  const sources = data.sources.filter((source) => !state.hiddenSources.has(source.id));
  const dayRow = (models, index) => models.reduce((row, model) => add(row, model.days[offset + index]), ZERO);
  const series = state.metric === "types"
    ? TYPES.filter(([name]) => !state.hiddenTypes.has(name)).map(([name, color, k]) => ({
        name, color, values: days.map((_, index) => sources.reduce((sum, source) => sum + dayRow(source.models, index)[k], 0)),
      }))
    : sources.map((source) => ({
        name: source.name, color: source.color,
        values: days.map((_, index) => { const row = dayRow(source.models, index); return state.metric === "cost" ? row[4] : tokens(row); }),
      }));
  drawChart(days, series, state.metric === "cost" ? formatCost : formatTokens);
  document.getElementById("caption").textContent = CAPTIONS[state.metric];

  const models = sources
    .flatMap((source) => source.models.map((model) => ({ source, model, row: model.days.slice(offset).reduce(add, ZERO) })))
    .filter(({ row }) => tokens(row) > 0)
    .sort((a, b) => tokens(b.row) - tokens(a.row));
  const total = models.reduce((row, model) => add(row, model.row), ZERO);
  const cacheBase = total[0] + total[2] + total[3];
  document.getElementById("cards").innerHTML = [
    [formatTokens(tokens(total)), "tokens"],
    [priced ? formatCost(total[4]) : "–", "at API prices"],
    [cacheBase ? Math.floor((total[2] / cacheBase) * 100) + "%" : "–", "cache hit rate"],
    [models[0] ? escape(models[0].model.name) : "–", "top model"],
  ].map(([value, label]) => '<div class="card"><b title="' + value + '">' + value + "</b><span>" + label + "</span></div>").join("");

  const cells = (values) => values.map((value) => "<td>" + value + "</td>").join("");
  document.getElementById("models").innerHTML =
    "<tr><th>Model</th><th>Input</th><th>Output</th><th>Cache read</th><th>Cache write</th><th>Total</th><th>At API prices</th></tr>" +
    models.map(({ source, model, row }) =>
      '<tr><td><span class="dot" style="background:' + source.color + '"></span>' + escape(model.name) + "</td>" +
      cells([...row.slice(0, 4).map(formatTokens), formatTokens(tokens(row)), model.priced ? formatCost(row[4]) : "–"]) + "</tr>",
    ).join("");
}

function drawChart(days, series, format) {
  const width = 1000, height = 320, top = 16, bottom = 28, left = 60, right = 24;
  const plot = height - top - bottom;
  const totals = days.map((_, index) => series.reduce((sum, { values }) => sum + values[index], 0));
  const step = niceStep(Math.max(...totals, 0) / 4);
  const ceiling = Math.max(step, Math.ceil(Math.max(...totals, 0) / step) * step);
  const y = (value) => height - bottom - (value / ceiling) * plot;
  const slot = (width - left - right) / days.length;
  const barWidth = Math.max(3, slot * 0.62);
  const labelEvery = days.length > 14 ? 5 : 1;
  let svg = '<svg viewBox="0 0 ' + width + " " + height + '" xmlns="http://www.w3.org/2000/svg">';
  for (let value = 0; value <= ceiling + step / 2; value += step) {
    svg += '<line x1="' + left + '" x2="' + (width - right) + '" y1="' + y(value) + '" y2="' + y(value) + '" stroke="currentColor" stroke-opacity=".1"/>';
    svg += '<text x="' + (left - 8) + '" y="' + (y(value) + 4) + '" text-anchor="end">' + (value === 0 ? "0" : format(value)) + "</text>";
  }
  days.forEach((day, index) => {
    const x = left + index * slot;
    let base = height - bottom;
    svg += '<g class="col" data-index="' + index + '"><rect class="hit" x="' + x + '" y="' + top + '" width="' + slot + '" height="' + plot + '" rx="4" fill="transparent"/>';
    for (const { color, values } of series) {
      const barHeight = (values[index] / ceiling) * plot;
      if (barHeight <= 0) continue;
      base -= barHeight;
      svg += '<rect x="' + (x + (slot - barWidth) / 2) + '" y="' + base + '" width="' + barWidth + '" height="' + barHeight + '" fill="' + color + '"/>';
    }
    svg += "</g>";
    const fromEnd = days.length - 1 - index;
    if (fromEnd % labelEvery === 0) svg += '<text x="' + (x + slot / 2) + '" y="' + (height - 8) + '" text-anchor="middle">' + formatDay(day) + "</text>";
  });
  const chart = document.getElementById("chart");
  chart.innerHTML = svg + "</svg>";
  const tooltip = document.getElementById("tooltip");
  const panel = chart.parentElement;
  chart.querySelectorAll(".col").forEach((column) => {
    column.addEventListener("mousemove", (event) => {
      const index = Number(column.dataset.index);
      tooltip.innerHTML = "<b>" + formatDay(days[index], true) + "</b>" +
        series.filter(({ values }) => values[index] > 0).map(({ name, color, values }) =>
          '<div class="row"><span><i style="background:' + color + '"></i>' + escape(name) + "</span><span>" + format(values[index]) + "</span></div>").join("") +
        '<div class="row total"><span>Total</span><span>' + format(totals[index]) + "</span></div>";
      tooltip.hidden = false;
      const box = panel.getBoundingClientRect();
      tooltip.style.left = Math.min(event.clientX - box.left + 14, box.width - tooltip.offsetWidth - 8) + "px";
      tooltip.style.top = event.clientY - box.top + 14 + "px";
    });
    column.addEventListener("mouseleave", () => { tooltip.hidden = true; });
  });
}

function niceStep(raw) {
  if (!(raw > 0)) return 1;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const scaled = raw / power;
  return (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10) * power;
}

render();
`;
