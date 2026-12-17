import { open } from "node:fs/promises";

const CHUNK_SIZE = 1 << 20;
const NEWLINE = 10;

export async function readMatchingLines(
  path: string,
  from: number,
  markers: string[],
  onLine: (line: string) => void,
): Promise<number> {
  const needles = markers.map((marker) => Buffer.from(marker));
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.allocUnsafe(CHUNK_SIZE);
    let position = from;
    let offset = from;
    let carry = Buffer.alloc(0);
    for (;;) {
      const { bytesRead } = await handle.read(buffer, 0, CHUNK_SIZE, position);
      if (bytesRead === 0) return offset;
      position += bytesRead;
      const data =
        carry.length > 0
          ? Buffer.concat([carry, buffer.subarray(0, bytesRead)])
          : buffer.subarray(0, bytesRead);
      const end = data.lastIndexOf(NEWLINE);
      if (end === -1) {
        carry = Buffer.from(data);
        continue;
      }
      for (const line of matchingLines(data.subarray(0, end), needles)) onLine(line);
      offset += end + 1;
      carry = Buffer.from(data.subarray(end + 1));
    }
  } finally {
    await handle.close();
  }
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
