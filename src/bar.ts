const SEGMENTS = 8;

export function textBar(fraction = 0): string {
  const filled = fraction > 0 ? Math.max(1, Math.floor(fraction * SEGMENTS)) : 0;
  return "▰".repeat(filled) + "▱".repeat(SEGMENTS - filled);
}
