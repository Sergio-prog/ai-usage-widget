export type Theme = "dark" | "light";
export type Series = { name: string; color: string; values: number[] };

type Palette = { text: string; muted: string; track: string; grid: string };

const PALETTES: Record<Theme, Palette> = {
  dark: { text: "#E8E8EA", muted: "#8E8E93", track: "#FFFFFF1F", grid: "#FFFFFF17" },
  light: { text: "#1C1C1E", muted: "#6E6E73", track: "#0000001A", grid: "#00000014" },
};
const FONT = `font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif"`;

function font(size = 11): string {
  return `${FONT} font-size="${size}"`;
}
const WIDTH = 460;

export function markdownImage(svg: string, alt: string): string {
  return `![${alt}](data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")})`;
}

export function limitBar(
  fraction: number | undefined,
  color: string,
  marker: number | undefined,
  theme: Theme,
): string {
  const height = 6;
  const top = 3;
  const { track, text } = PALETTES[theme];
  const filled = fraction === undefined ? 0 : Math.max(fraction > 0 ? height : 0, clamp(fraction) * WIDTH);
  const tick =
    marker === undefined
      ? ""
      : `<rect x="${round(clamp(marker) * (WIDTH - 2))}" y="0" width="2" height="${height + top * 2}" rx="1" fill="${text}" opacity="0.75"/>`;
  return svg(
    WIDTH,
    height + top * 2,
    `<rect x="0" y="${top}" width="${WIDTH}" height="${height}" rx="${height / 2}" fill="${track}"/>` +
      `<rect x="0" y="${top}" width="${round(filled)}" height="${height}" rx="${height / 2}" fill="${color}"/>` +
      tick,
  );
}

export function dayChart(
  labels: string[],
  series: Series[],
  format: (value: number) => string,
  theme: Theme,
): string {
  const height = 160;
  const top = 24;
  const bottom = 18;
  const gutter = 44;
  const { muted, grid } = PALETTES[theme];
  const totals = labels.map((_, index) => series.reduce((sum, { values }) => sum + (values[index] ?? 0), 0));
  const highest = Math.max(...totals, 0);
  const plot = height - top - bottom;
  const scale = highest > 0 ? plot / highest : 0;
  const slot = (WIDTH - gutter) / Math.max(labels.length, 1);
  const barWidth = Math.max(2, slot * 0.66);
  const base = height - bottom;
  const labelSize = slot < 24 ? 9.5 : 11;

  const gridLines = [0, ...gridSteps(highest)]
    .map((value) => {
      const y = round(base - value * scale);
      const text = value === 0 ? "0" : format(value);
      return (
        `<line x1="${gutter}" y1="${y}" x2="${WIDTH}" y2="${y}" stroke="${grid}"/>` +
        `<text x="${gutter - 6}" y="${y + 4}" text-anchor="end" fill="${muted}" ${font()}>${escape(text)}</text>`
      );
    })
    .join("");

  const bars = labels
    .map((_, index) => {
      let y = base;
      return series
        .map(({ color, values }) => {
          const size = (values[index] ?? 0) * scale;
          if (size <= 0) return "";
          y -= size;
          const x = round(gutter + index * slot + (slot - barWidth) / 2);
          return `<rect x="${x}" y="${round(y)}" width="${round(barWidth)}" height="${round(size)}" rx="1.5" fill="${color}"/>`;
        })
        .join("");
    })
    .join("");

  const axis = labels
    .map((label, index) => {
      const x = round(gutter + index * slot + slot / 2);
      return `<text x="${x}" y="${height - 4}" text-anchor="middle" fill="${muted}" ${font(labelSize)}>${escape(label)}</text>`;
    })
    .join("");

  const legend =
    series.length > 1
      ? series
          .map(({ name, color }, index) => {
            const x = WIDTH - (series.length - index) * 92;
            return `<rect x="${x}" y="4" width="8" height="8" rx="2" fill="${color}"/><text x="${x + 12}" y="12" fill="${muted}" ${font()}>${escape(name)}</text>`;
          })
          .join("")
      : "";

  return svg(WIDTH, height, gridLines + legend + bars + axis);
}

function gridSteps(highest: number): number[] {
  if (!(highest > 0)) return [];
  const half = highest / 2;
  const power = 10 ** Math.floor(Math.log10(half));
  const step = [5, 2, 1].map((multiple) => multiple * power).find((value) => value <= half) ?? power;
  return Array.from({ length: Math.floor(highest / step) }, (_, index) => (index + 1) * step);
}

function svg(width: number, height: number, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function escape(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
