export type Theme = "dark" | "light";
export type Series = { name: string; color: string; values: number[] };

type Palette = { text: string; muted: string; track: string; grid: string };

const PALETTES: Record<Theme, Palette> = {
  dark: { text: "#E8E8EA", muted: "#8E8E93", track: "#FFFFFF1F", grid: "#FFFFFF17" },
  light: { text: "#1C1C1E", muted: "#6E6E73", track: "#0000001A", grid: "#00000014" },
};
const FONT = `font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif" font-size="11"`;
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
  const height = 10;
  const top = 4;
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
  const height = 150;
  const top = 22;
  const bottom = 18;
  const { muted, grid } = PALETTES[theme];
  const totals = labels.map((_, index) => series.reduce((sum, { values }) => sum + (values[index] ?? 0), 0));
  const highest = Math.max(...totals, 0);
  const scale = highest > 0 ? (height - top - bottom) / highest : 0;
  const slot = WIDTH / Math.max(labels.length, 1);
  const barWidth = Math.max(2, slot * 0.68);
  const base = height - bottom;

  const bars = labels
    .map((_, index) => {
      let y = base;
      return series
        .map(({ color, values }) => {
          const size = (values[index] ?? 0) * scale;
          if (size <= 0) return "";
          y -= size;
          const x = round(index * slot + (slot - barWidth) / 2);
          return `<rect x="${x}" y="${round(y)}" width="${round(barWidth)}" height="${round(size)}" rx="1.5" fill="${color}"/>`;
        })
        .join("");
    })
    .join("");

  const shown = [0, Math.floor((labels.length - 1) / 2), labels.length - 1].filter(
    (index, position, all) => labels.length > 0 && all.indexOf(index) === position,
  );
  const axis = shown
    .map((index) => {
      const anchor = index === 0 ? "start" : index === labels.length - 1 ? "end" : "middle";
      const x = anchor === "start" ? 0 : anchor === "end" ? WIDTH : index * slot + slot / 2;
      return `<text x="${round(x)}" y="${height - 4}" text-anchor="${anchor}" fill="${muted}" ${FONT}>${escape(labels[index] ?? "")}</text>`;
    })
    .join("");

  const legend =
    series.length > 1
      ? series
          .map(({ name, color }, index) => {
            const x = WIDTH - (series.length - index) * 92;
            return `<rect x="${x}" y="4" width="8" height="8" rx="2" fill="${color}"/><text x="${x + 12}" y="12" fill="${muted}" ${FONT}>${escape(name)}</text>`;
          })
          .join("")
      : "";

  return svg(
    WIDTH,
    height,
    `<line x1="0" y1="${top}" x2="${WIDTH}" y2="${top}" stroke="${grid}"/>` +
      `<line x1="0" y1="${base}" x2="${WIDTH}" y2="${base}" stroke="${grid}"/>` +
      `<text x="0" y="12" fill="${muted}" ${FONT}>${escape(format(highest))}</text>` +
      legend +
      bars +
      axis,
  );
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
