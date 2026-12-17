import { open } from "node:fs/promises";

const CHUNK_SIZE = 256 * 1024;
const NEWLINE = 10;

export type LineReader = (
  path: string,
  from: number,
  markers: string[],
  onLine: (line: string) => void,
) => Promise<number>;

export function createLineReader(): LineReader {
  let buffer = Buffer.allocUnsafe(CHUNK_SIZE);
  return async (path, from, markers, onLine) => {
    const needles = markers.map((marker) => Buffer.from(marker));
    const handle = await open(path, "r");
    try {
      let position = from;
      let offset = from;
      let filled = 0;
      for (;;) {
        if (filled === buffer.length) buffer = grow(buffer);
        const { bytesRead } = await handle.read(buffer, filled, buffer.length - filled, position);
        if (bytesRead === 0) return offset;
        position += bytesRead;
        const length = filled + bytesRead;
        const end = buffer.lastIndexOf(NEWLINE, length - 1);
        if (end === -1) {
          filled = length;
          continue;
        }
        for (const line of matchingLines(buffer.subarray(0, end), needles)) onLine(line);
        offset += end + 1;
        filled = buffer.copy(buffer, 0, end + 1, length);
      }
    } finally {
      await handle.close();
    }
  };
}

function grow(buffer: Buffer<ArrayBuffer>): Buffer<ArrayBuffer> {
  const larger = Buffer.allocUnsafe(buffer.length * 2);
  buffer.copy(larger);
  return larger;
}

function matchingLines(data: Buffer, needles: Buffer[]): string[] {
  const starts = new Set<number>();
  for (const needle of needles) {
    for (let hit = data.indexOf(needle); hit !== -1;) {
      const start = data.lastIndexOf(NEWLINE, hit) + 1;
      starts.add(start);
      const end = data.indexOf(NEWLINE, hit);
      if (end === -1) break;
      hit = data.indexOf(needle, end);
    }
  }
  return [...starts]
    .sort((a, b) => a - b)
    .map((start) => {
      const end = data.indexOf(NEWLINE, start);
      return data.toString("utf8", start, end === -1 ? data.length : end);
    });
}
